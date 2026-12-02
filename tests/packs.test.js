import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const root = new URL("../packs/", import.meta.url).pathname;
const walk = (dir) =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const files = walk(root);

test("every JSON file parses", () => {
  for (const f of files.filter((f) => f.endsWith(".json"))) {
    assert.doesNotThrow(() => JSON.parse(readFileSync(f, "utf8")), f);
  }
});

test("manifests reference each other and have unique UUIDs", () => {
  const bp = JSON.parse(readFileSync(join(root, "BP/manifest.json"), "utf8"));
  const rp = JSON.parse(readFileSync(join(root, "RP/manifest.json"), "utf8"));
  const uuids = [bp.header, ...bp.modules, rp.header, ...rp.modules].map((m) => m.uuid);
  assert.equal(new Set(uuids).size, uuids.length);
  assert.ok(bp.dependencies.some((d) => d.uuid === rp.header.uuid));
  assert.ok(rp.dependencies.some((d) => d.uuid === bp.header.uuid));
  const script = bp.modules.find((m) => m.type === "script");
  assert.ok(files.includes(join(root, "BP", script.entry)));
});

test("item icons resolve to 16x16 PNGs", () => {
  const atlas = JSON.parse(readFileSync(join(root, "RP/textures/item_texture.json"), "utf8")).texture_data;
  for (const f of files.filter((f) => f.includes("/BP/items/"))) {
    const icon = JSON.parse(readFileSync(f, "utf8"))["minecraft:item"].components["minecraft:icon"].textures.default;
    assert.ok(atlas[icon], `${icon} missing from item_texture.json`);
    const png = readFileSync(join(root, "RP", atlas[icon].textures + ".png"));
    assert.equal(png.readUInt32BE(16), 16);
    assert.equal(png.readUInt32BE(20), 16);
  }
});

test("scripts are syntactically valid", () => {
  for (const f of files.filter((f) => f.endsWith(".js"))) execFileSync(process.execPath, ["--check", f]);
});
