const { test } = require("node:test");
const assert = require("node:assert/strict");
test("code projects are the folders opened in code editors", async (t) => {
  const fs = require("node:fs");
  const path = require("node:path");
  const { tmpdir } = require("node:os");
  const { AboutPc, readProjects } = require("../app/about-pc");
  const base = fs.mkdtempSync(path.join(tmpdir(), "ishara-editors-"));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const dir = path.join(base, "Code", "User", "globalStorage");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, "storage.json"),
    JSON.stringify({
      profileAssociations: {
        workspaces: {
          "file:///d%3A/Work/drive-hub": "__default__profile__",
          "vscode-remote://ssh/x": "__default__profile__",
        },
      },
    }),
  );
  const projects = await readProjects({ APPDATA: base });
  assert.deepEqual(projects, [
    { folder: "D:\\Work\\drive-hub", editor: "Code" },
  ]);
  const pc = new AboutPc({
    read: async () => [],
    projects: async () => projects,
  });
  await pc.learn();
  assert.match(
    await pc.for("open my ShopHub project"),
    /drive-hub \(D:\\Work\\drive-hub, Code\)/,
  );
  assert.equal(await pc.for("what time is it"), "");
});
