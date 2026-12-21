"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type GoogleSignInButtonProps = {
  enabled: boolean;
  callbackPath?: string;
  redirectOrigin?: string;
};

export default function GoogleSignInButton({
  enabled,
  callbackPath = "/auth/callback",
  redirectOrigin,
}: GoogleSignInButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function signIn() {
    if (!enabled || pending) return;

    setError("");
    setPending(true);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${redirectOrigin ?? window.location.origin}${callbackPath}`,
          queryParams: { prompt: "select_account" },
        },
      });

      if (signInError) throw signInError;
    } catch {
      setError("เริ่มการเข้าสู่ระบบไม่ได้ กรุณาตรวจสอบการตั้งค่าแล้วลองอีกครั้ง");
      setPending(false);
    }
  }

  return (
    <div className="sign-in-wrap">
      <button
        className="google-button"
        type="button"
        onClick={signIn}
        disabled={!enabled || pending}
      >
        <GoogleIcon />
        <span>{pending ? "กำลังเชื่อมต่อ…" : "เข้าสู่ระบบด้วย Google"}</span>
        {!pending ? <span className="button-arrow" aria-hidden="true">↗</span> : null}
      </button>
      {error ? (
        <p className="button-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" className="google-icon" viewBox="0 0 48 48">
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4 2-6.9 2-5.3 0-9.7-3.6-11.3-8.4H5.9v5.3A20 20 0 0 0 24 44Z"
      />
      <path
        fill="#FBBC05"
        d="M12.7 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 18l6.8-5.3Z"
      />
      <path
        fill="#EA4335"
        d="M24 11.9c3 0 5.7 1 7.8 3l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.9 15l6.8 5.3c1.6-4.8 6-8.4 11.3-8.4Z"
      />
    </svg>
  );
}
