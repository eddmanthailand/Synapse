import {getTestOwner} from "@/lib/line/test-owner";
export const dynamic="force-dynamic";
export async function GET(){
 const ctx=await getTestOwner();const headers={"Cache-Control":"private, no-store"};
 if(!ctx)return Response.json({error:"ไม่มีสิทธิ์"},{status:403,headers});
 const {data,error}=await ctx.db.from("owner_assistant_messages").select("request_id,role,body,file_names,target_path,created_at").eq("owner_id",ctx.owner).order("created_at",{ascending:false}).limit(60);
 if(error)return Response.json({error:"โหลดประวัติไม่สำเร็จ"},{status:503,headers});
 return Response.json({messages:(data??[]).reverse()},{headers});
}
