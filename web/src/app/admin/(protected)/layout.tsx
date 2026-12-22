import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import AdminAssistantWorkspace from "@/components/admin-assistant-workspace";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const allowedEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  if (!hasSupabaseConfig() || !allowedEmail) redirect("/admin/login");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  const signedInEmail = data.user?.email?.trim().toLowerCase();
  if (error || !signedInEmail) redirect("/admin/login");
  if (signedInEmail !== allowedEmail) {
    await supabase.auth.signOut();
    redirect("/admin/login?error=admin-only");
  }

  return <AdminAssistantWorkspace>{children}</AdminAssistantWorkspace>;
}
