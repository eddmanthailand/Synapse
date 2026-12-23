/**
 * Browser-only local fixture run. No production credentials, no real sends.
 * Install playwright locally and Chromium first; see docs/Responsive_UI_Standard.md.
 */
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {existsSync,mkdirSync,writeFileSync,rmSync,mkdtempSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {chromium}=require("playwright");
const viewports=[["phone",390,844],["tablet",768,1024],["laptop",1366,900],["phone-narrow",320,640],["tablet-landscape",1024,768]];
const ownerScreens=["profile","catalog","showcase","customers","jobs","webchat","credits"];
const adminScreens=["home","connections","ai-model","business-forms"];
const cases=[...ownerScreens.map(s=>"owner-"+s),...adminScreens.map(s=>"admin-"+s),"owner-assistant"];
const fixture=resolve("src/app/owner-responsive-local-check");
const base="http://127.0.0.1:4319";
const resultDir=mkdtempSync(join(tmpdir(),"synapse-ui-"));
const results=[];
const launch={headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})};
let browser,server,created=false;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
try{
 browser=await chromium.launch(launch);
 assert(!existsSync(fixture),"Existing fixture path: stop instead of overwriting");
 mkdirSync(fixture,{recursive:true});created=true;
 writeFileSync(join(fixture,"page.tsx"),`
import OwnerPreviewWorkspace from "@/components/owner-preview-workspace";
import OwnerAssistantMobile from "@/components/owner-assistant-mobile";
import AdminAssistantWorkspace from "@/components/admin-assistant-workspace";
import Home from "@/app/admin/(protected)/page";
import Connections from "@/app/admin/(protected)/connections/page";
import AiModel from "@/app/admin/(protected)/ai-model/page";
import BusinessForms from "@/app/admin/(protected)/business-forms/page";
export const dynamic="force-dynamic";
export default async function LocalFixture({searchParams}:{searchParams:Promise<{screen?:string}>}){
 const page=(await searchParams).screen??"owner-profile";
 if(page==="owner-assistant")return <OwnerAssistantMobile/>;
 if(page.startsWith("owner-"))return <OwnerPreviewWorkspace screen={page.slice(6) as "profile"|"catalog"|"showcase"|"customers"|"jobs"|"webchat"|"credits"}/>;
 return <AdminAssistantWorkspace>{page==="admin-connections"?<Connections/>:page==="admin-ai-model"?<AiModel/>:page==="admin-business-forms"?<BusinessForms/>:<Home/>}</AdminAssistantWorkspace>;
}
`);
 const env={...process.env,SYNAPSE_RESPONSIVE_UI_TEST:"1",NEXT_TELEMETRY_DISABLED:"1"};
 for(const k of ["CLOUDFLARE_ACCOUNT_ID","CLOUDFLARE_USAGE_READ_TOKEN","OPENROUTER_API_KEY","SUPABASE_MANAGEMENT_API_TOKEN","SUPABASE_ORGANIZATION_SLUG","THUNDER_API_KEY","NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY"])env[k]="";
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--hostname","127.0.0.1","--port","4319"],{env,stdio:"inherit"});
 let running=false;
 for(let i=0;i<90;i++){try{if((await fetch(base+"/owner-responsive-local-check?screen=owner-assistant")).ok){running=true;break;}}catch{}await delay(500);}
 assert(running,"Local fixture server did not become ready");
 for(const [size,width,height] of viewports){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:size.startsWith("phone")||size==="tablet",hasTouch:size!=="laptop",serviceWorkers:"block"});
  let conversationId="11111111-1111-4111-8111-111111111111",sent=null,newChat=false;
  await context.addInitScript(()=>{window.__synapseChimeNotes=0;window.AudioContext=class {state="running";currentTime=0;destination={};async resume(){} async close(){this.state="closed"} createOscillator(){return {frequency:{value:0},connect(){},start(){window.__synapseChimeNotes++},stop(){}}}createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}};});
  await context.route("**/api/admin/**",async route=>{
   const r=route.request(),u=new URL(r.url()),p=u.pathname.split("/").at(-1);let data;
   switch(p){
    case "owner-assistant-history": if(r.method()==="POST"){conversationId="22222222-2222-4222-8222-222222222222";data={conversationId};}else data={conversationId,messages:u.searchParams.has("archive")?[{request_id:"archived",role:"assistant",body:"ประวัติเดิม",file_names:[]}]:[],hasMore:false,nextOffset:0};break;
    case "owner-assistant-push":data={publicKey:null};break;
    case "owner-assistant":sent=r.postDataJSON();data={reply:"รับข้อความทดสอบแล้วค่ะ",changes:[],historySaved:true,requestId:sent.requestId};break;
    case "owner-chat-alerts":data={owner:"fixture-owner",channels:{line:true,web:true},alerts:[...(newChat?[{id:"web:new",channel:"web",customerId:"33333333-3333-4333-8333-333333333333",customerName:"ลูกค้าใหม่ทดสอบ",at:"2026-12-23T01:00:00Z"}]:[]),{id:"web:old",channel:"web",customerId:"33333333-3333-4333-8333-333333333333",customerName:"ลูกค้าเก่าทดสอบ",at:"2026-12-23T00:00:00Z"}]};break;
    case "owner-storage":data={remaining:90};break;
    case "business-sandbox":data={data:{name:"ร้านตัวอย่าง",legal_name:"บริษัทตัวอย่าง",privacy:"ข้อมูลทดสอบ"},updatedAt:"2026-12-23T00:00:00Z"};break;
    case "business-catalog":data={data:{products:[],materials:[],materialFamilies:[],decorations:[]},updatedAt:"2026-12-23T00:00:00Z"};break;
    case "catalog-publication":data={enabled:false};break;
    case "line-test-inbox":data={messages:[],enabled:false};break;
    case "web-chat":data={customers:[{id:"33333333-3333-4333-8333-333333333333",display_name:"ลูกค้าทดสอบ"}],senderSettingsReady:true,senderName:"Owner"};break;
    case "owner-customers":data={customers:[]};break;
    case "link":data={links:[],identities:[]};break;
    case "owner-jobs":data={jobs:[],summary:{count:0,open_count:0,quantities:{},received_satang:0,balance_due_satang:0}};break;
    case "ai-credit-test":data={summary:{balance_microthb:20000000,held_microthb:0,review_count:0},ledger:[],usage:[]};break;
    case "ai-model":data={models:[{id:"fixture/model",name:"Fixture model",contextLength:10000,promptPrice:"0.000001",completionPrice:"0.000002"}],settings:[],imageModels:[],catalogAvailable:true,imageCatalogAvailable:true};break;
    case "super-admin-assistant":data={reply:"รับข้อความทดสอบแล้วค่ะ",costUsd:null};break;
    default:await route.fulfill({status:404,contentType:"application/json",body:'{"error":"fixture only"}'});return;
   }
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
  });
  for(const screen of cases){
   const page=await context.newPage();
   try{
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto(base+"/owner-responsive-local-check?screen="+screen,{waitUntil:"networkidle"});
    if(screen==="owner-assistant"){
     const plus=page.getByRole("button",{name:"เพิ่มเครื่องมือ",exact:true});
     await plus.waitFor();assert.equal(await page.getByRole("button",{name:"แนบไฟล์หรือรูปภาพ"}).count(),0);
     await plus.click();assert(await page.getByRole("button",{name:"สร้าง / แก้ไขภาพ"}).isVisible());
     await page.screenshot({path:join(resultDir,size+"-"+screen+"-plus.png")});
     await page.keyboard.press("Escape");assert.equal(await page.getByRole("button",{name:"แนบไฟล์หรือรูปภาพ"}).count(),0);
     await plus.click();const chooserPromise=page.waitForEvent("filechooser");await page.getByRole("button",{name:"แนบไฟล์หรือรูปภาพ"}).click();await (await chooserPromise).setFiles({name:"sample.txt",mimeType:"text/plain",buffer:Buffer.from("test fixture")});
     await page.getByText("sample.txt",{exact:false}).waitFor();const textbox=page.getByRole("textbox",{name:"ข้อความถึง AI ผู้ช่วย"});await textbox.fill("ทดสอบระบบ");
     if(size==="tablet"){await page.setViewportSize({width:1024,height:768});assert.equal(await textbox.inputValue(),"ทดสอบระบบ");await page.setViewportSize({width,height});}
     if(size==="laptop"){const dt=await page.evaluateHandle(()=>{const d=new DataTransfer();d.items.add(new File(["อีกไฟล์"],"drag.txt",{type:"text/plain"}));return d;});await page.locator(".owner-assistant-compose").dispatchEvent("drop",{dataTransfer:dt});await page.getByText("drag.txt",{exact:false}).waitFor();}
     await textbox.dispatchEvent("keydown",{key:"Enter",isComposing:true});assert.equal(await textbox.inputValue(),"ทดสอบระบบ");
     await page.getByRole("button",{name:"ส่งข้อความ"}).click();await page.getByText("รับข้อความทดสอบแล้วค่ะ").waitFor();assert.equal(sent.message,"ทดสอบระบบ");assert.equal(sent.attachments[0].text,"test fixture");
     await page.getByRole("button",{name:"ตัวเลือกบทสนทนา"}).click();await page.getByRole("button",{name:/ดูบทสนทนาเดิม/}).click();await page.getByText("ประวัติเดิม").waitFor();
     await page.getByRole("button",{name:"ตัวเลือกบทสนทนา"}).click();await page.getByRole("button",{name:"เริ่มบทสนทนาใหม่"}).click();await page.getByRole("heading",{name:"ให้ช่วยอะไรดีคะ?"}).waitFor();
    }else{
     const owner=screen.startsWith("owner-"),label=owner?"เมนู Owner":"เมนู Super Admin",side=page.locator(owner?"#owner-preview-sidebar":"#admin-preview-sidebar"),nav=page.getByRole("button",{name:label,exact:true});
     if(width<=900){
      assert(await nav.isVisible(),size+" menu button");assert(!(await side.isVisible()),size+" initial menu hidden");
      await nav.click();assert(await side.isVisible());
      assert(await side.getByRole("link",{name:owner?"จัดการงาน":"AI Model",exact:true}).isVisible());
      await page.screenshot({path:join(resultDir,size+"-"+screen+"-menu.png")});
      await page.keyboard.press("Escape");assert(!(await side.isVisible()));
     }else{assert(await side.isVisible(),size+" laptop sidebar");assert(!(await nav.isVisible()));}
     if(screen==="admin-home"){
      await page.getByRole("button",{name:"AI ผู้ช่วย",exact:true}).click();
      await page.getByRole("textbox",{name:"ข้อความถึง AI ผู้ช่วย Super Admin"}).fill("ทดสอบ");
      await page.getByRole("button",{name:"ส่งข้อความ",exact:true}).click();
      await page.getByText("รับข้อความทดสอบแล้วค่ะ").waitFor();
      await page.screenshot({path:join(resultDir,size+"-"+screen+"-assistant.png")});
      await page.getByRole("button",{name:"ปิด AI ผู้ช่วย"}).click();
     }
     if(screen==="owner-profile"){
      await page.getByRole("button",{name:"แจ้งเตือนลูกค้า",exact:true}).click();await page.getByText("ลูกค้าเก่าทดสอบ",{exact:true}).waitFor();
      assert.equal(await page.getByRole("status").filter({hasText:"ข้อความใหม่จาก ลูกค้าเก่าทดสอบ"}).count(),0);
      await page.keyboard.press("Escape");newChat=true;await page.getByText("ข้อความใหม่จาก ลูกค้าใหม่ทดสอบ",{exact:true}).waitFor({timeout:12000});
      assert.equal(await page.evaluate(()=>window.__synapseChimeNotes),4);
      assert.equal(await page.locator(".owner-chat-alert-toast a").getAttribute("href"),"/admin/web-chat?customer=33333333-3333-4333-8333-333333333333");
      await page.screenshot({path:join(resultDir,size+"-owner-chat-alert.png")});
      await page.getByRole("button",{name:"ข้อความลูกค้าใหม่ 1 รายการ"}).click();await page.getByRole("button",{name:"เสียงเปิด",exact:true}).click();assert(await page.getByRole("button",{name:"เสียงปิด",exact:true}).isVisible());await page.keyboard.press("Escape");newChat=false;
     }
     if(screen==="owner-profile"&&width<=900){await page.getByRole("combobox",{name:"หัวข้อข้อมูลธุรกิจ"}).selectOption("7");assert(await page.getByRole("heading",{name:"ความเป็นส่วนตัว",exact:true}).isVisible());}
    }
    const fit=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
    assert(fit.scroll<=fit.width+2,"Horizontal overflow: "+JSON.stringify(fit));
    assert.equal(errors.length,0,errors.join("\n"));
    await page.screenshot({path:join(resultDir,size+"-"+screen+".png")});
    results.push({size,width,height,screen,pass:true,fit});
   }catch(e){results.push({size,width,height,screen,pass:false,error:String(e)});await page.screenshot({path:join(resultDir,size+"-"+screen+"-FAIL.png")}).catch(()=>{});}
   finally{await page.close();}
  }
  await context.close();
 }
 writeFileSync(join(resultDir,"results.json"),JSON.stringify(results,null,2));
 console.log(JSON.stringify({resultDir,total:results.length,passed:results.filter(r=>r.pass).length,failures:results.filter(r=>!r.pass)},null,2));
 assert(results.every(r=>r.pass),"One or more responsive browser cases failed");
}finally{
 if(browser)await browser.close();
 if(server)server.kill();
 if(created){rmSync(fixture,{recursive:true,force:true});
  for(const name of ["validator.ts","routes.d.ts"]){const generated=resolve(".next/dev/types",name);if(existsSync(generated)&&readFileSync(generated,"utf8").includes("owner-responsive-local-check"))rmSync(generated); }
 }
}
