import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("./format.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {}, Date };
vm.runInNewContext(compiled, context);
const { parseNotificationCursor, notificationPresentation } = context.exports;
const id = "00000000-0000-4000-8000-000000000001";

test("accepts precise timestamp and UUID cursors", () => {
  assert.equal(parseNotificationCursor("2026-12-15T12:34:56.123456+00:00|" + id).id, id);
});
test("rejects malformed and query-injection cursors", () => {
  for (const cursor of ["", "2026-12-15T12:34:56Z|bad", "2026-12-15T12:34:56Z|" + id + "|extra", "2026-12-15T12:34:56Z),id.gt.1|" + id]) {
    assert.equal(parseNotificationCursor(cursor), null);
  }
});
test("notification links use fixed routes and validated identifiers", () => {
  assert.equal(notificationPresentation("message_received", id).href, "/messages?conversation=" + id);
  assert.equal(notificationPresentation("message_received", "//evil.example").href, "/messages");
  assert.equal(notificationPresentation("https://evil.example", id).href, "/notifications");
  assert.equal(notificationPresentation("application_shortlisted", id).href, "/applications");
});
