import {testServer} from "@/lib/ai/test-server";

export const defaultFileQuota=50_000_000;
export function remainingPercent(used:number,limit:number,held=0){
 if(!Number.isFinite(used)||!Number.isFinite(limit)||!Number.isFinite(held)||limit<=0)return 0;
 return Math.max(0,Math.min(100,Math.floor(100*(limit-Math.max(0,used)-Math.max(0,held))/limit)));
}

export class StorageQuotaError extends Error{
 constructor(message:string,readonly status:403|409|503){super(message);this.name="StorageQuotaError";}
}
export async function reserveStorage(owner:string,files:readonly Blob[]){
 if(!owner||owner!==process.env.SYNAPSE_LINE_TEST_OWNER_ID)throw new StorageQuotaError("ไม่มีสิทธิ์ใช้งาน",403);
 const db=testServer();
 if(!db)throw new StorageQuotaError("ระบบพื้นที่จัดเก็บยังไม่พร้อม",503);
 const bytes=files.reduce((n,f)=>n+f.size,0),id=crypto.randomUUID();
 if(!Number.isSafeInteger(bytes)||bytes<=0||bytes>20_000_000)throw new StorageQuotaError("ขนาดไฟล์ไม่ถูกต้อง",409);
 const {data,error}=await db.rpc("reserve_owner_storage",{p_owner:owner,p_request:id,p_bytes:bytes});
 if(error)throw new StorageQuotaError("ตรวจสอบพื้นที่จัดเก็บไม่ได้ กรุณาลองใหม่",503);
 if(data!==true)throw new StorageQuotaError("พื้นที่คงเหลือไม่เพียงพอ กรุณาจัดการไฟล์ก่อน",409);
 return {db,release:async()=>{
  // A failed release must not turn a successful write into an apparent failure;
  // the reservation remains conservative until its database expiry.
  try{await db.from("owner_storage_reservations").delete().eq("owner_id",owner).eq("request_id",id)}catch{/* expiry is the recovery path */}
 }};
}
export function quotaErrorResponse(error:unknown){
 return Response.json({error:error instanceof StorageQuotaError?error.message:"ตรวจสอบพื้นที่จัดเก็บไม่ได้ กรุณาลองใหม่"},{status:error instanceof StorageQuotaError?error.status:503});
}
