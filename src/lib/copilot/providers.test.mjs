import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("./providers.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const sandbox = { exports: {} };
vm.runInNewContext(compiled, { ...sandbox, require: name => { if (name === "server-only") return {}; throw new Error(`Unexpected import ${name}`); }, process: { env: {} }, fetch, AbortSignal, Date, JSON, Map, Set, Array, Object, String, Math, Error }, { filename: "providers.ts" });
const providers = sandbox.exports;
const chunkId = "00000000-0000-4000-8000-000000000001";
const evidence = [{ chunkId, title: "Approved public source", content: "Applications close on 30 June.", pageNumber: 2, visibility: "public", externalProcessingApproved: false }];

test("free-provider order is fixed and OpenRouter requires a fixed :free model", () => {
  const configured = providers.providerOrder({ GEMINI_API_KEY: "secret", COPILOT_GEMINI_FREE_TIER_CONFIRMED: "true", GROQ_API_KEY: "secret", GROQ_FREE_MODEL_ID: "openai/gpt-oss-120b", COPILOT_GROQ_FREE_TIER_CONFIRMED: "true", OPENROUTER_API_KEY: "secret", OPENROUTER_FREE_MODEL_ID: "openrouter/free" });
  assert.deepEqual(Array.from(configured.map(item => item.name)), ["gemini", "groq"]);
  assert.equal(configured[0].model, "gemini-3.8-flash");
  assert.equal(providers.providerOrder({ OPENROUTER_API_KEY: "secret", COPILOT_OPENROUTER_FREE_TIER_CONFIRMED: "true", OPENROUTER_FREE_MODEL_ID: "google/gemma-4-31b-it:free" })[0].name, "openrouter");
});

test("external processing and user consent are both required before provider requests", async () => {
  let requests = 0;
  await assert.rejects(providers.generateGroundedAnswer("question", evidence, true, { env: {}, fetcher: async () => { requests++; throw new Error(); } }), /disclosed external AI processing/);
  assert.equal(requests, 0);
});

test("free router is explicitly allowed and arbitrary paid models are excluded", () => {
  const env = { GROQ_API_KEY: "test", GROQ_FREE_MODEL_ID: "paid-model", COPILOT_GROQ_FREE_TIER_CONFIRMED: "true", OPENROUTER_API_KEY: "test", COPILOT_OPENROUTER_FREE_TIER_CONFIRMED: "true" };
  assert.equal(providers.providerOrder({ ...env, OPENROUTER_FREE_MODEL_ID: "openrouter/auto" }).length, 0);
  assert.equal(providers.providerOrder({ ...env, OPENROUTER_FREE_MODEL_ID: "openrouter/free" })[0].name, "openrouter");
});

test("private evidence is excluded even when the private flag is enabled", async () => {
  const env = { GEMINI_API_KEY: "test", COPILOT_GEMINI_FREE_TIER_CONFIRMED: "true", COPILOT_EXTERNAL_PROCESSING_ENABLED: "true", COPILOT_PRIVATE_CONTEXT_ENABLED: "true" };
  let calls = 0;
  await assert.rejects(providers.generateGroundedAnswer("Q", [{ ...evidence[0], visibility: "private", externalProcessingApproved: true }], true, { env, fetcher: async () => { calls++; throw new Error(); } }), /No source/);
  assert.equal(calls, 0);
});

test("private evidence is excluded unless both server gate and source-owner approval are present", () => {
  const privateEvidence = [{ ...evidence[0], visibility: "private", externalProcessingApproved: false }];
  assert.equal(providers.validateExternalEvidence(privateEvidence, true), false);
  assert.equal(providers.validateExternalEvidence([{ ...privateEvidence[0], externalProcessingApproved: true }], true), true);
  assert.equal(providers.validateExternalEvidence([{ ...evidence[0], visibility: "private", externalProcessingApproved: true }], false), false);
});

test("query and document embeddings use the pinned model, task type and 768 dimensions", async () => {
  const requests = [];
  const env = { GEMINI_API_KEY: "test-only", COPILOT_GEMINI_FREE_TIER_CONFIRMED: "true", COPILOT_EXTERNAL_PROCESSING_ENABLED: "true" };
  const fetcher = async (url, init) => {
    requests.push({ url, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ embedding: { values: Array(768).fill(0.25) } }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const query = await providers.embedText("query", true, { env, fetcher }, "RETRIEVAL_QUERY");
  const document = await providers.embedText("document", true, { env, fetcher }, "RETRIEVAL_DOCUMENT");
  assert.equal(query.length, 768);
  assert.equal(document.length, 768);
  assert.deepEqual(requests.map(item => item.url), [
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent",
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent",
  ]);
  assert.deepEqual(requests.map(item => [item.body.taskType, item.body.outputDimensionality]), [["RETRIEVAL_QUERY", 768], ["RETRIEVAL_DOCUMENT", 768]]);
});

test("invalid, fabricated citation IDs are rejected", () => {
  assert.throws(() => providers.validateGroundedAnswer({ answer: "A", citations: ["00000000-0000-4000-8000-000000000099"] }, evidence), /invalid source reference/);
  assert.deepEqual(JSON.parse(JSON.stringify(providers.validateGroundedAnswer({ answer: "A", citations: [chunkId, chunkId] }, evidence))), { answer: "A", citations: [chunkId] });
});

test("uncited output is replaced with abstention and malformed citations fail closed", () => {
  const result = providers.validateGroundedAnswer({ answer: "An unsupported claim", citations: [] }, evidence);
  assert.match(result.answer, /not have enough reliable source evidence/);
  assert.throws(() => providers.validateGroundedAnswer({ answer: "A", citations: [null] }, evidence), /invalid source reference/);
});

test("fallback tries the next provider only after a transient response", async () => {
  const calls = [];
  const env = { GEMINI_API_KEY: "test", COPILOT_GEMINI_FREE_TIER_CONFIRMED: "true", GROQ_API_KEY: "test", GROQ_FREE_MODEL_ID: "openai/gpt-oss-120b", COPILOT_GROQ_FREE_TIER_CONFIRMED: "true", COPILOT_EXTERNAL_PROCESSING_ENABLED: "true" };
  const fetcher = async (url) => {
    calls.push(url);
    if (url.includes("generativelanguage")) return new Response("{}", { status: 429 });
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ answer: "June 30", citations: [chunkId] }) } }], usage: { prompt_tokens: 20, completion_tokens: 5 } }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const result = await providers.generateGroundedAnswer("When?", evidence, true, { env, fetcher, now: () => 1000000 });
  assert.equal(result.provider, "groq");
  assert.deepEqual(calls.map(url => new URL(url).hostname), ["generativelanguage.googleapis.com", "api.groq.com"]);
  assert.equal(result.inputTokens, 20);
});

test("non-transient provider failures do not fall through", async () => {
  const env = { GEMINI_API_KEY: "test", COPILOT_GEMINI_FREE_TIER_CONFIRMED: "true", GROQ_API_KEY: "test", GROQ_FREE_MODEL_ID: "openai/gpt-oss-120b", COPILOT_GROQ_FREE_TIER_CONFIRMED: "true", COPILOT_EXTERNAL_PROCESSING_ENABLED: "true" };
  let calls = 0;
  await assert.rejects(providers.generateGroundedAnswer("Q", evidence, true, { env, fetcher: async () => { calls++; return new Response("{}", { status: 401 }); }, now: () => 2000000 }), /rejected the request/);
  assert.equal(calls, 1);
});

test("all transient failures stop after one attempt per provider and honor cooldown", async () => {
  const env = {
    GEMINI_API_KEY: "test", COPILOT_GEMINI_FREE_TIER_CONFIRMED: "true",
    GROQ_API_KEY: "test", GROQ_FREE_MODEL_ID: "openai/gpt-oss-120b", COPILOT_GROQ_FREE_TIER_CONFIRMED: "true",
    OPENROUTER_API_KEY: "test", OPENROUTER_FREE_MODEL_ID: "openrouter/free", COPILOT_OPENROUTER_FREE_TIER_CONFIRMED: "true",
    COPILOT_EXTERNAL_PROCESSING_ENABLED: "true",
  };
  const calls = [];
  const options = { env, now: () => 9000000000, fetcher: async url => {
    calls.push(new URL(url).hostname);
    return new Response("{}", { status: calls.length === 2 ? 429 : 503, headers: { "retry-after": "60" } });
  } };
  await assert.rejects(providers.generateGroundedAnswer("Q", evidence, true, options), /rejected the request/);
  assert.deepEqual(calls, ["generativelanguage.googleapis.com", "api.groq.com", "openrouter.ai"]);
  await assert.rejects(providers.generateGroundedAnswer("Q", evidence, true, options), /cooling down/);
  assert.equal(calls.length, 3);
});

test("Gemini network timeout falls back to the configured free Groq model", async () => {
  const env = {
    GEMINI_API_KEY: "test", COPILOT_GEMINI_FREE_TIER_CONFIRMED: "true",
    GROQ_API_KEY: "test", GROQ_FREE_MODEL_ID: "openai/gpt-oss-120b", COPILOT_GROQ_FREE_TIER_CONFIRMED: "true",
    COPILOT_EXTERNAL_PROCESSING_ENABLED: "true",
  };
  const hosts = [];
  const fetcher = async url => {
    hosts.push(new URL(url).hostname);
    if (hosts.length === 1) throw new DOMException("Timed out", "TimeoutError");
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ answer: "June 30", citations: [chunkId] }) } }] }), { status: 200 });
  };
  const result = await providers.generateGroundedAnswer("When?", evidence, true, { env, fetcher, now: () => 10000000000 });
  assert.equal(result.provider, "groq");
  assert.deepEqual(hosts, ["generativelanguage.googleapis.com", "api.groq.com"]);
});

test("at least 30 labeled evaluation cases span answer, abstain and authorization", () => {
  const cases = JSON.parse(readFileSync(new URL("./evaluation-cases.json", import.meta.url), "utf8"));
  assert.ok(cases.length >= 30);
  for (const kind of ["answerable", "unanswerable", "unauthorized", "prompt_injection", "citation", "conflict", "revocation"]) assert.ok(cases.some(item => item.kind === kind), kind);
});
