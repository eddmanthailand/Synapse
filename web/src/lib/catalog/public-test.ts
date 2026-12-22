import { createClient } from "@supabase/supabase-js";
import { projectCustomerCatalog,type CustomerCatalog } from "@/lib/customer-catalog";
import { validateCatalog,type Catalog } from "@/lib/business-catalog";
import {manufacturingTemplateId,type SandboxTemplateId} from "@/lib/business-template-sandbox";
export {testCatalogPath,testCatalogOrigin,testCatalogUrl,publicCatalogImageUrl} from "./public-url";
export function catalogServer(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY;
 return url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null;
}
export async function publishedTestCatalog(template:SandboxTemplateId=manufacturingTemplateId){
 // Only the made-to-order catalog is implemented/published today. Never serve its
 // data on another template URL. Future templates need their own publication and projection.
 if(template!==manufacturingTemplateId)return null;
 const db=catalogServer(),owner=process.env.SYNAPSE_LINE_TEST_OWNER_ID;
 if(!db||!owner)return null;
 const [publication,profile,catalog]=await Promise.all([
  db.from("line_test_catalog_publication").select("enabled").eq("owner_id",owner).eq("slug","tungdee-studio").maybeSingle(),
  db.from("business_form_template_sandbox").select("data").eq("owner_id",owner).eq("template_id",template).maybeSingle(),
  db.from("business_catalog_template_sandbox").select("data").eq("owner_id",owner).eq("template_id",template).maybeSingle(),
 ]);
 if(publication.error||!publication.data?.enabled||profile.error||catalog.error||!catalog.data||validateCatalog(catalog.data.data))return null;
 const p=profile.data?.data??{};
 // Only the existing customer projection, never raw business or inventory, is serialized publicly.
 const projected=projectCustomerCatalog(catalog.data.data as Catalog,{name:typeof p.name==="string"?p.name:"",type:typeof p.type==="string"?p.type:""});
 return {db,owner,template,catalog:projected};
}
export function allowedPublicImage(catalog:CustomerCatalog,id:string){
 return catalog.presentation.heroImage?.id===id||catalog.products.some(p=>p.images.some(i=>i.id===id)||p.materials.some(m=>m.images.some(i=>i.id===id)));
}
