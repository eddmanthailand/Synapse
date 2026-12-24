import GoogleSignInButton from "@/components/google-sign-in-button";
import SynapseLogo from "@/components/synapse-logo";
import { headers } from "next/headers";
import { getPublicAppOrigin } from "@/lib/public-app-origin";

type PageProps = { searchParams: Promise<{ error?: string; next?:string }> };

const errorMessages: Record<string, string> = {
  "admin-only": "บัญชีนี้ไม่มีสิทธิ์เข้าใช้งาน Super Admin",
  "auth-failed": "เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง",
  "auth-code-missing": "Google ไม่ได้ส่งรหัสยืนยันกลับมา กรุณาลองอีกครั้ง",
  "oauth-provider-error": "Google ยังยืนยันการเข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง",
  "auth-exchange-failed": "ได้รับการตอบกลับจาก Google แล้ว แต่สร้างเซสชันไม่สำเร็จ กรุณาลองอีกครั้ง",
};

export default async function AdminLogin({ searchParams }: PageProps) {
  const { error,next } = await searchParams;
  const redirectOrigin = getPublicAppOrigin(await headers());
  const ready = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
      process.env.SUPER_ADMIN_EMAIL,
  );

  return (
    <main className="auth-shell">
      <section className="login-panel" aria-labelledby="admin-login-title">
        <div className="login-card">
          <SynapseLogo className="auth-login-brand" />
          <p className="eyebrow dark-eyebrow">SYNAPSE ADMINISTRATION</p>
          <h1 id="admin-login-title">เข้าสู่ระบบ Super Admin</h1>
          <p className="login-description">สำหรับดูแลระบบและบริการของ Synapse</p>
          {error && errorMessages[error] ? (
            <div className="notice error-notice" role="alert">
              {errorMessages[error]}
            </div>
          ) : null}
          {!ready ? (
            <div className="notice error-notice" role="alert">
              ยังตั้งค่าการเชื่อมต่อหรือบัญชี Super Admin ไม่ครบ
            </div>
          ) : null}
          <GoogleSignInButton
            enabled={ready}
            callbackPath={next==="assistant"||next==="assistant-install"?`/auth/callback?as=admin&next=${next}`:"/auth/callback?as=admin"}
            redirectOrigin={redirectOrigin}
          />
        </div>
      </section>
    </main>
  );
}
