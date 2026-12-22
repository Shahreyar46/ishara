const { translate } = require("./i18n");
// Installed copies can ask GitHub for the newest published release of this
// repository, as "owner/name". Empty means updates are off.
const releases = "";
const repoPattern = /^[\w-]{1,39}\/[\w.-]{1,100}$/;
const feedUrl = (repo) =>
  "https://api.github.com/repos/" + repo + "/releases/latest";
const day = 24 * 60 * 60 * 1000;
const versionPattern = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;
function newer(a, b) {
  const before = b.split(".").map(Number);
  const after = a.split(".").map(Number);
  for (let i = 0; i < 3; i++)
    if (after[i] !== before[i]) return after[i] > before[i];
  return false;
}
function fromGitHub(address) {
  try {
    const { protocol, hostname } = new URL(address);
    return protocol === "https:" && hostname === "api.github.com";
  } catch {
    return false;
  }
}

// Only the tag of the release is read, such as "v0.2.1". The page is built
// from it, so a reply can't choose what opens in the browser.
function readFeed(data, current, repo) {
  const tag = data?.tag_name;
  const version = typeof tag === "string" ? tag.replace(/^v/, "") : "";
  if (!versionPattern.test(current) || !versionPattern.test(version))
    throw Error("Unexpected release.");
  if (!newer(version, current)) return undefined;
  return {
    version,
    page: "https://github.com/" + repo + "/releases/tag/" + tag,
  };
}

class Updates {
  constructor({
    tr = (text, values) => translate("en", text, values),
    app,
    ask,
    shell,
    Notification,
    request = fetch,
    progress = () => {},
    repo = releases,
  }) {
    Object.assign(this, {
      tr,
      app,
      ask,
      shell,
      Notification,
      request,
      progress,
      repo,
    });
    this.current = app.getVersion();
  }
  // Only a saved “on” starts the daily check. Without a saved choice, people
  // are told about GitHub first, and nothing is sent until they answer.
  schedule(choice) {
    clearTimeout(this.launchTimer);
    clearInterval(this.timer);
    this.enabled = choice === true && this.app.isPackaged && this.published;
    if (!this.enabled) return;
    this.launchTimer = setTimeout(() => this.check(false), 30000);
    this.timer = setInterval(() => this.check(false), day);
    this.launchTimer.unref();
    this.timer.unref();
  }
  // False until a release names its repository.
  get published() {
    return repoPattern.test(this.repo || "");
  }
  shouldTell(choice) {
    return typeof choice !== "boolean" && this.app.isPackaged && !this.later;
  }
  async latest() {
    const response = await this.request(feedUrl(this.repo), {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(12000),
    });
    if (!response?.ok || (response.url && !fromGitHub(response.url)))
      throw Error("Cannot reach GitHub.");
    return readFeed(JSON.parse(await response.text()), this.current, this.repo);
  }
  async confirm(title, text, action) {
    const accepted = await this.ask({
      title,
      text,
      action: action && this.tr(action),
    });
    return !!action && accepted === true;
  }
  async check(manual = true) {
    if (this.checking || !this.published) return;
    this.checking = true;
    if (manual) this.progress(this.tr("Checking for updates…"));
    try {
      const update = await this.latest();
      if (!update) {
        if (manual)
          await this.confirm(
            this.tr("Ishara is up to date"),
            this.tr(
              "You’re running {version}. No newer compatible download is available.",
              { version: this.current },
            ),
          );
        return;
      }
      const available = this.tr("Ishara {version} is available", {
        version: update.version,
      });
      if (!manual) {
        if (
          !this.enabled ||
          this.notified === update.version ||
          !this.Notification.isSupported()
        )
          return;
        const notice = new this.Notification({
          title: available,
          body: this.tr("Review the update or install it later from the tray."),
        });
        notice.on("click", () => this.check());
        notice.show();
        this.notified = update.version;
        return;
      }
      if (
        await this.confirm(
          available,
          this.tr(
            "Current version {version}. Open the release page to update this installation manually.",
            { version: this.current },
          ),
          "View release",
        )
      )
        await this.shell.openExternal(update.page);
    } catch {
      if (manual)
        await this.confirm(
          this.tr("Couldn’t complete the update"),
          this.tr("Check your connection and try again later."),
        );
    } finally {
      this.checking = false;
      if (manual) this.progress("");
    }
  }
}
module.exports = { Updates, readFeed, feedUrl };
