"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { Card, Notice } from "@/components/ui";
import { useAuth, verificationEmailError } from "@/context/AuthContext";
import { getFirebaseAuth } from "@/lib/firebase";

function VerifyEmailContent() {
  const { user, loading, sendVerificationEmail, logout } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const next = params.get("next")?.startsWith("/") && !params.get("next")?.startsWith("//") ? params.get("next")! : "/dashboard";

  useEffect(() => {
    try {
      if (sessionStorage.getItem("korohanap:verification-email-failed")) {
        sessionStorage.removeItem("korohanap:verification-email-failed");
        setError("Your account was created, but KoroHanap could not send the first verification email automatically. Click Resend verification link below.");
      }
    } catch { /* session storage is optional */ }
  }, []);

  const checkVerified = useCallback(async (silent = false) => {
    const current = getFirebaseAuth().currentUser ?? user;
    if (!current) return;
    if (!silent) { setBusy(true); setError(""); }
    try {
      await current.reload();
      const refreshed = getFirebaseAuth().currentUser ?? current;
      if (refreshed.emailVerified) {
        await refreshed.getIdToken(true);
        router.replace(next);
        return;
      }
      if (!silent) {
        setError("Your email is not verified yet. Open the link in your inbox (or Spam folder), then try again.");
      }
    } catch {
      if (!silent) setError("Could not check the email status. Try again.");
    } finally {
      if (!silent) setBusy(false);
    }
  }, [user, next, router]);

  useEffect(() => {
    if (!user) return;
    const onFocus = () => { void checkVerified(true); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [user, checkVerified]);

  async function resend() {
    setBusy(true); setError(""); setMessage("");
    try {
      await sendVerificationEmail();
      setMessage(`A new verification link was sent to ${user?.email ?? "your email"}. Check your Inbox and Spam folder.`);
    } catch (err) {
      setError(verificationEmailError(err));
    } finally {
      setBusy(false);
    }
  }

  return <AuthShell eyebrow="Verify your email" title="Check your inbox" description="Open the verification link sent to your registered email. If it did not arrive, you can request another link below.">
    <Card className="flex flex-col gap-4 p-6">
      {loading ? <p className="text-sm text-stone-600">Checking your account…</p> : !user ? (
        <>
          <Notice tone="alert">Sign in to your account so we can send or check your verification link.</Notice>
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="btn-primary w-full text-center no-underline">Sign in to verify</Link>
        </>
      ) : (
        <>
          {error ? <Notice tone="alert">{error}</Notice> : null}
          {message ? <Notice>{message}</Notice> : null}
          <p className="text-sm font-medium text-ink-black">{user.email ?? "Your registered email"}</p>
          <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => void checkVerified(false)}>{busy ? "Checking…" : "I verified my email"}</button>
          <button type="button" className="btn-neutral w-full" disabled={busy} onClick={resend}>{busy ? "Sending…" : "Resend verification link"}</button>
          <p className="caption text-center">If you don&apos;t see it, check Spam or Promotions.</p>
          <Link href="/login" className="text-center text-sm text-stone-700 underline">Return to sign in</Link>
          <button type="button" className="btn-ghost" onClick={() => logout()}>Use a different account</button>
        </>
      )}
    </Card>
  </AuthShell>;
}

export default function VerifyEmailPage() {
  return <Suspense fallback={null}><VerifyEmailContent /></Suspense>;
}
