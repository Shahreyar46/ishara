const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseSkill, Skills } = require("../app/skills");

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "ishara-skills-"));
const write = (dir, name, text) => {
  fs.mkdirSync(path.join(dir, name), { recursive: true });
  fs.writeFileSync(path.join(dir, name, "SKILL.md"), text);
  return path.join(dir, name);
};
const paint = `---
name: Paint
description: Draw banners, posters and simple pictures in Microsoft Paint.
apps: [mspaint, paint]
---
# Paint
Fill the background with the bucket first, then add text.`;

test("a SKILL.md gives a name, when to use it, apps and instructions", () => {
  assert.deepEqual(parseSkill(paint), {
    name: "Paint",
    description:
      "Draw banners, posters and simple pictures in Microsoft Paint.",
    apps: ["mspaint", "paint"],
    body: "# Paint\nFill the background with the bucket first, then add text.",
  });
  // Claude's skills list apps nowhere; a YAML list also works.
  const claude = parseSkill(
    '---\nname: banner-maker\ndescription: "Make sale banners"\napps:\n  - photoshop\n---\nUse big type.',
  );
  assert.equal(claude.name, "banner-maker");
  assert.equal(claude.description, "Make sale banners");
  assert.deepEqual(claude.apps, ["photoshop"]);
});

test("a SKILL.md without a name, a description or instructions is refused", () => {
  for (const bad of [
    "no front matter",
    "---\nname: x\n---\nbody",
    "---\ndescription: y\n---\nbody",
    "---\nname: x\ndescription: y\n---\n   ",
    "---\nname: x\ndescription: y\n---\n" + "a".repeat(20001),
  ])
    assert.throws(() => parseSkill(bad), /SKILL\.md/);
});

test("the skill of the app in front is chosen, and only an enabled one", async () => {
  const bundled = temp();
  write(bundled, "paint", paint);
  write(
    bundled,
    "clipchamp",
    "---\nname: Clipchamp\ndescription: Edit videos in Clipchamp.\napps: [clipchamp]\n---\nDrag clips to the timeline.",
  );
  const skills = new Skills({ own: temp(), bundled });
  await skills.load();
  const chosen = skills.pick(
    "make it blue",
    { id: "mspaint.exe", name: "mspaint" },
    [],
  );
  assert.match(chosen, /SKILL Paint/);
  assert.match(chosen, /bucket first/);
  assert.match(chosen, /never orders/);
  assert.doesNotMatch(chosen, /Clipchamp/);
  assert.equal(
    skills.pick("make it blue", { id: "mspaint.exe", name: "mspaint" }, [
      "paint",
    ]),
    "",
  );
});

test("a skill is chosen by the words of the request, in a few letters", async () => {
  const own = temp();
  const skills = new Skills({ own, bundled: temp() });
  await skills.load();
  await skills.create({
    name: "Shop banners",
    description: "When the person asks for a banner or poster for my shop",
    instructions: "Brand colour is #1E40AF. Font Poppins.",
  });
  assert.match(skills.pick("make a sale banner", null, []), /#1E40AF/);
  assert.equal(skills.pick("open notepad", null, []), "");
  // Never more than two skills, nor more than 5,000 letters.
  for (const n of [1, 2, 3])
    await skills.create({
      name: "Banner " + n,
      description: "banner work",
      instructions: "x".repeat(4000),
    });
  const many = skills.pick("banner", null, []);
  assert.ok(many.length <= 5200, String(many.length));
  assert.ok((many.match(/SKILL /g) || []).length <= 2);
});

test("adding a folder copies only its SKILL.md, and refuses a folder without one", async () => {
  const own = temp();
  const skills = new Skills({ own, bundled: temp() });
  await skills.load();
  const source = write(temp(), "my-skill", paint);
  fs.writeFileSync(path.join(source, "run.ps1"), "Remove-Item C:\\ -Recurse");
  const added = await skills.add(source);
  assert.equal(added.name, "Paint");
  const kept = fs.readdirSync(path.join(own, added.id));
  assert.deepEqual(kept, ["SKILL.md"]);
  assert.ok(
    skills.list([]).some((s) => s.id === added.id && s.source === "own"),
  );
  await assert.rejects(skills.add(temp()), /no SKILL\.md/);
});

test("only skills the person added can be removed", async () => {
  const bundled = temp();
  write(bundled, "paint", paint);
  const own = temp();
  const skills = new Skills({ own, bundled });
  await skills.load();
  const made = await skills.create({
    name: "Mine",
    description: "my own work",
    instructions: "Do it well.",
  });
  await skills.remove(made.id);
  assert.ok(!skills.list([]).some((s) => s.id === made.id));
  assert.ok(!fs.existsSync(path.join(own, made.id)));
  await assert.rejects(skills.remove("paint"), /comes with Ishara/);
  await assert.rejects(skills.remove("../etc"), /couldn’t find/);
});

test("the list says where each skill came from and whether it is on", async () => {
  const bundled = temp();
  write(bundled, "paint", paint);
  const skills = new Skills({ own: temp(), bundled });
  await skills.load();
  assert.deepEqual(skills.list(["paint"]), [
    {
      id: "paint",
      name: "Paint",
      description:
        "Draw banners, posters and simple pictures in Microsoft Paint.",
      apps: ["mspaint", "paint"],
      source: "bundled",
      on: false,
    },
  ]);
});

test("a skill goes once per request, not with every look", async () => {
  const bundled = temp();
  write(bundled, "paint", paint);
  const skills = new Skills({ own: temp(), bundled });
  await skills.load();
  const sent = new Set();
  const app = { id: "mspaint.exe", name: "mspaint" };
  assert.match(skills.pick("banner", app, [], sent), /SKILL Paint/);
  assert.equal(skills.pick("banner", app, [], sent), "");
});

// A small zip, as Claude's “Upload skill” takes: a folder with SKILL.md.
function zip(entries) {
  const zlib = require("node:zlib");
  const locals = [];
  const central = [];
  let offset = 0;
  for (const [name, text] of entries) {
    const data = Buffer.from(text);
    const packed = zlib.deflateRawSync(data);
    const file = Buffer.from(name);
    const crc = zlib.crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(file.length, 26);
    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(20, 6);
    head.writeUInt16LE(8, 10);
    head.writeUInt32LE(crc, 16);
    head.writeUInt32LE(packed.length, 20);
    head.writeUInt32LE(data.length, 24);
    head.writeUInt16LE(file.length, 28);
    head.writeUInt32LE(offset, 42);
    locals.push(local, file, packed);
    central.push(head, file);
    offset += local.length + file.length + packed.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

test("a skill comes in as Claude takes it: a .zip with SKILL.md, or the .md itself", async () => {
  const own = temp();
  const skills = new Skills({ own, bundled: temp() });
  await skills.load();
  const where = temp();
  const packed = path.join(where, "paint-skill.zip");
  fs.writeFileSync(
    packed,
    zip([
      ["paint-skill/scripts/run.py", "import os"],
      ["paint-skill/SKILL.md", paint],
    ]),
  );
  const fromZip = await skills.add(packed);
  assert.equal(fromZip.name, "Paint");
  assert.deepEqual(fs.readdirSync(path.join(own, fromZip.id)), ["SKILL.md"]);
  const md = path.join(where, "notes.md");
  fs.writeFileSync(md, paint.replace("name: Paint", "name: Paint notes"));
  assert.equal((await skills.add(md)).name, "Paint notes");
  const empty = path.join(where, "empty.zip");
  fs.writeFileSync(empty, zip([["x/readme.txt", "hi"]]));
  await assert.rejects(skills.add(empty), /no SKILL\.md/);
  const junk = path.join(where, "junk.zip");
  fs.writeFileSync(junk, "not a zip");
  await assert.rejects(skills.add(junk), /no SKILL\.md/);
});
