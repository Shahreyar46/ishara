const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { spawnSync } = require("node:child_process");

const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
const body = "a sample installer";
const good = createHash("sha256").update(body).digest("hex");

function folder(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-install-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("installers, release build and guides use the same file names", () => {
  const { build, bin } = JSON.parse(read("package.json"));
  const ps = read("install.ps1");
  const release = read(".github/workflows/downloads.yml");
  assert.equal(
    build.nsis.artifactName,
    "Ishara-${version}-win-${arch}-Setup.exe",
  );
  assert.match(ps, /"Ishara-\$version-win-x64-Setup\.exe"/);
  assert.equal(build.artifactName, "Ishara-${version}-${os}-${arch}.${ext}");
  assert.match(read("install.sh"), /mac-arm64\.zip/);
  assert.match(read("install.sh"), /linux-x64\.AppImage/);
  assert.match(release, /Ishara-\$\{version\}-linux-x64\.\$\{ext\}/);
  assert.match(release, /SHA256SUMS/);
  assert.equal(bin.ishara, "bin/install.js");
  // Windows PowerShell 5.1 misreads anything else.
  assert.match(ps, /^[\x00-\x7f]*$/);
  for (const name of ["README.md", "docs/install.md", "docs/install.bn.md"])
    assert.match(
      read(name),
      /irm https:\/\/raw\.githubusercontent\.com\/Shahreyar46\/ishara\/main\/install\.ps1 \| iex/,
      name,
    );
});

// Stand-ins for the network and for starting programs. Nothing is installed.
function windows(
  t,
  { sum = good, tag = "/tag/v9.8.7", code = 0, open = false } = {},
) {
  const dir = folder(t);
  const script = path.join(dir, "try.ps1");
  fs.writeFileSync(
    script,
    `$env:TEMP = $env:TMP = '${dir}'
function Invoke-WebRequest([string]$Uri, $Method, $OutFile, [switch]$UseBasicParsing) {
  if ($Method) { return [pscustomobject]@{ BaseResponse = [pscustomobject]@{ ResponseUri = 'https://github.com/Shahreyar46/ishara/releases${tag}' } } }
  Write-Host "GET $Uri"
  if ($Uri -like '*SHA256SUMS') { $text = '${sum}  Ishara-9.8.7-win-x64-Setup.exe' } else { $text = '${body}' }
  [IO.File]::WriteAllText($OutFile, $text)
}
function Get-ItemProperty { [pscustomobject]@{ Installed = 1 } }
function Get-Process { ${open ? "[pscustomobject]@{ Name = 'Ishara' }" : ""} }
function Start-Process($FilePath, $ArgumentList, [switch]$PassThru) {
  Write-Host "RUN $(Split-Path -Leaf $FilePath) $ArgumentList"
  $p = [pscustomobject]@{ ExitCode = ${code} }
  $p | Add-Member ScriptMethod WaitForExit {} -PassThru
}
try { Get-Content -Raw -LiteralPath '${path.join(root, "install.ps1")}' | Invoke-Expression } catch { Write-Host "STOP $_"; exit 1 }
`,
  );
  const { stdout, status } = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script],
    { encoding: "utf8" },
  );
  assert.deepEqual(fs.readdirSync(dir), ["try.ps1"], "Downloads are removed");
  return { out: stdout, status };
}
const onWindows = { skip: process.platform !== "win32" };

test("Windows: a matching download is run", onWindows, (t) => {
  const { out, status } = windows(t);
  assert.equal(status, 0, out);
  assert.match(out, /releases\/download\/v9\.8\.7\/Ishara-9\.8\.7-win-x64/);
  assert.match(out, /RUN Ishara-9\.8\.7-win-x64-Setup\.exe/);
  assert.match(out, /Ishara 9\.8\.7 is installed/);
});
// Without --updated the installer asks to close Ishara and waits for a click.
test(
  "Windows: an open Ishara is updated without a question",
  onWindows,
  (t) => {
    const { out, status } = windows(t, { open: true });
    assert.equal(status, 0, out);
    assert.match(out, /Ishara is open\. It closes and opens again/);
    assert.match(out, /RUN Ishara-9\.8\.7-win-x64-Setup\.exe --updated/);
    assert.doesNotMatch(windows(t).out, /--updated/);
  },
);
test("Windows: a wrong checksum or no release runs nothing", onWindows, (t) => {
  for (const [options, said] of [
    [{ sum: "0".repeat(64) }, /does not match its checksum/],
    [{ sum: "none" }, /no checksum/],
    [{ tag: "" }, /No version has been published/],
  ]) {
    const { out, status } = windows(t, options);
    assert.equal(status, 1);
    assert.match(out, said);
    assert.doesNotMatch(out, /RUN/);
  }
  assert.match(windows(t, { code: 2 }).out, /ended with code 2/);
});

function unix(t, { sum = good, tag = "/tag/v9.8.7", chip = "x86_64" } = {}) {
  const dir = folder(t);
  const bin = path.join(dir, "bin");
  fs.mkdirSync(bin);
  const stub = (name, text) =>
    fs.writeFileSync(path.join(bin, name), "#!/bin/sh\n" + text, {
      mode: 0o755,
    });
  stub("uname", `[ "$1" = -s ] && echo Linux || echo ${chip}\n`);
  stub("id", "echo 1000\n");
  stub(
    "curl",
    `out=; last=
while [ $# -gt 0 ]; do
  case "$1" in -o) out=$2; shift ;; -w) shift ;; *) last=$1 ;; esac
  shift
done
case "$last" in
  */latest) printf %s "https://github.com/Shahreyar46/ishara/releases${tag}" ;;
  */SHA256SUMS) echo "${sum}  Ishara-9.8.7-linux-x64.AppImage" >"$out" ;;
  *) printf %s "${body}" >"$out" ;;
esac
`,
  );
  const { stdout, stderr, status } = spawnSync(
    "sh",
    [path.join(root, "install.sh")],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        HOME: dir,
        TMPDIR: dir,
        PATH: bin + path.delimiter + process.env.PATH,
      },
    },
  );
  const app = path.join(dir, ".local", "bin", "ishara");
  return { out: stdout + stderr, status, app };
}
const onUnix = { skip: process.platform === "win32" };

test("Linux: a matching download becomes a program and an app", onUnix, (t) => {
  const { out, status, app } = unix(t);
  assert.equal(status, 0, out);
  assert.equal(fs.readFileSync(app, "utf8"), body);
  assert.ok(fs.statSync(app).mode & 0o100);
});
test("Linux: a wrong checksum or no release installs nothing", onUnix, (t) => {
  for (const [options, said] of [
    [{ sum: "0".repeat(64) }, /does not match its checksum/],
    [{ tag: "" }, /No version has been published/],
    [{ chip: "riscv64" }, /no download for Linux riscv64/],
  ]) {
    const { out, status, app } = unix(t, options);
    assert.equal(status, 1);
    assert.match(out, said);
    assert.ok(!fs.existsSync(app));
  }
});
