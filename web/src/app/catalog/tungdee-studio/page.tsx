import { notFound } from "next/navigation";
import { CustomerCatalogView } from "@/components/customer-catalog-preview";
import { publishedTestCatalog } from "@/lib/catalog/public-test";
export const dynamic="force-dynamic";
export const metadata={title:"ถุงดี สตูดิโอ · แค็ตตาล็อกสินค้า",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{product?:string}>}){
 const ctx=await publishedTestCatalog();if(!ctx)notFound();
 const query=await searchParams;
 return <main className="customer-preview-full"><CustomerCatalogView catalog={ctx.catalog} lineId="@381nncre" preview={false} initialProductId={query.product}/></main>;
}
