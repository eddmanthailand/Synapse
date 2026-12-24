import {getTestOwner} from "@/lib/line/test-owner";
import {applyOwnerStaffChange,listOwnerStaff} from "@/lib/owner-staff-server";
export const dynamic="force-dynamic";
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){const ctx=await getTestOwner();if(!ctx)return response({error:"ไม่มีสิทธิ์"},403);
 try{const active=new URL(req.url).searchParams.get("active");return response({staff:await listOwnerStaff(ctx.owner,active==="true")});}catch(e){return response({error:e instanceof Error?e.message:"อ่านข้อมูลไม่ได้"},503);}
}
export async function POST(req:Request){const ctx=await getTestOwner();if(!ctx||req.headers.get("origin")!==new URL(req.url).origin)return response({error:"ไม่มีสิทธิ์"},403);
 try{const text=await req.text();if(text.length>10000)return response({error:"ข้อมูลใหญ่เกินกำหนด"},413);const result=await applyOwnerStaffChange(ctx.owner,JSON.parse(text));return response({...result,...(result.outcome==="conflict"?{error:result.message}:{})},result.outcome==="conflict"?409:200);}catch(e){return response({error:e instanceof Error?e.message:"บันทึกไม่ได้"},400);}
}
