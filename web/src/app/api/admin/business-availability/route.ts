import {getTestOwner} from "@/lib/line/test-owner";
import {recordOwnerNotice} from "@/lib/owner-assistant-notifications";
import {activeAvailability,validateAvailability,availabilityTime} from "@/lib/business-availability";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
export async function GET(){
 const ctx=await getTestOwner();if(!ctx)return Response.json({error:"ไม่มีสิทธิ์ใช้งาน"},{status:403,headers});
 const {data,error}=await ctx.db.from("business_availability_override").select("mode,until_at").eq("owner_id",ctx.owner).eq("template_id","make-to-order").maybeSingle();
 if(error)return Response.json({error:"โหลดสถานะไม่สำเร็จ"},{status:503,headers});
 return Response.json({availability:activeAvailability(data)},{headers});
}
export async function PUT(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return Response.json({error:"คำขอไม่ถูกต้อง"},{status:403,headers});
 const ctx=await getTestOwner();if(!ctx)return Response.json({error:"ไม่มีสิทธิ์ใช้งาน"},{status:403,headers});
 const now=new Date();let command;try{command=validateAvailability(await req.json(),now);}catch{command=null;}
 if(!command)return Response.json({error:"ระบุเวลาสิ้นสุดในอนาคตไม่เกิน 24 ชั่วโมง หรือเลือกไม่ทราบเวลากลับสำหรับการปิด"},{status:400,headers});
 const query=ctx.db.from("business_availability_override");
 if(command.mode==="clear"){
  const {error}=await query.delete().eq("owner_id",ctx.owner).eq("template_id","make-to-order");if(error)return Response.json({error:"ล้างสถานะไม่สำเร็จ"},{status:503,headers});
  await recordOwnerNotice(ctx.owner,crypto.randomUUID(),"กลับไปใช้เวลาทำการตามปกติแล้ว","/admin/business-form-preview");
  return Response.json({availability:null},{headers});
 }
 const {error}=await query.upsert({owner_id:ctx.owner,template_id:"make-to-order",mode:command.mode,until_at:command.until,updated_at:now.toISOString()},{onConflict:"owner_id,template_id"});
 if(error)return Response.json({error:"บันทึกสถานะไม่สำเร็จ"},{status:503,headers});
 await recordOwnerNotice(ctx.owner,crypto.randomUUID(),(command.mode==="closed"?"ไม่สะดวกพบลูกค้าชั่วคราว":"เปิดร้านชั่วคราว")+(command.until?" ถึง "+availabilityTime(command.until):" ยังไม่ทราบเวลากลับ"),"/admin/business-form-preview");
 return Response.json({availability:command},{headers});
}
