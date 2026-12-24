import type {SupabaseClient} from "@supabase/supabase-js";
import {previewCustomers,validateCustomers,type Customer} from "@/lib/owner-customers";
/** Read-only complete owner-scoped duplicate preview; confirmation still rechecks atomically. */
export async function readCustomerImportPreview(db:SupabaseClient,owner:string,raw:unknown){
 const candidates=validateCustomers(raw),existing:Customer[]=[];
 for(let start=0;start<10000;start+=500){const {data,error}=await db.from("synapse_test_customers").select("id,display_name,phone,email,company").eq("owner_id",owner).order("id").range(start,start+499);if(error||!data)throw Error("ตรวจข้อมูลซ้ำไม่สำเร็จ");existing.push(...data.map(c=>({...c,notes:null})));if(data.length<500)break;if(start===9500)throw Error("ทะเบียนลูกค้าเกินขอบเขตการทดลอง");}
 return previewCustomers(candidates,existing);
}
