import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("./pdf.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const sandbox = { exports: {} };
vm.runInNewContext(compiled, { ...sandbox, require: name => { if (name === "server-only") return {}; throw new Error(`Unexpected import ${name}`); }, Uint8Array, String, Error, Math, URL, AbortSignal, fetch }, { filename: "pdf.ts" });
const pdf = sandbox.exports;

test("PDF validation checks signature and byte bounds", () => {
  assert.throws(() => pdf.validatePdfBytes(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])), /not a valid PDF/);
  assert.doesNotThrow(() => pdf.validatePdfBytes(new TextEncoder().encode("%PDF-1.7\n")));
});

test("PDF text chunks preserve page numbers and bounded overlapping offsets", () => {
  const source = Array.from({ length: 900 }, (_, index) => `word${index}`).join(" ");
  const chunks = pdf.chunkPdfPages([{ pageNumber: 3, text: source }, { pageNumber: 4, text: "A separate page." }]);
  assert.ok(chunks.length > 1);
  assert.equal(chunks[0].pageNumber, 3);
  assert.equal(chunks.at(-1).pageNumber, 4);
  assert.ok(chunks.every(item => item.content.length <= 3200 && item.endOffset >= item.startOffset));
});

test("empty pages are skipped and excessive chunk sets fail closed", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(pdf.chunkPdfPages([{ pageNumber: 1, text: "  " }]))), []);
  const huge = "x".repeat(1_000_001);
  assert.throws(() => pdf.chunkPdfPages([{ pageNumber: 1, text: huge }]), /exceeds the allowed limit/);
});

test("PDF source URLs require an exact HTTPS host and reject redirects", async () => {
  await assert.rejects(pdf.fetchApprovedPdf("http://example.org/a.pdf", ["example.org"]), /not approved/);
  await assert.rejects(pdf.fetchApprovedPdf("https://127.0.0.1/a.pdf", ["example.org"]), /not approved/);
  await assert.rejects(pdf.fetchApprovedPdf("https://example.org/a.pdf", ["example.org"], async () => new Response("", { status: 302, headers: { Location: "https://internal/" } })), /Redirecting/);
});
