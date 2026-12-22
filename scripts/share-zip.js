// Packs the Windows installer and the install guides into one zip to share.
// Run after `npm run dist:win`.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.join(__dirname, "..");
const { version } = require("../package.json");
const dist = path.join(root, "dist");
const setup = path.join(dist, "Ishara-" + version + "-win-x64-Setup.exe");
if (!fs.existsSync(setup)) {
  console.error("Build the installer first: npm run dist:win");
  process.exit(1);
}
// Voice runs whisper-server, which needs Microsoft's C++ runtime. A new PC
// may not have it, so the zip carries Microsoft's own installer, unchanged.
// Download it from https://aka.ms/vs/17/release/vc_redist.x64.exe into dist.
const runtime = path.join(dist, "VC_redist.x64.exe");
if (!fs.existsSync(runtime)) {
  console.error(
    "Download https://aka.ms/vs/17/release/vc_redist.x64.exe into dist first.",
  );
  process.exit(1);
}
const signer = execFileSync(
  "powershell.exe",
  [
    "-NoProfile",
    "-Command",
    "$s = Get-AuthenticodeSignature -LiteralPath $env:SHARE_RUNTIME; " +
      "if ($s.Status -eq 'Valid') { $s.SignerCertificate.Subject }",
  ],
  { env: { ...process.env, SHARE_RUNTIME: runtime }, encoding: "utf8" },
).trim();
if (!signer.startsWith("CN=Microsoft Corporation,")) {
  console.error(
    "VC_redist.x64.exe isn't signed by Microsoft. Download it again.",
  );
  process.exit(1);
}
const folder = path.join(dist, "Ishara-" + version + "-Windows");
fs.rmSync(folder, { recursive: true, force: true });
fs.mkdirSync(folder);
fs.copyFileSync(setup, path.join(folder, path.basename(setup)));
fs.copyFileSync(runtime, path.join(folder, "VC_redist.x64.exe"));
fs.copyFileSync(
  path.join(root, "docs", "install.md"),
  path.join(folder, "Install guide.md"),
);
fs.copyFileSync(
  path.join(root, "docs", "install.bn.md"),
  path.join(folder, "ইনস্টল গাইড.md"),
);
const zip = folder + ".zip";
fs.rmSync(zip, { force: true });
execFileSync(
  "powershell.exe",
  [
    "-NoProfile",
    "-Command",
    "Compress-Archive -Path $env:SHARE_FOLDER\\* -DestinationPath $env:SHARE_ZIP",
  ],
  { env: { ...process.env, SHARE_FOLDER: folder, SHARE_ZIP: zip } },
);
fs.rmSync(folder, { recursive: true, force: true });
console.log("Zip:", zip);
