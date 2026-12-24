import {redirect} from "next/navigation";
import {getTestOwner} from "@/lib/line/test-owner";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{customer?:string}>}){
 if(!await getTestOwner())redirect("/admin/login");
 const {customer}=await searchParams;
 const target="/admin/customer-chat-preview?channel=web";
 redirect(typeof customer==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(customer)?target+"&customer="+encodeURIComponent(customer):target);
}