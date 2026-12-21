import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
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
        <Link className="workspace-brand" href="/admin">Synapse Admin</Link>
        <p className="workspace-label">SUPER ADMIN</p>
        <nav className="workspace-nav" aria-label="เมนู Super Admin">
          <span className="workspace-nav-link">ภาพรวมระบบ</span>
          <span className="workspace-nav-link is-unavailable">Owner และบริการ</span>
          <span className="workspace-nav-link is-unavailable">Landing Page</span>
        </nav>
      </aside>
      <div className="workspace-main">
        <header className="workspace-topbar">
          <span className="workspace-topbar-title">ระบบจัดการ Synapse</span>
          <span className="owner-session">Super Admin</span>
        </header>
        <main className="workspace-content">{children}</main>
      </div>
    </div>
  );
}
