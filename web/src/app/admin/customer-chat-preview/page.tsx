import { redirect } from "next/navigation";
import OwnerPreviewWorkspace from "@/components/owner-preview-workspace";
import {getTestOwner} from "@/lib/line/test-owner";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{channel?:string;view?:string;customer?:string}>}) {
  const query = await searchParams;
  if(query.channel==="web" && query.view!=="customers"){
    if(!await getTestOwner()) redirect("/admin/login");
    return <OwnerPreviewWorkspace key={"web:"+String(query.customer??"")} screen="webchat"/>;
  }
  if (!hasSupabaseConfig() || !process.env.SUPER_ADMIN_EMAIL)
    redirect("/admin/login");
  const client = await createClient();
  const { data, error } = await client.auth.getUser();
  if (
    error ||
    !data.user ||
    data.user.email?.trim().toLowerCase() !==
      process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase()
  )
    redirect("/admin/login");
  return <OwnerPreviewWorkspace screen="customers" />;
}
