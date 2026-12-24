import {testServer} from "@/lib/ai/test-server";
import type {Catalog} from "@/lib/business-catalog";
import {costKindLabels,emptyCost,parseCost,validCostId,validCostKind,validRevision,type CostKind,type CostRow} from "./catalog-internal-cost";
const groups={product:"products",material:"materials",decoration:"decorations"} as const;
export async function listOwnerInternalCosts(owner:string){
 const db=testServer();if(!db)throw Error("ระบบต้นทุนยังไม่พร้อม");
 const [cat,costs]=await Promise.all([db.from("business_catalog_template_sandbox").select("data").eq("owner_id",owner).eq("template_id","make-to-order").maybeSingle(),db.from("synapse_test_catalog_internal_costs").select("item_kind,item_id,unit_cost_satang,cost_unit,notes,revision").eq("owner_id",owner).eq("template_id","make-to-order")]);
 if(cat.error||costs.error||!cat.data)throw Error("อ่านข้อมูลภายในไม่ได้");
 const catalog=cat.data.data as Catalog;
 return (Object.keys(groups) as CostKind[]).flatMap(kind=>(catalog[groups[kind]]??[]).map(item=>({kind,id:item.id,name:item.name,code:item.code,cost:costs.data?.find(r=>r.item_kind===kind&&r.item_id===item.id)??emptyCost()})));
}
export async function readOwnerInternalCost(owner:string,kind:CostKind,id:string){
 const items=await listOwnerInternalCosts(owner);const item=items.find(r=>r.kind===kind&&r.id===id);
 if(!item)throw Error("กรุณาบันทึกรายการสินค้า/วัตถุดิบ/งานตกแต่งก่อนกำหนดต้นทุน");
 const cost:CostRow={...parseCost(item.cost),revision:item.cost.revision};
 return {label:costKindLabels[kind]+" · "+item.name,cost};
}
export async function writeOwnerInternalCost(owner:string,raw:unknown){
 const r=raw as Record<string,unknown>;if(!r||r.confirmed!==true||!validCostKind(r.kind)||!validCostId(r.id)||!validRevision(r.expectedRevision))throw Error("กรุณายืนยันรายการและรุ่นข้อมูล");
 const cost=parseCost(r),db=testServer();if(!db)throw Error("ระบบต้นทุนยังไม่พร้อม");
 const result=await db.rpc("owner_save_catalog_internal_cost",{p_owner:owner,p_kind:r.kind,p_item:r.id,p_cost:cost.unit_cost_satang,p_unit:cost.cost_unit,p_notes:cost.notes,p_expected:r.expectedRevision});
 if(result.error)throw Error("บันทึกต้นทุนไม่ได้ กรุณาตรวจว่ารายการถูกบันทึกแล้ว");
 const saved=result.data;if(saved?.outcome==="conflict")return {outcome:"conflict" as const};
 const row=await readOwnerInternalCost(owner,r.kind,r.id);
 if(JSON.stringify(parseCost(row.cost))!==JSON.stringify(cost))throw Error("ยังยืนยันผลบันทึกไม่ได้ กรุณาโหลดใหม่");
 return {outcome:saved?.outcome??"saved",...row};
}