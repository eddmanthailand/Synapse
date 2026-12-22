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
  return <div className="workspace-shell"><aside className="workspace-sidebar"><Link className="workspace-brand" href="/admin/business-forms"><SynapseLogo /></Link><p className="workspace-label">พื้นที่ทดสอบ OWNER</p><nav className="workspace-nav" aria-label="เมนู Owner"><span className="workspace-nav-link is-unavailable">ภาพรวม</span><span className="workspace-nav-link">ข้อมูลธุรกิจ</span><span className="workspace-nav-link is-unavailable">สินค้าและบริการ</span><span className="workspace-nav-link is-unavailable">AI Admin</span><span className="workspace-nav-link is-unavailable">ลูกค้าและบทสนทนา</span><span className="workspace-nav-link is-unavailable">รายการงานและใบเสนอราคา</span><span className="workspace-nav-link is-unavailable">การเชื่อมต่อ</span></nav></aside><div className="workspace-main"><header className="workspace-topbar"><span className="workspace-topbar-title">พื้นที่ทดสอบ Owner</span><Link href="/admin/business-forms">กลับ Super Admin</Link></header><main className="workspace-content"><BusinessSandbox /></main></div></div>;
}
