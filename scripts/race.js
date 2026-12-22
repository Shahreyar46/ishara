// Run one request through Ishara's CLI and through Mikuda, one after the
// other, and print both wall times. Both control this desktop, so never
// run them at the same time.
//
//   npm run race -- "open calculator" --runs 3
//
// Mikuda is looked for at %LOCALAPPDATA%\Programs\Mikuda\mikuda.exe, or at
// the path in MIKUDA. Without it only Ishara runs.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

function parse(argv) {
  const words = [];
  let runs = 3;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--runs") runs = Math.max(1, Number(argv[++i]) || 3);
    else words.push(argv[i]);
  }
  return { request: words.join(" ").trim(), runs };
}

function mikudaPath(env = process.env) {
  if (env.MIKUDA) return env.MIKUDA;
  if (!env.LOCALAPPDATA) return "";
  return path.join(env.LOCALAPPDATA, "Programs", "Mikuda", "mikuda.exe");
}

function timed(file, args) {
  const start = performance.now();
  const result = spawnSync(file, args, { encoding: "utf8", timeout: 180000 });
  return {
    seconds: (performance.now() - start) / 1000,
    ok: result.status === 0,
    out: ((result.stdout || "") + (result.stderr || ""))
      .trim()
      .split("\n")
      .at(-1),
  };
}

const middle = (values) => {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[half]
    : (sorted[half - 1] + sorted[half]) / 2;
};

function main(argv = process.argv.slice(2), env = process.env) {
  const { request, runs } = parse(argv);
  if (!request) {
    console.log('Usage: npm run race -- "<request>" [--runs 3]');
    return 2;
  }
  const cli = path.join(__dirname, "..", "bin", "ishara-cli.js");
  const mikuda = mikudaPath(env);
  const haveMikuda = mikuda && fs.existsSync(mikuda);
  if (!haveMikuda) console.log("Mikuda is not installed; only Ishara ran.");
  // A run that failed is quick for the wrong reason: it doesn't count.
  const ours = [],
    theirs = [];
  for (let run = 1; run <= runs; run++) {
    const a = timed(process.execPath, [cli, request]);
    if (a.ok) ours.push(a.seconds);
    console.log(
      `run ${run}  Ishara  ${a.seconds.toFixed(2)} s  ${a.ok ? "ok" : "failed"}  ${a.out}`,
    );
    if (!haveMikuda) continue;
    const b = timed(mikuda, ["do", request]);
    if (b.ok) theirs.push(b.seconds);
    console.log(
      `run ${run}  Mikuda  ${b.seconds.toFixed(2)} s  ${b.ok ? "ok" : "failed"}  ${b.out}`,
    );
  }
  console.log(
    `\nmedian of finished runs  Ishara ${middle(ours).toFixed(2)} s (${ours.length})` +
      (haveMikuda
        ? `  Mikuda ${middle(theirs).toFixed(2)} s (${theirs.length})`
        : ""),
  );
  return 0;
}

if (require.main === module) process.exitCode = main();
module.exports = { parse, mikudaPath, middle };
