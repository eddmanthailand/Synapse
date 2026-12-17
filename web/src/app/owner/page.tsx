import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";

export default async function OwnerHome() {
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
    <main className="owner-shell">
      <header className="owner-header">
        <Link className="owner-brand" href="/" aria-label="Synapse home">
          <span className="brand-mark small" aria-hidden="true">
            S
          </span>
          Synapse
        </Link>
        <span className="owner-session">บัญชี Owner คนแรก</span>
      </header>

      <section className="owner-welcome">
        <p className="eyebrow dark-eyebrow">WORKSPACE</p>
        <h1>เข้าสู่ระบบสำเร็จ</h1>
        <p>
          บัญชี <strong>{signedInEmail}</strong> ผ่านการยืนยันสำหรับ Owner
          คนแรกแล้ว
        </p>
      </section>

      <section className="next-step-card" aria-labelledby="next-step-title">
        <div className="step-number">01</div>
        <div>
          <p className="eyebrow dark-eyebrow">ขั้นตอนถัดไป</p>
          <h2 id="next-step-title">ตั้งค่าข้อมูลธุรกิจ</h2>
          <p>
            ขั้นต่อไปจะเชื่อม workspace กับ tenant ใน Supabase
            และให้คุณเริ่มบันทึกข้อมูลธุรกิจ บริการ และช่องทางติดต่อ
          </p>
        </div>
        <span className="coming-soon">กำลังพัฒนา</span>
      </section>

      <p className="owner-footnote">
        พื้นที่นี้จำกัดไว้สำหรับบัญชี Owner ที่กำหนดใน environment เท่านั้น
      </p>
    </main>
  );
}
