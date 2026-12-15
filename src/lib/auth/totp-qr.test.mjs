import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("./totp-qr.ts", import.meta.url), "utf8");
const context = { exports: {}, require: createRequire(import.meta.url), URL, encodeURIComponent };
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, context);
const { totpQrImage, totpSetupKey } = context.exports;
const key = "A".repeat(32); // Synthetic test data only.
const uri = `otpauth://totp/VentureOS:test?secret=${key}&issuer=VentureOS`;

test("generates a local black-on-white QR with a module-aligned quiet zone", () => {
  const image = totpQrImage(uri, key);
  assert.ok(image?.startsWith("data:image/svg+xml;charset=utf-8,"));
  const svg = decodeURIComponent(image.split(",")[1]);
  assert.match(svg, /viewBox="0 0 \d+ \d+"/);
  assert.match(svg, /fill="#fff"/);
  assert.match(svg, /fill="#000"/);
  assert.ok(!svg.includes(key));
  assert.doesNotMatch(svg, /otpauth:/);
});

test("rejects invalid keys, non-TOTP URIs and mismatched secrets", () => {
  assert.equal(totpSetupKey("short"), null);
  assert.equal(totpQrImage("https://example.org", key), null);
  assert.equal(totpQrImage(uri, "AAAAAAAAAAAAAAAA"), null);
  assert.equal(totpQrImage(`${uri}&secret=${key}`, key), null);
});
