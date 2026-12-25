import assert from "node:assert/strict";
import test from "node:test";
import {build} from "esbuild";

const owner="12345678-1234-4123-8123-123456789012";
const asset="12345678-1234-4123-8123-123456789013";
const mock={};
globalThis.__quotaMock=mock;
process.env.SUPER_ADMIN_EMAIL="owner@example.test";
process.env.SYNAPSE_LINE_TEST_OWNER_ID=owner;
const plugin={name:"quota-route-mocks",setup(b){
 b.onResolve({filter:/^@\/lib\/(ai\/test-server|supabase\/server|catalog\/public-test)$/},args=>({path:args.path,namespace:"mock"}));
 b.onLoad({filter:/.*/,namespace:"mock"},args=>({contents:args.path.endsWith("test-server")?
  "export const testServer=()=>globalThis.__quotaMock.db;":args.path.endsWith("supabase/server")?
  "export const hasSupabaseConfig=()=>true; export const createClient=async()=>globalThis.__quotaMock.client;":
  "export const publishedTestCatalog=async()=>globalThis.__quotaMock.publicCatalog; export const allowedPublicImage=()=>true;",loader:"js"}));
}};
async function module(path){
 const built=await build({entryPoints:[path],bundle:true,write:false,platform:"node",format:"esm",plugins:[plugin],logLevel:"silent"});
 return import("data:text/javascript;base64,"+Buffer.from(built.outputFiles[0].text).toString("base64"));
}
const [quota,image,profile,summary,publicImage]=await Promise.all([
 module("src/lib/owner-storage.ts"),module("src/app/api/admin/business-catalog-image/route.ts"),
 module("src/app/api/admin/business-sandbox/route.ts"),module("src/app/api/admin/owner-storage/route.ts"),
 module("src/lib/catalog/public-image.ts"),
]);
const makeWebp=()=>{
 const bytes=Buffer.alloc(30);bytes.write("RIFF");bytes.write("WEBP",8);bytes.write("VP8X",12);
 return new File([bytes],"one.webp",{type:"image/webp"});
};
function request(path,method="POST",extra={},legacy=true){
 const form=new FormData();
 for(const name of ["small","display"])form.set(name,makeWebp());
 if(legacy)form.set("original",makeWebp());else form.set("originalMime","image/webp");
 form.set("width","1");form.set("height","1");
 for(const [k,v] of Object.entries(extra))form.set(k,v);
 return new Request("http://localhost"+path,{method,body:form});
}
function setup({reserve=true,errorAt=0,writeFail=false,wrongOwner=false,summaryError=false,committedButFailed=false}={}){
 const calls={uploads:[],removes:[],reserve:[],release:[],reads:[]};
 const storage={from:bucket=>({
  upload:async(path,file)=>{calls.uploads.push({bucket,path,size:file.size});return {error:errorAt===calls.uploads.length?{}:null}},
  remove:async(paths)=>{calls.removes.push({bucket,paths});return {error:null}},
  download:async(path)=>{calls.reads.push({bucket,path});return {data:makeWebp(),error:null}}
 })};
 mock.db={
  rpc:(name,args)=>name==="owner_storage_summary"?{single:async()=>({data:summaryError?null:{used_bytes:10_000_000,limit_bytes:50_000_000,held_bytes:5_000_000},error:summaryError?{}:null})}:
    (calls.reserve.push(args),Promise.resolve({data:reserve,error:null})),
  storage,from:()=>({delete:()=>({eq:(_,id)=>({eq:(_,rid)=>{calls.release.push([id,rid]);return Promise.resolve({error:null})}})})})
 };
 let committedRow=null;
 const builder={select:()=>builder,eq:()=>builder,maybeSingle:async()=>({data:committedRow,error:null}),insert:(row)=>({select:()=>({maybeSingle:async()=>{
  if(committedButFailed){committedRow=row;throw Error("network after commit");}
  return writeFail?{error:{},data:null}:{error:null,data:{updated_at:"now"}};
 }})})};
 mock.client={auth:{getUser:async()=>({data:{user:{id:wrongOwner?"other":owner,email:"owner@example.test"}},error:null})},storage,from:()=>builder};
 mock.publicCatalog={owner,template:"make-to-order",db:mock.db,catalog:{}};
 return calls;
}
test("remaining quota uses decimal 50 MB, floors display, counts reservations and clamps",()=>{
 assert.equal(quota.defaultFileQuota,50_000_000);
 assert.equal(quota.remainingPercent(10_000_000,50_000_000,5_000_000),70);
 assert.equal(quota.remainingPercent(1,50_000_000),99);
 assert.equal(quota.remainingPercent(51_000_000,50_000_000),0);
 assert.equal(quota.remainingPercent(0,0),0);
});
test("catalog image route denies over-quota before any Storage write",async()=>{
 const c=setup({reserve:false});
 const r=await image.POST(request("/api/admin/business-catalog-image"));
 assert.equal(r.status,409);assert.equal(c.reserve[0].p_bytes,60);
 assert.equal(c.uploads.length,0);
});
test("catalog image route reserves only two prepared variants and releases after success",async()=>{
 const c=setup();
 const r=await image.POST(request("/api/admin/business-catalog-image"));
 assert.equal(r.status,200);assert.equal(c.uploads.length,2);
 assert.equal(c.reserve[0].p_bytes,60);
 assert.deepEqual(c.release,[[owner,c.reserve[0].p_request]]);
 assert(c.uploads.every(u=>u.path.startsWith(owner+"/make-to-order/")));
});
test("partial catalog upload cleans up attempted objects and releases quota",async()=>{
 const c=setup({errorAt:2});const r=await image.POST(request("/api/admin/business-catalog-image"));
 assert.equal(r.status,500);assert.equal(c.removes[0].paths.length,2);assert.equal(c.release.length,1);
});
test("wrong owner cannot reserve quota or upload",async()=>{
 const c=setup({wrongOwner:true});const r=await image.POST(request("/api/admin/business-catalog-image"));
 assert.equal(r.status,403);assert.equal(c.reserve.length,0);assert.equal(c.uploads.length,0);
});
test("logo upload failure and failed profile write both clean up attempted objects",async()=>{
 const values={values:JSON.stringify({name:"Quota test"})};
 for(const opts of [{errorAt:2},{writeFail:true}]){
  const c=setup(opts);const r=await profile.PUT(request("/api/admin/business-sandbox","PUT",values));
  assert.equal(r.status,500);assert.equal(c.reserve.length,1);
  assert.equal(c.removes[0].paths.length,opts.errorAt??2);assert.equal(c.release.length,1);
 }
});
test("Owner meter API sends only integer percentage and fails closed",async()=>{
 setup();const r=await summary.GET();assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{remaining:70});assert.equal(r.headers.get("Cache-Control"),"private, no-store");
 setup({wrongOwner:true});assert.equal((await summary.GET()).status,403);
 setup({summaryError:true});assert.equal((await summary.GET()).status,503);
});
test("public catalog image reader remains independent and reads matching published variant",async()=>{
 const c=setup();
 const r=await publicImage.servePublishedImage(new Request("http://localhost/image?id="+asset+"&format=webp"));
 assert.equal(r.status,200);assert.equal(r.headers.get("Content-Type"),"image/webp");
 assert.equal(c.reads[0].path,owner+"/make-to-order/"+asset+"/display.webp");
 assert.equal(c.reserve.length,0);
});

test("LINE JPEG variant is included in reservation without requiring Push",async()=>{
 const c=setup();
 const line=new File([new Uint8Array([255,216,255,192,0,7,8,0,1,0,1])],"line.jpg",{type:"image/jpeg"});
 const r=await image.POST(request("/api/admin/business-catalog-image","POST",{line}));
 assert.equal(r.status,200);assert.equal(c.reserve[0].p_bytes,71);assert.equal(c.uploads.length,3);
 assert(c.uploads[2].path.endsWith("/line.jpg"));
});
test("logo profile transport failure preserves a successfully committed referenced object",async()=>{
 const c=setup({committedButFailed:true});
 const r=await profile.PUT(request("/api/admin/business-sandbox","PUT",{values:JSON.stringify({name:"Quota test"})}));
 assert.equal(r.status,500);assert.equal(c.uploads.length,2);assert.equal(c.removes.length,0);
});
test("text-only business profile save is not subject to file quota",async()=>{
 const c=setup({reserve:false});
 const r=await profile.PUT(new Request("http://localhost/api/admin/business-sandbox",{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({name:"No file"})}));
 assert.equal(r.status,200);assert.equal(c.reserve.length,0);assert.equal(c.uploads.length,0);
});


test("prepared-only catalog and logo upload sends and stores no source file; old clients still work",async()=>{
 for(const legacy of [false,true]){const c=setup();const r=await image.POST(request("/api/admin/business-catalog-image","POST",{},legacy));assert.equal(r.status,200);assert.equal(c.reserve[0].p_bytes,60);assert.deepEqual(c.uploads.map(u=>u.path.split("/").at(-1)),["small.webp","display.webp"]);}
 const c=setup();const r=await profile.PUT(request("/api/admin/business-sandbox","PUT",{values:JSON.stringify({name:"Prepared only"})},false));assert.equal(r.status,200);assert.deepEqual(c.uploads.map(u=>u.path.split("/").at(-1)),["small.webp","display.webp"]);assert.equal(c.reserve[0].p_bytes,60);
});
test("invalid prepared source metadata or invalid legacy source is rejected before reserve",async()=>{for(const [extra,legacy] of [[{originalMime:"text/html"},false],[{original:new File(["bad"],"bad.webp",{type:"image/webp"})},true]]){const c=setup();const r=await image.POST(request("/api/admin/business-catalog-image","POST",extra,legacy));assert.equal(r.status,400);assert.equal(c.reserve.length,0);assert.equal(c.uploads.length,0);}});
