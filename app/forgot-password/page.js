"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthLayout from "@/components/auth/AuthLayout";

function ForgotPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";

  const [step, setStep] = useState("email"); // "email" | "reset" | "success"
  const [email, setEmail] = useState(initialEmail);
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  const handleSendResetCode = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    const targetEmail = email.trim();
    if (!targetEmail || !targetEmail.includes("@")) {
      setError("Please enter a valid registered email address.");
      return;
    }

    setLoading(true);
    setError("");
    setInfoMessage("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || data?.success === false) {
        setError(
          data?.message || data?.error || `Failed to send reset code (${res.status}).`
        );
        return;
      }

      setInfoMessage(
        data?.message || `We sent a verification code to ${targetEmail}.`
      );
      setStep("reset");
    } catch {
      setError("Unable to reach server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const targetEmail = email.trim();
    const code = resetCode.trim();

    if (!code) {
      setError("Please enter the verification code sent to your email.");
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setError("");
    setInfoMessage("");

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail,
          code,
          otp: code,
          token: code,
          newPassword,
          password: newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || data?.success === false) {
        setError(
          data?.message || data?.error || `Could not reset password (${res.status}).`
        );
        return;
      }

      setStep("success");
    } catch {
      setError("Unable to reach server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      titleId="forgot-password-title"
      backHref="/login"
      panelClassName="justify-center !w-full !max-w-[29rem] !py-9 sm:!py-11 !px-6 sm:!px-9"
    >
      {step === "success" ? (
        <div className="py-4 text-center space-y-5">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#104b30] mx-auto flex items-center justify-center">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <div className="space-y-1.5">
            <h1 id="forgot-password-title" className="text-2xl sm:text-3xl font-extrabold text-[#104b32] tracking-tight">
              Password Updated
            </h1>
            <p className="text-sm text-gray-600 max-w-sm mx-auto leading-relaxed">
              Your password has been reset successfully. You can now sign in with your new password.
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.push("/login")}
            className="login-submit w-full min-h-12 px-5 rounded-xl bg-[#104b30] hover:bg-[#0b3c26] text-white font-bold transition-colors shadow-lg shadow-green-900/20 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Continue to Sign In</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      ) : (
        <>
          <div className="login-header mb-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e0f8cf] text-[#104b2e] text-xs font-bold uppercase mb-3.5">
              <span>{step === "email" ? "Account Recovery" : "Verify & Reset"}</span>
            </div>
            <h1 id="forgot-password-title" className="text-3xl font-extrabold text-[#104b32] tracking-tight">
              {step === "email" ? "Forgot Password?" : "Check Your Email"}
            </h1>
            <p className="text-sm text-gray-600 mt-2 leading-relaxed">
              {step === "email"
                ? "Enter your registered email address and we'll send you a verification code to reset your password."
                : `Enter the verification code sent to ${email} and set a new password.`}
            </p>
          </div>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {infoMessage && step === "reset" && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm font-medium text-[#174B35]">
              {infoMessage}
            </div>
          )}

          {step === "email" ? (
            <form onSubmit={handleSendResetCode} className="login-form space-y-5">
              <div>
                <label htmlFor="forgot-email" className="block text-sm font-bold text-gray-900 mb-2">
                  Registered Email <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#174B35]">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 rounded-xl border border-[#d5ddeb] focus:outline-none focus:ring-2 focus:ring-[#174B35] focus:border-transparent text-gray-900 text-sm transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="login-submit w-full min-h-12 px-5 rounded-xl bg-[#104b30] hover:bg-[#0b3c26] active:bg-[#092f1f] text-white font-bold transition-colors shadow-lg shadow-green-900/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Sending Reset Code...</span>
                  </>
                ) : (
                  <>
                    <span>Send Reset Code</span>
                    <span aria-hidden="true">→</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="login-form space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="reset-code" className="block text-sm font-bold text-gray-900">
                    Verification Code <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleSendResetCode()}
                    className="text-xs font-bold text-[#174B35] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    Resend Code
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#174B35]">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                    </svg>
                  </div>
                  <input
                    id="reset-code"
                    type="text"
                    required
                    placeholder="Enter 6-digit code"
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 rounded-xl border border-[#d5ddeb] focus:outline-none focus:ring-2 focus:ring-[#174B35] focus:border-transparent text-gray-900 text-sm tracking-wider placeholder:tracking-normal transition-all"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-password" className="block text-sm font-bold text-gray-900 mb-1.5">
                  New Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#174B35]">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input
                    id="new-password"
                    type={showNewPassword ? "text" : "password"}
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-11 pr-11 py-3 rounded-xl border border-[#d5ddeb] focus:outline-none focus:ring-2 focus:ring-[#174B35] focus:border-transparent text-gray-900 text-sm transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                    className="absolute inset-y-0 right-0 px-3.5 flex items-center text-[#174B35] hover:text-emerald-800 cursor-pointer"
                  >
                    {showNewPassword ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirm-new-password" className="block text-sm font-bold text-gray-900 mb-1.5">
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#174B35]">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input
                    id="confirm-new-password"
                    type={showConfirmNewPassword ? "text" : "password"}
                    required
                    minLength={6}
                    placeholder="Re-enter new password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="w-full pl-11 pr-11 py-3 rounded-xl border border-[#d5ddeb] focus:outline-none focus:ring-2 focus:ring-[#174B35] focus:border-transparent text-gray-900 text-sm transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                    aria-label={showConfirmNewPassword ? "Hide confirm password" : "Show confirm password"}
                    className="absolute inset-y-0 right-0 px-3.5 flex items-center text-[#174B35] hover:text-emerald-800 cursor-pointer"
                  >
                    {showConfirmNewPassword ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="login-submit w-full min-h-12 px-5 rounded-xl bg-[#104b30] hover:bg-[#0b3c26] active:bg-[#092f1f] text-white font-bold transition-colors shadow-lg shadow-green-900/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <>
                    <span>Update Password</span>
                    <span aria-hidden="true">→</span>
                  </>
                )}
              </button>
            </form>
          )}

          <div className="mt-8 pt-5 border-t border-gray-200/80 text-center">
            <p className="text-xs sm:text-sm text-gray-600">
              Remembered your password?{" "}
              <Link href="/login" className="font-bold text-[#174B35] hover:underline">
                Back to Sign In →
              </Link>
            </p>
          </div>
        </>
      )}
    </AuthLayout>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F5EB] flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-[#174B35] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ForgotPasswordContent />
    </Suspense>
  );
}
