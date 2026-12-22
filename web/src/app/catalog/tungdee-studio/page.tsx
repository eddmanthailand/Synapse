import {redirect} from "next/navigation";
import {testCatalogPath} from "@/lib/catalog/public-url";
export const dynamic="force-dynamic";
export default async function LegacyCatalogPage({searchParams}:{searchParams:Promise<{product?:string|string[]}>}){
 const query=await searchParams;
 redirect(testCatalogPath+(typeof query.product==="string"?"?product="+encodeURIComponent(query.product):""));
}
