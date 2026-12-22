const { translate } = require("./i18n");
// Installed copies ask GitHub for the newest published release of this
// repository, as "owner/name". A fork that publishes its own builds puts its
// own name here. Empty means updates are off.
const releases = "Shahreyar46/ishara";
const repoPattern = /^[\w-]{1,39}\/[\w.-]{1,100}$/;
// GitHub leads from here to the newest release. Its API would allow only 60
// questions an hour for everyone who shares an internet address.
const feedUrl = (repo) => "https://github.com/" + repo + "/releases/latest";
const day = 24 * 60 * 60 * 1000;
const versionPattern = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;
function newer(a, b) {
  const before = b.split(".").map(Number);
  const after = a.split(".").map(Number);
  for (let i = 0; i < 3; i++)
    if (after[i] !== before[i]) return after[i] > before[i];
  return false;
}
// Only the address GitHub leads to is read. It must be a release of this
// repository, so a reply can't choose what opens in the browser.
function readRelease(address, current, repo) {
  const list = "https://github.com/" + repo + "/releases";
  // Nothing is published yet.
  if (address === list) return undefined;
  const [page, tag] = String(address).split(list + "/tag/");
  const version = page === "" && tag ? tag.replace(/^v/, "") : "";
  if (!versionPattern.test(current) || !versionPattern.test(version))
    throw Error("Unexpected release.");
  if (!newer(version, current)) return undefined;
  return { version, page: address };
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
      method: "HEAD",
      signal: AbortSignal.timeout(12000),
    });
    if (!response?.ok) throw Error("Cannot reach GitHub.");
    return readRelease(response.url, this.current, this.repo);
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
module.exports = { Updates, readRelease, feedUrl };
