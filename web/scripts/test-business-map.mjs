/** Browser fixture: no real Maps calls, customer messages or DB changes. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, rmSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
const fixture=resolve("src/app/owner-map-local-check");
const base="http://127.0.0.1:4320";
const sizes=[["phone",390,844],["tablet",768,1024],["laptop",1366,900],["narrow",320,640],["landscape",1024,768]];
const screenshots=mkdtempSync(join(tmpdir(),"synapse-map-"));
const mapMock=`
const position=(lat,lng)=>({lat:()=>lat,lng:()=>lng});
class FakeMap {
 constructor(element, options){ this.element=element; this.center=options.center;
 element.style.background="#d0e6d2"; element.textContent="Google Maps fixture (not live)";
 element.addEventListener("click",()=>this.click?.({latLng:position(13.81,100.62)}));}
 addListener(event,handler){this[event]=handler;return {remove(){}};}
 panTo(center){this.center=center;} setZoom(){}
}
class Marker{constructor(options){this.options=options;}setPosition(){}setMap(){}addListener(){return {remove(){}};}}
class Place {constructor(){this.location=position(13.75,100.50)} async fetchFields(){}}
class PlaceAutocompleteElement extends HTMLElement {
 constructor(){super();const button=document.createElement("button");button.textContent="สถานที่ตัวอย่าง";button.type="button";button.addEventListener("click",()=>{
 const e=new Event("gmp-select");e.placePrediction={placeId:"ChIJfixture",toPlace:()=>({location:position(13.75,100.50),fetchFields:async({fields})=>{if(fields.join(",")!=="location")throw Error("Unexpected fields")}})};this.dispatchEvent(e);});this.append(button);}
}
customElements.define("gmp-place-autocomplete", PlaceAutocompleteElement);
window.google={maps:{importLibrary:async(name)=>name==="maps"?{Map:FakeMap}:name==="marker"?{Marker}:{PlaceAutocompleteElement,Place}}};
window.synapseMapsReady();
`;
let browser, server, created=false;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
try{
 assert(!existsSync(fixture),"Fixture path already exists");
 mkdirSync(fixture,{recursive:true});created=true;
 writeFileSync(join(fixture,"page.tsx"),'import BusinessSandbox from "@/components/business-sandbox"; import ConfirmActionProvider from "@/components/confirm-action"; export default function Page(){return <ConfirmActionProvider><BusinessSandbox/></ConfirmActionProvider>}');
 const env={...process.env,SYNAPSE_RESPONSIVE_UI_TEST:"1",NEXT_TELEMETRY_DISABLED:"1",GOOGLE_MAPS_BROWSER_KEY:"",NEXT_PUBLIC_SUPABASE_URL:"",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:""};
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--hostname","127.0.0.1","--port","4320"],{env,stdio:"inherit"});
 let running=false;for(let i=0;i<90;i++){try{if((await fetch(base+"/owner-map-local-check")).ok){running=true;break}}catch{}await delay(500)}
 assert(running,"Map fixture didn't start");
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{}),args:["--no-sandbox"]});
 for(const [size,width,height] of sizes){
  const context=await browser.newContext({viewport:{width,height},serviceWorkers:"block"});let saved=null,configured=true;
  await context.route("**/api/admin/**",async route=>{
   const req=route.request(),path=new URL(req.url()).pathname;
   if(path.endsWith("/business-map-config"))return route.fulfill({json:{browserKey:configured?"fixture-browser-key":null}});
   if(path.endsWith("/business-sandbox")){if(req.method()==="PUT"){saved=req.postDataJSON();return route.fulfill({json:{updatedAt:"v2"}})}return route.fulfill({json:{data:{name:"ร้านตัวอย่าง"},updatedAt:"v1"}})}
   return route.fulfill({status:404,json:{error:"fixture only"}});
  });
  await context.route(/^https:\/\/maps\.googleapis\.com\/maps\/api\/js\?/,route=>route.fulfill({contentType:"application/javascript",body:mapMock}));
  const page=await context.newPage();
  await page.goto(base+"/owner-map-local-check?map=1",{waitUntil:"networkidle"});
  const dialog=page.getByRole("dialog",{name:"ค้นหาหรือปักหมุด"});
  await dialog.waitFor();
  const map=dialog.locator(".pin-live-map");
  await map.waitFor({state:"visible"});
  assert(await dialog.getByRole("button",{name:"ยืนยันตำแหน่ง"}).isDisabled());
  await dialog.getByRole("button",{name:"สถานที่ตัวอย่าง"}).click();
  assert.equal(await dialog.getByRole("textbox",{name:/ละติจูด/}).inputValue(),"");
  await dialog.getByText(/เลือกสถานที่จาก Google Maps แล้ว/).waitFor();
  await dialog.getByRole("button",{name:"ยืนยันตำแหน่ง"}).click();
  await page.getByRole("button",{name:"บันทึกข้อมูล",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector(".sandbox-save-status")?.getAttribute("title")==="บันทึกข้อมูลทดสอบแล้ว");
  assert.equal(saved.location_place_id,"ChIJfixture"); assert.equal(saved.location_latitude,""); assert.equal(saved.location_longitude,"");
  saved=null;
  await page.getByRole("button",{name:"แก้ไขตำแหน่ง"}).click();
  await map.waitFor({state:"visible"});
  await map.click();
  assert.equal(await dialog.getByRole("textbox",{name:/ละติจูด/}).inputValue(),"13.81");
  assert.equal(await dialog.getByRole("textbox",{name:/ลองจิจูด/}).inputValue(),"100.62");
  const fit=await dialog.evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth,viewport:innerWidth}));
  assert(fit.scroll<=fit.width+2&&fit.width<=fit.viewport);
  await page.screenshot({path:join(screenshots,size+"-picker.png")});
  await dialog.getByRole("button",{name:"ยืนยันตำแหน่ง"}).click();
  await page.getByText("พิกัด 13.81, 100.62",{exact:true}).waitFor();
  assert.equal(saved,null);
  await page.getByRole("button",{name:"บันทึกข้อมูล",exact:true}).click();
  await page.waitForFunction(()=>document.body.innerText.includes("บันทึกข้อมูลทดสอบแล้ว")||document.querySelector(".sandbox-save-status")?.getAttribute("title")==="บันทึกข้อมูลทดสอบแล้ว");
  assert.equal(saved.location_latitude,"13.81");assert.equal(saved.location_longitude,"100.62");assert.equal(saved.location_place_id,"");
  configured=false;
  await page.getByRole("button",{name:"แก้ไขตำแหน่ง"}).click();
  await dialog.getByText("แผนที่ยังไม่ได้ตั้งค่า",{exact:true}).waitFor();
  await dialog.getByRole("textbox",{name:/ละติจูด/}).fill("91");
  assert(await dialog.getByRole("button",{name:"ยืนยันตำแหน่ง"}).isDisabled());
  await dialog.getByRole("button",{name:"ยกเลิก",exact:true}).click();
  assert(await page.getByText("พิกัด 13.81, 100.62",{exact:true}).isVisible());
  await context.close();console.log(size+" passed");
 }
 console.log("Map fixture 5/5 passed; screenshots:",screenshots);
}finally{
 if(browser)await browser.close();if(server)server.kill();
 if(created){rmSync(fixture,{recursive:true,force:true});for(const name of ["validator.ts","routes.d.ts"]){const path=resolve(".next/dev/types",name);if(existsSync(path)&&readFileSync(path,"utf8").includes("owner-map-local-check"))rmSync(path);}}
}
