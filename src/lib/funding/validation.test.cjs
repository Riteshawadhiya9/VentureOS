/* eslint-disable @typescript-eslint/no-require-imports -- Isolated Node test compiles the TypeScript validator. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const filename = path.join(__dirname, 'validation.ts');
const mod = new Module(filename, module);
mod.filename = filename;
mod.paths = module.paths;
mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { officialFundingUrl, fundingFields, fundingQuery } = mod.exports;

function form(values) { const data = new FormData(); for (const [key, value] of Object.entries(values)) data.set(key, value); return data; }
const valid = { title: 'Official startup grant', eligibility: 'Registered early stage founders may apply.', source_url: 'https://grants.example.org/apply', source_version: 'Official page checked 2026-12-13', deadline: '2027-01-15' };

test('official links require a valid HTTPS host without credentials or whitespace', () => {
  assert.equal(officialFundingUrl('https://grants.example.org/apply'), 'https://grants.example.org/apply');
  for (const url of ['http://grants.example.org', 'javascript:alert(1)', 'https://', 'https://localhost', 'https://user:pass@grants.example.org', 'https://grants.example.org:8443', 'https://grants.example.org/a b', 'https://-bad.example.org']) assert.throws(() => officialFundingUrl(url));
});

test('Admin fields enforce source reference, eligibility, and UTC deadline', () => {
  assert.equal(fundingFields(form(valid)).deadline, '2027-01-15T23:59:59.000Z');
  assert.equal(fundingFields(form({ ...valid, deadline: '' })).deadline, null);
  assert.throws(() => fundingFields(form({ ...valid, deadline: '2027-02-30' })));
  assert.throws(() => fundingFields(form({ ...valid, source_version: '' })));
  assert.throws(() => fundingFields(form({ ...valid, eligibility: 'too short' })));
});

test('search and pagination inputs are bounded and filter syntax is removed', () => {
  assert.deepEqual(fundingQuery({ q: ' grant,*. ', deadline: 'open', sort: 'title', page: '9999999' }), { q: 'grant', deadline: 'open', sort: 'title', page: 1000 });
  assert.deepEqual(fundingQuery({ deadline: 'invalid', sort: 'invalid', page: '-3' }), { q: '', deadline: 'all', sort: 'newest', page: 1 });
});
