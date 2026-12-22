import Link from "next/link";
import { redirect } from "next/navigation";
import BusinessSandbox from "@/components/business-sandbox";
import SynapseLogo from "@/components/synapse-logo";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export default async function Page() {
  if (!hasSupabaseConfig() || !process.env.SUPER_ADMIN_EMAIL) redirect("/admin/login");
  const client = await createClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || data.user.email?.trim().toLowerCase() !== process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase()) redirect("/admin/login");
  const navigation = ["ภาพรวม", "AI Admin", "ข้อมูลธุรกิจ", "สินค้าและบริการ", "หน้าร้านและลิงก์", "ลูกค้าและบทสนทนา", "รายการงานและใบเสนอราคา", "ติดตามหลังการขาย", "การเชื่อมต่อ", "AI Credit", "แพ็กสมาชิกและการชำระเงิน", "พนักงานและสิทธิ์"];
  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar owner-preview-sidebar">
        <div className="workspace-brand"><SynapseLogo /></div>
        <p className="workspace-label">พื้นที่ทดสอบ OWNER</p>
        <nav className="workspace-nav" aria-label="เมนู Owner">
          {navigation.map((label) => label === "ข้อมูลธุรกิจ" ? (
            <Link aria-current="page" className="workspace-nav-link owner-preview-current" href="/admin/business-form-preview" key={label}>{label}</Link>
          ) : (
            <span aria-disabled="true" className="workspace-nav-link is-unavailable" key={label} title="เมนูนี้ยังไม่เปิดใช้งาน">{label}</span>
          ))}
        </nav>
      </aside>
      <div className="workspace-main">
        <header className="workspace-topbar"><span className="workspace-topbar-title">พื้นที่ทดสอบ Owner</span><Link href="/admin/business-forms">กลับ Super Admin</Link></header>
        <main className="workspace-content"><BusinessSandbox /></main>
      </div>
    </div>
  );
}
