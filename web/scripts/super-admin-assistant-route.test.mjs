import test from "node:test";
import assert from "node:assert/strict";
import {build} from "esbuild";
const bundle=await build({entryPoints:["src/app/api/admin/super-admin-assistant/route.ts"],bundle:true,platform:"node",format:"esm",write:false,plugins:[{name:"mock-db-and-connections",setup(b){
 b.onResolve({filter:/^@\/lib\/supabase\/server$/},()=>({path:"db",namespace:"mock"}));
 b.onResolve({filter:/^@\/lib\/platform-connections$/},()=>({path:"connections",namespace:"mock"}));
 b.onLoad({filter:/.*/,namespace:"mock"},args=>({loader:"js",contents:args.path==="db"?"export const hasSupabaseConfig=()=>true;export const createClient=async()=>globalThis.__superDb;":"export const platformConnections=async()=>globalThis.__superConnections;export const statusLabels={online:'ออนไลน์',unavailable:'ตรวจสอบไม่ได้'};"}));
}}]});
const {POST}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
test("same-origin Super Admin chat uses configured platform model, no Owner credit mutation",async()=>{
 let user={id:"id",email:"admin@example.test"},calls=0;
 process.env.SUPER_ADMIN_EMAIL="admin@example.test";process.env.OPENROUTER_API_KEY="fixture-only";
 globalThis.__superDb={auth:{getUser:async()=>({data:{user},error:null})},from:table=>{assert.equal(table,"platform_ai_model_settings");return {select:async()=>({data:[{profile:"super_admin_ai_admin",model_id:"provider/platform",backup_model_id:null,markup_multiplier:null,updated_at:"2026-12-23T04:00:00Z"},{profile:"owner_ai_admin",model_id:"provider/owner",markup_multiplier:10}],error:null})}}};
 const old=globalThis.fetch;globalThis.fetch=async(url,opts)=>{calls++;assert.equal(url,"https://openrouter.ai/api/v1/chat/completions");const body=JSON.parse(opts.body);assert.equal(body.model,"provider/platform");assert.equal(body.max_tokens,1500);assert.equal(body.messages.at(-1).content,"สวัสดี");return Response.json({model:"provider/platform",id:"gen",provider:"p",usage:{cost:0.001,prompt_tokens:100,completion_tokens:4},choices:[{message:{content:'{"reply":"สวัสดีค่ะ","modelProposal":null}'}}]});};
 const request=(message="สวัสดี",origin="http://localhost")=>new Request("http://localhost/api",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({message,history:[]})});
 try{
 assert.equal((await POST(request("สวัสดี","https://elsewhere.test"))).status,403);
 user={id:"other",email:"owner@example.test"};assert.equal((await POST(request())).status,403);assert.equal(calls,0);
 user={id:"id",email:"admin@example.test"};const response=await POST(request());assert.equal(response.status,200);const d=await response.json();assert.equal(d.reply,"สวัสดีค่ะ");assert.equal(d.costUsd,0.001);assert.equal(calls,1);
 globalThis.__superConnections={openRouterStatus:"online",thunderStatus:"unavailable",cloudflareUsage:{status:"online",items:[{label:"Requests",quantity:3,unit:"requests",costUsd:null}],note:"monthly"},supabaseUsage:{status:"unavailable",items:[],note:"unavailable"}};
 const check=await (await POST(request("ตรวจสถานะการเชื่อมต่อ"))).json();assert.match(check.reply,/Requests: 3 requests/);assert.equal(check.costUsd,null);assert.equal(calls,1);
 }finally{globalThis.fetch=old;delete process.env.SUPER_ADMIN_EMAIL;delete process.env.OPENROUTER_API_KEY;}
});
