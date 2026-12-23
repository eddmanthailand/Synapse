import assert from "node:assert/strict";
import test from "node:test";
import {build} from "esbuild";
const out=await build({entryPoints:["src/lib/ai/image-model-catalog.ts"],bundle:true,platform:"node",format:"esm",write:false});
const {parseImageModels,parseImageEndpoints,isModelSlug,isImageProfile}=await import("data:text/javascript;base64,"+Buffer.from(out.outputFiles[0].text).toString("base64"));
test("only image profile keys select distinct catalog",()=>{
 for(const key of ["owner_image_generation","super_admin_image_generation"])assert.equal(isImageProfile(key),true);
 for(const key of ["owner_ai_admin","super_admin_ai_admin","unknown"])assert.equal(isImageProfile(key),false);
});
test("listing parses capabilities without treating chat models or bogus paths as image model IDs",()=>{
 const raw={data:[{id:"provider/image-model",name:"Image Model",supported_parameters:{resolution:{type:"enum",values:["1K","2K"]},n:{type:"range",min:1,max:4}}},{id:"https://evil.invalid/model"},{id:"../image"}]};
 assert.deepEqual(parseImageModels(raw),[{id:"provider/image-model",name:"Image Model",capabilities:["resolution: 1K, 2K","n: 1–4"]}]);
 assert.equal(parseImageModels({}),null);assert.equal(isModelSlug("provider/.."),false);
});
test("endpoint prices retain USD units and qualifiers, without a fabricated per-image estimate",()=>{
 const response={id:"provider/image-model",endpoints:[{provider_name:"Provider A",pricing:[{billable:"output_image",unit:"image",cost_usd:0.05},{billable:"output_image",unit:"megapixel",cost_usd:0.03,resolution:"2K"},{billable:"input_text",unit:"token",cost_usd:0.000001},{billable:"bad",unit:"image",cost_usd:-1}]}]};
 const p=parseImageEndpoints(response,"provider/image-model")[0].pricing;
 assert.deepEqual(p.map(x=>[x.billable,x.unit,x.costUsd]),[["output_image","image",0.05],["output_image","megapixel",0.03],["input_text","token",0.000001]]);
 assert.equal(p[1].qualifiers,'{"resolution":"2K"}');assert.equal(parseImageEndpoints(response,"wrong/model"),null);
});
const routeBundle=await build({entryPoints:["src/app/api/admin/ai-model/route.ts"],bundle:true,platform:"node",format:"esm",write:false,plugins:[{name:"fake-supabase",setup(b){b.onResolve({filter:/^@\/lib\/supabase\/server$/},()=>({path:"fake",namespace:"mock"}));b.onLoad({filter:/.*/,namespace:"mock"},()=>({contents:"export const hasSupabaseConfig=()=>true;export const createClient=async()=>globalThis.__modelDb;",loader:"js"}))}}]});
const route=await import("data:text/javascript;base64,"+Buffer.from(routeBundle.outputFiles[0].text).toString("base64"));
test("route discovers both catalogs and prevents selecting a chat model for image profile or reverse",async()=>{
 const oldFetch=globalThis.fetch;const written=[];let loggedIn=true;
 const user={id:"test",email:"admin@example.test"};process.env.SUPER_ADMIN_EMAIL=user.email;process.env.OPENROUTER_API_KEY="fixture-only";
 globalThis.__modelDb={auth:{getUser:async()=>({data:{user:loggedIn?user:null},error:null})},
 from:()=>({select:async()=>({data:[],error:null}),upsert:(row)=>{written.push(row);return {select:()=>({maybeSingle:async()=>({data:row,error:null})})}}})};
 globalThis.fetch=async url=>new Response(JSON.stringify(String(url).endsWith("/images/models")?{data:[{id:"provider/image",name:"Image"}]}:String(url).endsWith("/endpoints")?{id:"provider/image",endpoints:[{provider_name:"Provider",pricing:[{billable:"output_image",unit:"megapixel",cost_usd:0.05}]}]}:{data:[{id:"provider/chat",name:"Chat",architecture:{input_modalities:["text","image"]},supported_parameters:["tools"],pricing:{prompt:"0.000001",completion:"0.000002"}}]}));
 const put=(profile,modelId,markupMultiplier)=>route.PUT(new Request("http://localhost/api",{method:"PUT",headers:{"Content-Type":"application/json",Origin:"http://localhost"},body:JSON.stringify({profile,modelId,markupMultiplier})}));
 try{
 const r=await route.GET(new Request("http://localhost/api"));const catalog=await r.json();assert.equal(catalog.models[0].id,"provider/chat");assert.equal(catalog.imageModels[0].id,"provider/image");
 assert.equal((await put("owner_image_generation","provider/chat",5)).status,400);
 assert.equal((await put("owner_ai_admin","provider/image",10)).status,400);
 assert.equal((await put("owner_image_generation","provider/image",5)).status,200);
 assert.equal((await put("super_admin_image_generation","provider/image",7)).status,200);
 assert.deepEqual(written.map(x=>[x.profile,x.markup_multiplier]),[["owner_image_generation",5],["super_admin_image_generation",null]]);
 const pricing=await (await route.GET(new Request("http://localhost/api?imageModelId=provider%2Fimage"))).json();
 assert.equal(pricing.endpoints[0].pricing[0].unit,"megapixel");
 loggedIn=false;assert.equal((await route.GET(new Request("http://localhost/api"))).status,403);
 }finally{globalThis.fetch=oldFetch;delete process.env.OPENROUTER_API_KEY;delete process.env.SUPER_ADMIN_EMAIL;}
});
