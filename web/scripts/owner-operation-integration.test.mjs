import assert from "node:assert/strict";
import test from "node:test";
import {build} from "esbuild";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createRequire} from "node:module";
const dir=mkdtempSync(join(tmpdir(),"synapse-operation-integrate-"));
const fake=`
const owner="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222",customer="33333333-3333-4333-8333-333333333333",web="44444444-4444-4444-8444-444444444444",line="U"+"a".repeat(32),dest="U"+"b".repeat(32);
export const ids={owner,other,customer,web,line,dest};
export const rows={
 line_test_catalog_publication:[{owner_id:owner,enabled:false,updated_at:"v0"},{owner_id:other,enabled:true,updated_at:"v0"}],
 web_chat_customers:[{owner_id:owner,id:web,display_name:"ลูกค้า A",waiting:false},{owner_id:other,id:"55555555-5555-4555-8555-555555555555",display_name:"ลูกค้าอื่น",waiting:false}],
 web_chat_sender_settings:[{owner_id:owner,display_name:"เจ้าของร้าน",updated_at:"v0"}],
 line_test_inbox:[{owner_id:owner,destination:dest,line_user_id:line,line_message_id:"m1"}],
 line_test_ai_control:[{owner_id:owner,destination:dest,line_user_id:line,enabled:false,waiting:false,human_until:null,updated_at:"v0"}],
 ai_credit_test_rules:[{feature:"chat_reply",enabled:true}],
 synapse_test_customers:[{owner_id:owner,id:customer,display_name:"ลูกค้า CRM"}],
 synapse_test_customer_identities:[],
 synapse_test_owner_staff:[
 {owner_id:owner,id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",team_name:"Cut A",person_name:"Same Person",work_type:"cutting",enabled:true,created_at:"2026-12-24T00:00:00Z",updated_at:"2026-12-24T00:00:00Z"},
 {owner_id:owner,id:"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",team_name:"Cut B",person_name:"Same Person",work_type:"cutting",enabled:true,created_at:"2026-12-24T00:00:00Z",updated_at:"2026-12-24T00:00:00Z"},
 {owner_id:other,id:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",team_name:"Other",person_name:"Other",work_type:"sewing",enabled:true,created_at:"2026-12-24T00:00:00Z",updated_at:"2026-12-24T00:00:00Z"}],
};
const clones=x=>structuredClone(x);
const result=(data,error=null)=>({data,error});
class Query{
 constructor(name){this.name=name;this.pred=[];this.op="read";this.lim=Infinity;this.payload=null;}
 select(){return this;}eq(k,v){this.pred.push(x=>x[k]===v);return this;}limit(n){this.lim=n;return this;}order(){return this;}
 insert(p){this.op="insert";this.payload=p;return this;}update(p){this.op="update";this.payload=p;return this;}upsert(p){this.op="upsert";this.payload=p;return this;}
 do(){let table=rows[this.name];if(!table)throw Error(this.name);if(this.op==="insert"){if(table.some(r=>r.owner_id===this.payload.owner_id&&(this.payload.id?r.id===this.payload.id:true)))return result(null,{message:"duplicate"});if(this.name==="synapse_test_owner_staff"){this.payload.created_at="2026-12-24T00:00:00Z";this.payload.updated_at="2026-12-24T00:00:00Z";}table.push(clones(this.payload));return result([clones(this.payload)]);}
 const selected=table.filter(r=>this.pred.every(p=>p(r))).slice(0,this.lim);if(this.op==="update"){selected.forEach(r=>Object.assign(r,this.payload));}return result(clones(selected));}
 then(fn,rej){return Promise.resolve().then(()=>this.do()).then(fn,rej);}async maybeSingle(){const r=this.do();return result(r.data?.[0]??null,r.error);}async single(){return this.maybeSingle();}
}
export const db={from:name=>new Query(name),auth:{getUser:async()=>({data:{user:{id:owner,email:"boss@example.invalid"}},error:null})},rpc(name,args){if(name==="get_ai_credit_test_summary")return {single:async()=>result({balance_microthb:100,held_microthb:0,review_count:0})};if(name==="crm_link_customer_identity"){if(rows.synapse_test_customer_identities.some(x=>x.owner_id===args.p_owner&&x.channel===args.p_channel&&x.identity_key===args.p_key))return Promise.resolve(result(null,{message:"duplicate"}));rows.synapse_test_customer_identities.push({owner_id:args.p_owner,customer_id:args.p_customer,channel:args.p_channel,identity_key:args.p_key});return Promise.resolve(result(true));}throw Error(name)}};
export const testServer=()=>db;export const catalogServer=()=>db;export const getTestOwner=async()=>({db,owner});export const createClient=async()=>db;export const hasSupabaseConfig=()=>true;export const resolveTestDestination=async()=>dest;export const testCatalogUrl="https://example.invalid/catalog";export const webChatOrigin="https://local.invalid";
export class NextRequest extends Request{get nextUrl(){return new URL(this.url)}};export class NextResponse extends Response{static json(data,init){return Response.json(data,init);}};
`;
try{
 const outfile=join(dir,"integration.cjs");
 await build({stdin:{contents:'export {prepareOwnerOperation,executeOwnerOperation,staffOperationEvidence} from "@/lib/owner-operation-server"; export {db,rows,ids} from "test-fake";',resolveDir:process.cwd(),loader:"ts"},bundle:true,platform:"node",format:"cjs",outfile,logLevel:"error",plugins:[{name:"in-memory-test-only",setup(b){const replacements=new Set(["@/lib/ai/test-server","@/lib/line/test-owner","@/lib/catalog/public-test","@/lib/supabase/server","@/lib/line/test-account","@/lib/web-chat/session","@/lib/ai/test-reply","next/server","test-fake"]);b.onResolve({filter:/.*/},a=>replacements.has(a.path)?{path:"state",namespace:"fake"}:undefined);b.onLoad({filter:/.*/,namespace:"fake"},()=>({contents:fake,loader:"js"}));}}]});
 const {prepareOwnerOperation,executeOwnerOperation,staffOperationEvidence,db,rows,ids}=createRequire(import.meta.url)(outfile);
 process.env.SUPER_ADMIN_EMAIL="boss@example.invalid";process.env.SYNAPSE_LINE_TEST_OWNER_ID=ids.owner;
 const ctx={db,owner:ids.owner},request=()=>new Request("https://local.invalid/api/admin/owner-assistant-action",{headers:{origin:"https://local.invalid"}});
 test("real publication handler: before confirmation unchanged, confirmed, stale/replay rejected",async()=>{
  const op={operation:"catalog_publication",enabled:true};const p=await prepareOwnerOperation(ctx,op);
  assert.equal(rows.line_test_catalog_publication[0].enabled,false);
  const result=await executeOwnerOperation(ctx,request(),p.action,p.version);assert.equal(result.status,200);assert.equal(rows.line_test_catalog_publication[0].enabled,true);assert.equal(rows.line_test_catalog_publication[1].enabled,true);
  const replay=await executeOwnerOperation(ctx,request(),p.action,p.version);assert.equal(replay.status,409);
 });
 test("real Web Chat handlers: scope, stale before confirmation and saved sender name",async()=>{
  const p=await prepareOwnerOperation(ctx,{operation:"web_waiting",customerId:ids.web,waiting:true});assert.equal(rows.web_chat_customers[0].waiting,false);
  assert.equal((await executeOwnerOperation(ctx,request(),p.action,p.version)).status,200);assert.equal(rows.web_chat_customers[0].waiting,true);assert.equal(rows.web_chat_customers[1].waiting,false);
  await assert.rejects(()=>prepareOwnerOperation(ctx,{operation:"web_waiting",customerId:rows.web_chat_customers[1].id,waiting:true}));
  const sender=await prepareOwnerOperation(ctx,{operation:"web_sender",displayName:"สมชาย"});rows.web_chat_sender_settings[0].updated_at="different";
  assert.equal((await executeOwnerOperation(ctx,request(),sender.action,sender.version)).status,409);assert.equal(rows.web_chat_sender_settings[0].display_name,"เจ้าของร้าน");
  const q=await prepareOwnerOperation(ctx,{operation:"web_sender",displayName:"สมชาย"});assert.equal((await executeOwnerOperation(ctx,request(),q.action,q.version)).status,200);assert.equal(rows.web_chat_sender_settings[0].display_name,"สมชาย");
 });
 test("real LINE control and customer identity handlers: enabled credit gate and no reassignment",async()=>{
  const p=await prepareOwnerOperation(ctx,{operation:"line_control",userId:ids.line,enabled:true});assert.equal(rows.line_test_ai_control[0].enabled,false);
  assert.equal((await executeOwnerOperation(ctx,request(),p.action,p.version)).status,200);assert.equal(rows.line_test_ai_control[0].enabled,true);
  const q=await prepareOwnerOperation(ctx,{operation:"crm_link",customerId:ids.customer,channel:"web",identityKey:ids.web});
  assert.equal(rows.synapse_test_customer_identities.length,0);assert.equal((await executeOwnerOperation(ctx,request(),q.action,q.version)).status,200);
  assert.equal(rows.synapse_test_customer_identities[0].customer_id,ids.customer);
  await assert.rejects(()=>prepareOwnerOperation(ctx,{operation:"crm_link",customerId:ids.customer,channel:"web",identityKey:ids.web}));
 });
 test("staff operation uses real manual handler, server id, CAS, owner scope, no extra rights",async()=>{
  const fields={team_name:"QA Pack",person_name:"QA Person",work_type:"packing",enabled:true};
  const p=await prepareOwnerOperation(ctx,{operation:"staff_create",fields});
  assert.equal(rows.synapse_test_owner_staff.length,3);assert.match(p.action.patch.id,/^[a-f0-9-]{36}$/);
  assert.equal(p.changes.length,4);
  assert.equal((await executeOwnerOperation(ctx,request(),p.action,p.version)).status,200);
  const row=rows.synapse_test_owner_staff.find(r=>r.id===p.action.patch.id);assert.equal(row.owner_id,ids.owner);assert.equal(row.team_name,fields.team_name);
  assert.equal((await executeOwnerOperation(ctx,request(),p.action,p.version)).status,409);
  await assert.rejects(()=>prepareOwnerOperation(ctx,{operation:"staff_create",fields}));
  await assert.rejects(()=>prepareOwnerOperation(ctx,{operation:"staff_create",fields:{...fields,role:"admin"}}));
  await assert.rejects(()=>prepareOwnerOperation(ctx,{operation:"staff_edit",id:rows.synapse_test_owner_staff[2].id,patch:{enabled:false}}));
  const e=await prepareOwnerOperation(ctx,{operation:"staff_edit",id:row.id,patch:{enabled:false}});
  assert.equal(row.enabled,true);row.updated_at="2026-12-24T02:00:00Z";
  assert.equal((await executeOwnerOperation(ctx,request(),e.action,e.version)).status,409);assert.equal(row.enabled,true);
  const q=await prepareOwnerOperation(ctx,{operation:"staff_edit",id:row.id,patch:{enabled:false}});
  assert.equal((await executeOwnerOperation(ctx,request(),q.action,q.version)).status,200);assert.equal(row.enabled,false);assert.equal(row.person_name,fields.person_name);
  await assert.rejects(()=>prepareOwnerOperation(ctx,{operation:"staff_edit",id:row.id,patch:{enabled:false}}));
  const restore=await prepareOwnerOperation(ctx,{operation:"staff_edit",id:row.id,patch:{enabled:true}});
  assert.equal((await executeOwnerOperation(ctx,request(),restore.action,restore.version)).status,200);assert.equal(row.enabled,true);
  assert.equal(rows.synapse_test_owner_staff[2].enabled,true);
 });
 test("staff evidence refuses ambiguous responsible person and accepts exact team",()=>{
  const owned=rows.synapse_test_owner_staff.filter(r=>r.owner_id===ids.owner),op={operation:"staff_edit",id:owned[0].id,patch:{enabled:false}};
  assert.throws(()=>staffOperationEvidence(op,owned,["Same Person"]));
  assert.throws(()=>staffOperationEvidence(op,owned,["Cut B"]));
  assert.equal(staffOperationEvidence(op,owned,["Cut A","Same Person"]).valid,true);
 });
}finally{rmSync(dir,{recursive:true,force:true});}
