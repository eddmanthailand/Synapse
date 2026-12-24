import type {SupabaseClient} from "@supabase/supabase-js";
import {validateCustomers,type Customer} from "./owner-customers";
export type ChatChannel="web"|"line";
export type ChatProfile={customer:Customer|null;channels:ChatChannel[];available:boolean;managerLink?:string|null;managerStoredLink?:string|null;managerLinkReady?:boolean};
export function validChatIdentity(channel:unknown,key:unknown):key is string{
 return typeof key==="string"&&(channel==="web"?/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key):channel==="line"&&/^U[0-9a-f]{32}$/i.test(key));
}
export function validOwnerCustomerName(value:unknown):string|null{
 try{return validateCustomers([{display_name:value}])[0].display_name}catch{return null}
}
export function validLineManagerLink(value:unknown):string|null{
 if(typeof value!=="string"||value.length>200)return null;
 try{const u=new URL(value);return u.protocol==="https:"&&u.host==="chat.line.biz"&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/U[0-9a-f]{32}\/chat\/U[0-9a-f]{32}$/i.test(u.pathname)?u.href:null}catch{return null}
}
function localManagerLink(owner:string,customerId:string){
 if(process.env.NODE_ENV!=="development"||owner!==process.env.SYNAPSE_LINE_TEST_OWNER_ID)return null;
 try{const value=JSON.parse(process.env.SYNAPSE_LOCAL_OA_ROOM_LINK??"null");return value?.customerId===customerId?validLineManagerLink(value.url):null}catch{return null}
}
export async function readChatProfile(db:SupabaseClient,owner:string,channel:ChatChannel,key:string):Promise<ChatProfile>{
 if(!validChatIdentity(channel,key))throw Error("invalid identity");
 const link=await db.from("synapse_test_customer_identities").select("customer_id").eq("owner_id",owner).eq("channel",channel).eq("identity_key",key).maybeSingle();
 if(link.error)throw Error("อ่านทะเบียนลูกค้าไม่ได้");
 if(!link.data)return {customer:null,channels:[],available:true};
 const [profile,links]=await Promise.all([
  db.from("synapse_test_customers").select("id,display_name,phone,email,company,notes").eq("owner_id",owner).eq("id",link.data.customer_id).maybeSingle(),
  db.from("synapse_test_customer_identities").select("channel").eq("owner_id",owner).eq("customer_id",link.data.customer_id)
 ]);
 if(profile.error||links.error||!profile.data)throw Error("อ่านข้อมูลลูกค้าไม่ได้");
 const manager=await db.from("synapse_test_customers").select("line_manager_url").eq("owner_id",owner).eq("id",link.data.customer_id).maybeSingle();
 const managerStoredLink=validLineManagerLink(manager.data?.line_manager_url),hasLine=(links.data??[]).some(x=>x.channel==="line");
 const managerLink=hasLine?(managerStoredLink??(manager.error?localManagerLink(owner,link.data.customer_id):null)):null;
 return {customer:profile.data as Customer,managerLink,managerStoredLink,managerLinkReady:!manager.error,channels:[...new Set((links.data??[]).map(x=>x.channel).filter((x):x is ChatChannel=>x==="web"||x==="line"))],available:true};
}
export async function readChatNames(db:SupabaseClient,owner:string,channel:ChatChannel,keys:string[]){
 const distinct=[...new Set(keys)].filter(key=>validChatIdentity(channel,key));
 if(!distinct.length)return {};
 const link=await db.from("synapse_test_customer_identities").select("identity_key,customer_id").eq("owner_id",owner).eq("channel",channel).in("identity_key",distinct);
 if(link.error)throw Error("อ่านชื่อทะเบียนไม่ได้");
 const ids=[...new Set((link.data??[]).map(x=>x.customer_id))];
 if(!ids.length)return {};
 const customers=await db.from("synapse_test_customers").select("id,display_name").eq("owner_id",owner).in("id",ids);
 if(customers.error)throw Error("อ่านชื่อทะเบียนไม่ได้");
 const byId=new Map((customers.data??[]).map(x=>[x.id,x.display_name]));
 return Object.fromEntries((link.data??[]).flatMap(x=>byId.has(x.customer_id)?[[x.identity_key,byId.get(x.customer_id)!]]:[]));
}
export const chatProfileFields=["display_name","phone","email","company","notes"] as const;
export type ChatProfileField=typeof chatProfileFields[number];
export function isChatProfileField(v:unknown):v is ChatProfileField{return typeof v==="string"&&(chatProfileFields as readonly string[]).includes(v)}
export function validatedProfileValue(customer:Customer,field:ChatProfileField,value:unknown){return validateCustomers([{...customer,[field]:value}])[0][field]}
export async function updateLinkedChatCustomer(db:SupabaseClient,owner:string,channel:ChatChannel,key:string,customerId:string,field:ChatProfileField,expected:string|null,next:unknown){
 const profile=await readChatProfile(db,owner,channel,key);
 if(!profile.customer||profile.customer.id!==customerId||profile.customer[field]!==expected)throw Error("ข้อมูลเปลี่ยนแล้ว กรุณาตรวจใหม่");
 const value=validatedProfileValue(profile.customer,field,next);
 let q=db.from("synapse_test_customers").update({[field]:value}).eq("owner_id",owner).eq("id",customerId);
 q=expected===null?q.is(field,null):q.eq(field,expected);
 const saved=await q.select("id,"+field).maybeSingle();
 if(saved.error||!saved.data||(saved.data as unknown as Record<string,unknown>)[field]!==value)throw Error("บันทึกไม่สำเร็จหรือข้อมูลเปลี่ยนแล้ว");
 const after=await readChatProfile(db,owner,channel,key);
 if(after.customer?.id!==customerId||after.customer[field]!==value)throw Error("ยังยืนยันข้อมูลที่บันทึกไม่ได้");
 return after;
}
/** The manager uses distinct IDs. This is an owner-confirmed link, never inferred from a name or Messaging API ID. */
export async function updateLinkedManagerUrl(db:SupabaseClient,owner:string,channel:ChatChannel,key:string,customerId:string,expected:string|null,next:unknown){
 const profile=await readChatProfile(db,owner,channel,key);
 if(!profile.managerLinkReady||!profile.customer||profile.customer.id!==customerId||!profile.channels.includes("line")||profile.managerStoredLink!==expected)throw Error("ยังไม่พร้อมบันทึกลิงก์หรือข้อมูลเปลี่ยนแล้ว");
 const value=next===null?null:validLineManagerLink(next);
 if(next!==null&&!value)throw Error("ลิงก์ห้อง LINE OA ไม่ถูกต้อง");
 let q=db.from("synapse_test_customers").update({line_manager_url:value}).eq("owner_id",owner).eq("id",customerId);
 q=expected===null?q.is("line_manager_url",null):q.eq("line_manager_url",expected);
 const saved=await q.select("id,line_manager_url").maybeSingle();
 if(saved.error||!saved.data||saved.data.line_manager_url!==value)throw Error("บันทึกลิงก์ไม่สำเร็จ อาจซ้ำกับลูกค้ารายอื่น");
 const after=await readChatProfile(db,owner,channel,key);
 if(after.customer?.id!==customerId||after.managerStoredLink!==value)throw Error("ยังยืนยันลิงก์ที่บันทึกไม่ได้");
 return after;
}
