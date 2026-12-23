import {getTestOwner} from "@/lib/line/test-owner";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
export async function GET(){
 const ctx=await getTestOwner();
 if(!ctx)return Response.json({error:"ไม่มีสิทธิ์ใช้งาน"},{status:403,headers});
 const rows=[];
 for(let start=0;start<10_000;start+=500){
  const {data,error}=await ctx.db.from("synapse_test_customers").select("id,display_name,phone,email,company,notes,created_at").eq("owner_id",ctx.owner).order("created_at",{ascending:false}).order("id").range(start,start+499);
  if(error)return Response.json({error:"โหลดข้อมูลลูกค้าไม่สำเร็จ"},{status:503,headers});
  rows.push(...data);
  if(data.length<500)return Response.json({customers:rows},{headers});
 }
 return Response.json({error:"ทะเบียนลูกค้าเกินขอบเขตการทดลอง"},{status:503,headers});
}
