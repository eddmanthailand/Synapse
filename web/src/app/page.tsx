import GoogleSignInButton from "@/components/google-sign-in-button";
import { headers } from "next/headers";
import { getPublicAppOrigin } from "@/lib/public-app-origin";

type PageProps = {
  searchParams: Promise<{ error?: string }>;
};

const errorMessages: Record<string, string> = {
  "owner-only": "บัญชีนี้ยังไม่ได้รับอนุญาตให้เข้าใช้งานพื้นที่ทดสอบ",
  "setup-missing": "ยังตั้งค่าการเชื่อมต่อ Supabase หรือบัญชี Owner คนแรกไม่ครบ",
  "auth-failed": "เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง",
  "auth-code-missing": "Google ไม่ได้ส่งรหัสยืนยันกลับมา กรุณาลองอีกครั้ง",
  "oauth-provider-error": "Google ยังยืนยันการเข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง",
  "auth-exchange-failed": "ได้รับการตอบกลับจาก Google แล้ว แต่สร้างเซสชันไม่สำเร็จ กรุณาลองอีกครั้ง",
};

export default async function Home({ searchParams }: PageProps) {
  const { error } = await searchParams;
  const redirectOrigin = getPublicAppOrigin(await headers());
  const supabaseReady = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
      process.env.FIRST_OWNER_EMAIL,
  );

  return (
    <main className="auth-shell">
      <section className="brand-panel" aria-labelledby="brand-title">
        <div className="brand-mark" aria-hidden="true">
          S
        </div>
        <div className="brand-copy">
          <p className="eyebrow">SYNAPSE BUSINESS PLATFORM</p>
          <h1 id="brand-title">
            ให้ธุรกิจของคุณ
            <br />
            ทำงานเป็นระบบ
          </h1>
          <p className="brand-description">
            พื้นที่เดียวสำหรับดูแลข้อมูลธุรกิจ บริการ ลูกค้า และ AI
            ผู้ช่วยที่ตอบจากข้อมูลของคุณ
          </p>
        </div>
        <div className="brand-footnote">
          <span className="status-dot" />
          พื้นที่ทดสอบสำหรับเจ้าของธุรกิจคนแรก
        </div>
        <div className="decorative-orbit orbit-one" aria-hidden="true" />
        <div className="decorative-orbit orbit-two" aria-hidden="true" />
        <div className="decorative-grid" aria-hidden="true" />
      </section>

      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-card">
          <div className="mobile-brand">
            <span className="brand-mark small" aria-hidden="true">
              S
            </span>
            <span>Synapse</span>
          </div>
          <p className="eyebrow dark-eyebrow">OWNER WORKSPACE</p>
          <h2 id="login-title">ยินดีต้อนรับ</h2>
          <p className="login-description">
            เข้าสู่ระบบเพื่อเริ่มจัดการธุรกิจของคุณ
          </p>

          {error && errorMessages[error] ? (
            <div className="notice error-notice" role="alert">
              {errorMessages[error]}
            </div>
          ) : null}

          {!supabaseReady ? (
            <div className="notice setup-notice" role="status">
              <strong>กำลังเตรียมการเชื่อมต่อ</strong>
              <span>
                หน้าเข้าสู่ระบบพร้อมแล้ว เมื่อเพิ่มค่า Supabase และอีเมล Owner
                ใน environment จึงจะเริ่ม OAuth ได้
              </span>
            </div>
          ) : null}

          <GoogleSignInButton enabled={supabaseReady} redirectOrigin={redirectOrigin} />

          <p className="privacy-note">
            ใช้บัญชี Google ที่กำหนดไว้สำหรับ Owner คนแรกเท่านั้น
          </p>
          <div className="login-divider" />
          <p className="login-footer">
            การเข้าสู่ระบบเป็นการทดสอบภายใน ข้อมูลจะบันทึกใน workspace ของคุณ
          </p>
        </div>
        <div className="login-meta">
          <span>© 2025 Synapse</span>
          <span>ระบบจัดการธุรกิจและ AI</span>
        </div>
      </section>
    </main>
  );
}
