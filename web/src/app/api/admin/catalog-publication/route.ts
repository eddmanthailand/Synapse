import {getTestOwner} from "@/lib/line/test-owner";
import {catalogServer,testCatalogUrl} from "@/lib/catalog/public-test";
export const dynamic="force-dynamic";
export async function GET(){
 const ctx=await getTestOwner(),db=catalogServer();
 if(!ctx||!db)return Response.json({error:"ไม่มีสิทธิ์"},{status:403});
 const {data,error}=await db.from("line_test_catalog_publication").select("enabled").eq("owner_id",ctx.owner).maybeSingle();
 if(error)return Response.json({error:"ตรวจสถานะไม่สำเร็จ"},{status:503});
 return Response.json({published:!!data?.enabled,url:data?.enabled?testCatalogUrl:null},{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(request:Request){
 const ctx=await getTestOwner(),db=catalogServer();
 if(!ctx||!db||!request.headers.get("content-type")?.includes("application/json")||(request.headers.get("origin")&&request.headers.get("origin")!==new URL(request.url).origin))return Response.json({error:"ไม่มีสิทธิ์"},{status:403});
 const body=await request.json().catch(()=>null);
 if(typeof body?.enabled!=="boolean")return Response.json({error:"ข้อมูลไม่ถูกต้อง"},{status:400});
 const row={owner_id:ctx.owner,slug:"tungdee-studio",enabled:body.enabled,updated_at:new Date().toISOString()};
 if(Object.hasOwn(body,"expectedUpdatedAt")){
  const version=body.expectedUpdatedAt;if(version!==null&&typeof version!=="string")return Response.json({error:"รุ่นข้อมูลไม่ถูกต้อง"},{status:400});
  const saved=version===null?await db.from("line_test_catalog_publication").insert(row).select("enabled").maybeSingle():await db.from("line_test_catalog_publication").update(row).eq("owner_id",ctx.owner).eq("updated_at",version).select("enabled").maybeSingle();
  if(saved.error||!saved.data)return Response.json({error:"ข้อมูลเปลี่ยนแล้ว กรุณาตรวจใหม่"},{status:409});
  return Response.json({published:body.enabled,url:body.enabled?testCatalogUrl:null});
 }
 const {error}=await db.from("line_test_catalog_publication").upsert(row,{onConflict:"owner_id"});
 return error?Response.json({error:"บันทึกไม่สำเร็จ"},{status:503}):Response.json({published:body.enabled,url:body.enabled?testCatalogUrl:null});
}
