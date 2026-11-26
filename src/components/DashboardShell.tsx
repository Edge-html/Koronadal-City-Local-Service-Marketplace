"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Notice, LoadingBlock } from "@/components/ui";
import { useAuth, verificationEmailError } from "@/context/AuthContext";
import { getFirebaseAuth } from "@/lib/firebase";

/** Navigation and account controls live in SiteNav on every screen. */
export function DashboardShell({ title, subtitle, eyebrow, bannerImages, children }: {
  title: string; subtitle?: string; eyebrow?: string; bannerImages?: readonly [string, string]; children: ReactNode;
}) {
  const { user, loading, profileError, sendVerificationEmail } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState("");
  const [verifyError, setVerifyError] = useState("");
  const [verifiedNow, setVerifiedNow] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      const requestedPage = `${pathname}${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(requestedPage)}`);
    }
  }, [loading, user, router, pathname]);

  if (loading) return <LoadingBlock label="Loading your account" />;
  if (!user) return null;

  const needsEmailVerification = !user.emailVerified && !verifiedNow;

  async function handleSendVerification() {
    setVerifyBusy(true); setVerifyError(""); setVerifyMessage("");
    try {
      await sendVerificationEmail();
      setVerifyMessage(`Verification link sent to ${user?.email ?? "your email"}. Check your Inbox and Spam folder.`);
    } catch (err) {
      setVerifyError(verificationEmailError(err));
    } finally {
      setVerifyBusy(false);
    }
  }

  async function handleCheckVerification() {
    setVerifyBusy(true); setVerifyError(""); setVerifyMessage("");
    try {
      const current = getFirebaseAuth().currentUser ?? user;
      await current?.reload();
      const refreshed = getFirebaseAuth().currentUser ?? current;
      if (refreshed?.emailVerified) {
        await refreshed.getIdToken(true);
        setVerifiedNow(true);
        setVerifyMessage("Your email address is now verified.");
      } else {
        setVerifyError("Your email is not verified yet. Open the verification link in your inbox, then check again.");
      }
    } catch {
      setVerifyError("Could not check email verification status. Try again.");
    } finally {
      setVerifyBusy(false);
    }
  }

  return <>
    <div className="bg-navy text-newsprint">
      <section className="container-page">
        <header
          className={bannerImages
            ? "relative isolate -mx-6 overflow-hidden px-6 py-8 sm:py-10"
            : "py-8 sm:py-10"}
        >
          {bannerImages ? <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div
              className="absolute inset-y-0 left-0 w-[62%] bg-cover bg-center"
              style={{ backgroundImage: `url('${bannerImages[0]}')` }}
            />
            <div
              className="absolute inset-y-0 right-0 w-[38%] bg-cover bg-center"
              style={{ backgroundImage: `url('${bannerImages[1]}')` }}
            />
            <div
              className="absolute inset-0"
              style={{ backgroundImage: "linear-gradient(90deg, rgba(0,31,95,.96) 0%, rgba(0,31,95,.88) 45%, rgba(0,31,95,.58) 100%)" }}
            />
          </div> : null}
          <div className={bannerImages ? "relative z-10" : undefined}>
            {eyebrow ? <p className="text-xs font-medium uppercase tracking-wider text-periwinkle">{eyebrow}</p> : null}
            <h1 className="mt-1.5 text-[28px] font-medium leading-tight tracking-tight text-newsprint">{title}</h1>
            {subtitle ? <p className="mt-2 max-w-[68ch] text-[15px] leading-relaxed text-newsprint/85">{subtitle}</p> : null}
          </div>
        </header>
      </section>
    </div>
    <section className="container-page py-8">
      {needsEmailVerification ? (
        <div className="mb-5 rounded-xl border border-gold bg-gold-100/75 p-4 text-navy">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Email verification pending ({user.email})</p>
              <p className="mt-0.5 text-xs text-navy/80">Send or resend a verification link to confirm your email address.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary btn-sm" disabled={verifyBusy} onClick={handleSendVerification}>
                {verifyBusy ? "Sending…" : verifyMessage ? "Resend verification email" : "Send verification email"}
              </button>
              <button type="button" className="btn-neutral btn-sm" disabled={verifyBusy} onClick={handleCheckVerification}>
                I verified my email
              </button>
            </div>
          </div>
          {verifyMessage ? <p className="mt-2 text-xs font-medium text-navy" role="status">{verifyMessage}</p> : null}
          {verifyError ? <p className="mt-2 text-xs font-semibold text-navy" role="alert">{verifyError}</p> : null}
        </div>
      ) : null}
      {profileError ? <div className="mb-4"><Notice tone="alert">{profileError}</Notice></div> : null}
      {children}
    </section>
  </>;
}
