"use client";

import React, { useEffect, useState, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, Phone, Package, Tag, Clock } from "lucide-react";
import SellerProfileForm from "@/components/seller/profile/SellerProfileForm";
import { useSellerProfileState } from "@/hooks/useSellerProfileState";
import { getSellerProducts } from "@/services/productApi";

function SellerProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const verifyPhonePrompt = searchParams.get("verifyPhone") === "1";

  const [products, setProducts] = useState([]);

  useEffect(() => {
    if (requestedTab === "settings") {
      router.replace("/seller/settings");
    }
  }, [requestedTab, router]);

  useEffect(() => {
    let mounted = true;
    getSellerProducts()
      .then((res) => {
        if (mounted && res?.success && Array.isArray(res.data)) {
          setProducts(res.data);
        }
      })
      .catch(() => null);
    return () => {
      mounted = false;
    };
  }, []);

  const {
    profile,
    hasUnsavedChanges,
    isSaving,
    saveNotice,
    saveError,
    handleProfileFieldChange,
    handlePhoneVerified,
    handleToggleCategory,
    handleDocumentUploaded,
    persistUpdates,
    resetChanges,
  } = useSellerProfileState();

  const handleSaveProfile = async (e) => {
    e?.preventDefault?.();
    return persistUpdates("profile");
  };

  const displayName =
    profile.businessName && profile.businessName !== "Seller"
      ? profile.businessName
      : profile.accountName || "Seller Profile";

  const completionPct = useMemo(() => {
    const checks = [
      Boolean(profile.accountName),
      Boolean(profile.email),
      Boolean(profile.phone),
      Boolean(profile.businessName && profile.businessName !== "Seller"),
      Boolean(profile.district),
      Boolean(profile.village),
      Boolean(profile.pinCode),
      Object.keys(profile.documents || {}).length > 0,
    ];
    const done = checks.filter(Boolean).length;
    return Math.round((done / checks.length) * 100);
  }, [profile]);

  const productStats = useMemo(() => {
    let active = 0;
    let pending = 0;
    for (const p of products) {
      const st = String(p.listingStatus || "");
      if (st === "Published" || st === "Approved") active += 1;
      else if (st === "Under Review" || st === "Submitted") pending += 1;
    }
    return { total: products.length, active, pending };
  }, [products]);

  return (
    <div className="space-y-5">
      {/* Greeting Header */}
      <div>
        <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#0B3C26]">
          Hello, {displayName} 👋
        </h1>
        <p className="text-xs sm:text-[13px] font-medium text-[#586B5E] mt-0.5">
          Manage your profile and complete your verification
        </p>
      </div>

      {/* Top Row: Identity + Profile Completion (Left) & Product Stats (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] flex flex-col md:flex-row md:items-center justify-between gap-5">
          {/* Identity */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#68B82B] to-[#39801A] text-white font-extrabold text-xl flex items-center justify-center shrink-0 shadow-xs border-4 border-[#EBF8E1]">
              {profile.avatarInitials || "S"}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B3C26] truncate">
                  {displayName}
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E6F4DE] border border-[#B7DB9E] text-[11px] font-bold text-[#1B5E3A] capitalize">
                  {profile.accountStatus || "Active"}
                  <span className="w-2 h-2 rounded-full bg-[#2D8A3E]" />
                </span>
              </div>

              {profile.email && (
                <div className="flex items-center gap-1.5 text-xs text-[#4B5E52] truncate">
                  <Mail className="w-3.5 h-3.5 text-[#586B5E] shrink-0" />
                  <span className="truncate">{profile.email}</span>
                </div>
              )}

              {profile.phone && (
                <div className="flex items-center gap-1.5 text-xs text-[#4B5E52]">
                  <Phone className="w-3.5 h-3.5 text-[#586B5E] shrink-0" />
                  <span>{profile.phone}</span>
                </div>
              )}
            </div>
          </div>

          {/* Profile Completion */}
          <div className="md:border-l md:border-[#EEF5EA] md:pl-6 min-w-[200px] space-y-1.5">
            <div className="text-xs font-bold text-[#0B3C26]">
              Profile Completion
            </div>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-extrabold tabular-nums text-[#0B3C26]">
                {completionPct}%
              </span>
              <div className="flex-1 h-2.5 bg-[#E6F4DE] rounded-full overflow-hidden min-w-[100px]">
                <div
                  className="h-full bg-gradient-to-r from-[#68B82B] to-[#39801A] rounded-full transition-all duration-500"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>
            <p className="text-[11px] text-[#586B5E]">
              Complete your profile to unlock more features
            </p>
          </div>
        </div>

        {/* Right: 3 Mini Product Stats */}
        <div className="lg:col-span-4 bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] grid grid-cols-3 divide-x divide-[#EEF5EA] items-center">
          <div className="text-center px-2 space-y-1.5">
            <span className="w-9 h-9 rounded-full bg-[#E6F4DE] text-[#1B5E3A] flex items-center justify-center mx-auto">
              <Package className="w-4 h-4" />
            </span>
            <div className="text-xl font-extrabold tabular-nums text-[#0B3C26]">
              {productStats.total}
            </div>
            <div className="text-[11px] font-medium text-[#586B5E]">
              Total Products
            </div>
          </div>

          <div className="text-center px-2 space-y-1.5">
            <span className="w-9 h-9 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center mx-auto">
              <Tag className="w-4 h-4" />
            </span>
            <div className="text-xl font-extrabold tabular-nums text-[#0B3C26]">
              {productStats.active}
            </div>
            <div className="text-[11px] font-medium text-[#586B5E]">
              Active Products
            </div>
          </div>

          <div className="text-center px-2 space-y-1.5">
            <span className="w-9 h-9 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <Clock className="w-4 h-4" />
            </span>
            <div className="text-xl font-extrabold tabular-nums text-[#0B3C26]">
              {productStats.pending}
            </div>
            <div className="text-[11px] font-medium text-[#586B5E]">
              Pending Approval
            </div>
          </div>
        </div>
      </div>

      {/* Registration, Location, Business & Documents Tabs */}
      <SellerProfileForm
        profile={profile}
        verifyPhonePrompt={verifyPhonePrompt}
        onFieldChange={handleProfileFieldChange}
        onPhoneVerified={handlePhoneVerified}
        onToggleCategory={handleToggleCategory}
        onDocumentUploaded={handleDocumentUploaded}
        onCancel={resetChanges}
        onSave={handleSaveProfile}
        isSaving={isSaving}
        hasUnsavedChanges={hasUnsavedChanges}
        saveNotice={saveNotice}
        saveError={saveError}
      />
    </div>
  );
}

export default function SellerProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="bg-white border border-[#D6E8CA] rounded-2xl p-6 text-xs font-bold text-[#4E6D45]">
          Loading profile...
        </div>
      }
    >
      <SellerProfileContent />
    </Suspense>
  );
}
