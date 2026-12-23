import {ready} from "@/lib/web-chat/session";
import {notFound} from "next/navigation";
import {CustomerCatalogView} from "@/components/customer-catalog-preview";
import {publishedTestCatalog} from "@/lib/catalog/public-test";
import {sandboxTemplateIds,type SandboxTemplateId} from "@/lib/business-template-sandbox";
export const dynamic="force-dynamic";
export const metadata={title:"แค็ตตาล็อกสินค้า · Synapse Test",robots:{index:false,follow:false}};
export default async function Page({params,searchParams}:{params:Promise<{template:string}>;searchParams:Promise<{product?:string;chat?:string}>}){
 const {template}=await params;
 if(!sandboxTemplateIds.includes(template as SandboxTemplateId))notFound();
 const ctx=await publishedTestCatalog(template as SandboxTemplateId);if(!ctx)notFound();
 const query=await searchParams;
 return <main className="customer-preview-full"><CustomerCatalogView catalog={ctx.catalog} lineId="@381nncre" preview={false} initialProductId={query.product} webChatReady={await ready(ctx)} initialChatOpen={query.chat==="1"}/></main>;
}
