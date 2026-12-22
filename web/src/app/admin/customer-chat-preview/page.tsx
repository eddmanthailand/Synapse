import { redirect } from "next/navigation";
import OwnerPreviewWorkspace from "@/components/owner-preview-workspace";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export default async function Page() {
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
