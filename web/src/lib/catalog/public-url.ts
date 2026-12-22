import {manufacturingTemplateId,type SandboxTemplateId} from "@/lib/business-template-sandbox";
export const testCatalogOrigin="https://synapse.cmidcoteam.workers.dev";
export function testCatalogPathFor(template:SandboxTemplateId){return "/catalog/test/"+template;}
export const testCatalogPath=testCatalogPathFor(manufacturingTemplateId);
export const testCatalogUrl=testCatalogOrigin+testCatalogPath;
export function publicCatalogImageUrl(id:string,format:"webp"|"jpeg"="webp",template:SandboxTemplateId=manufacturingTemplateId){return "/api/catalog/test/"+template+"/image?id="+encodeURIComponent(id)+"&format="+format;}
