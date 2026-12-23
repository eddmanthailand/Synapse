/** Local browser fixture: owner preview, public LINE fallback and enabled Web Chat.
 * No external messages, no OAuth, no production data. */
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {existsSync,mkdirSync,writeFileSync,rmSync,mkdtempSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {chromium} from "playwright";
const fixture=resolve("src/app/catalog-inquiry-local-check");
const base="http://127.0.0.1:4321/catalog-inquiry-local-check";
const sizes=[["phone",390,844],["tablet",768,1024],["laptop",1366,900],["narrow",320,640],["landscape",1024,768]];
const screenshots=mkdtempSync(join(tmpdir(),"synapse-catalog-inquiry-"));
let browser,server,created=false;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
try{
 assert(!existsSync(fixture),"Fixture path already exists");
 mkdirSync(fixture,{recursive:true});created=true;
 writeFileSync(join(fixture,"page.tsx"),`
 import {CustomerCatalogView} from "@/components/customer-catalog-preview";
 import {projectCustomerCatalog} from "@/lib/customer-catalog";
 import {demoCatalog} from "@/lib/business-catalog";
 export default async function Page({searchParams}:{searchParams:Promise<{mode?:string;chat?:string}>}){
  const {mode,chat}=await searchParams;
  const catalog=projectCustomerCatalog(demoCatalog,{name:"ร้านตัวอย่าง"});
  return <main className="customer-preview-full"><CustomerCatalogView catalog={catalog} lineId="@fixture" preview={mode==="preview"} initialProductId={catalog.products[0].id} webChatReady={mode==="ready"} initialChatOpen={chat==="1"}/></main>
 }`);
 const env={...process.env,SYNAPSE_RESPONSIVE_UI_TEST:"1",NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"",SYNAPSE_WEB_CHAT_ENABLED:"false",SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY:"",OPENROUTER_API_KEY:""};
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--hostname","127.0.0.1","--port","4321"],{env,stdio:"inherit"});
 let running=false;for(let i=0;i<90;i++){try{if((await fetch(base+"?mode=preview")).ok){running=true;break}}catch{}await delay(500)}
 assert(running,"Catalog fixture did not start");
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{}),args:["--no-sandbox"]});
 for(const [size,width,height] of sizes){
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:size!=="laptop",isMobile:size==="phone"||size==="narrow"||size==="tablet",serviceWorkers:"block"});
  let chatRequests=0,session="guest",sent=0,serverMessageAdded=false;
  const oldMessages=Array.from({length:20},(_,i)=>({id:"old-"+i,author:i%2?"ai":"customer",body:"ข้อความก่อนหน้า "+i+" รายละเอียดการทดสอบบทสนทนาที่ยาวเพื่อให้เกิดพื้นที่เลื่อน",created_at:"2026-12-23T11:00:00Z"}));
  await ctx.route("**/api/catalog/web-chat**",async r=>{
   chatRequests++;
   const method=r.request().method();
   if(method==="POST"){assert.equal(session,"ready");sent++;return r.fulfill({status:200,json:{ok:true}});}
   if(method==="DELETE"){session="guest";return r.fulfill({status:200,json:{ok:true}});}
   assert.equal(method,"GET");
   if(session==="ready")return r.fulfill({status:200,json:{messages:[...oldMessages,{id:"fixture-customer",author:"customer",body:"มีสินค้าแบบไหนบ้างคะ",created_at:"2026-12-23T12:00:00Z"},{id:"fixture-message",author:"ai",body:"ยินดีต้อนรับค่ะ",created_at:"2026-12-23T12:00:01Z"},...(serverMessageAdded?[{id:"fixture-new",author:"ai",body:"ข้อความใหม่จากระบบ",created_at:"2026-12-23T12:00:02Z"}]:[])],attachments:[],attachmentsReady:true,waiting:false}});
   return r.fulfill({status:session==="error"?503:401,json:{error:"fixture login required"}});
  });
  const page=await ctx.newPage();
  for(const mode of ["preview","fallback","ready"]){
   chatRequests=0;
   await page.goto(base+"?mode="+mode,{waitUntil:"networkidle"});
   const label=mode==="fallback"?"ส่งรายละเอียดผ่าน LINE":"ส่งรายละเอียดเพื่อขอใบเสนอราคา";
   const btn=page.getByRole("button",{name:label,exact:true});
   assert(await btn.isDisabled(),mode+" initial missing quantity");
   await page.getByRole("spinbutton",{name:"จำนวนที่ต้องการ",exact:true}).fill("150");
   const summary=await page.getByRole("textbox",{name:"ข้อความสรุปขอราคา"}).inputValue();
   assert.match(summary,/จำนวน: 150 หน่วย/);
   if(mode==="fallback"){
    const link=page.getByRole("link",{name:label,exact:true});
    assert.equal(decodeURIComponent((await link.getAttribute("href")).split("/?")[1]),summary);
    assert.equal(chatRequests,0);
   }else{
    assert(await btn.isEnabled());
    await btn.scrollIntoViewIfNeeded();
    await page.screenshot({path:join(screenshots,size+"-"+mode+"-button.png")});
    await btn.click();
    const dialog=page.getByRole("dialog");
    await dialog.waitFor();
    await dialog.getByRole("textbox",{name:"ข้อความ",exact:true}).waitFor();
    assert.equal(await dialog.getByRole("textbox",{name:"ข้อความ",exact:true}).inputValue(),"ขอใบเสนอราคา\n"+summary);
    if(mode==="preview"){assert(await dialog.getByRole("button",{name:"ส่งข้อความ",exact:true}).isDisabled());assert.equal(chatRequests,0);assert(await dialog.getByText(/ยังไม่เชื่อม AI Admin จริง/).isVisible());}
    else{
     await dialog.getByRole("button",{name:"เข้าสู่ระบบ",exact:true}).waitFor();
     assert.equal(await dialog.getByRole("button",{name:"ส่งข้อความ",exact:true}).count(),0);
     assert.equal(await dialog.getByRole("link",{name:"ติดต่อร้านผ่าน LINE"}).count(),0);
     await dialog.getByRole("button",{name:"เข้าสู่ระบบ",exact:true}).click();
     await dialog.getByRole("link",{name:"เข้าสู่ระบบด้วย LINE"}).waitFor();
     await dialog.getByRole("button",{name:"ย้อนกลับ"}).click();
     assert(chatRequests>0);
    }
    await page.screenshot({path:join(screenshots,size+"-"+mode+"-draft.png")});
    const fit=await dialog.evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth,viewport:innerWidth}));
    assert(fit.scroll<=fit.width+2&&fit.width<=fit.viewport,"Chat overflow "+JSON.stringify(fit));
    await dialog.getByRole("button",{name:"ปิด",exact:true}).click();
    assert.equal(await dialog.count(),0);
    assert.equal(await page.getByRole("spinbutton",{name:"จำนวนที่ต้องการ",exact:true}).inputValue(),"150");
    if(mode==="preview"){
     await page.getByRole("spinbutton",{name:"จำนวนที่ต้องการ",exact:true}).fill("200");
     await btn.click();
     assert.match(await dialog.getByRole("textbox",{name:"ข้อความ",exact:true}).inputValue(),/จำนวน: 200 หน่วย/);
     assert.equal(chatRequests,0);
     await dialog.getByRole("button",{name:"ปิด",exact:true}).click();
    }
   }
   const fit=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
   assert(fit.scroll<=fit.width+2,"Page overflow "+JSON.stringify(fit));
  }
  session="ready";
  await page.goto(base+"?mode=ready&chat=1",{waitUntil:"networkidle"});
  const panel=page.getByRole("dialog");
  await panel.getByRole("button",{name:"แนบไฟล์"}).waitFor();
  const input=panel.getByRole("textbox",{name:"ข้อความ",exact:true}),send=panel.getByRole("button",{name:"ส่งข้อความ",exact:true});
  await input.fill("ทดสอบ");
  const [ib,sb,ab]=await Promise.all([input.boundingBox(),send.boundingBox(),panel.getByRole("button",{name:"แนบไฟล์"}).boundingBox()]);
  assert(ib&&sb&&ab&&Math.abs(ib.y-sb.y)<5&&Math.abs(sb.y-ab.y)<5&&ab.x<ib.x&&ib.x<sb.x,"Composer is not in one row");
  assert(sb.width>=44&&sb.height>=44&&ab.width>=44&&ab.height>=44);
  assert.equal(await panel.getByRole("link",{name:"ติดต่อร้านผ่าน LINE"}).count(),0);
  const bubbles=await panel.locator(".customer-chat-message:not(.customer-chat-welcome)").evaluateAll(els=>els.map(e=>{
    const s=getComputedStyle(e),r=e.getBoundingClientRect();return {color:s.backgroundColor,alignment:s.alignSelf,x:r.x,right:r.right,width:r.width,scroll:e.scrollWidth,client:e.clientWidth};
  }));
  assert.equal(bubbles.length,22);assert.match(bubbles.at(-2).alignment,/^(?:flex-|flow-)?end$/);assert.match(bubbles.at(-1).alignment,/^(?:flex-|flow-)?start$/);
  assert.notEqual(bubbles.at(-2).color,bubbles.at(-1).color);
  assert(bubbles.every(b=>b.scroll<=b.client+2),"Bubble text overflow");
  const atBottom=()=>page.evaluate(()=>{const e=document.querySelector(".customer-chat-compact .customer-chat-body");return !!e&&e.scrollHeight>e.clientHeight&&e.scrollHeight-e.clientHeight-e.scrollTop<=2;});
  await page.waitForFunction(()=>{const e=document.querySelector(".customer-chat-compact .customer-chat-body");return e&&e.scrollHeight>e.clientHeight&&e.scrollHeight-e.clientHeight-e.scrollTop<=2;});
  assert(await atBottom(),"Initial history should start at latest");
  await page.screenshot({path:join(screenshots,size+"-logged.png")});
  await panel.locator(".customer-chat-body").evaluate(e=>{e.scrollTop=0;e.dispatchEvent(new Event("scroll"));});
  serverMessageAdded=true;
  await panel.getByText("ข้อความใหม่จากระบบ",{exact:true}).waitFor({state:"attached",timeout:10000});
  assert((await panel.locator(".customer-chat-body").evaluate(e=>e.scrollTop))<=2,"Incoming message should not interrupt reading history");
  await page.reload({waitUntil:"networkidle"});
  await panel.getByRole("button",{name:"แนบไฟล์"}).waitFor();
  await page.waitForFunction(()=>{const e=document.querySelector(".customer-chat-compact .customer-chat-body");return e&&e.scrollHeight-e.clientHeight-e.scrollTop<=2;});
  assert(await atBottom(),"Reload should show newest message");
  await input.fill("ทดสอบ");
  const before=sent;await send.click();await page.waitForFunction(()=>document.querySelector(".customer-chat-compose-row textarea")?.value==="");assert.equal(sent,before+1);
  await panel.getByRole("button",{name:"เมนูแชท"}).click();
  await panel.getByRole("button",{name:"ออกจากระบบ"}).click();
  await panel.getByRole("button",{name:"เข้าสู่ระบบ",exact:true}).waitFor();
  assert.equal(await panel.getByText("ยินดีต้อนรับค่ะ").count(),0);
  await panel.getByRole("button",{name:"ปิด",exact:true}).click();
  session="error";
  await page.getByRole("button",{name:"คุยกับ AI Admin",exact:true}).first().click();
  await panel.getByRole("link",{name:"ติดต่อร้านผ่าน LINE"}).waitFor();
  assert.equal(await panel.getByRole("button",{name:"ส่งข้อความ"}).count(),0);
  await ctx.close();console.log(size+" 5/5 passed (including long history scroll and reload)");
 }
 console.log("Catalog inquiry and chat 25/25 passed; screenshots:",screenshots);
}finally{
 if(browser)await browser.close();if(server)server.kill();
 if(created){rmSync(fixture,{recursive:true,force:true});for(const name of ["validator.ts","routes.d.ts"]){const p=resolve(".next/dev/types",name);if(existsSync(p)&&readFileSync(p,"utf8").includes("catalog-inquiry-local-check"))rmSync(p);}}
}
