import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Home,
  Loader2,
  Lock,
  Mail,
  Pencil,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { AuthPortalLayout } from '../components/auth/AuthPortalLayout';
import type { PortalVisualState } from '../components/auth/PortalFallbackVisual';
import {
  evaluatePasswordStrength,
  isValidEmailAddress,
  maskEmailAddress,
} from '../domain/authSecurityEngine';
import { normalizeOtpInput } from '../domain/otpVerification';
import {
  completePasswordResetWithOtpApi,
  requestPasswordResetOtpApi,
  verifyPasswordResetOtpApi,
  type PasswordResetOtpRequestResult,
} from '../services/authApi';

type RecoveryStep = 'email' | 'otp' | 'password' | 'success';

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function ForgotPasswordPage() {
  const { lang } = useLanguage();
  const { applyPasswordResetSync } = useAuth();
  const prefersReduced = useReducedMotion();
  const [searchParams] = useSearchParams();

  const [step, setStep] = useState<RecoveryStep>('email');
  const [email, setEmail] = useState(() => searchParams.get('email')?.trim() ?? '');
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [otpResult, setOtpResult] = useState<PasswordResetOtpRequestResult | null>(null);
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [verifiedOtpCode, setVerifiedOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [revokedSessionsCount, setRevokedSessionsCount] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [supportModalOpen, setSupportModalOpen] = useState(false);

  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const expirySecondsLeft = otpResult?.expiresAt
    ? Math.max(0, Math.ceil((Date.parse(otpResult.expiresAt) - nowMs) / 1000))
    : 0;
  const resendSecondsLeft = otpResult?.resendAvailableAt
    ? Math.max(0, Math.ceil((Date.parse(otpResult.resendAvailableAt) - nowMs) / 1000))
    : 0;
  const isCodeExpired = Boolean(otpResult?.expiresAt) && expirySecondsLeft === 0;
  const fullCode = digits.join('');
  const strength = evaluatePasswordStrength(newPassword);

  const portalState: PortalVisualState =
    step === 'success'
      ? 'success'
      : isSubmitting || isResending
        ? 'submitting'
        : error || otpResult?.deliveryStatus === 'delivery_failed'
          ? 'error'
          : focused
            ? 'focused'
            : 'idle';

  const handleRequestOtp = async (targetEmail: string, isResendAction = false) => {
    setError(null);
    setInfoNotice(null);
    const cleaned = targetEmail.trim().toLowerCase();
    if (!isValidEmailAddress(cleaned)) {
      setError(
        lang === 'bn'
          ? 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন।'
          : 'Please enter a valid email address.'
      );
      return;
    }

    if (isResendAction) setIsResending(true);
    else setIsSubmitting(true);

    try {
      const response = await requestPasswordResetOtpApi(cleaned);
      setEmail(cleaned);
      setOtpResult(response);
      setDigits(['', '', '', '', '', '']);
      setStep('otp');
      if (isResendAction) {
        if (response.deliveryStatus === 'sent') {
          setInfoNotice(
            lang === 'bn'
              ? `${response.maskedEmail} ঠিকানায় নতুন ৬-সংখ্যার রিকভারি কোড পাঠানো হয়েছে।`
              : `A new 6-digit recovery code has been sent to ${response.maskedEmail}.`
          );
        } else if (response.deliveryStatus === 'delivery_failed') {
          setError(
            lang === 'bn'
              ? 'রিকভারি ইমেইল পাঠানো সম্ভব হয়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
              : 'Unable to deliver the recovery email right now. Please try again shortly.'
          );
        }
      }
      window.setTimeout(() => digitRefs.current[0]?.focus(), 60);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'রিকভারি কোড পাঠানো সম্ভব হয়নি। আবার চেষ্টা করুন।'
            : 'Unable to send recovery code. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
      setIsResending(false);
    }
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    const clean = normalizeOtpInput(rawValue);
    setError(null);
    if (clean.length > 1) {
      const next = ['', '', '', '', '', ''];
      for (let i = 0; i < 6; i++) next[i] = clean[i] ?? '';
      setDigits(next);
      digitRefs.current[Math.min(5, clean.length)]?.focus();
      return;
    }
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < 5) {
      digitRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      digitRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      digitRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      digitRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = normalizeOtpInput(e.clipboardData.getData('text'));
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < 6; i++) next[i] = pasted[i] ?? '';
    setDigits(next);
    digitRefs.current[Math.min(5, pasted.length)]?.focus();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);

    if (fullCode.length !== 6) {
      setError(
        lang === 'bn'
          ? 'অনুগ্রহ করে ৬-সংখ্যার রিকভারি কোডটি সম্পূর্ণ লিখুন।'
          : 'Please enter all 6 digits of your password recovery code.'
      );
      return;
    }

    if (isCodeExpired) {
      setError(
        lang === 'bn'
          ? 'এই রিকভারি কোডটির মেয়াদ (৫ মিনিট) শেষ হয়ে গেছে। নতুন কোড পাঠান।'
          : 'This recovery code has expired (5-minute limit). Please request a new code.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await verifyPasswordResetOtpApi({ email, code: fullCode });
      setVerifiedOtpCode(fullCode);
      setStep('password');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'ভুল রিকভারি কোড। আবার চেষ্টা করুন।'
            : 'Invalid recovery code. Please check the code and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8 || !strength.meetsMinimum) {
      setError(
        lang === 'bn'
          ? 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে এবং অক্ষর ও সংখ্যা থাকতে হবে।'
          : 'New password must be at least 8 characters and combine letters and numbers.'
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(
        lang === 'bn'
          ? 'দুটি পাসওয়ার্ড মেলেনি। আবার পরীক্ষা করুন।'
          : 'Passwords do not match. Please confirm your new password.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const completed = await completePasswordResetWithOtpApi({
        email,
        code: verifiedOtpCode,
        newPassword,
      });
      await applyPasswordResetSync(completed.email, newPassword);
      setRevokedSessionsCount(completed.revokedSessionsCount);
      setStep('success');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'পাসওয়ার্ড আপডেট করা সম্ভব হয়নি। আবার চেষ্টা করুন।'
            : 'Unable to update your password. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const maskedEmail = otpResult?.maskedEmail || (email ? maskEmailAddress(email) : '');

  return (
    <AuthPortalLayout
      sceneVariant={step === 'success' ? 'recovery-success' : 'forgot-password'}
      showCardBrandHeader={step !== 'success'}
      portalState={portalState}
      portalHeadlineEn={
        step === 'success'
          ? 'Password Updated'
          : step === 'otp'
            ? 'Verify Recovery Code'
            : step === 'password'
              ? 'Create New Password'
              : "Let's Get You Back In"
      }
      portalHeadlineBn={
        step === 'success'
          ? 'পাসওয়ার্ড আপডেট হয়েছে'
          : step === 'otp'
            ? 'রিকভারি কোড যাচাই করুন'
            : step === 'password'
              ? 'নতুন পাসওয়ার্ড সেট করুন'
              : 'চলুন আপনাকে ফিরিয়ে আনি'
      }
      portalDescriptionEn={
        step === 'success'
          ? 'Your new password is active and previous sessions have been securely signed out.'
          : step === 'otp'
            ? 'Enter the 6-digit security code sent to your email address (valid for 5 minutes).'
            : step === 'password'
              ? 'Choose a strong password to protect your LINGUAVERSE AI account.'
              : 'Enter your registered email address to receive a secure 6-digit password recovery code.'
      }
      portalDescriptionBn={
        step === 'success'
          ? 'আপনার নতুন পাসওয়ার্ড সক্রিয় হয়েছে এবং পূর্ববর্তী সব সেশন লগআউট করা হয়েছে।'
          : step === 'otp'
            ? 'আপনার ইমেইলে পাঠানো ৬-সংখ্যার সিকিউরিটি কোডটি লিখুন (৫ মিনিট মেয়াদ)।'
            : step === 'password'
              ? 'আপনার LINGUAVERSE AI অ্যাকাউন্ট সুরক্ষিত রাখতে একটি শক্তিশালী পাসওয়ার্ড বেছে নিন।'
              : 'নিরাপদ ৬-সংখ্যার পাসওয়ার্ড রিকভারি কোড পেতে আপনার নিবন্ধিত ইমেইল লিখুন।'
      }
    >
      <AnimatePresence mode="wait">
        {step === 'success' ? (
          <motion.div
            key="recovery-success-screen"
            data-testid="forgot-password-success"
            initial={prefersReduced ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col items-center py-4 text-center"
            role="status"
          >
            <div className="relative flex h-18 w-18 items-center justify-center rounded-full border-2 border-[#16E58B] bg-[radial-gradient(circle,rgba(22,229,139,0.24),rgba(0,217,255,0.08))] text-[#16E58B] shadow-[0_0_34px_rgba(22,229,139,0.42)]">
              <Check className="h-9 w-9 stroke-[2.8]" aria-hidden="true" />
            </div>

            <h1 className="font-portal mt-6 text-2xl font-bold tracking-tight text-white">
              {lang === 'bn' ? 'পাসওয়ার্ড আপডেট হয়েছে!' : 'Password Updated!'}
            </h1>
            <p className="mt-2.5 max-w-xs text-sm leading-relaxed text-slate-300">
              {lang === 'bn'
                ? 'আপনার নতুন পাসওয়ার্ড সফলভাবে সেট করা হয়েছে এবং পূর্ববর্তী সব সেশন সাইন আউট করা হয়েছে।'
                : 'Your password has been securely updated and all previous sessions have been signed out.'}
            </p>
            {revokedSessionsCount > 0 && (
              <p className="mt-1.5 text-xs text-cyan-300">
                {lang === 'bn'
                  ? `${revokedSessionsCount}টি সক্রিয় সেশন বাতিল করা হয়েছে।`
                  : `${revokedSessionsCount} previous active session(s) revoked.`}
              </p>
            )}

            <div className="my-6 flex w-36 items-center justify-center gap-2" aria-hidden="true">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#00D9FF]/60" />
              <div className="h-1.5 w-1.5 rounded-full bg-[#00D9FF] shadow-[0_0_8px_#00D9FF]" />
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#00D9FF]/60" />
            </div>

            <Link
              to={`/login?email=${encodeURIComponent(email)}`}
              className="lv-portal-btn-violet inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'bn' ? 'নতুন পাসওয়ার্ড দিয়ে লগইন করুন' : 'Sign In with New Password'}</span>
            </Link>
          </motion.div>
        ) : step === 'password' ? (
          <motion.div
            key="recovery-password-step"
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="text-center">
              <h1 className="font-portal text-2xl font-bold tracking-tight text-white sm:text-[26px]">
                {lang === 'bn' ? 'নতুন পাসওয়ার্ড তৈরি করুন' : 'Create New Password'}
              </h1>
              <p className="mt-2 text-sm text-slate-300">
                {lang === 'bn' ? 'অ্যাকাউন্ট: ' : 'Verified account: '}
                <span className="font-semibold text-white">{maskedEmail}</span>
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/45 bg-rose-950/40 p-3.5 text-sm text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleCompletePasswordReset} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="recovery-new-password" className="block text-xs font-semibold text-slate-200">
                  {lang === 'bn' ? 'নতুন পাসওয়ার্ড' : 'New Password'}
                </label>
                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300/80"
                    aria-hidden="true"
                  />
                  <input
                    id="recovery-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder={lang === 'bn' ? 'কমপক্ষে ৮ অক্ষর' : 'At least 8 characters'}
                    className="lv-auth-input block min-h-[46px] w-full rounded-xl py-2.5 pl-10 pr-11 text-sm text-white placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((p) => !p)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {newPassword.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((idx) => (
                        <div
                          key={idx}
                          className={`h-1.5 rounded-full transition-colors ${
                            strength.score >= idx
                              ? strength.score >= 3
                                ? 'bg-emerald-400'
                                : strength.score === 2
                                  ? 'bg-amber-400'
                                  : 'bg-rose-400'
                              : 'bg-slate-700/70'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-300">
                      {lang === 'bn' ? strength.labelBn : strength.labelEn}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="recovery-confirm-password" className="block text-xs font-semibold text-slate-200">
                  {lang === 'bn' ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm New Password'}
                </label>
                <div className="relative mt-1.5">
                  <ShieldCheck
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300/80"
                    aria-hidden="true"
                  />
                  <input
                    id="recovery-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder={lang === 'bn' ? 'পাসওয়ার্ড আবার লিখুন' : 'Re-enter new password'}
                    className="lv-auth-input block min-h-[46px] w-full rounded-xl py-2.5 pl-10 pr-11 text-sm text-white placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((p) => !p)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-2.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="lv-portal-btn-violet inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'আপডেট হচ্ছে...' : 'Updating Password...'}</span>
                  </>
                ) : (
                  <>
                    <span>{lang === 'bn' ? 'পাসওয়ার্ড আপডেট করুন' : 'Reset Password'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </motion.div>
        ) : step === 'otp' && otpResult ? (
          <motion.div
            key="recovery-otp-step"
            data-testid="forgot-otp-step"
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="text-center">
              <h1 className="font-portal text-2xl font-bold tracking-tight text-white sm:text-[26px]">
                {lang === 'bn' ? 'রিকভারি কোড যাচাই করুন' : 'Enter Recovery Code'}
              </h1>
              <p className="mt-2 text-sm text-slate-300">
                {otpResult.deliveryStatus === 'sent'
                  ? lang === 'bn'
                    ? 'এই ইমেইলে অ্যাকাউন্ট থাকলে ৬-সংখ্যার কোড পাঠানো হয়েছে:'
                    : 'If an account exists, we sent a 6-digit code to'
                  : lang === 'bn'
                    ? 'রিকভারি অনুরোধ ইমেইল:'
                    : 'Recovery requested for'}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
                <p className="font-portal text-sm font-bold tracking-wide text-white">
                  {maskedEmail}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setError(null);
                    setInfoNotice(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-cyan-400/10 hover:text-[#00D9FF] cursor-pointer"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'ইমেইল পরিবর্তন' : 'Change email'}</span>
                </button>
              </div>
            </div>

            {otpResult.deliveryStatus === 'delivery_failed' && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/45 bg-rose-950/40 p-3.5 text-left text-xs text-rose-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>
                  {lang === 'bn'
                    ? 'রিকভারি ইমেইল পাঠানো যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
                    : 'Unable to deliver the recovery email right now. Please tap Resend shortly.'}
                </span>
              </div>
            )}

            {otpResult.deliveryStatus === 'provider_not_configured' && otpResult.devPreviewOtp && (
              <div
                role="status"
                data-testid="dev-reset-otp-preview-banner"
                className="mt-4 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-amber-300">
                      {lang === 'bn'
                        ? 'লোকাল ডেভেলপমেন্ট প্রিভিউ (ইমেইল প্রোভাইডার কনফিগার নেই)'
                        : 'Local Development Preview (No Email Provider Configured)'}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
                      {lang === 'bn'
                        ? 'প্রোডাকশনে এই কোডটি শুধুমাত্র ইমেইলে পাঠানো হবে। অটো-ফিল করতে ক্লিক করুন:'
                        : 'In production this code is emailed directly. Click to fill local test code:'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const code = otpResult.devPreviewOtp ?? '';
                      if (code.length === 6) {
                        setDigits(code.split(''));
                        setError(null);
                      }
                    }}
                    className="shrink-0 rounded-lg border border-amber-400/45 bg-[#05091F] px-2.5 py-1.5 font-mono text-sm font-bold tracking-widest text-amber-200 transition-colors hover:bg-amber-950/60 cursor-pointer"
                  >
                    {otpResult.devPreviewOtp}
                  </button>
                </div>
              </div>
            )}

            {otpResult.deliveryStatus === 'provider_not_configured' && !otpResult.devPreviewOtp && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-left text-xs text-amber-100/90"
              >
                {lang === 'bn'
                  ? 'এই এনভায়রনমেন্টে এখনো ট্রানজ্যাকশনাল ইমেইল সার্ভিস কনফিগার করা হয়নি।'
                  : 'Outbound email delivery is not configured yet for this environment. Once active, tap Resend to receive your recovery code.'}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/45 bg-rose-950/40 p-3.5 text-sm text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {infoNotice && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-3.5 text-sm text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>{infoNotice}</span>
              </div>
            )}

            <form onSubmit={handleVerifyOtp} className="mt-6 space-y-5" noValidate>
              <div>
                <label htmlFor="reset-otp-digit-0" className="sr-only">
                  {lang === 'bn' ? '৬-সংখ্যার রিকভারি কোড' : 'Enter 6-Digit Recovery Code'}
                </label>
                <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                  {digits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        digitRefs.current[index] = el;
                      }}
                      id={`reset-otp-digit-${index}`}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete={index === 0 ? 'one-time-code' : 'off'}
                      maxLength={6}
                      aria-label={`Recovery code digit ${index + 1}`}
                      value={digit}
                      onFocus={() => setFocused(true)}
                      onBlur={() => setFocused(false)}
                      onChange={(e) => handleDigitChange(index, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(index, e)}
                      onPaste={handleDigitPaste}
                      className={`h-13 w-full rounded-xl border bg-[#091236]/95 text-center font-mono text-xl font-bold text-white transition-all focus:outline-none ${
                        digit
                          ? 'border-[#00D9FF]/80 shadow-[0_0_16px_rgba(0,217,255,0.28)]'
                          : 'border-cyan-400/35 focus:border-[#00D9FF] focus:shadow-[0_0_16px_rgba(0,217,255,0.28)]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-center gap-1 text-center text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-[#00D9FF]" aria-hidden="true" />
                  {resendSecondsLeft > 0 ? (
                    lang === 'bn' ? (
                      <>আবার পাঠান {formatCountdown(resendSecondsLeft)} পর</>
                    ) : (
                      <>Resend code in {formatCountdown(resendSecondsLeft)}</>
                    )
                  ) : expirySecondsLeft > 0 ? (
                    lang === 'bn' ? (
                      <>কোডের মেয়াদ বাকি {formatCountdown(expirySecondsLeft)}</>
                    ) : (
                      <>Code expires in {formatCountdown(expirySecondsLeft)}</>
                    )
                  ) : (
                    <span className="text-amber-300">
                      {lang === 'bn'
                        ? 'কোডের মেয়াদ শেষ (৫ মিনিট) — নতুন কোড পাঠান'
                        : 'Code expired (5-minute limit) — request a new one'}
                    </span>
                  )}
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || fullCode.length !== 6}
                className="lv-portal-btn-violet inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white disabled:opacity-55 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'যাচাই হচ্ছে...' : 'Verifying Code...'}</span>
                  </>
                ) : (
                  <>
                    <span>{lang === 'bn' ? 'কোড যাচাই করুন' : 'Verify Recovery Code'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                disabled={isResending || resendSecondsLeft > 0}
                onClick={() => void handleRequestOtp(email, true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 font-medium text-[#7DD3FC] transition-colors hover:text-[#00D9FF] disabled:opacity-50 cursor-pointer tabular-nums"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isResending ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {resendSecondsLeft > 0
                    ? lang === 'bn'
                      ? `আবার পাঠান (${resendSecondsLeft} সে.)`
                      : `Resend Code (${resendSecondsLeft}s)`
                    : lang === 'bn'
                      ? 'কোড আবার পাঠান'
                      : 'Resend Code'}
                </span>
              </button>

              <Link
                to="/login"
                className="font-medium text-slate-400 transition-colors hover:text-white"
              >
                {lang === 'bn' ? 'লগইনে ফিরে যান' : 'Back to Login'}
              </Link>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="forgot-form-screen"
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="text-center">
              <h1 className="font-portal text-2xl font-bold tracking-tight text-white sm:text-[26px]">
                {lang === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot Password?'}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-300/90">
                {lang === 'bn'
                  ? 'আপনার অ্যাকাউন্টের ইমেইল লিখুন — আমরা একটি ৬-সংখ্যার রিকভারি কোড পাঠাবো।'
                  : 'Enter your account email to receive a 6-digit password recovery code.'}
              </p>
            </div>

            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  key="forgot-err"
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

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleRequestOtp(email, false);
              }}
              className="mt-6 space-y-4"
              noValidate
            >
              <div>
                <label htmlFor="forgot-email" className="sr-only">
                  {lang === 'bn' ? 'ইমেইল ঠিকানা' : 'Email Address'}
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300/80"
                    aria-hidden="true"
                  />
                  <input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError(null);
                    }}
                    placeholder={
                      lang === 'bn' ? 'আপনার ইমেইল ঠিকানা লিখুন' : 'Enter your email address'
                    }
                    className="lv-auth-input block min-h-[46px] w-full rounded-xl py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="lv-portal-btn inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'কোড পাঠানো হচ্ছে...' : 'Sending Recovery Code...'}</span>
                  </>
                ) : (
                  <>
                    <span>{lang === 'bn' ? '৬-সংখ্যার কোড পাঠান' : 'Send Recovery Code'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <div className="relative my-5 flex items-center">
              <div className="flex-1 border-t border-cyan-400/15" />
              <span className="px-3 text-xs text-slate-400">
                {lang === 'bn' ? 'অথবা' : 'or'}
              </span>
              <div className="flex-1 border-t border-cyan-400/15" />
            </div>

            <Link
              to="/login"
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-cyan-400/30 bg-[#0A1336]/75 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:border-[#00D9FF]/65 hover:bg-[#101E4E]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'bn' ? 'লগইনে ফিরে যান' : 'Back to Login'}</span>
            </Link>

            <div className="mt-5 text-center text-xs text-slate-300">
              <span>{lang === 'bn' ? 'সহায়তা প্রয়োজন?' : 'Need Help?'} </span>
              <button
                type="button"
                onClick={() => setSupportModalOpen(true)}
                className="font-semibold text-[#38BDF8] underline decoration-[#38BDF8]/40 underline-offset-2 transition-colors hover:text-[#00D9FF] cursor-pointer"
              >
                {lang === 'bn' ? 'সাপোর্টে যোগাযোগ করুন' : 'Contact Support'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Account Recovery Support Modal */}
      <AnimatePresence>
        {supportModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#030616]/82 px-4 backdrop-blur-sm"
            onClick={() => setSupportModalOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Account Recovery Support"
              initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="lv-portal-panel w-full max-w-md rounded-2xl p-6"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-portal text-lg font-bold text-white">
                  {lang === 'bn' ? 'অ্যাকাউন্ট রিকভারি সহায়তা' : 'Account Recovery Support'}
                </h2>
                <button
                  type="button"
                  onClick={() => setSupportModalOpen(false)}
                  aria-label="Close support dialog"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-3 text-xs leading-relaxed text-slate-300">
                <p>
                  {lang === 'bn'
                    ? 'পাসওয়ার্ড রিকভারি OTP কোড ৫ মিনিটের জন্য কার্যকর থাকে এবং সর্বোচ্চ ৫ বার চেষ্টা করা যায়। ইনবক্সে না পেলে স্প্যাম ফোল্ডার দেখুন অথবা ৬০ সেকেন্ড পর আবার পাঠান।'
                    : 'Password recovery OTP codes expire in 5 minutes and allow up to 5 attempts. If you do not see the email, check your spam folder or wait 60 seconds to resend.'}
                </p>
                <p>
                  {lang === 'bn' ? 'সরাসরি সহায়তা ইমেইল: ' : 'Direct support email: '}
                  <a
                    href="mailto:support@linguaverse.ai"
                    className="font-semibold text-[#38BDF8] underline"
                  >
                    support@linguaverse.ai
                  </a>
                </p>
              </div>
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSupportModalOpen(false)}
                  className="lv-portal-btn rounded-full px-5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  {lang === 'bn' ? 'বুঝেছি' : 'Got it'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthPortalLayout>
  );
}
