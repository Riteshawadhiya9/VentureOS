import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import * as crypto from "node:crypto";
import ts from "typescript";

function load(file, dependencies = {}, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: name => {
    if (!(name in dependencies)) throw new Error("Unexpected dependency");
    return dependencies[name];
  }, URL, File, FormData, Uint8Array, AbortSignal, crypto, ...globals });
  return exports;
}
const photo = load("../../lib/profile/photo.ts");
const validation = load("../../lib/profile/validation.ts");
const png = Uint8Array.from([137,80,78,71,13,10,26,10]);

function setup(picture, fetcher, uncertain = false) {
  const uploads = [], updates = [], removals = [];
  let reads = 0;
  const user = { id:"19000000-0000-4000-8000-000000000001",
    identities:[{provider:"google",identity_data:{picture}}] };
  const client = {
    auth:{getUser:async()=>({data:{user}})},
    storage:{from:()=>({remove:async paths=>{removals.push(...paths);return {data:paths};}})},
    from:()=>({
      select:()=>({eq:()=>({single:async()=>++reads>2 && uncertain ? {data:null,error:{}} : {data:{onboarding_status:"complete",avatar_path:null}}})}),
      update:patch=>{updates.push(patch);const query={eq:()=>query,is:()=>query,select:async()=>uncertain?{data:null,error:{}}:{data:[{user_id:user.id}],error:null}};return query;},
    }),
  };
  const actions = load("./actions.ts", {
    "@/lib/auth/upload-quota":{uploadReserved:async(...args)=>uploads.push(args),checkPasswordQuota:async()=>{}},
    "@/lib/profile/persist":{}, "@/lib/profile/photo":photo, "@/lib/profile/validation":validation,
    "@supabase/supabase-js":{}, "next/cache":{revalidatePath(){}},
    "@/lib/supabase/server":{createSupabaseServerClient:async()=>client},
  }, { fetch:fetcher });
  return { actions, uploads, updates, removals };
}
test("Google import validates and stores the image through the managed upload flow", async () => {
  let request;
  const { actions, uploads, updates } = setup("https://lh3.googleusercontent.com/a/photo", async (url, options) => {
    request={url,options}; return new Response(png,{headers:{"content-type":"image/png"}});
  });
  const result = await actions.useGoogleAvatar();
  assert.equal(result.ok,true);
  assert.equal(request.options.redirect,"error");
  assert.equal(uploads.length,1);
  assert.equal(uploads[0][3],"avatars");
  assert.match(updates[0].avatar_path,/^19000000-0000-4000-8000-000000000001\/[0-9a-f-]+\.png$/);
});
test("Google import rejects unsafe URLs and oversized or invalid responses", async () => {
  let requested = false;
  const unsafe = setup("https://example.invalid/photo", async()=>{requested=true;});
  assert.equal((await unsafe.actions.useGoogleAvatar()).ok,false);
  assert.equal(requested,false);
  for (const body of [new Uint8Array(1024*1024+1), new TextEncoder().encode("<svg/>")]) {
    const state = setup("https://lh3.googleusercontent.com/a/photo", async()=>new Response(body,{headers:{"content-type":"image/png"}}));
    assert.equal((await state.actions.useGoogleAvatar()).ok,false);
    assert.equal(state.uploads.length,0);
  }
});

test("An uncertain profile update never deletes a possibly referenced photo", async () => {
  const state = setup("https://lh3.googleusercontent.com/a/photo", async()=>new Response(png,{headers:{"content-type":"image/png"}}), true);
  assert.equal((await state.actions.useGoogleAvatar()).ok,false);
  assert.equal(state.uploads.length,1);
  assert.equal(state.removals.length,0);
});
