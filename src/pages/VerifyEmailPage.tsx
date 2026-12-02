import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  Pencil,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { AuthPortalLayout } from '../components/auth/AuthPortalLayout';
import type { PortalVisualState } from '../components/auth/PortalFallbackVisual';
import { normalizeOtpInput } from '../domain/otpVerification';
import { isValidEmailAddress, maskEmailAddress } from '../domain/authSecurityEngine';

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function VerifyEmailPage() {
  const { lang } = useLanguage();
  const {
    user,
    pendingOtpDelivery,
    verifyEmailOtp,
    resendEmailOtp,
    changePendingEmail,
    logout,
  } = useAuth();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();

  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Change Email inline state
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [isChangingEmail, setIsChangingEmail] = useState(false);
  const [changeEmailError, setChangeEmailError] = useState<string | null>(null);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const navTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearInterval(id);
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }
    if (user.emailVerified !== false && !verifiedSuccess && !isVerifying) {
      navigate('/app', { replace: true });
    }
  }, [user, navigate, verifiedSuccess, isVerifying]);

  const expirySecondsLeft = pendingOtpDelivery?.expiresAt
    ? Math.max(0, Math.ceil((Date.parse(pendingOtpDelivery.expiresAt) - nowMs) / 1000))
    : 0;
  const resendSecondsLeft = pendingOtpDelivery?.resendAvailableAt
    ? Math.max(0, Math.ceil((Date.parse(pendingOtpDelivery.resendAvailableAt) - nowMs) / 1000))
    : 0;
  const isCodeExpired = Boolean(pendingOtpDelivery?.expiresAt) && expirySecondsLeft === 0;

  const deliveryStatus =
    pendingOtpDelivery?.deliveryStatus ??
    (pendingOtpDelivery?.deliveryMode === 'email_provider' ? 'sent' : 'provider_not_configured');

  const fullCode = digits.join('');

  const portalState: PortalVisualState = verifiedSuccess
    ? 'success'
    : isVerifying || isChangingEmail
      ? 'submitting'
      : error || changeEmailError || deliveryStatus === 'delivery_failed'
        ? 'error'
        : focusedIdx !== null
          ? 'focused'
          : 'idle';

  const handleDigitChange = (index: number, rawValue: string) => {
    const clean = normalizeOtpInput(rawValue);
    setError(null);
    if (clean.length > 1) {
      const next = ['', '', '', '', '', ''];
      for (let i = 0; i < 6; i++) {
        next[i] = clean[i] ?? '';
      }
      setDigits(next);
      const focusTarget = Math.min(5, clean.length);
      inputRefs.current[focusTarget]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = normalizeOtpInput(e.clipboardData.getData('text'));
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < 6; i++) {
      next[i] = pasted[i] ?? '';
    }
    setDigits(next);
    inputRefs.current[Math.min(5, pasted.length)]?.focus();
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);

    if (fullCode.length !== 6) {
      setError(
        lang === 'bn'
          ? 'অনুগ্রহ করে ৬-সংখ্যার যাচাইকরণ কোডটি সম্পূর্ণ লিখুন।'
          : 'Please enter all 6 digits of your verification code.'
      );
      return;
    }

    if (isCodeExpired) {
      setError(
        lang === 'bn'
          ? 'এই যাচাইকরণ কোডটির মেয়াদ (৫ মিনিট) শেষ হয়ে গেছে। অনুগ্রহ করে নতুন কোড পাঠান।'
          : 'This verification code has expired (5-minute limit). Please request a new code.'
      );
      return;
    }

    setIsVerifying(true);
    try {
      await verifyEmailOtp(fullCode);
      setVerifiedSuccess(true);
      navTimerRef.current = window.setTimeout(
        () => navigate('/auth/success?flow=verified', { replace: true }),
        prefersReduced ? 120 : 520
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'ভুল যাচাইকরণ কোড। আবার চেষ্টা করুন।'
            : 'Invalid verification code. Please check the code and try again.'
      );
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setInfoNotice(null);
    setIsResending(true);
    try {
      const nextDelivery = await resendEmailOtp();
      setDigits(['', '', '', '', '', '']);
      const nextStatus =
        nextDelivery.deliveryStatus ??
        (nextDelivery.deliveryMode === 'email_provider' ? 'sent' : 'provider_not_configured');
      if (nextStatus === 'sent') {
        setInfoNotice(
          lang === 'bn'
            ? `${maskEmailAddress(nextDelivery.email)} ঠিকানায় নতুন ৬-সংখ্যার কোড পাঠানো হয়েছে।`
            : `A new 6-digit verification code has been emailed to ${maskEmailAddress(nextDelivery.email)}.`
        );
      } else if (nextStatus === 'delivery_failed') {
        setError(
          nextDelivery.deliveryError ||
            (lang === 'bn'
              ? 'ইমেইল পাঠানো সম্ভব হয়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
              : 'Unable to deliver verification email right now. Please try again shortly.')
        );
      } else if (nextDelivery.devPreviewOtp) {
        setInfoNotice(
          lang === 'bn'
            ? 'নতুন লোকাল ডেভ প্রিভিউ কোড তৈরি করা হয়েছে (নিচে দেখুন)।'
            : 'A fresh code was generated in unconfigured local preview mode (see below).'
        );
      }
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'নতুন কোড পাঠানো সম্ভব হয়নি।'
            : 'Unable to resend verification code.'
      );
    } finally {
      setIsResending(false);
    }
  };

  const handleChangeEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangeEmailError(null);
    setError(null);
    setInfoNotice(null);

    const cleaned = newEmailInput.trim().toLowerCase();
    if (!isValidEmailAddress(cleaned)) {
      setChangeEmailError(
        lang === 'bn'
          ? 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন।'
          : 'Please enter a valid email address.'
      );
      return;
    }
    if (user && cleaned === user.email.toLowerCase()) {
      setChangeEmailError(
        lang === 'bn'
          ? 'অনুগ্রহ করে বর্তমান ইমেইল থেকে ভিন্ন একটি ইমেইল লিখুন।'
          : 'Please enter a different email address than your current one.'
      );
      return;
    }

    setIsChangingEmail(true);
    try {
      const updated = await changePendingEmail(cleaned);
      setIsEditingEmail(false);
      setNewEmailInput('');
      setDigits(['', '', '', '', '', '']);
      const nextStatus =
        updated.otpDelivery.deliveryStatus ??
        (updated.otpDelivery.deliveryMode === 'email_provider' ? 'sent' : 'provider_not_configured');
      if (nextStatus === 'sent') {
        setInfoNotice(
          lang === 'bn'
            ? `ইমেইল আপডেট হয়েছে এবং ${maskEmailAddress(updated.user.email)} ঠিকানায় নতুন ৬-সংখ্যার কোড পাঠানো হয়েছে।`
            : `Email updated. A new 6-digit verification code has been sent to ${maskEmailAddress(updated.user.email)}.`
        );
      } else if (nextStatus === 'delivery_failed') {
        setError(
          updated.otpDelivery.deliveryError ||
            (lang === 'bn'
              ? 'ইমেইল আপডেট হয়েছে, কিন্তু কোড পাঠানো ব্যর্থ হয়েছে। আবার চেষ্টা করুন।'
              : 'Email updated, but delivering the verification email failed. Please tap Resend shortly.')
        );
      } else {
        setInfoNotice(
          lang === 'bn'
            ? `ইমেইল ${maskEmailAddress(updated.user.email)}-এ আপডেট করা হয়েছে।`
            : `Pending email updated to ${maskEmailAddress(updated.user.email)}.`
        );
      }
      inputRefs.current[0]?.focus();
    } catch (err) {
      setChangeEmailError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'ইমেইল পরিবর্তন করা সম্ভব হয়নি।'
            : 'Unable to update email address.'
      );
    } finally {
      setIsChangingEmail(false);
    }
  };

  const handleBackToLogin = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  if (!user) return null;

  const maskedEmail = maskEmailAddress(user.email);

  return (
    <AuthPortalLayout
      sceneVariant="verify-email"
      portalState={portalState}
      portalHeadlineEn="Verify Your Email"
      portalHeadlineBn="আপনার ইমেইল যাচাই করুন"
      portalDescriptionEn="Enter the 6-digit code sent to your email address"
      portalDescriptionBn="আপনার ইমেইল ঠিকানায় পাঠানো ৬-সংখ্যার যাচাইকরণ কোডটি লিখুন"
      onSignOut={() => void handleBackToLogin()}
    >
      {/* Centered Header */}
      <div className="text-center">
        <h1 className="font-portal text-2xl font-bold tracking-tight text-white sm:text-[26px]">
          {lang === 'bn' ? 'আপনার ইমেইল যাচাই করুন' : 'Verify Your Email'}
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          {deliveryStatus === 'sent'
            ? lang === 'bn'
              ? 'আমরা একটি ৬-সংখ্যার যাচাইকরণ কোড পাঠিয়েছি:'
              : "We've sent a 6-digit verification code to"
            : lang === 'bn'
              ? 'আপনার পেন্ডিং অ্যাকাউন্ট ইমেইল:'
              : 'Pending verification for'}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
          <p
            data-testid="verify-masked-email"
            className="font-portal text-sm font-bold tracking-wide text-white"
          >
            {maskedEmail}
          </p>
          {!verifiedSuccess && (
            <button
              type="button"
              data-testid="toggle-change-email-btn"
              onClick={() => {
                setIsEditingEmail((prev) => !prev);
                setChangeEmailError(null);
                setNewEmailInput('');
              }}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-cyan-400/10 hover:text-[#00D9FF] cursor-pointer"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>{lang === 'bn' ? 'ইমেইল পরিবর্তন করুন' : 'Change email'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Change Email Form */}
      <AnimatePresence initial={false}>
        {isEditingEmail && !verifiedSuccess && (
          <motion.form
            key="change-email-form"
            initial={prefersReduced ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleChangeEmailSubmit}
            noValidate
            className="mt-4 overflow-hidden rounded-xl border border-cyan-400/30 bg-[#081030]/90 p-3.5"
          >
            <label
              htmlFor="change-pending-email-input"
              className="block text-xs font-semibold text-slate-200"
            >
              {lang === 'bn' ? 'নতুন ইমেইল ঠিকানা লিখুন' : 'Enter a new email address'}
            </label>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {lang === 'bn'
                ? 'পূর্ববর্তী কোড বাতিল হয়ে নতুন ইমেইলে ৬-সংখ্যার কোড পাঠানো হবে।'
                : 'Your previous code will be invalidated and a fresh 6-digit code will be issued.'}
            </p>
            <div className="relative mt-2.5">
              <Mail
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="change-pending-email-input"
                type="email"
                autoComplete="email"
                value={newEmailInput}
                onChange={(e) => {
                  setNewEmailInput(e.target.value);
                  setChangeEmailError(null);
                }}
                placeholder={lang === 'bn' ? 'name@gmail.com' : 'name@gmail.com'}
                className="lv-auth-input block min-h-[42px] w-full rounded-lg py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            {changeEmailError && (
              <p role="alert" className="mt-2 text-xs text-rose-300">
                {changeEmailError}
              </p>
            )}
            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsEditingEmail(false);
                  setChangeEmailError(null);
                }}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isChangingEmail}
                className="lv-portal-btn inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-55 cursor-pointer"
              >
                {isChangingEmail ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'আপডেট হচ্ছে...' : 'Updating...'}</span>
                  </>
                ) : (
                  <span>{lang === 'bn' ? 'ইমেইল আপডেট ও কোড পাঠান' : 'Update & Send Code'}</span>
                )}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Honest Delivery Failure Alert — NEVER simulates success when email provider fails */}
      {deliveryStatus === 'delivery_failed' && (
        <div
          role="alert"
          data-testid="email-delivery-failed-notice"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/45 bg-rose-950/40 p-3.5 text-left text-xs text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <div>
            <p className="font-semibold text-rose-200">
              {lang === 'bn' ? 'ভেরিফিকেশন ইমেইল পাঠানো যায়নি' : 'Verification Email Delivery Failed'}
            </p>
            <p className="mt-1 leading-relaxed text-rose-100/85">
              {pendingOtpDelivery?.deliveryError ||
                (lang === 'bn'
                  ? 'এই মুহূর্তে আপনার ইমেইলে কোড পাঠানো যায়নি। অনুগ্রহ করে ইমেইল ঠিকানা যাচাই করুন অথবা পুনরায় পাঠান।'
                  : 'We could not deliver your verification email right now. Please verify your email address or tap Resend shortly.')}
            </p>
          </div>
        </div>
      )}

      {/* Honest Local Development Preview Banner — ONLY in unconfigured local dev (never staging/prod) */}
      {deliveryStatus === 'provider_not_configured' && pendingOtpDelivery?.devPreviewOtp && (
        <div
          role="status"
          data-testid="dev-otp-preview-banner"
          className="mt-4 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-amber-300">
                {lang === 'bn'
                  ? 'লোকাল ডেভেলপমেন্ট প্রিভিউ (ইমেইল প্রোভাইডার কনফিগার নেই)'
                  : 'Local Development Preview (Email Provider Not Configured)'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
                {lang === 'bn'
                  ? 'প্রোডাকশনে কোডটি সরাসরি আপনার ইনবক্সে পাঠানো হবে। অটো-ফিল করতে কোডে ক্লিক করুন।'
                  : 'Real email delivery requires RESEND_API_KEY or EMAIL_PROVIDER_API_KEY. Click to fill local test code:'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const code = pendingOtpDelivery.devPreviewOtp ?? '';
                if (code.length === 6) {
                  setDigits(code.split(''));
                  setError(null);
                }
              }}
              className="shrink-0 rounded-lg border border-amber-400/45 bg-[#05091F] px-2.5 py-1.5 font-mono text-sm font-bold tracking-widest text-amber-200 transition-colors hover:bg-amber-950/60 cursor-pointer"
              title={lang === 'bn' ? 'কোডটি অটো-ফিল করুন' : 'Click to fill code'}
            >
              {pendingOtpDelivery.devPreviewOtp}
            </button>
          </div>
        </div>
      )}

      {/* Honest Production/Staging Notice when transactional email provider is not yet configured */}
      {deliveryStatus === 'provider_not_configured' && !pendingOtpDelivery?.devPreviewOtp && (
        <div
          role="status"
          data-testid="email-provider-unconfigured-notice"
          className="mt-4 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-left"
        >
          <p className="text-xs font-semibold text-amber-300">
            {lang === 'bn'
              ? 'ইমেইল ডেলিভারি সার্ভিস কনফিগার করা নেই'
              : 'Email Delivery Pending Configuration'}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-amber-100/85">
            {lang === 'bn'
              ? 'আপনার পেন্ডিং অ্যাকাউন্ট তৈরি হয়েছে, তবে এই এনভায়রনমেন্টে এখনো ট্রানজ্যাকশনাল ইমেইল সার্ভিস যুক্ত করা হয়নি। সার্ভিস সক্রিয় হলে কোড আবার পাঠান।'
              : 'Your pending account was created, but outbound email delivery is not configured for this environment yet. Once email secrets are active, tap Resend to receive your 6-digit code.'}
          </p>
        </div>
      )}

      <AnimatePresence mode="wait">
        {error && (
          <motion.div
            key="otp-err"
            role="alert"
            initial={prefersReduced ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/45 bg-rose-950/40 p-3.5 text-sm text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {infoNotice && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-3.5 text-sm text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{infoNotice}</span>
        </div>
      )}

      {verifiedSuccess && (
        <div
          role="status"
          data-testid="verify-email-success-banner"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/45 bg-emerald-950/40 p-3.5 text-sm text-emerald-100"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>
            {lang === 'bn'
              ? 'আপনার ইমেইল সফলভাবে যাচাই হয়েছে! অ্যাকাউন্ট সক্রিয় করা হচ্ছে...'
              : 'Your email is verified! Activating your account...'}
          </span>
        </div>
      )}

      <form onSubmit={handleVerifySubmit} className="mt-6 space-y-5" noValidate>
        <div>
          <label htmlFor="otp-digit-0" className="sr-only">
            {lang === 'bn' ? '৬-সংখ্যার কোড লিখুন' : 'Enter 6-Digit Verification Code'}
          </label>
          <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                id={`otp-digit-${index}`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                maxLength={6}
                aria-label={`Verification code digit ${index + 1}`}
                value={digit}
                disabled={verifiedSuccess}
                onFocus={() => setFocusedIdx(index)}
                onBlur={() => setFocusedIdx(null)}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                className={`h-13 w-full rounded-xl border bg-[#091236]/95 text-center font-mono text-xl font-bold text-white transition-all focus:outline-none disabled:opacity-60 ${
                  digit
                    ? 'border-[#00D9FF]/80 shadow-[0_0_16px_rgba(0,217,255,0.28)]'
                    : 'border-cyan-400/35 focus:border-[#00D9FF] focus:shadow-[0_0_16px_rgba(0,217,255,0.28)]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Resend Countdown & 5-Minute Code Expiry Status */}
        <div className="flex flex-col items-center gap-1 text-center text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[#00D9FF]" aria-hidden="true" />
            {resendSecondsLeft > 0 ? (
              lang === 'bn' ? (
                <>নতুন কোড পাঠান {formatCountdown(resendSecondsLeft)} পর</>
              ) : (
                <>Resend code in {formatCountdown(resendSecondsLeft)}</>
              )
            ) : expirySecondsLeft > 0 ? (
              lang === 'bn' ? (
                <>কোডের মেয়াদ বাকি {formatCountdown(expirySecondsLeft)}</>
              ) : (
                <>Code expires in {formatCountdown(expirySecondsLeft)}</>
              )
            ) : isCodeExpired ? (
              <span className="text-amber-300">
                {lang === 'bn'
                  ? 'কোডের মেয়াদ শেষ (৫ মিনিট) — নতুন কোড পাঠান'
                  : 'Code expired (5-minute limit) — request a new one'}
              </span>
            ) : lang === 'bn' ? (
              'নতুন কোড পাঠাতে প্রস্তুত'
            ) : (
              'Ready to resend code'
            )}
          </span>
          {resendSecondsLeft > 0 && expirySecondsLeft > 0 && (
            <span className="text-[11px] text-slate-400 tabular-nums">
              {lang === 'bn'
                ? `মেয়াদ বাকি ${formatCountdown(expirySecondsLeft)}`
                : `Expires in ${formatCountdown(expirySecondsLeft)}`}
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={isVerifying || verifiedSuccess || fullCode.length !== 6}
          className="lv-portal-btn-violet inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white disabled:opacity-55 cursor-pointer"
        >
          {verifiedSuccess ? (
            <>
              <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'ইমেইল যাচাই হয়েছে!' : 'Email Verified!'}</span>
            </>
          ) : isVerifying ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>{lang === 'bn' ? 'যাচাই করা হচ্ছে...' : 'Verifying...'}</span>
            </>
          ) : (
            <>
              <span>{lang === 'bn' ? 'যাচাই করুন' : 'Verify Email'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      {/* Resend & Back to Login Footer */}
      <div className="mt-5 space-y-3 text-center text-xs text-slate-300">
        <div>
          <span>{lang === 'bn' ? 'কোড পাননি?' : "Didn't receive the code?"} </span>
          <button
            type="button"
            disabled={isResending || resendSecondsLeft > 0 || verifiedSuccess}
            onClick={() => void handleResend()}
            className="font-semibold text-[#38BDF8] underline decoration-[#38BDF8]/40 underline-offset-2 transition-colors hover:text-[#00D9FF] disabled:opacity-45 cursor-pointer"
          >
            {isResending
              ? lang === 'bn'
                ? 'পাঠানো হচ্ছে...'
                : 'Sending...'
              : resendSecondsLeft > 0
                ? lang === 'bn'
                  ? `আবার পাঠান (${resendSecondsLeft} সে.)`
                  : `Resend (${resendSecondsLeft}s)`
                : lang === 'bn'
                  ? 'আবার পাঠান'
                  : 'Resend OTP'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleBackToLogin()}
          className="inline-flex items-center gap-1.5 font-medium text-slate-400 transition-colors hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{lang === 'bn' ? 'লগইনে ফিরে যান' : 'Back to Login'}</span>
        </button>
      </div>
    </AuthPortalLayout>
  );
}
