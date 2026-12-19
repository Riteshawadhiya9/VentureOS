import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(file) {
  const code = ts.transpileModule(fs.readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, URL, Uint8Array, FormData });
  return exports;
}
const { googleAvatarUrl, ownedAvatarPath, photoInitials } = load("./photo.ts");
const { avatarType } = load("./validation.ts");
const owner = "19000000-0000-4000-8000-000000000001";

test("photo paths are confined to the owner folder", () => {
  assert.equal(ownedAvatarPath(owner, `${owner}/photo.png`), `${owner}/photo.png`);
  for (const path of ["../photo.png", `${owner}/../other.png`, `${owner}/x.svg`, "https://example.com/x.png"])
    assert.equal(ownedAvatarPath(owner, path), null);
});
test("Google import accepts only the exact HTTPS image host", () => {
  assert.equal(googleAvatarUrl("https://lh3.googleusercontent.com/a/photo"), "https://lh3.googleusercontent.com/a/photo");
  for (const url of ["http://lh3.googleusercontent.com/a", "https://lh3.googleusercontent.com.evil.test/a", "https://user@lh3.googleusercontent.com/a", "https://127.0.0.1/a", null])
    assert.equal(googleAvatarUrl(url), null);
});
test("initials handle empty names and multiple words", () => {
  assert.equal(photoInitials("  Ada Lovelace Byron "), "AL");
  assert.equal(photoInitials(""), "U");
});
test("server validation checks image signatures, MIME and size", async () => {
  const png = Uint8Array.from([137,80,78,71,13,10,26,10]);
  assert.equal(await avatarType(new File([png], "photo.png", { type: "image/png" })), "png");
  await assert.rejects(avatarType(new File([png], "photo.jpg", { type: "image/jpeg" })));
  await assert.rejects(avatarType(new File(["<svg/>"], "photo.png", { type: "image/png" })));
  assert.equal(await avatarType(new File([png, new Uint8Array(1024 * 1024 - png.length)], "limit.png", { type: "image/png" })), "png");
  await assert.rejects(avatarType(new File([png, new Uint8Array(1024 * 1024 + 1 - png.length)], "large.png", { type: "image/png" })));
});
