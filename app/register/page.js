"use client";

import { useState, useRef, useEffect } from "react";
import AuthLayout from "@/components/auth/AuthLayout";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FormInput from "@/components/forms/FormInput";
import HandshakeLoader from "@/components/ui/HandshakeLoader";
import { clearAuthCookies } from "@/services/sessionAuth";

function PasswordEyeIcon({ isVisible }) {
  return (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
      {isVisible && (
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 3l18 18" />
      )}
    </svg>
  );
}

export default function BasicRegistrationPage() {
  const router = useRouter();

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    mobile: "",
    password: "",
    confirmPassword: "",
    agreeTerms: true,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Email Verify OTP Modal States
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [otpError, setOtpError] = useState("");
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isResendingOtp, setIsResendingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpInputRefs = useRef([]);

  // Success Modal State
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);

  // Resend Countdown Timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Step 1: Submit all registration info under ONE SINGLE route to the backend
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!formData.fullName.trim()) {
      setFormError("Please enter your full name / username.");
      return;
    }

    if (!formData.email.trim() || !formData.email.includes("@")) {
      setFormError("Please enter a valid email address.");
      return;
    }

    const cleanMobile = formData.mobile.replace(/\D/g, "");
    if (!formData.mobile || cleanMobile.length < 10) {
      setFormError("Please enter a valid 10-digit mobile number.");
      return;
    }

    if (!formData.password || formData.password.length < 8) {
      setFormError("Password must be at least 8 characters long.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setFormError("Password and Confirm Password do not match.");
      return;
    }

    if (!formData.agreeTerms) {
      setFormError("You must agree to the Terms of Service to register.");
      return;
    }

    setIsLoading(true);

    try {
      // Backend receives name, username, email, mobile, password under ONE SINGLE route
      const payload = {
        name: formData.fullName.trim(),
        username: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        mobile: cleanMobile,
        password: formData.password,
      };

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.success !== false) {
        // Backend accepted registration & generated/sent OTP to email
        setIsEmailModalOpen(true);
        setOtp(["", "", "", "", "", ""]);
        setOtpError("");
        setResendCooldown(30);
      } else {
        setFormError(
          data?.message ||
          data?.error ||
          `Registration failed (${res.status}). Please check your details and backend connection.`
        );
      }
    } catch (err) {
      setFormError(err.message || "Unable to reach backend registration service. Please verify backend status.");
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2: Verify the 6-digit Email OTP with the backend
  const handleVerifyEmailOtp = async () => {
    const entered = otp.join("");
    if (entered.length < 6) {
      setOtpError("Please enter all 6 digits of the code sent to your email.");
      return;
    }

    setOtpError("");
    setIsVerifyingOtp(true);

    try {
      const res = await fetch("/api/auth/email/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.email.trim().toLowerCase(),
          otp: entered,
        }),
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.success !== false) {
        completeRegistrationSuccess();
      } else {
        setOtpError(
          data?.message ||
          data?.error ||
          "Invalid or expired verification code. Please check your email."
        );
      }
    } catch (err) {
      setOtpError(err.message || "Unable to connect to verification service. Please try again.");
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Step 3: Resend Email OTP via Backend
  const handleResendEmailOtp = async () => {
    setIsResendingOtp(true);
    setOtpError("");
    try {
      await fetch("/api/auth/email/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email.trim().toLowerCase() }),
      });
      setResendCooldown(30);
    } catch {
      setResendCooldown(30);
    } finally {
      setIsResendingOtp(false);
    }
  };

  // Paste 6 digits automatically across boxes
  const handlePasteOtp = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const newOtp = [...otp];
    for (let i = 0; i < pasted.length; i++) {
      newOtp[i] = pasted[i];
    }
    setOtp(newOtp);
    const nextIdx = Math.min(pasted.length, 5);
    otpInputRefs.current[nextIdx]?.focus();
  };

  const completeRegistrationSuccess = () => {
    // Only real data from backend (/api/v1/user/me or /api/auth/login) is stored.
    // Client-created synthetic user data is not stored in sessionStorage/localStorage.
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("ulavan_registered_user");
      localStorage.removeItem("ulavan_registered_user");
      sessionStorage.removeItem("ulavan_user");
      clearAuthCookies();
      sessionStorage.removeItem("ulavan_latest_app_id");
      localStorage.removeItem("ulavan_onboarding_draft_seller");
      localStorage.removeItem("ulavan_onboarding_draft_buyer");
      sessionStorage.removeItem("ulavan_onboarding_draft_seller");
      sessionStorage.removeItem("ulavan_onboarding_draft_buyer");
    }

    setIsEmailModalOpen(false);
    setIsSuccessModalOpen(true);

    setTimeout(() => {
      router.push(`/login?registered=true&email=${encodeURIComponent(formData.email.trim())}`);
    }, 1400);
  };

  return (
    <AuthLayout titleId="register-title" overlay={
      <>
      {isEmailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 sm:p-7 text-center shadow-2xl border border-gray-100 relative animate-in fade-in zoom-in-95 duration-150">
            {/* Close Button */}
            <button
              type="button"
              onClick={() => {
                setIsEmailModalOpen(false);
                setOtpError("");
              }}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1.5 rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Email Icon */}
            <div className="w-14 h-14 rounded-2xl bg-[#E8F0E3] text-[#174B35] flex items-center justify-center mx-auto mb-3.5 shadow-xs">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>

            <h3 className="text-xl font-black text-gray-900">Verify Your Email</h3>
            <p className="text-xs text-gray-500 mt-1 mb-5 leading-relaxed">
              We have sent a 6-digit verification code to<br />
              <strong className="text-gray-900 font-bold break-all">{formData.email}</strong>
            </p>

            {/* 6-Digit Numeric Input Boxes with Auto-Advance & Paste */}
            <div className="flex justify-center gap-2 mb-3" onPaste={handlePasteOtp}>
              {otp.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => (otpInputRefs.current[idx] = el)}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "");
                    const newOtp = [...otp];
                    newOtp[idx] = val;
                    setOtp(newOtp);
                    if (val && idx < 5) otpInputRefs.current[idx + 1]?.focus();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace" && !otp[idx] && idx > 0) {
                      otpInputRefs.current[idx - 1]?.focus();
                    }
                  }}
                  className="w-10 h-12 text-center text-lg font-bold border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#174B35] focus:outline-none bg-white text-gray-900"
                />
              ))}
            </div>

            {/* OTP Error Feedback */}
            {otpError && (
              <p className="text-xs text-red-600 font-semibold mb-3 animate-in fade-in">
                {otpError}
              </p>
            )}

            {/* Verify Action Button */}
            <button
              type="button"
              onClick={handleVerifyEmailOtp}
              disabled={isVerifyingOtp}
              className="w-full mt-2 py-3.5 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold text-sm shadow-xs cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
            >
              {isVerifyingOtp ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Verifying Code...</span>
                </>
              ) : (
                <span>Confirm &amp; Verify Email</span>
              )}
            </button>

            {/* Resend & Edit Details */}
            <div className="mt-4 pt-3 border-t border-gray-100 flex flex-col items-center gap-2 text-xs text-gray-500">
              <div>
                Didn&apos;t receive email?{" "}
                {resendCooldown > 0 ? (
                  <span className="font-semibold text-gray-400">Resend in {resendCooldown}s</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendEmailOtp}
                    disabled={isResendingOtp}
                    className="font-bold text-[#174B35] hover:underline cursor-pointer"
                  >
                    {isResendingOtp ? "Sending..." : "Resend Code"}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEmailModalOpen(false);
                  setOtpError("");
                }}
                className="text-gray-400 hover:text-gray-600 hover:underline cursor-pointer text-[11px]"
              >
                Wrong email address? Edit details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Handshake Loading Overlay during Backend Processing / Registration Completion */}
      {(isLoading || isVerifyingOtp || isSuccessModalOpen) && (
        <HandshakeLoader />
      )}
      </>
    }>
            <div className="login-header mb-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e0f8cf] text-[#104b2e] text-xs sm:text-sm font-bold uppercase mb-3">
                <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <line x1="19" y1="8" x2="19" y2="14" />
                  <line x1="22" y1="11" x2="16" y2="11" />
                </svg>
                <span>Account Registration</span>
              </div>
              <h1 id="register-title" className="text-3xl sm:text-4xl font-extrabold text-[#104b32] tracking-tight">
                Create Your Account
              </h1>
            </div>

            {/* Error Message Banner */}
            {formError && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2.5 animate-in fade-in duration-150">
                <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{formError}</span>
              </div>
            )}

            {/* Basic Registration Form */}
            <form onSubmit={handleRegisterSubmit} className="register-form space-y-4">
              {/* Full Name / Username */}
              <div>
                <FormInput
                  label="Username"
                  id="fullName"
                  name="fullName"
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  placeholder="e.g. Ramesh Kumar"
                  icon={
                    <svg aria-hidden="true" className="w-[1.2rem] h-[1.2rem] text-[#104b32]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" />
                    </svg>
                  }
                  required
                />
              </div>

              {/* Email Address */}
              <div>
                <FormInput
                  label="Email Address"
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="ramesh@example.com"
                  icon={
                    <svg aria-hidden="true" className="w-[1.2rem] h-[1.2rem] text-[#104b32]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="m3 7 9 6 9-6" />
                    </svg>
                  }
                  required
                />
              </div>

              {/* Phone / Mobile Number (Clean input without any Verify OTP button) */}
              <div>
                <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5">
                  Mobile Number (10 Digits) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <svg aria-hidden="true" className="login-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span className="absolute inset-y-0 left-10 flex items-center text-xs font-bold text-gray-500 pointer-events-none">
                    +91
                  </span>
                  <input
                    type="tel"
                    maxLength={10}
                    value={formData.mobile}
                    onChange={(e) => setFormData({ ...formData, mobile: e.target.value.replace(/\D/g, "") })}
                    placeholder="9876543210"
                    style={{ paddingLeft: "4.5rem" }}
                    className="w-full pr-4 py-2.5 sm:py-3 rounded-xl border border-[#d5ddeb] bg-[#e8effc] focus:outline-none focus:ring-2 focus:ring-[#174B35] text-sm text-gray-900"
                    required
                  />
                </div>
              </div>

              {/* Password & Confirm Password in 2 Columns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="password" className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <svg aria-hidden="true" className="login-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="5" y="10" width="14" height="11" rx="2" />
                      <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
                    </svg>
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Min 8 characters"
                      className="w-full pl-11 pr-11 py-2.5 sm:py-3 rounded-xl border border-[#d5ddeb] bg-[#e8effc] focus:outline-none focus:ring-2 focus:ring-[#174B35] text-sm text-gray-900"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 px-3.5 flex items-center text-[#174B35] hover:text-emerald-800 cursor-pointer"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      <PasswordEyeIcon isVisible={showPassword} />
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirmPassword" className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5">
                    Confirm Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <svg aria-hidden="true" className="login-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="5" y="10" width="14" height="11" rx="2" />
                      <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
                    </svg>
                    <input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      placeholder="Re-enter password"
                      className="w-full pl-11 pr-11 py-2.5 sm:py-3 rounded-xl border border-[#d5ddeb] bg-[#e8effc] focus:outline-none focus:ring-2 focus:ring-[#174B35] text-sm text-gray-900"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute inset-y-0 right-0 px-3.5 flex items-center text-[#174B35] hover:text-emerald-800 cursor-pointer"
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    >
                      <PasswordEyeIcon isVisible={showConfirmPassword} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Terms Checkbox */}
              <div className="flex items-start pt-1">
                <input
                  id="agreeTerms"
                  name="agreeTerms"
                  type="checkbox"
                  checked={formData.agreeTerms}
                  onChange={(e) => setFormData({ ...formData, agreeTerms: e.target.checked })}
                  className="h-4 w-4 text-[#174B35] focus:ring-[#174B35] border-gray-300 rounded cursor-pointer accent-[#174B35] mt-0.5"
                />
                <label htmlFor="agreeTerms" className="ml-2 block cursor-pointer">
                  <span className="text-xs text-gray-900 font-semibold leading-relaxed">
                    I agree to the <span className="font-extrabold text-[#104b30] underline decoration-[#104b30]/50 hover:text-[#0b331c]">Terms of Service</span> and <span className="font-extrabold text-[#104b30] underline decoration-[#104b30]/50 hover:text-[#0b331c]">Privacy Policy</span> of Ulavan Santhai.
                  </span>
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="login-submit w-full mt-4 py-3.5 px-5 rounded-xl bg-[#104b30] hover:bg-[#103A29] text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Sending Verification Code...</span>
                  </>
                ) : (
                  <>
                    <span>Register Account</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </>
                )}
              </button>
            </form>

            {/* Link to Login */}
            <div className="login-register mt-6 text-center">
              <div className="login-divider font-semibold text-gray-700">or</div>
              <p className="text-xs sm:text-sm text-gray-900 font-medium">
                <span className="text-gray-900 font-bold">Already registered?</span>{" "}
                <Link
                  href="/login"
                  className="font-extrabold text-[#104b30] hover:text-[#0b331c] underline decoration-[#104b30]/50 transition-colors"
                >
                  Log in to your account &rarr;
                </Link>
              </p>
            </div>
    </AuthLayout>
  );
}
