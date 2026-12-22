// Windows only: adds speech recognition to a source copy without a compiler.
// Uses whisper.cpp's own ready-made program and model. Both must match the
// fingerprints below. Installers build the program themselves, see whisper.js.
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { model, modelDigest } = require("../app/whisper");

const program = {
  url: "https://github.com/ggml-org/whisper.cpp/releases/download/v1.9.0/whisper-bin-x64.zip",
  sha256: "00c4304b6be363a224a4b69829df49009f74131df8c3ce6a5878b89a11cd26ef",
};
const weights = {
  url:
    "https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/" +
    model,
  sha256: modelDigest,
};
const license =
  "https://raw.githubusercontent.com/ggml-org/whisper.cpp/v1.9.0/LICENSE";
const files = ["whisper.dll", "ggml.dll", "ggml-base.dll", "ggml-cpu.dll"];

async function download({ url, sha256 }) {
  console.log("Downloading " + url.split("/").at(-1));
  const res = await fetch(url);
  if (!res.ok) throw Error("Download returned " + res.status + ".");
  const data = Buffer.from(await res.arrayBuffer());
  const digest = createHash("sha256").update(data).digest("hex");
  if (sha256 && digest !== sha256)
    throw Error("The download does not match its fingerprint.");
  return data;
}
async function main() {
  if (process.platform !== "win32" || process.arch !== "x64")
    throw Error("On this computer, use: npm run whisper");
  const output = path.join(__dirname, "../vendor/whisper/win-x64");
  fs.mkdirSync(output, { recursive: true });
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-voice-"));
  try {
    const zip = path.join(work, "whisper.zip");
    fs.writeFileSync(zip, await download(program));
    execFileSync(path.join(process.env.SystemRoot, "System32", "tar.exe"), [
      "-xf",
      zip,
      "-C",
      work,
    ]);
    const from = path.join(work, "Release");
    for (const file of files)
      fs.copyFileSync(path.join(from, file), path.join(output, file));
    // The same program serves as the fallback for older processors.
    for (const name of ["whisper-server.exe", "whisper-server-compat.exe"])
      fs.copyFileSync(
        path.join(from, "whisper-server.exe"),
        path.join(output, name),
      );
    fs.writeFileSync(path.join(output, model), await download(weights));
    fs.writeFileSync(
      path.join(output, "LICENSE"),
      await download({ url: license }),
    );
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
  console.log("Voice is ready. Start Ishara again.");
}
main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
