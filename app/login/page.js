"use client";

import { useState, useEffect, Suspense } from "react";
import AuthLayout from "@/components/auth/AuthLayout";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import HandshakeLoader from "@/components/ui/HandshakeLoader";
import { syncAuthCookies } from "@/services/sessionAuth";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const registeredParam = searchParams.get("registered");
  const emailParam = searchParams.get("email");

  const [identifier, setIdentifier] = useState(emailParam || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [registeredSuccess] = useState(registeredParam === "true");

  useEffect(() => {
    const onPageShow = () => setIsLoading(false);
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  // Popup feedback modal
  const [popup, setPopup] = useState({
    isOpen: false,
    type: "", // "success" | "error" | "info"
    title: "",
    message: "",
    targetUrl: "",
  });

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState("email"); // "email" | "reset"
  const [forgotEmail, setForgotEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [forgotSuccess, setForgotSuccess] = useState("");

  const openForgotModal = () => {
    setForgotEmail(identifier.trim());
    setResetCode("");
    setNewPassword("");
    setConfirmNewPassword("");
    setShowNewPassword(false);
    setShowConfirmNewPassword(false);
    setForgotError("");
    setForgotSuccess("");
    setForgotStep("email");
    setForgotOpen(true);
  };

  const handleSendResetCode = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    const targetEmail = forgotEmail.trim();
    if (!targetEmail || !targetEmail.includes("@")) {
      setForgotError("Please enter your valid registered email address.");
      return;
    }

    setForgotLoading(true);
    setForgotError("");
    setForgotSuccess("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || data?.success === false) {
        setForgotError(
          data?.message || data?.error || `Failed to send reset code (${res.status}).`
        );
        setForgotLoading(false);
        return;
      }

      setForgotSuccess(
        data?.message || `Reset code sent to ${targetEmail}. Please check your inbox.`
      );
      setForgotStep("reset");
    } catch {
      setForgotError("Unable to reach server. Please try again.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const targetEmail = forgotEmail.trim();
    const code = resetCode.trim();

    if (!code) {
      setForgotError("Please enter the reset code sent to your email.");
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setForgotError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setForgotError("Passwords do not match.");
      return;
    }

    setForgotLoading(true);
    setForgotError("");
    setForgotSuccess("");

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
        setForgotError(
          data?.message || data?.error || `Could not reset password (${res.status}).`
        );
        setForgotLoading(false);
        return;
      }

      setForgotOpen(false);
      setIdentifier(targetEmail);
      setPassword("");
      setPopup({
        isOpen: true,
        type: "success",
        title: "Password Reset Successful",
        message: data?.message || "Your password has been updated. Please sign in with your new password.",
        targetUrl: "",
      });
    } catch {
      setForgotError("Unable to reach server. Please try again.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!identifier.trim() || !password) {
      setPopup({
        isOpen: true,
        type: "error",
        title: "Required Fields",
        message: "Please enter your email address and your password.",
        targetUrl: "",
      });
      return;
    }

    setIsLoading(true);

    try {
      // 1. Check local session registration cache
      let storedUser = null;
      if (typeof window !== "undefined") {
        try {
          const raw =
            sessionStorage.getItem("ulavan_registered_user") ||
            localStorage.getItem("ulavan_registered_user");
          if (raw) storedUser = JSON.parse(raw);
        } catch {
          // ignore
        }
      }

      // 2. Strict Backend API login
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          identifier: identifier.trim().toLowerCase(),
          email: identifier.includes("@") ? identifier.trim().toLowerCase() : undefined,
          mobile: !identifier.includes("@") ? identifier.trim() : undefined,
          password,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data || data.success === false) {
        setIsLoading(false);
        setPopup({
          isOpen: true,
          type: "error",
          title: "Login Failed",
          message:
            data?.message ||
            data?.error ||
            "Unable to log in. Please verify your credentials and ensure the backend service is reachable.",
          targetUrl: "",
        });
        return;
      }

      // Strictly store the authoritative user data received from backend
      const userData = data.user || data.data || data;
      const token = data.token;

      // Always direct user to role selection / switching screen (/get-started)
      // so they can choose or switch between Buyer and Seller anytime (even after payment)
      const targetRoute = "/get-started";

      // Save user session
      try {
        if (token) {
          sessionStorage.setItem("ulavan_auth_token", token);
          localStorage.setItem("ulavan_auth_token", token);
        }
        if (userData && typeof userData === "object") {
          sessionStorage.setItem("ulavan_user", JSON.stringify(userData));
          syncAuthCookies(userData);
        }
        sessionStorage.removeItem("ulavan_registered_user");
        localStorage.removeItem("ulavan_registered_user");
        sessionStorage.removeItem("ulavan_latest_app_id");
        localStorage.removeItem("ulavan_onboarding_draft_seller");
        localStorage.removeItem("ulavan_onboarding_draft_buyer");
        sessionStorage.removeItem("ulavan_onboarding_draft_seller");
        sessionStorage.removeItem("ulavan_onboarding_draft_buyer");
      } catch {
        // ignore
      }

      // Keep handshake animation visible briefly while navigating, then reset
      setTimeout(() => {
        router.push(targetRoute);
        setTimeout(() => setIsLoading(false), 1200);
      }, 450);
    } catch {
      setIsLoading(false);
      setPopup({
        isOpen: true,
        type: "error",
        title: "Login Error",
        message: "An unexpected error occurred. Please try again.",
        targetUrl: "",
      });
    }
  };

  const closePopup = () => {
    setPopup((prev) => ({ ...prev, isOpen: false }));
  };

  return (
    <AuthLayout titleId="login-title" overlay={
      <>
        {/* Handshake Loading Overlay - active during backend auth and page transition */}
        {isLoading && <HandshakeLoader />}

        {/* Error / Information Modal */}
        {!isLoading && popup.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center shadow-2xl border border-gray-100 animate-in zoom-in-95 duration-150">
              <div
                className={`w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-4 ${
                  popup.type === "success"
                    ? "bg-emerald-100 text-emerald-700"
                    : popup.type === "info"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-red-100 text-red-600"
                }`}
              >
                {popup.type === "success" ? (
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                ) : popup.type === "info" ? (
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                ) : (
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
              </div>

              <h3 className="text-lg font-bold text-gray-900 mb-1">{popup.title}</h3>
              <p className="text-xs sm:text-sm text-gray-600 mb-6 leading-relaxed">
                {popup.message}
              </p>

              <button
                type="button"
                onClick={closePopup}
                className="w-full py-2.5 px-4 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </>
    }>
          {/* Notification if redirected from Registration */}
          {registeredSuccess && (
            <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="text-xs sm:text-sm text-emerald-900 leading-snug">
                <span className="font-bold block text-emerald-950">Registration Complete!</span>
                Please enter your password below to sign in and choose your marketplace role.
              </div>
            </div>
          )}

          {/* Header */}
          <div className="login-header mb-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e0f8cf] text-[#104b2e] text-xs sm:text-sm font-bold uppercase mb-3">
              <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2 3 6v5c0 5 3.8 9.4 9 11 5.2-1.6 9-6 9-11V6l-9-4Zm-1.5 14-4-4 1.4-1.4 2.6 2.6 5.6-5.6 1.4 1.4-7 7Z" />
              </svg>
              <span>Sign In to Your Account</span>
            </div>
            <h1 id="login-title" className="text-3xl sm:text-4xl font-extrabold text-[#104b32] tracking-tight">
              Welcome Back
            </h1>
            </div>

          {/* Standard Universal Login Form */}
          <form onSubmit={handleLogin} className="login-form space-y-4">
            {/* Email Address */}
            <div>
              <label
                htmlFor="identifier"
                className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5"
              >
                Email Address <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <svg aria-hidden="true" className="login-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" />
                </svg>
                <input
                  id="identifier"
                  autoComplete="email"
                  type="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="example@gmail.com"
                  className="w-full pl-11 pr-4 py-3 rounded-xl border border-[#d5ddeb] bg-[#e8effc] focus:outline-none focus:ring-2 focus:ring-[#174B35] focus:border-transparent text-gray-900 text-sm transition-all"
                  required
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="password"
                className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5"
              >
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <svg aria-hidden="true" className="login-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
                </svg>
                <input
                  id="password"
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-11 py-3 rounded-xl border border-[#d5ddeb] bg-[#e8effc] focus:outline-none focus:ring-2 focus:ring-[#174B35] focus:border-transparent text-gray-900 text-sm transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 px-3.5 flex items-center text-[#174B35] hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-[#174B35] rounded-r-xl cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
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
              <div className="flex justify-end pt-1.5">
                <button
                  type="button"
                  onClick={openForgotModal}
                  className="text-xs font-semibold text-[#174B35] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            {/* Remember Me Checkbox */}
            <div className="flex items-center pt-1">
              <input
                id="remember-me"
                name="remember-me"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 text-[#174B35] focus:ring-[#174B35] border-gray-300 rounded cursor-pointer accent-[#174B35]"
              />
              <label htmlFor="remember-me" className="ml-2 block text-xs sm:text-sm text-gray-900 font-semibold cursor-pointer">
                Remember me on this browser
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="login-submit w-full min-h-14 px-5 rounded-xl bg-[#104b30] hover:bg-[#0b3c26] active:bg-[#092f1f] text-white font-bold transition-colors shadow-lg shadow-green-900/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </>
              )}
            </button>
          </form>

          {/* Link to Register */}
          <div className="login-register mt-6 text-center">
            <div className="login-divider font-semibold text-gray-700">or</div>
            <p className="text-xs sm:text-sm text-gray-900 font-medium">
              <span className="text-gray-900 font-bold">Don&apos;t have an account yet?</span>{" "}
              <Link
                href="/register"
                className="font-extrabold text-[#104b30] hover:text-[#0b331c] underline decoration-[#104b30]/50 transition-colors"
              >
                Create an Account &rarr;
              </Link>
            </p>
          </div>

          {/* Forgot Password Modal */}
          {forgotOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
              onClick={() => !forgotLoading && setForgotOpen(false)}
            >
              <div
                className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl border border-gray-100 space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#174B35]">
                      Forgot Password
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {forgotStep === "email"
                        ? "Enter your registered email to receive a password reset code."
                        : `Enter the code sent to ${forgotEmail} and choose a new password.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => !forgotLoading && setForgotOpen(false)}
                    aria-label="Close"
                    className="w-8 h-8 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {forgotError && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                    {forgotError}
                  </div>
                )}

                {forgotSuccess && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#174B35]">
                    {forgotSuccess}
                  </div>
                )}

                {forgotStep === "email" ? (
                  <form onSubmit={handleSendResetCode} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1.5">
                        Registered Email
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm text-gray-900 focus:outline-none focus:border-[#174B35] focus:ring-2 focus:ring-emerald-600/15"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={forgotLoading}
                        onClick={() => setForgotOpen(false)}
                        className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={forgotLoading}
                        className="px-5 py-2 rounded-xl bg-[#104b30] hover:bg-[#0b3c26] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
                      >
                        {forgotLoading ? "Sending..." : "Send Reset Code"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleResetPassword} className="space-y-3.5">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-gray-700">
                          Reset Code / OTP
                        </label>
                        <button
                          type="button"
                          disabled={forgotLoading}
                          onClick={() => handleSendResetCode()}
                          className="text-[11px] font-bold text-[#174B35] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          Resend Code
                        </button>
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="Enter verification code"
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm text-gray-900 focus:outline-none focus:border-[#174B35] focus:ring-2 focus:ring-emerald-600/15"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          type={showNewPassword ? "text" : "password"}
                          required
                          minLength={6}
                          placeholder="Minimum 6 characters"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-gray-300 text-sm text-gray-900 focus:outline-none focus:border-[#174B35] focus:ring-2 focus:ring-emerald-600/15"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                          className="absolute inset-y-0 right-0 px-3 flex items-center text-[#174B35] hover:text-emerald-800 cursor-pointer"
                        >
                          {showNewPassword ? (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                            </svg>
                          ) : (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmNewPassword ? "text" : "password"}
                          required
                          minLength={6}
                          placeholder="Re-enter new password"
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-gray-300 text-sm text-gray-900 focus:outline-none focus:border-[#174B35] focus:ring-2 focus:ring-emerald-600/15"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                          aria-label={showConfirmNewPassword ? "Hide confirm password" : "Show confirm password"}
                          className="absolute inset-y-0 right-0 px-3 flex items-center text-[#174B35] hover:text-emerald-800 cursor-pointer"
                        >
                          {showConfirmNewPassword ? (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                            </svg>
                          ) : (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={forgotLoading}
                        onClick={() => setForgotOpen(false)}
                        className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={forgotLoading}
                        className="px-5 py-2 rounded-xl bg-[#104b30] hover:bg-[#0b3c26] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
                      >
                        {forgotLoading ? "Resetting..." : "Reset Password"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F5EB] flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-[#174B35] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
