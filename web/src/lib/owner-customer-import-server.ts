import type {SupabaseClient} from "@supabase/supabase-js";
import {previewCustomers,validateCustomers,customerKey,type Customer} from "@/lib/owner-customers";
/** Read-only complete owner-scoped duplicate preview; confirmation still rechecks atomically. */
export async function readCustomerImportPreview(db:SupabaseClient,owner:string,raw:unknown){
 const candidates=validateCustomers(raw),existing:Customer[]=[];
 for(let start=0;start<10000;start+=500){const {data,error}=await db.from("synapse_test_customers").select("id,display_name,phone,email,company").eq("owner_id",owner).order("id").range(start,start+499);if(error||!data)throw Error("ตรวจข้อมูลซ้ำไม่สำเร็จ");existing.push(...data.map(c=>({...c,notes:null})));if(data.length<500)break;if(start===9500)throw Error("ทะเบียนลูกค้าเกินขอบเขตการทดลอง");}
 return previewCustomers(candidates,existing);
}

/** Read-only exact normalized name/company matches, no contacts disclosed to reviewer. */
export async function matchKnownCustomers(db:SupabaseClient,owner:string,terms:string[]){
 const keys=new Set(terms.map(customerKey).filter(Boolean));if(!keys.size)return [];
 const matches:{id:string;display_name:string;company:string|null;matchedOn:string[]}[]=[];
 for(let start=0;start<10000;start+=500){const {data,error}=await db.from("synapse_test_customers").select("id,display_name,company").eq("owner_id",owner).order("id").range(start,start+499);if(error||!data)throw Error("ตรวจทะเบียนลูกค้าไม่สำเร็จ");for(const c of data){const matchedOn=[...(keys.has(customerKey(c.display_name))?["display_name"]:[]),...(keys.has(customerKey(c.company))?["company"]:[])];if(matchedOn.length)matches.push({id:c.id,display_name:c.display_name,company:c.company,matchedOn});}if(data.length<500)break;if(start===9500)throw Error("ทะเบียนลูกค้าเกินขอบเขตการทดลอง");}
 return matches.slice(0,50);
}
