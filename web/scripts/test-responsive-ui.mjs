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
const cases=process.env.SYNAPSE_RESPONSIVE_SCOPE==="owner-parity"?[...ownerScreens.map(s=>"owner-"+s),"owner-assistant"]:process.env.SYNAPSE_RESPONSIVE_SCOPE==="owner-profile"?["owner-profile"]:process.env.SYNAPSE_RESPONSIVE_SCOPE==="owner-chat"?["owner-customers","owner-webchat"]:[...ownerScreens.map(s=>"owner-"+s),...adminScreens.map(s=>"admin-"+s),"owner-assistant"];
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
  let conversationId="11111111-1111-4111-8111-111111111111",sent=null,newChat=false,profileData={name:"ร้านตัวอย่าง",legal_name:"บริษัทตัวอย่าง",privacy:"ข้อมูลทดสอบ",ai_rules:"ภาษาไทยสุภาพ"},profileVersion="2026-12-23T00:00:00Z",assistantWrites=0,published=false,waiting=false,ownerSender="Owner",operationWrites=0,importWrites=0;
  await context.addInitScript(()=>{window.__synapseChimeNotes=0;window.AudioContext=class {state="running";currentTime=0;destination={};async resume(){} async close(){this.state="closed"} createOscillator(){return {frequency:{value:0},connect(){},start(){window.__synapseChimeNotes++},stop(){}}}createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}};});
  await context.route("**/api/admin/**",async route=>{
   const r=route.request(),u=new URL(r.url()),p=u.pathname.split("/").at(-1);let data;
   switch(p){
    case "owner-assistant-history": if(r.method()==="POST"){conversationId="22222222-2222-4222-8222-222222222222";data={conversationId};}else data={conversationId,messages:u.searchParams.has("archive")?[{request_id:"archived",role:"assistant",body:"ประวัติเดิม",file_names:[]}]:[],hasMore:false,nextOffset:0};break;
    case "owner-assistant-push":data={publicKey:null};break;
    case "owner-assistant":sent=r.postDataJSON();data={reply:"รับข้อความทดสอบแล้วค่ะ",changes:[],historySaved:true,requestId:sent.requestId};if(sent.message==="เปิด AI Admin แจ้งราคาประเมินอัตโนมัติ"){data.proposal={action:{kind:"profile",patch:{ai_preliminary_estimates:"on"}},version:profileVersion,area:"profile",title:"แก้นโยบายร้าน",changes:[{label:"อนุญาต AI Admin แจ้งราคาประเมินอัตโนมัติ",before:"ปิด",after:"เปิด"}]};}else if(sent.message==="เปิดเผยแพร่แค็ตตาล็อก"){data.proposal={action:{kind:"operation",patch:{operation:"catalog_publication",enabled:true}},version:"fixture-pub",area:"operation",title:"เผยแพร่แค็ตตาล็อก",changes:[{label:"เผยแพร่แค็ตตาล็อก",before:"ปิด",after:"เปิด"}]};}else if(sent.message==="ปิด AI Admin ห้องนี้"){assert.equal(sent.chatRoom,"web:33333333-3333-4333-8333-333333333333");data.proposal={action:{kind:"operation",patch:{operation:"web_waiting",customerId:sent.chatRoom.slice(4),waiting:true}},version:"fixture-web",area:"operation",title:"พัก AI Admin",changes:[{label:"ห้องทดสอบ",before:"AI Admin",after:"รอคน"}]};}break;
    case "owner-assistant-action":{const action=r.postDataJSON();assert.equal(action.confirmed,true);if(action.action.kind==="operation"){if(action.action.patch.operation==="catalog_publication"){assert.equal(action.version,"fixture-pub");published=action.action.patch.enabled;}else if(action.action.patch.operation==="web_waiting"){assert.equal(action.version,"fixture-web");waiting=action.action.patch.waiting;}else throw Error("Unexpected operation");operationWrites++;data={ok:true};break;}assert.equal(action.version,profileVersion);assert.deepEqual(action.action,{kind:"profile",patch:{ai_preliminary_estimates:"on"}});profileData={...profileData,...action.action.patch};profileVersion="2026-12-24T00:01:00Z";assistantWrites++;data={ok:true,updatedAt:profileVersion};break;}
    case "owner-chat-alerts":data={owner:"fixture-owner",channels:{line:true,web:true},alerts:[...(newChat?[{id:"web:new",channel:"web",customerId:"33333333-3333-4333-8333-333333333333",customerName:"ลูกค้าใหม่ทดสอบ",at:"2026-12-23T01:00:00Z"}]:[]),{id:"web:old",channel:"web",customerId:"33333333-3333-4333-8333-333333333333",customerName:"ลูกค้าเก่าทดสอบ",at:"2026-12-23T00:00:00Z"}]};break;
    case "owner-storage":data={remaining:90};break;
    case "business-sandbox":if(r.method()==="PUT"){const patch=r.postDataJSON();assert.equal(patch.expectedUpdatedAt,profileVersion);profileData={...profileData,...patch};profileVersion="2026-12-24T00:00:00Z";data={updatedAt:profileVersion,logoAsset:""};}else data={data:profileData,updatedAt:profileVersion};break;
    case "business-catalog":data={data:{products:[],materials:[],materialFamilies:[],decorations:[]},updatedAt:"2026-12-23T00:00:00Z"};break;
    case "catalog-publication":data={published,url:published?"https://example.invalid/catalog":null};break;
    case "line-test-inbox":data={messages:[],enabled:false};break;
    case "web-chat":data=u.searchParams.has("customer")?{messages:[],attachments:[],customer:{id:"33333333-3333-4333-8333-333333333333",display_name:"ลูกค้าทดสอบ",waiting}}:{customers:[{id:"33333333-3333-4333-8333-333333333333",display_name:"ลูกค้าทดสอบ",waiting}],senderSettingsReady:true,senderName:ownerSender};break;
    case "import":{const input=r.postDataJSON();if(input.mode==="preview"){assert.deepEqual(input.rows.map(x=>x.display_name),["ลูกค้าเดิม QA","ลูกค้าใหม่ QA"]);assert.equal(input.assistantTurn.conversationId,conversationId);assert.equal(input.assistantTurn.fileNames[0],"customers.csv");data={previewId:"44444444-4444-4444-8444-444444444444",rows:input.rows.map((customer,index)=>({index,customer,status:index===0?"review":"new",matches:[],reason:index===0?"ตรวจสอบเพิ่ม":"ไม่พบข้อมูลซ้ำ"})),reply:"ตรวจรายชื่อแล้ว พบลูกค้าใหม่ 1 ราย และรายการที่ซ้ำหรือต้องตรวจสอบ 1 ราย",historySaved:true};}else{assert.equal(input.confirmed,true);assert.deepEqual(input.indices,[1]);assert.match(input.sourceRequestId,/^[a-f0-9-]{36}$/i);importWrites++;data={customers:[{id:"fixture-new"}],receiptSaved:true};}break;}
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
     const pwaMenu=page.getByRole("complementary",{name:"เมนูแอปพลิเคชัน"}),wide=width>=1024&&width>height;assert.equal(await pwaMenu.isVisible(),wide);if(!wide)await page.getByRole("button",{name:"เปิดเมนู",exact:true}).click();assert(await pwaMenu.isVisible());const menuNames=await pwaMenu.getByRole("button").allTextContents();assert(menuNames.some(x=>x.includes("ข้อมูลธุรกิจ")));assert(menuNames.findIndex(x=>x.includes("ข้อมูลธุรกิจ"))<menuNames.findIndex(x=>x.includes("สินค้าและวัตถุดิบ")));await pwaMenu.getByRole("button",{name:"ข้อมูลธุรกิจ",exact:true}).click();const detail=page.getByRole("region",{name:"ข้อมูลธุรกิจ",exact:true});await detail.waitFor();assert(await detail.getByRole("combobox",{name:"หัวข้อข้อมูลธุรกิจ"}).isVisible());assert.equal(await detail.getByRole("navigation",{name:"หัวข้อข้อมูลธุรกิจ"}).isVisible(),false);await page.getByRole("button",{name:"กลับ AI ผู้ช่วย ×",exact:true}).click();await detail.waitFor({state:"hidden"});assert(await plus.isVisible());
     await plus.click();assert(await page.getByRole("button",{name:"สร้าง / แก้ไขภาพ"}).isVisible());
     await page.screenshot({path:join(resultDir,size+"-"+screen+"-plus.png")});
     await page.keyboard.press("Escape");assert.equal(await page.getByRole("button",{name:"แนบไฟล์หรือรูปภาพ"}).count(),0);
     await plus.click();const chooserPromise=page.waitForEvent("filechooser");await page.getByRole("button",{name:"แนบไฟล์หรือรูปภาพ"}).click();await (await chooserPromise).setFiles({name:"sample.txt",mimeType:"text/plain",buffer:Buffer.from("test fixture")});
     await page.getByText("sample.txt",{exact:false}).waitFor();const textbox=page.getByRole("textbox",{name:"ข้อความถึง AI ผู้ช่วย"});await textbox.fill("ทดสอบระบบ");
     if(size==="tablet"){await page.setViewportSize({width:1024,height:768});assert.equal(await textbox.inputValue(),"ทดสอบระบบ");await page.setViewportSize({width,height});}
     if(size==="laptop"){const dt=await page.evaluateHandle(()=>{const d=new DataTransfer();d.items.add(new File(["อีกไฟล์"],"drag.txt",{type:"text/plain"}));return d;});await page.locator(".owner-assistant-compose").dispatchEvent("drop",{dataTransfer:dt});await page.getByText("drag.txt",{exact:false}).waitFor();}
     await textbox.dispatchEvent("keydown",{key:"Enter",isComposing:true});assert.equal(await textbox.inputValue(),"ทดสอบระบบ");
     await page.getByRole("button",{name:"ส่งข้อความ"}).click();await page.getByText("รับข้อความทดสอบแล้วค่ะ").waitFor();assert.equal(sent.message,"ทดสอบระบบ");assert.equal(sent.attachments[0].text,"test fixture");
     await page.getByRole("button",{name:/โหลดบทสนทนาก่อนหน้า/}).click();await page.getByText("ประวัติเดิม").waitFor();
     await page.getByRole("button",{name:"เริ่มบทสนทนาใหม่"}).click();await page.getByRole("heading",{name:"ให้ช่วยอะไรดีคะ?"}).waitFor();
     await plus.click();const csvChooser=page.waitForEvent("filechooser");await page.getByRole("button",{name:"แนบไฟล์หรือรูปภาพ"}).click();await (await csvChooser).setFiles({name:"customers.csv",mimeType:"text/csv",buffer:Buffer.from("name,company\nลูกค้าเดิม QA,เดิม\nลูกค้าใหม่ QA,ใหม่")});await page.getByText("customers.csv",{exact:false}).waitFor();await textbox.fill("นำเข้ารายชื่อลูกค้าจากไฟล์ ตรวจชื่อซ้ำก่อนบันทึก");await page.getByRole("button",{name:"ส่งข้อความ",exact:true}).click();const oldRow=page.getByRole("checkbox",{name:/ลูกค้าเดิม QA/}),newRow=page.getByRole("checkbox",{name:/ลูกค้าใหม่ QA/});await oldRow.waitFor();assert(await oldRow.isDisabled());assert(!(await oldRow.isChecked()));assert(await newRow.isChecked());assert.equal(importWrites,0);await page.getByRole("button",{name:"ยืนยันเพิ่มลูกค้า 1 ราย",exact:true}).click();await page.getByRole("button",{name:"บันทึกลูกค้าแล้ว",exact:true}).waitFor();assert.equal(importWrites,1);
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
     if(screen==="owner-profile"&&!process.env.SYNAPSE_RESPONSIVE_SCOPE){
      await page.getByRole("button",{name:"แจ้งเตือนลูกค้า",exact:true}).click();await page.getByText("ลูกค้าเก่าทดสอบ",{exact:true}).waitFor();
      assert.equal(await page.getByRole("status").filter({hasText:"ข้อความใหม่จาก ลูกค้าเก่าทดสอบ"}).count(),0);
      await page.keyboard.press("Escape");newChat=true;await page.getByText("ข้อความใหม่จาก ลูกค้าใหม่ทดสอบ",{exact:true}).waitFor({timeout:12000});
      assert.equal(await page.evaluate(()=>window.__synapseChimeNotes),4);
      assert.equal(await page.locator(".owner-chat-alert-toast a").getAttribute("href"),"/admin/customer-chat-preview?channel=web&customer=33333333-3333-4333-8333-333333333333");
      await page.screenshot({path:join(resultDir,size+"-owner-chat-alert.png")});
      await page.getByRole("button",{name:"ข้อความลูกค้าใหม่ 1 รายการ"}).click();await page.getByRole("button",{name:"เสียงเปิด",exact:true}).click();assert(await page.getByRole("button",{name:"เสียงปิด",exact:true}).isVisible());await page.keyboard.press("Escape");newChat=false;
     }
     if(process.env.SYNAPSE_RESPONSIVE_SCOPE==="owner-chat"){
       await page.getByRole("heading",{name:"ลูกค้าและ Chat",exact:true}).waitFor();
       assert(await page.locator(".customer-chat-workspace.live-customer-chat .chat-layout").count()===1);
       if(screen==="owner-webchat"){
         await page.getByRole("button",{name:/ลูกค้าทดสอบ/}).click();
         assert(await page.locator(".chat-thread-name").innerText().then(t=>t.includes("ลูกค้าทดสอบ")));
         await page.goto(base+"/owner-responsive-local-check?screen=owner-webchat&customer=33333333-3333-4333-8333-333333333333",{waitUntil:"networkidle"});
         await page.locator(".chat-thread-name").getByText("ลูกค้าทดสอบ",{exact:true}).waitFor();
         assert(await page.locator(".chat-inbox-item[aria-pressed=true]").count()===1);
       }else{
         assert.equal(await page.getByRole("link",{name:"Web Chat",exact:true}).getAttribute("href"),"/admin/customer-chat-preview?channel=web");
       }
     }
     if(process.env.SYNAPSE_RESPONSIVE_SCOPE==="owner-parity"&&["owner-showcase","owner-webchat","owner-credits"].includes(screen)){
       if(screen==="owner-webchat")await page.getByRole("button",{name:/ลูกค้าทดสอบ/}).click();
       const startWrites=operationWrites;
       await page.getByRole("button",{name:"AI ผู้ช่วย",exact:true}).click();
       const prompt=screen==="owner-showcase"?"เปิดเผยแพร่แค็ตตาล็อก":screen==="owner-webchat"?"ปิด AI Admin ห้องนี้":"สรุปการใช้ AI";
       await page.getByRole("textbox",{name:"ข้อความถึง AI ผู้ช่วย"}).fill(prompt);
       await page.getByRole("button",{name:"ส่งข้อความ",exact:true}).click();
       if(screen==="owner-credits"){await page.getByText(/ประวัติการใช้ AI ล่าสุด/).waitFor();}
       else {const confirm=page.getByRole("button",{name:"ยืนยันบันทึกข้อมูล",exact:true});await confirm.waitFor();assert.equal(operationWrites,startWrites);await confirm.click();await page.getByRole("button",{name:"บันทึกแล้ว",exact:true}).waitFor();assert.equal(operationWrites,startWrites+1);assert(screen==="owner-showcase"?published:waiting);}
       await page.screenshot({path:join(resultDir,size+"-"+screen+"-parity.png")});
       await page.getByRole("button",{name:"ปิด AI ผู้ช่วย"}).click();
       if(screen==="owner-showcase")await page.getByRole("button",{name:"หยุดเผยแพร่",exact:true}).waitFor();
       if(screen==="owner-webchat")await page.getByRole("switch",{name:"เปิด/ปิด AI Web Chat",exact:true}).waitFor();if(screen==="owner-webchat")assert.equal(await page.getByRole("switch",{name:"เปิด/ปิด AI Web Chat",exact:true}).getAttribute("aria-checked"),"false");
     }
     if(screen==="owner-profile"){
      if(width<=900)await page.getByRole("combobox",{name:"หัวข้อข้อมูลธุรกิจ"}).selectOption("6");
      else await page.getByRole("link",{name:"การตอบลูกค้า",exact:true}).click();
      const tone=page.getByRole("combobox",{name:/น้ำเสียง AI Admin/}),length=page.getByRole("combobox",{name:/ความละเอียดคำตอบ/});
      await tone.waitFor();await tone.selectOption("friendly");await length.selectOption("detailed");const priceSwitch=page.getByRole("switch",{name:"อนุญาต AI Admin แจ้งราคาประเมินอัตโนมัติ"});assert(await priceSwitch.isChecked());const switchField=priceSwitch.locator("../..");await switchField.locator(":scope > span").first().click();assert(await priceSwitch.isChecked(),"clicking text must not toggle");await switchField.locator("small").click();assert(await priceSwitch.isChecked(),"clicking description must not toggle");await switchField.locator("strong").click();assert(await priceSwitch.isChecked(),"clicking status text must not toggle");await priceSwitch.uncheck();assert(!await priceSwitch.isChecked(),"switch remains interactive");
      await page.getByRole("button",{name:"บันทึกข้อมูล",exact:true}).click();
      await page.getByRole("status",{name:"บันทึกข้อมูลทดสอบแล้ว"}).waitFor();
      assert.equal(profileData.ai_preliminary_estimates,"off");assert.equal(profileData.ai_response_tone,"friendly");assert.equal(profileData.ai_response_length,"detailed");assert.equal(profileData.ai_rules,"ภาษาไทยสุภาพ");
      await page.reload();await page.getByRole("status",{name:"โหลดข้อมูลที่บันทึกแล้ว"}).waitFor();await tone.waitFor();assert.equal(await tone.inputValue(),"friendly");assert.equal(await length.inputValue(),"detailed");assert(!(await priceSwitch.isChecked()));
      const settingsFit=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
      assert(settingsFit.scroll<=settingsFit.width+2,"Settings overflow");
      await page.screenshot({path:join(resultDir,size+"-owner-harness-settings.png")});
      await page.getByRole("button",{name:"AI ผู้ช่วย",exact:true}).click();
      await page.getByRole("textbox",{name:"ข้อความถึง AI ผู้ช่วย"}).fill("เปิด AI Admin แจ้งราคาประเมินอัตโนมัติ");
      await page.getByRole("button",{name:"ส่งข้อความ",exact:true}).click();
      const confirm=page.getByRole("button",{name:"ยืนยันบันทึกข้อมูล",exact:true});await confirm.waitFor();
      assert.equal(profileData.ai_preliminary_estimates,"off");assert.equal(assistantWrites,0);
      await confirm.click();await page.getByRole("button",{name:"บันทึกแล้ว",exact:true}).waitFor();
      assert.equal(assistantWrites,1);assert.equal(profileData.ai_preliminary_estimates,"on");
      await page.screenshot({path:join(resultDir,size+"-owner-harness-confirm.png")});
      await page.getByRole("button",{name:"ปิด AI ผู้ช่วย"}).click();
      if(width>=1024&&width>height){const routed=new URL(page.url());assert.equal(routed.pathname,"/admin/business-form-preview");assert.equal(routed.hash,"#section-6");await page.goto(base+"/owner-responsive-local-check?screen=owner-profile#section-6",{waitUntil:"networkidle"});}else await page.reload();await priceSwitch.waitFor();await page.getByRole("status",{name:"โหลดข้อมูลที่บันทึกแล้ว"}).waitFor();assert(await priceSwitch.isChecked());
      if(width<=900){await page.getByRole("combobox",{name:"หัวข้อข้อมูลธุรกิจ"}).selectOption("7");assert(await page.getByRole("heading",{name:"ความเป็นส่วนตัว",exact:true}).isVisible());}
     }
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
