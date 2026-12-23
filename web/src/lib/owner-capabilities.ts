// One source of truth for Owner menu paths and Assistant-supported actions.
// New Owner features must add a validated capability here in the same change.
export const ownerCapabilities = {
 profile: { label:"ข้อมูลธุรกิจ",path:"/admin/business-form-preview",aliases:["ข้อมูลธุรกิจ","ข้อมูลร้าน","ข้อมูลพื้นฐาน"],actions:["profile","hours","holiday","pin","remove_logo","replace_logo","availability"]},
 catalog: {label:"สินค้าและวัตถุดิบ",path:"/admin/business-catalog-preview",aliases:["สินค้าและวัตถุดิบ","คลังวัตถุดิบ","สินค้า","วัตถุดิบ","นโยบายการขาย"],actions:["product","material","family","decoration","policy","image_generate","image_edit","image_save_product"]},
 showcase: {label:"แค็ตตาล็อกสินค้า",path:"/admin/business-showcase-preview",aliases:["แค็ตตาล็อกสินค้า","แคตตาล็อก","แค็ตตาล็อก"],actions:["presentation"]},
 customers: {label:"ลูกค้าและ Chat",path:"/admin/customer-chat-preview",aliases:["ลูกค้าและ chat","ลูกค้าและแชต","ลูกค้าและแชท","แชต","แชท","ลูกค้า"],actions:["line_draft","line_push","line_copy","customer_import","customer_create"]},
 jobs: {label:"จัดการงาน",path:"/admin/jobs-preview",aliases:["จัดการงาน","งาน","จ๊อบ","job","รายการงาน"],actions:["job_search","job_create_request","job_edit_details","job_mark_quoted","job_confirm_order","job_set_status","job_add_event","job_add_step","job_set_step_done","job_add_payment","job_verify_payment"]},
 webchat: {label:"Web Chat",path:"/admin/web-chat",aliases:["web chat","เว็บแชต","เว็บแชท","แชตหน้าร้าน"],actions:["webchat_reply"]},
 credits: {label:"AI Credit",path:"/admin/ai-credit-preview",aliases:["ai credit","เครดิต ai","เครดิต"],actions:["credit_read"]},
} as const;
export type OwnerScreen=keyof typeof ownerCapabilities;
export function ownerRouteForLabel(label:string){return Object.values(ownerCapabilities).find(c=>c.label===label)?.path??null;}
export function ownerNavigationCommand(text:string):{path:string;label:string}|null{
 const q=text.trim().replace(/^(?:ช่วย|กรุณา)\s*/,"").replace(/^(?:เปิด|ไปที่|ไป|แสดง|ขอดู)\s*(?:หน้า|เมนู)?\s*/i,"").replace(/\s*(?:ให้หน่อย|หน่อย|ค่ะ|ครับ)$/,"").trim().toLowerCase();
 if(q===text.trim().toLowerCase())return null;
 if(["แจ้งเตือนลูกค้า","ข้อความใหม่","การแจ้งเตือนลูกค้า"].includes(q))return {path:ownerCapabilities.customers.path+"?alerts=1",label:"แจ้งเตือนลูกค้า"};
 if(["แผนที่","ตำแหน่งธุรกิจ","ตำแหน่งบนแผนที่","ปักหมุด"].includes(q))return {path:ownerCapabilities.profile.path+"?map=1",label:"ค้นหาหรือปักหมุด"};
 if(["ทะเบียนลูกค้า","รายชื่อลูกค้า"].includes(q))return {path:ownerCapabilities.customers.path+"?view=customers",label:"ทะเบียนลูกค้า"};
 for(const c of Object.values(ownerCapabilities))if((c.aliases as readonly string[]).includes(q))return {path:c.path,label:c.label};
 return null;
}
export const availableOwnerCapabilities=()=>Object.values(ownerCapabilities).map(c=>({page:c.label,path:c.path,actions:c.actions}));
