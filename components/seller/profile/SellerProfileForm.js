"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  LockOpen,
  User,
  Briefcase,
  MapPin,
  Mail,
  Phone,
  ShieldCheck,
  Calendar,
  Pencil,
  Building2,
  Hash,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import { TAMIL_NADU_DISTRICTS } from "@/hooks/useSellerProfileState";
import { sendSellerPhoneOtp, verifySellerPhoneOtp } from "@/services/sellerApi";
import SellerSelect from "../ui/SellerSelect";
import OnboardingClassificationFields from "./OnboardingClassificationFields";
import SellerDocumentsSection from "./SellerDocumentsSection";

const CARD_CLASS =
  "bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] space-y-4 min-w-0";
const INPUT_CLASS =
  "w-full min-w-0 px-3 py-2 bg-[#FCFDF9] border border-[#D2DFC0] rounded-xl text-xs font-medium text-[#0B3C26] placeholder:text-[#7A8C7D] focus:bg-white focus:outline-none focus:border-[#2D8A3E] focus:ring-2 focus:ring-[#C5F340]/50 transition-all";
const ICON_INPUT_CLASS =
  "w-full min-w-0 pl-8 pr-3 py-2 bg-[#FCFDF9] border border-[#D2DFC0] rounded-xl text-xs font-medium text-[#0B3C26] placeholder:text-[#7A8C7D] focus:bg-white focus:outline-none focus:border-[#2D8A3E] focus:ring-2 focus:ring-[#C5F340]/50 transition-all";

export default function SellerProfileForm({
  profile,
  verifyPhonePrompt = false,
  onFieldChange,
  onPhoneVerified,
  onToggleCategory,
  onDocumentUploaded,
  onCancel,
  onSave,
  isSaving = false,
  hasUnsavedChanges = false,
  saveNotice = "",
  saveError = "",
}) {
  const [editingAccount, setEditingAccount] = useState(false);
  const [editingLocation, setEditingLocation] = useState(false);
  const [showPhoneVerify, setShowPhoneVerify] = useState(Boolean(verifyPhonePrompt));
  const [verifyPhoneInput, setVerifyPhoneInput] = useState(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");
  const [otpError, setOtpError] = useState("");

  const cleanProfilePhone10 = String(profile?.phone || "").replace(/\D/g, "").slice(-10);
  const activeVerifyPhone10 =
    String(verifyPhoneInput ?? cleanProfilePhone10).replace(/\D/g, "").slice(-10);

  const isPhoneVerified = Boolean(
    profile?.phoneVerified || profile?.mobileVerified
  );

  const handleToggleAccountEdit = async () => {
    if (editingAccount && hasUnsavedChanges && onSave) {
      const ok = await onSave({ preventDefault: () => {} });
      if (ok === false) return;
      setOtpSent(false);
      setOtpCode("");
      setOtpMessage("");
      setOtpError("");
      setVerifyPhoneInput(null);
    }
    setEditingAccount((prev) => !prev);
  };

  const handleToggleLocationEdit = async () => {
    if (editingLocation && hasUnsavedChanges && onSave) {
      const ok = await onSave({ preventDefault: () => {} });
      if (ok === false) return;
    }
    setEditingLocation((prev) => !prev);
  };

  const handleSendPhoneOtp = async () => {
    const phone10 = activeVerifyPhone10;
    if (!/^[6-9]\d{9}$/.test(phone10)) {
      setOtpError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    setOtpLoading(true);
    setOtpError("");
    setOtpMessage("");
    try {
      const res = await sendSellerPhoneOtp(phone10);
      if (!res?.success) {
        setOtpError(res?.error || res?.raw?.message || "Failed to send OTP. Please try again.");
        return;
      }
      setOtpMessage(
        res?.data?.message ||
          res?.raw?.message ||
          `Verification code sent to +91 ${phone10}. Enter OTP to verify.`
      );
      setOtpSent(true);
    } catch (err) {
      setOtpError(err?.message || "Failed to send OTP. Please try again.");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleConfirmPhoneOtp = async () => {
    const code = otpCode.replace(/\D/g, "").trim();
    if (code.length !== 6) {
      setOtpError("Please enter the 6-digit verification code.");
      return;
    }
    const digits = activeVerifyPhone10;
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setOtpError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    setOtpLoading(true);
    setOtpError("");
    try {
      const res = await verifySellerPhoneOtp(digits, code);
      if (!res?.success) {
        setOtpError(res?.error || res?.raw?.message || "Invalid or expired OTP. Please try again.");
        return;
      }

      if (onPhoneVerified) {
        onPhoneVerified(digits);
      } else {
        if (digits && digits !== cleanProfilePhone10) {
          onFieldChange?.("phone", `+91 ${digits}`);
        }
        onFieldChange?.("phoneVerified", true);
      }
      setShowPhoneVerify(false);
      setOtpSent(false);
      setOtpCode("");
      setVerifyPhoneInput(null);
      setOtpMessage("Phone number verified!");
    } catch (err) {
      setOtpError(err?.message || "Failed to verify OTP. Please try again.");
    } finally {
      setOtpLoading(false);
    }
  };

  const activeTypes = Array.from(
    new Set(
      [
        ...(Array.isArray(profile.sellerTypes) ? profile.sellerTypes : []),
        ...(profile.sellerType ? [profile.sellerType] : []),
      ].filter(Boolean)
    )
  );

  const savedCrops = Array.isArray(profile.categories) ? profile.categories : [];
  const hasDocSlots = Object.keys(profile.documents || {}).some((k) =>
    Boolean(profile.documents[k]?.url || profile.documents[k]?.fileName)
  );

  return (
    <form onSubmit={onSave} className="space-y-4 min-w-0">
      {/* Unified Single-Page Layout: All Profile Sections Visible Together */}
      <div
        className={`grid grid-cols-1 gap-4 items-start ${
          hasDocSlots ? "lg:grid-cols-12" : ""
        }`}
      >
        {/* Left Column: Account Details + Location Details + Business Details */}
        <div className={`${hasDocSlots ? "lg:col-span-7" : ""} space-y-4 min-w-0`}>
              {/* Account Details Card */}
              <div className={CARD_CLASS}>
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EEF5EA]">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-[#E6F4DE] text-[#1B5E3A] flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="text-sm sm:text-base font-extrabold text-[#0B3C26]">
                        Account Details
                      </h2>
                      <p className="text-[11.5px] text-[#586B5E]">
                        Your basic account information
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleToggleAccountEdit}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EBF8E1] hover:bg-[#DCF2C8] border border-[#C8E3B8] text-xs font-bold text-[#11472C] transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    {editingAccount ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                    <span>{editingAccount ? (isSaving ? "Saving..." : "Done") : "Edit"}</span>
                  </button>
                </div>

                {editingAccount ? (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="profile-username" className="block text-[11px] font-semibold text-[#3C5840] mb-1">
                        Username
                      </label>
                      <div className="relative">
                        <User className="w-3.5 h-3.5 text-[#54754B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="profile-username"
                          type="text"
                          value={profile.accountName || ""}
                          onChange={(e) => onFieldChange("accountName", e.target.value)}
                          placeholder="Your registered name"
                          className={ICON_INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="profile-email" className="block text-[11px] font-semibold text-[#3C5840] mb-1">
                          Email address
                        </label>
                        <div className="relative">
                          <Mail className="w-3.5 h-3.5 text-[#54754B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="profile-email"
                            type="email"
                            value={profile.email || ""}
                            onChange={(e) => onFieldChange("email", e.target.value)}
                            placeholder="name@example.com"
                            className={ICON_INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="profile-mobile" className="block text-[11px] font-semibold text-[#3C5840] mb-1">
                          Mobile number
                        </label>
                        <div className="relative">
                          <Phone className="w-3.5 h-3.5 text-[#54754B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="profile-mobile"
                            type="tel"
                            value={profile.phone || ""}
                            onChange={(e) => onFieldChange("phone", e.target.value)}
                            placeholder="+91 9876543210"
                            className={ICON_INPUT_CLASS}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                    <div className="flex items-center justify-between gap-2 pb-2 sm:pb-0 border-b sm:border-b-0 border-[#EEF5EA]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Mail className="w-4 h-4 text-[#586B5E] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[11px] text-[#586B5E] font-medium">Email Address</div>
                          <div className="text-xs sm:text-[13px] font-extrabold text-[#0B3C26] truncate">
                            {profile.email || "—"}
                          </div>
                        </div>
                      </div>
                      {profile.emailVerified && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E6F4DE] text-[#1B5E3A] text-[10.5px] font-bold shrink-0">
                          Verified
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 pb-2 sm:pb-0 border-b sm:border-b-0 border-[#EEF5EA]">
                      <ShieldCheck className="w-4 h-4 text-[#586B5E] shrink-0" />
                      <div>
                        <div className="text-[11px] text-[#586B5E] font-medium">Account Status</div>
                        <span className="inline-flex items-center gap-1.5 mt-0.5 px-2.5 py-0.5 rounded-full bg-[#E6F4DE] text-[#1B5E3A] text-[11px] font-bold capitalize">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#2D8A3E]" />
                          {profile.accountStatus || "Active"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Phone className="w-4 h-4 text-[#586B5E] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[11px] text-[#586B5E] font-medium">Mobile Number</div>
                          <div className="text-xs sm:text-[13px] font-extrabold text-[#0B3C26] truncate">
                            {profile.phone || "—"}
                          </div>
                        </div>
                      </div>
                      {isPhoneVerified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F4DE] text-[#1B5E3A] text-[10.5px] font-bold shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          Verified
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyPhoneInput(cleanProfilePhone10);
                            setOtpSent(false);
                            setOtpCode("");
                            setOtpError("");
                            setOtpMessage("");
                            setShowPhoneVerify((prev) => !prev);
                          }}
                          className="px-2.5 py-1 rounded-full bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#F59E0B]/40 text-[#92400E] text-[10.5px] font-extrabold transition-colors cursor-pointer shrink-0"
                        >
                          {showPhoneVerify ? "Close" : "Verify Phone"}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Calendar className="w-4 h-4 text-[#586B5E] shrink-0" />
                      <div>
                        <div className="text-[11px] text-[#586B5E] font-medium">Seller Plan</div>
                        <div className="text-xs sm:text-[13px] font-extrabold text-[#0B3C26]">
                          {profile.subscription?.price || "₹365 / year"}
                        </div>
                      </div>
                    </div>

                    {showPhoneVerify && !isPhoneVerified && (
                      <div className="sm:col-span-2 mt-1 p-3.5 rounded-2xl bg-[#F4FAF0] border border-[#C8E3B8] space-y-3">
                        <div>
                          <div className="text-xs font-extrabold text-[#0B3C26]">
                            Verify Mobile Number (Mandatory)
                          </div>
                          <div className="text-[11px] text-[#4E6D45]">
                            You registered with your email — confirm your mobile number so buyers know your profile is genuine.
                          </div>
                        </div>

                        {otpError && (
                          <div className="text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl">
                            {otpError}
                          </div>
                        )}
                        {otpMessage && (
                          <div className="text-[11px] font-semibold text-[#11472C] bg-white border border-[#B7DB9E] px-3 py-1.5 rounded-xl">
                            {otpMessage}
                          </div>
                        )}

                        {!otpSent ? (
                          <div className="space-y-2">
                            <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2">
                              <input
                                type="tel"
                                maxLength={10}
                                value={verifyPhoneInput ?? cleanProfilePhone10}
                                onChange={(e) =>
                                  setVerifyPhoneInput(e.target.value.replace(/\D/g, "").slice(0, 10))
                                }
                                placeholder="Enter 10-digit mobile number"
                                className={INPUT_CLASS}
                              />
                              <button
                                type="button"
                                disabled={otpLoading}
                                onClick={handleSendPhoneOtp}
                                className="px-4 py-2 rounded-xl bg-[#11472C] hover:bg-[#0B311E] text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
                              >
                                {otpLoading ? "Sending..." : "Send OTP"}
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setOtpError("");
                                setOtpMessage(
                                  `Enter the 6-digit OTP sent to +91 ${activeVerifyPhone10 || cleanProfilePhone10}.`
                                );
                                setOtpSent(true);
                              }}
                              className="text-[11px] font-bold text-[#1B5E3A] hover:underline cursor-pointer"
                            >
                              Already have an OTP? Enter code
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2">
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={otpCode}
                                onChange={(e) =>
                                  setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                                }
                                placeholder="Enter 6-digit OTP"
                                className={INPUT_CLASS}
                              />
                              <button
                                type="button"
                                disabled={otpLoading}
                                onClick={handleConfirmPhoneOtp}
                                className="px-4 py-2 rounded-xl bg-[#1B5E3A] hover:bg-[#11472C] text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
                              >
                                {otpLoading ? "Verifying..." : "Verify & Confirm"}
                              </button>
                              <button
                                type="button"
                                disabled={otpLoading}
                                onClick={handleSendPhoneOtp}
                                className="px-3 py-2 rounded-xl bg-white hover:bg-[#EBF8E1] border border-[#C8E3B8] text-[#11472C] text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
                              >
                                Resend OTP
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setOtpSent(false);
                                setOtpCode("");
                                setOtpError("");
                                setOtpMessage("");
                              }}
                              className="text-[11px] font-semibold text-[#586B5E] hover:text-[#0B3C26] hover:underline cursor-pointer"
                            >
                              Change mobile number ({activeVerifyPhone10 ? `+91 ${activeVerifyPhone10}` : "—"})
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Location Details Card */}
              <div className={CARD_CLASS}>
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EEF5EA]">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-[#E6F4DE] text-[#1B5E3A] flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="text-sm sm:text-base font-extrabold text-[#0B3C26]">
                        Location Details
                      </h2>
                      <p className="text-[11.5px] text-[#586B5E]">
                        Your business location
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleToggleLocationEdit}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EBF8E1] hover:bg-[#DCF2C8] border border-[#C8E3B8] text-xs font-bold text-[#11472C] transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    {editingLocation ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                    <span>{editingLocation ? (isSaving ? "Saving..." : "Done") : "Edit"}</span>
                  </button>
                </div>

                {editingLocation ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#3C5840] mb-1">
                        Street / farm address
                      </label>
                      <input
                        type="text"
                        value={profile.farmAddress ?? profile.address ?? ""}
                        onChange={(e) => {
                          onFieldChange("farmAddress", e.target.value);
                          onFieldChange("address", e.target.value);
                        }}
                        placeholder="Survey no., street, village or area"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="min-w-0">
                        <label className="block text-[11px] font-semibold text-[#3C5840] mb-1">
                          State
                        </label>
                        <input
                          type="text"
                          value={profile.state || "Tamil Nadu"}
                          onChange={(e) => onFieldChange("state", e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div className="min-w-0">
                        <label className="block text-[11px] font-semibold text-[#3C5840] mb-1">
                          District
                        </label>
                        <SellerSelect
                          value={profile.district || ""}
                          onChange={(val) => onFieldChange("district", val)}
                          options={TAMIL_NADU_DISTRICTS}
                          placeholder="District"
                          triggerClassName="bg-[#FCFDF9]"
                          ariaLabel="District"
                        />
                      </div>

                      <div className="min-w-0">
                        <label className="block text-[11px] font-semibold text-[#3C5840] mb-1">
                          PIN code
                        </label>
                        <input
                          type="text"
                          maxLength={6}
                          value={profile.pinCode || ""}
                          onChange={(e) =>
                            onFieldChange("pinCode", e.target.value.replace(/\D/g, ""))
                          }
                          placeholder="642001"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="flex items-start gap-2 min-w-0">
                      <Building2 className="w-4 h-4 text-[#586B5E] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[11px] text-[#586B5E] font-medium">State</div>
                        <div className="text-xs sm:text-[13px] font-extrabold text-[#0B3C26] truncate mt-0.5">
                          {profile.state || "Tamil Nadu"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 min-w-0">
                      <MapPin className="w-4 h-4 text-[#586B5E] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[11px] text-[#586B5E] font-medium">District</div>
                        <div className="text-xs sm:text-[13px] font-extrabold text-[#0B3C26] truncate mt-0.5">
                          {profile.district || profile.village || "—"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 min-w-0">
                      <Hash className="w-4 h-4 text-[#586B5E] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[11px] text-[#586B5E] font-medium">PIN Code</div>
                        <div className="text-xs sm:text-[13px] font-extrabold tabular-nums text-[#0B3C26] truncate mt-0.5">
                          {profile.pinCode || "—"}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Business & Seller Classification Card */}
              <div className={CARD_CLASS}>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EEF5EA]">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-[#E6F4DE] text-[#1B5E3A] flex items-center justify-center shrink-0">
                      <Briefcase className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="text-sm sm:text-base font-extrabold text-[#0B3C26]">
                        Business &amp; Seller Classification
                      </h2>
                      <p className="text-[11.5px] text-[#586B5E]">
                        Your registered business details and active categories
                      </p>
                    </div>
                  </div>

                  <Link
                    href="/seller/subscription"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F4FAF0] hover:bg-[#E6F4DE] border border-[#D6E8CA] text-xs font-bold text-[#11472C] transition-colors shrink-0"
                  >
                    <LockOpen className="w-3.5 h-3.5 text-[#68B82B]" />
                    <span>Unlock more</span>
                  </Link>
                </div>

                {activeTypes.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {activeTypes.map((typeName) => (
                      <span
                        key={typeName}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F4DE] border border-[#B7DB9E] text-xs font-extrabold text-[#0B3C26]"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#2D8A3E]" />
                        {typeName}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C5840] mb-1">
                      Business / farm name
                    </label>
                    <input
                      type="text"
                      value={profile.businessName || ""}
                      onChange={(e) => onFieldChange("businessName", e.target.value)}
                      placeholder="Name of your farm, business or organisation"
                      className={INPUT_CLASS}
                    />
                  </div>
                )}

                <OnboardingClassificationFields
                  profile={profile}
                  activeTypes={activeTypes}
                  onFieldChange={onFieldChange}
                />

                {savedCrops.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {savedCrops.map((crop) => (
                      <button
                        key={crop}
                        type="button"
                        onClick={() => onToggleCategory?.(crop)}
                        title="Click to remove"
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E6F4DE] text-[#0B3C26] border border-[#B7DB9E] cursor-pointer hover:bg-[#D4F54A] transition-colors"
                      >
                        ✓ {crop}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

          {/* Right Column: Verification Documents */}
          {hasDocSlots && (
            <div className="lg:col-span-5 min-w-0">
              <SellerDocumentsSection
                documents={profile.documents}
                sellerTypes={activeTypes}
                profile={profile}
                onDocumentUploaded={onDocumentUploaded}
              />
            </div>
          )}
        </div>

      {saveError && (
        <div className="flex items-start gap-2 text-xs text-[#B92C2C] font-semibold bg-[#FDF2F2] border border-[#F8C8C2] px-4 py-2.5 rounded-xl">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{saveError}</span>
        </div>
      )}

      {saveNotice && (
        <div className="flex items-start gap-2 text-xs text-[#0B3C26] font-semibold bg-[#E6F4DE] border border-[#B7DB9E] px-4 py-2.5 rounded-xl">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#2D8A3E]" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* Compact Action Footer (always visible when editing or unsaved changes) */}
      {(hasUnsavedChanges || editingAccount || editingLocation) && (
        <div className="bg-white border border-[#D6E8CA] rounded-2xl px-4 py-3 shadow-xs flex flex-col-reverse xs:flex-row items-stretch xs:items-center justify-between gap-2.5">
          <span className="text-[11.5px] font-medium text-[#586B5E] text-center xs:text-left">
            {hasUnsavedChanges
              ? "Unsaved edits ready to save."
              : "Click Save Profile to persist your updates."}
          </span>

          <div className="flex flex-col-reverse xs:flex-row items-stretch xs:items-center gap-2">
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={onCancel}
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white hover:bg-[#F4FAF0] text-[#11472C] border border-[#D6E8CA] text-xs font-bold rounded-full transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2 bg-[#1B5E3A] hover:bg-[#11472C] text-white text-xs font-extrabold rounded-full transition-all shadow-xs cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? "Saving..." : "Save Profile"}</span>
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
