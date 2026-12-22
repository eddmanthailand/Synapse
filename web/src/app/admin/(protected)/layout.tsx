import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import AdminAssistantWorkspace from "@/components/admin-assistant-workspace";
import SynapseLogo from "@/components/synapse-logo";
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

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <Link aria-label="Synapse Admin" className="workspace-brand" href="/admin">
          <SynapseLogo />
          <span className="workspace-brand-role">ADMIN</span>
        </Link>
        <p className="workspace-label">SUPER ADMIN</p>
        <nav className="workspace-nav" aria-label="เมนู Super Admin">
          <span className="workspace-nav-link">ภาพรวมระบบ</span>
          <Link className="workspace-nav-link" href="/admin/connections">การเชื่อมต่อ</Link>
          <Link className="workspace-nav-link" href="/admin/ai-model">AI Model</Link>
          <Link className="workspace-nav-link" href="/admin/business-forms">ฟอร์มธุรกิจ</Link>
          <span className="workspace-nav-link is-unavailable">Owner และบริการ</span>
          <span className="workspace-nav-link is-unavailable">Landing Page</span>
        </nav>
      </aside>
      <AdminAssistantWorkspace>{children}</AdminAssistantWorkspace>
    </div>
  );
}
