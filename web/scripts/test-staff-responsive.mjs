import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {existsSync,mkdirSync,writeFileSync,mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {chromium}=require("playwright");
const base="http://127.0.0.1:4327",fixture=resolve("src/app/staff-responsive-local-check"),resultDir=mkdtempSync(join(tmpdir(),"synapse-staff-qa-"));
const sizes=[[390,844],[768,1024],[1366,900],[320,640],[1024,768]],results=[];
let server,browser,created=false;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const source=[{id:"39bbc302-c8c1-439e-99ae-ef5c0efe5fa4",team_name:"ทีมตัด QA",person_name:"พี่วินัย QA",work_type:"cutting",enabled:true,created_at:"2026-12-24T01:00:00Z",updated_at:"2026-12-24T01:00:00Z"},{id:"3ed7b40d-7332-4081-9ef0-7d85e3bfa687",team_name:"ทีมเย็บ QA",person_name:"พี่มาลี QA",work_type:"sewing",enabled:true,created_at:"2026-12-24T01:00:00Z",updated_at:"2026-12-24T01:00:00Z"}];
try{
 assert(!existsSync(".env.local"),"Run only in an isolated copy WITHOUT .env.local");
 assert(!existsSync(fixture),"Fixture already exists");
 mkdirSync(fixture,{recursive:true});created=true;
 writeFileSync(join(fixture,"page.tsx"),`import OwnerPreviewWorkspace from "@/components/owner-preview-workspace";import OwnerAssistantMobile from "@/components/owner-assistant-mobile";export const dynamic="force-dynamic";export default async function Fixture({searchParams}:{searchParams:Promise<{pwa?:string}>}){return (await searchParams).pwa?<OwnerAssistantMobile/>:<OwnerPreviewWorkspace screen="staff"/>;}`);
 const env={...process.env,SYNAPSE_RESPONSIVE_UI_TEST:"1",NEXT_TELEMETRY_DISABLED:"1"};
 for(const k of ["CLOUDFLARE_ACCOUNT_ID","CLOUDFLARE_USAGE_READ_TOKEN","OPENROUTER_API_KEY","SUPABASE_MANAGEMENT_API_TOKEN","SUPABASE_ORGANIZATION_SLUG","THUNDER_API_KEY","NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY"])env[k]="";
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--webpack","--hostname","127.0.0.1","--port","4327"],{env,stdio:"inherit"});
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(base+"/staff-responsive-local-check")).ok){ready=true;break}}catch{}await delay(500)}assert(ready,"fixture not ready");
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});
 for(const [width,height] of sizes){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:width<900,hasTouch:width!==1366,serviceWorkers:"block"});
  let rows=structuredClone(source),writes=0;
  await context.route("**/api/admin/**",async route=>{const r=route.request(),path=new URL(r.url()).pathname.split("/").at(-1);let body;if(path==="owner-staff"){if(r.method()==="POST"){const a=r.postDataJSON();assert.equal(a.confirmed,true);const at=rows.findIndex(x=>x.id===a.id);assert(at>=0);assert.equal(a.expected_updated_at,rows[at].updated_at);rows[at]={...rows[at],...a.fields,updated_at:"2026-12-24T01:00:0"+(++writes)+"Z"};body={staff:rows[at],outcome:"updated",message:"บันทึกข้อมูลทีมแล้ว"};}else body={staff:rows}}else if(path==="owner-assistant-history")body={conversationId:"11111111-1111-4111-8111-111111111111",messages:[],hasMore:false,nextOffset:0};else if(path==="owner-assistant-push")body={publicKey:null};else if(path==="owner-chat-alerts")body={owner:"fixture-owner",channels:{line:false,web:false},alerts:[]};else if(path==="owner-storage")body={remaining:90};else body={};await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(body)});});
  const page=await context.newPage(),name=width+"x"+height;
  try{
   await page.goto(base+"/staff-responsive-local-check",{waitUntil:"networkidle"});
   await page.getByText("ทีมตัด QA",{exact:true}).waitFor();
   const widthFit=async()=>{const v=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,staff:document.querySelector(".owner-staff-workspace")?.scrollWidth,available:document.querySelector(".owner-staff-workspace")?.clientWidth}));assert(v.scroll<=v.viewport+2,JSON.stringify(v));assert(v.staff<=v.available+2,JSON.stringify(v));return v};
   const fit=await widthFit();await page.screenshot({path:join(resultDir,name+"-list.png")});
   await page.getByRole("button",{name:"แก้ไข",exact:true}).first().click();
   await page.getByLabel("ผู้รับผิดชอบ",{exact:true}).fill("พี่วินัยใหม่ QA");
   await page.getByRole("button",{name:"บันทึก",exact:true}).click();assert.equal(writes,0);
   const confirmation=page.getByRole("dialog");await confirmation.waitFor();await page.screenshot({path:join(resultDir,name+"-confirm.png")});await confirmation.getByRole("button",{name:"บันทึก",exact:true}).click();
   await page.getByText("ผู้รับผิดชอบ: พี่วินัยใหม่ QA",{exact:true}).waitFor();assert.equal(writes,1);await widthFit();
   await page.reload();await page.getByText("ผู้รับผิดชอบ: พี่วินัยใหม่ QA",{exact:true}).waitFor();assert.equal(writes,1);
   await page.goto(base+"/staff-responsive-local-check?pwa=1",{waitUntil:"networkidle"});const nav=page.getByRole("button",{name:"พนักงานและสิทธิ์",exact:true});if(!await nav.isVisible())await page.getByRole("button",{name:"เปิดเมนู",exact:true}).click();assert(await nav.isEnabled());await nav.click();await page.getByText("ทีมตัด QA",{exact:true}).waitFor();await widthFit();
   await page.screenshot({path:join(resultDir,name+"-pwa.png")});results.push({name,status:"pass",fit});
  }catch(e){results.push({name,status:"fail",error:String(e)});await page.screenshot({path:join(resultDir,name+"-fail.png")}).catch(()=>{})}finally{await context.close()}
 }
 writeFileSync(join(resultDir,"results.json"),JSON.stringify(results,null,2));
 console.log(JSON.stringify({resultDir,results},null,2));assert(results.every(x=>x.status==="pass"));
}finally{if(browser)await browser.close();if(server)server.kill();if(created&&fixture===resolve("src/app/staff-responsive-local-check"))rmSync(fixture,{recursive:true,force:true});}
