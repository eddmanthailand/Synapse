import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";

const navigation = [
  { href: "/owner", label: "ภาพรวม", available: true },
  { href: "/owner/business", label: "ข้อมูลธุรกิจ", available: true },
  { href: "#", label: "สินค้าและบริการ", available: false },
  { href: "#", label: "AI Admin", available: false },
  { href: "#", label: "Landing Page", available: false },
  { href: "#", label: "กล่องข้อความ", available: false },
  { href: "#", label: "ลูกค้าและงาน", available: false },
  { href: "#", label: "การเชื่อมต่อ", available: false },
];

export default async function OwnerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const allowedEmail = process.env.FIRST_OWNER_EMAIL?.trim().toLowerCase();

  if (!hasSupabaseConfig() || !allowedEmail) {
    redirect("/?error=setup-missing");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  const signedInEmail = data.user?.email?.trim().toLowerCase();

  if (error || !signedInEmail) {
    redirect("/");
  }

  if (signedInEmail !== allowedEmail) {
    await supabase.auth.signOut();
    redirect("/?error=owner-only");
  }

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <Link className="workspace-brand" href="/owner" aria-label="Synapse ภาพรวม">
          <span className="brand-mark small" aria-hidden="true">
            S
          </span>
          <span>Synapse</span>
        </Link>

        <p className="workspace-label">WORKSPACE</p>
        <nav className="workspace-nav" aria-label="เมนู Owner">
          {navigation.map((item) =>
            item.available ? (
              <Link className="workspace-nav-link" href={item.href} key={item.label}>
                {item.label}
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="workspace-nav-link is-unavailable"
                key={item.label}
                title="ส่วนนี้จะเปิดเมื่อพัฒนาถึงลำดับถัดไป"
              >
                {item.label}
                <span className="nav-soon">เร็ว ๆ นี้</span>
              </span>
            ),
          )}
        </nav>

        <div className="workspace-sidebar-footer">
          <span className="status-dot" aria-hidden="true" />
          พื้นที่ทดสอบส่วนตัว
        </div>
      </aside>

      <div className="workspace-main">
        <header className="workspace-topbar">
          <span className="workspace-topbar-title">พื้นที่จัดการธุรกิจ</span>
          <span className="owner-session" title={`ลงชื่อเข้าใช้ด้วย ${signedInEmail}`}>
            {signedInEmail}
          </span>
        </header>
        <main className="workspace-content">{children}</main>
      </div>
    </div>
  );
}
