#!/usr/bin/env node
// `npx github:Shahreyar46/ishara` runs the same installer as the one-line
// commands in the README.
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const file = (name) => path.join(__dirname, "..", name);
const [command, args] =
  process.platform === "win32"
    ? [
        "powershell.exe",
        [
          "-NoProfile",
          "-ExecutionPolicy",
          "Bypass",
          "-File",
          file("install.ps1"),
        ],
      ]
    : ["sh", [file("install.sh")]];
const { status, error } = spawnSync(command, args, { stdio: "inherit" });
if (error) console.error(error.message);
process.exitCode = status ?? 1;
