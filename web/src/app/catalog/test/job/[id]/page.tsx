import {webContext,customer} from "@/lib/web-chat/session";
import {validStatusJobId,projectCustomerJobStatus} from "@/lib/customer-job-status";
import Link from "next/link"; import {testCatalogPath} from "@/lib/catalog/public-url";
export const dynamic="force-dynamic";
export const metadata={title:"ติดตามสถานะงาน",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function CustomerJobStatusPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const ctx=validStatusJobId(id)?await webContext():null;
 const user=ctx?await customer(ctx):null;
 let status=null;
 if(ctx&&user){
  const identity=await ctx.db.from("synapse_test_customer_identities").select("customer_id").eq("owner_id",ctx.owner).eq("channel","web").eq("identity_key",user.id).maybeSingle();
  if(!identity.error&&identity.data){
   const result=await ctx.db.from("synapse_test_jobs").select("job_number,status,due_date").eq("owner_user_id",ctx.owner).eq("customer_id",identity.data.customer_id).eq("id",id).maybeSingle();
   if(!result.error&&result.data)status=projectCustomerJobStatus(result.data);
  }
 }
 return <main style={{maxWidth:560,margin:"40px auto",padding:20,color:"#254b35",fontFamily:"inherit"}}><h1 style={{fontSize:24,fontWeight:700,marginBottom:16}}>ติดตามสถานะงาน</h1>
 {status?<section style={{padding:20,border:"1px solid #cbded1",borderRadius:16,background:"#f5faf6"}}><h2 style={{fontSize:20,fontWeight:650}}>{status.jobNumber}</h2><p style={{marginTop:20}}>สถานะงาน</p><strong style={{display:"block",fontSize:24,marginBottom:14}}>{status.status}</strong>{status.dueDate&&<p>กำหนดส่ง: {status.dueDate}</p>}<p style={{marginTop:16,fontSize:14}}>หากมีข้อสงสัย ติดต่อร้านผ่าน Web Chat ได้ค่ะ</p></section>:ctx&&!user?<><p>กรุณาเข้าสู่ระบบด้วย LINE ที่ใช้ติดต่อร้าน เพื่อยืนยันว่าคุณมีสิทธิ์ดูงานนี้</p><a style={{display:"inline-block",padding:12,marginTop:15,background:"#207943",color:"white",borderRadius:8}} href={"/api/catalog/web-chat/login?job="+encodeURIComponent(id)}>เข้าสู่ระบบด้วย LINE</a></>:<p>ไม่พบงานหรือคุณไม่มีสิทธิ์เข้าถึง</p>}
 <Link style={{display:"block",marginTop:24,textDecoration:"underline"}} href={testCatalogPath+"?chat=1"}>กลับไปยังหน้าร้าน</Link></main>;
}