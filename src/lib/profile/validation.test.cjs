/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test harness transpiles the TypeScript validator without changing project configuration. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const Module = require('node:module');
const path = require('node:path');
const filename = path.join(__dirname, 'validation.ts');
const mod = new Module(filename, module);
mod.filename = filename;
mod.paths = module.paths;
mod._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'), { compilerOptions:{ module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022 } }).outputText, filename);
const { textField,listField,numberField,avatarType } = mod.exports;
function form(key,value) { const f=new FormData();f.set(key,value);return f; }
test('required and length validation reject malformed fields',()=>{
  assert.throws(()=>textField(form('name','  '),'name',160,true));
  assert.throws(()=>textField(form('bio','a'.repeat(2001)),'bio',2000));
  assert.equal(textField(form('name','  Founder  '),'name',160,true),'Founder');
});
test('lists and numeric boundaries reject invalid persisted values',()=>{
  assert.deepEqual(listField(form('skills','React, React, SQL'),'skills'),['React','SQL']);
  assert.throws(()=>listField(form('skills',Array(21).fill('x').join(',')),'skills'));
  for(const v of ['-1','81','1.5','Infinity','1e2']) assert.throws(()=>numberField(form('years',v),'years',80,true));
  assert.equal(numberField(form('years','80'),'years',80,true),80);
  assert.equal(numberField(form('years',''),'years',80,true),null);
});
test('avatar rejects oversized, empty, spoofed and mismatched contents',async()=>{
  for (const f of [new File([],'a.png',{type:'image/png'}),new File(['<svg/>'],'a.png',{type:'image/png'}),new File([new Uint8Array(2097153)],'a.png',{type:'image/png'}),new File([new Uint8Array([255,216,255])],'a.png',{type:'image/png'})]) await assert.rejects(avatarType(f));
  assert.equal(await avatarType(new File([new Uint8Array([137,80,78,71,13,10,26,10])],'a.png',{type:'image/png'})),'png');
  assert.equal(await avatarType(new File([new Uint8Array([255,216,255])],'a.jpg',{type:'image/jpeg'})),'jpeg');
  assert.equal(await avatarType(new File(['RIFF1234WEBP'],'a.webp',{type:'image/webp'})),'webp');
});

