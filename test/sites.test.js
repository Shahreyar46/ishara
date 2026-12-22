const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  Sites,
  readSites,
  siteName,
  names,
  opener,
  letter,
} = require("../app/sites");
const { validate } = require("../app/commands");

const now = Date.UTC(2026, 11, 17);
const site = (more) => ({
  browser: "Chrome",
  id: "Default",
  profile: "Home",
  account: "",
  host: "dashboard.freemius.com",
  name: "freemius",
  score: 10,
  ...more,
});
async function knowing(...list) {
  const sites = new Sites({ read: async () => list });
  await sites.learn();
  return sites;
}

test("a site is known by the name people use, also in Bangla", () => {
  assert.equal(siteName("dashboard.freemius.com"), "freemius");
  assert.equal(siteName("www.bbc.co.uk"), "bbc");
  assert.equal(siteName("mail.google.com"), "gmail");
  assert.equal(siteName("accounts.google.com"), "");
  for (const [said, name] of [
    ["আমার ফ্রিমিয়াসে যাও", "freemius"],
    ["গিটহাবে যাও", "github"],
    ["ফেসবুক খোলো", "facebook"],
    ["ইউটিউব খুলে গান চালাও", "youtube"],
    ["ইউটিউবে যাও", "youtube"],
    ["শপিফাইতে কয়টা অর্ডার", "shopify"],
    ["check freemius", "freemius"],
  ])
    assert(names(said, name), said);
  for (const said of ["নোটপ্যাড খুলে লেখো", "play some music", "ফাইল খুঁজে দাও"])
    assert(!names(said, "freemius"), said);
});

test("the profile where the person works comes first, unless they name one", async () => {
  const sites = await knowing(
    site({ id: "Profile 1", profile: "Office", account: "me@acme.com" }),
    site({ id: "Profile 2", profile: "Shop", score: 90 }),
  );
  const best = sites.for("ফ্রিমিয়াসে যাও");
  assert.equal(best.id, "Profile 2");
  assert.deepEqual(
    best.others.map((s) => s.id),
    ["Profile 1"],
  );
  assert.equal(best.url, "https://dashboard.freemius.com/");
  assert.equal(sites.for("open freemius with acme").id, "Profile 1");
  assert.equal(sites.for("open spotify"), null);
  sites.hidden = () => true;
  assert.equal(sites.for("open freemius"), null);
});

test("writing a mail is told from reading mail", async () => {
  const sites = await knowing(site({ host: "mail.google.com", name: "gmail" }));
  for (const text of [
    "এহসান ভাইকে মেইল করো যে কাল আসব",
    "send an email to Sam",
    "রহিমকে মেইল পাঠাও",
    "রহিমকে মেইল লেখো: কাল মিটিং",
  ])
    assert.equal(sites.for(text).compose, true, text);
  for (const text of ["আমার মেইল দেখে বলো", "read my mail", "নতুন মেইল আছে?"])
    assert.equal(sites.for(text).compose, false, text);
});

test("sign-in pages and single visits don't make a site known", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-sites-"));
  const root = path.join(dir, "Google", "Chrome", "User Data");
  fs.mkdirSync(path.join(root, "Default"), { recursive: true });
  fs.writeFileSync(path.join(root, "Default", "History"), "");
  fs.writeFileSync(
    path.join(root, "Local State"),
    JSON.stringify({
      profile: { info_cache: { Default: { name: "Me" }, "../x": {} } },
    }),
  );
  const t = now / 1000 + 11644473600;
  const list = await readSites(
    { LOCALAPPDATA: dir },
    {
      now,
      visits: () => [
        { url: "https://app.acme.com/home?token=secret", n: 5, t },
        { url: "https://shop.io/login", n: 50, t },
        { url: "https://once.com/", n: 1, t },
      ],
    },
  );
  assert.deepEqual(
    list.map((s) => s.name),
    ["acme"],
  );
  assert(!JSON.stringify(list).includes("secret"));
});

test("a full address, and the mails someone sent, open in the right profile", async () => {
  const sites = await knowing(
    site({ name: "gmail", host: "mail.google.com", id: "Profile 2" }),
    site({ name: "acme", id: "Default", score: 3 }),
  );
  const url = (text) => sites.for(text)?.url;
  const home = "https://mail.google.com/mail/";
  assert.equal(
    url(`জিমেইলের (${home}u/0/#starred) খুলে দেখো`),
    home + "u/0/#starred",
  );
  assert.equal(url("check the sent mails in gmail"), home + "#sent");
  assert.equal(url("read my mail"), home);
  // Another site's address never opens as if it were Gmail.
  assert.equal(url("read my gmail, not https://evil.example/mail"), home);
  assert.equal(sites.profile("Chrome"), "Profile 2");
  assert.equal(sites.profile("Edge"), "");
  assert.equal(sites.at(home + "#inbox").id, "Profile 2");
  assert.equal(sites.at("https://unknown.example/"), null);
});

test("a request is about the site it names first", async () => {
  const sites = await knowing(
    site({ name: "gmail", host: "mail.google.com", score: 3 }),
    site({ name: "wordpress", host: "wordpress.org", score: 90 }),
  );
  assert.equal(
    sites.for("মেইল সহকারী, ইনবক্স দেখো, WordPress এর নোটিশ রেখে দাও").name,
    "gmail",
  );
  assert.equal(sites.for("open wordpress, then my mail").name, "wordpress");
});

test("an address opens in one profile and never becomes an option", () => {
  const env = { ProgramFiles: "C:\\Program Files" };
  const options = { platform: "win32", env, exists: () => true };
  const url = letter({ subject: "কাল & “মিটিং”", text: "লাইন ১\nলাইন ২" });
  assert.deepEqual(
    opener({ browser: "Chrome", id: "Profile 2", url }, options)[1],
    ["--profile-directory=Profile 2", url],
  );
  for (const bad of [
    { browser: "Chrome", id: "../x", url },
    { browser: "Chrome", id: "Default", url: "--load-extension=x" },
    { browser: "Chrome", id: "Default", url: "file:///c:/" },
    { browser: "Other", id: "Default", url },
  ])
    assert.equal(opener(bad, options), null);
});

test("a mail needs a name and a text, and goes alone", () => {
  const mail = { action: "mail", to: " Alex  Vai ", subject: "x", text: "hi" };
  assert.equal(validate([{ ...mail }])[0].to, "Alex Vai");
  assert.throws(() => validate([{ action: "mail", text: "hi" }]), /Invalid/);
  assert.throws(() => validate([{ ...mail }, { action: "wait" }]), /only step/);
});
