import {servePublishedImage} from "@/lib/catalog/public-image";
import {sandboxTemplateIds,type SandboxTemplateId} from "@/lib/business-template-sandbox";
export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{template:string}>}){
 const {template}=await params;
 if(!sandboxTemplateIds.includes(template as SandboxTemplateId))return new Response(null,{status:404});
 return servePublishedImage(request,template as SandboxTemplateId);
}
