import {businessSections} from "@/lib/owner-business-sections";
// One source of truth for Owner menu paths and Assistant-supported actions.
// New Owner features must add a validated capability here in the same change.
export const ownerCapabilities = {
 profile: { label:"ข้อมูลธุรกิจ",path:"/admin/business-form-preview",aliases:["ข้อมูลธุรกิจ","ข้อมูลร้าน","ข้อมูลพื้นฐาน"],actions:["profile","hours","hours_copy","hours_exception","holiday","holiday_year","pin","map_search","remove_logo","replace_logo","availability","harness_review","harness_preview"]},
 catalog: {label:"สินค้าและวัตถุดิบ",path:"/admin/business-catalog-preview",aliases:["สินค้าและวัตถุดิบ","คลังวัตถุดิบ","สินค้า","วัตถุดิบ","นโยบายการขาย"],actions:["product","material","family","decoration","policy","catalog_media","catalog_upload","catalog_demo","catalog_search","catalog_color_sample","catalog_internal_cost","bulk_selling_price","image_generate","image_edit","image_save_product","image_create_product","image_history","image_download","image_preferences"]},
 showcase: {label:"แค็ตตาล็อกสินค้า",path:"/admin/business-showcase-preview",aliases:["แค็ตตาล็อกสินค้า","แคตตาล็อก","แค็ตตาล็อก"],actions:["presentation","catalog_media","catalog_upload","catalog_publication","catalog_link"]},
 customers: {label:"ลูกค้าและ Chat",path:"/admin/customer-chat-preview",aliases:["ลูกค้าและ chat","ลูกค้าและแชต","ลูกค้าและแชท","แชต","แชท","ลูกค้า"],actions:["line_draft","line_push","line_copy","customer_import","customer_create","crm_link","crm_profile","crm_manager_link","quote_request_state","customer_search","line_control","line_quota_read","chat_sound"]},
 jobs: {label:"จัดการงาน",path:"/admin/jobs-preview",aliases:["จัดการงาน","งาน","จ๊อบ","job","รายการงาน"],actions:["job_search","job_create_request","job_edit_details","job_mark_quoted","job_confirm_order","job_set_status","job_add_event","job_add_step","job_edit_workflow","job_reassign_customer","job_set_job_photo","job_create_direct","job_production_draft","job_set_step_done","job_add_payment","job_verify_payment","job_evidence_upload","job_evidence_download","job_chat_history"]},
 webchat: {label:"Web Chat",path:"/admin/customer-chat-preview?channel=web",aliases:["web chat","เว็บแชต","เว็บแชท","แชตหน้าร้าน"],actions:["webchat_reply","web_waiting","web_sender","crm_profile","crm_manager_link","quote_request_state"]},
 staff: {label:"พนักงานและสิทธิ์",path:"/admin/staff-preview",aliases:["พนักงานและสิทธิ์","ทะเบียนทีม","รายชื่อทีม","ผู้รับผิดชอบ","พนักงาน"],actions:["staff_read","staff_create","staff_edit","staff_pause","staff_restore"]},
 credits: {label:"AI Credit",path:"/admin/ai-credit-preview",aliases:["ai credit","เครดิต ai","เครดิต"],actions:["credit_read","credit_history","usage_history"]},
} as const;
export type OwnerScreen=keyof typeof ownerCapabilities;
export function ownerRouteForLabel(label:string){return Object.values(ownerCapabilities).find(c=>c.label===label)?.path??null;}
export function ownerNavigationCommand(text:string):{path:string;label:string}|null{
 const q=text.trim().replace(/^(?:ช่วย|กรุณา)\s*/,"").replace(/^(?:เปิด|ไปที่|ไป|แสดง|ขอดู)\s*(?:หน้า|เมนู)?\s*/i,"").replace(/\s*(?:ให้หน่อย|หน่อย|ค่ะ|ครับ)$/,"").trim().toLowerCase();
 if(q===text.trim().toLowerCase())return null;
 if(["แจ้งเตือนลูกค้า","ข้อความใหม่","การแจ้งเตือนลูกค้า"].includes(q))return {path:ownerCapabilities.customers.path+"?alerts=1",label:"แจ้งเตือนลูกค้า"};
 if(["นโยบายการตอบ","แนวทางการตอบ","การรับลูกค้า","การตอบลูกค้า","ตั้งค่า ai admin","ตั้งค่านโยบายการตอบ"].includes(q))return {path:ownerCapabilities.profile.path+"#section-6",label:"การตอบลูกค้า"};
 if(["ปฏิทินรายปี","ปฏิทินวันหยุด","วันหยุดประจำปี"].includes(q))return {path:ownerCapabilities.profile.path+"?calendar=1",label:"ปฏิทินวันหยุด"};
 if(["ตั้งค่าแค็ตตาล็อก","แก้ข้อความแค็ตตาล็อก"].includes(q))return {path:ownerCapabilities.showcase.path+"?edit=1",label:"ตั้งค่าแค็ตตาล็อก"};
 if(["ตัวอย่างในมุมมองลูกค้า","มุมมองลูกค้า","ตัวอย่างแค็ตตาล็อก"].includes(q))return {path:"/admin/customer-catalog-preview",label:"ดูตัวอย่างลูกค้า"};
 if(["แผนที่","ตำแหน่งธุรกิจ","ตำแหน่งบนแผนที่","ปักหมุด"].includes(q))return {path:ownerCapabilities.profile.path+"?map=1",label:"ค้นหาหรือปักหมุด"};
 const sectionNames=businessSections.map(s=>s.title);
 const sectionIndex=sectionNames.indexOf(q);if(sectionIndex>=0&&q)return {path:ownerCapabilities.profile.path+"#section-"+sectionIndex,label:sectionNames[sectionIndex]};
 const view=({"รายการสินค้า":"products","คลังวัตถุดิบ":"materials","คลังงานตกแต่ง":"decorations","นโยบายการขาย":"policy"} as Record<string,string>)[q];if(view)return {path:ownerCapabilities.catalog.path+"?view="+view,label:q};
 if(["รายการเครดิต","ประวัติเครดิต","การใช้ ai","ประวัติการใช้ ai"].includes(q))return {path:ownerCapabilities.credits.path+"?tab="+(q.includes("เครดิต")?"ledger":"usage"),label:q};
 if(["ทะเบียนลูกค้า","รายชื่อลูกค้า"].includes(q))return {path:ownerCapabilities.customers.path+"?view=customers",label:"ทะเบียนลูกค้า"};
 for(const c of Object.values(ownerCapabilities))if((c.aliases as readonly string[]).includes(q))return {path:c.path,label:c.label};
 return null;
}
export const availableOwnerCapabilities=()=>Object.values(ownerCapabilities).map(c=>({page:c.label,path:c.path,actions:c.actions}));

/** Only known internal Owner screens can be opened by the app. */
export function ownerScreenForPath(path:string,origin:string):OwnerScreen|null {
 try{
  const url=new URL(path,origin);if(url.origin!==origin)return null;
  if(url.pathname===ownerCapabilities.customers.path&&url.searchParams.get("channel")==="web")return "webchat";
  return (Object.entries(ownerCapabilities).find(([,c])=>new URL(c.path,origin).pathname===url.pathname)?.[0] as OwnerScreen|undefined)??null;
 }catch{return null;}
}
