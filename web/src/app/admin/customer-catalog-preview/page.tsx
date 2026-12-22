import { redirect } from "next/navigation";
import CustomerCatalogPreview from "@/components/customer-catalog-preview";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export default async function Page() {
  if (!hasSupabaseConfig() || !process.env.SUPER_ADMIN_EMAIL) redirect("/admin/login");
  const client = await createClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || data.user.email?.trim().toLowerCase() !== process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase()) redirect("/admin/login");
  return <CustomerCatalogPreview full/>;
}
