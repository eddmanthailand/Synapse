import GoogleSignInButton from "@/components/google-sign-in-button";
import { headers } from "next/headers";
import { getPublicAppOrigin } from "@/lib/public-app-origin";

type PageProps = { searchParams: Promise<{ error?: string }> };

export default async function AdminLogin({ searchParams }: PageProps) {
  const { error } = await searchParams;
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
          <p className="eyebrow dark-eyebrow">SYNAPSE ADMINISTRATION</p>
          <h1 id="admin-login-title">เข้าสู่ระบบ Super Admin</h1>
          <p className="login-description">สำหรับดูแลระบบและบริการของ Synapse</p>
          {error === "admin-only" ? (
            <div className="notice error-notice" role="alert">
              บัญชีนี้ไม่มีสิทธิ์เข้าใช้งาน Super Admin
            </div>
          ) : null}
          {!ready ? (
            <div className="notice error-notice" role="alert">
              ยังตั้งค่าการเชื่อมต่อหรือบัญชี Super Admin ไม่ครบ
            </div>
          ) : null}
          <GoogleSignInButton
            enabled={ready}
            callbackPath="/auth/callback?as=admin"
            redirectOrigin={redirectOrigin}
          />
        </div>
      </section>
    </main>
  );
}
