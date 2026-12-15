"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { LockOpen, Calendar, Wallet, Tag, CreditCard, ArrowRight } from "lucide-react";
import CurrentSubscriptionCard from "@/components/seller/subscription/CurrentSubscriptionCard";
import PaymentHistoryTable from "@/components/seller/subscription/PaymentHistoryTable";
import { useSessionUser } from "@/services/sessionAuth";
import {
  fetchActiveCategories,
  fetchSellerUnlockedCategories,
} from "@/services/categoryApi";
import { getDynamicSellerProfile, getSellerProfile } from "@/services/sellerApi";
import {
  fetchCurrentUserProfile,
  fetchPaymentHistory,
  fetchLiveMembershipPlans,
  filterPaymentsByRole,
} from "@/services/paymentApi";
import { buildPaymentReceiptPdfBlob } from "@/utils/receiptPdf";

export default function SellerBillingPage() {
  const sessionUser = useSessionUser();
  const [dbCategories, setDbCategories] = useState([]);
  const [unlockedCategoryIds, setUnlockedCategoryIds] = useState([]);
  const [categorySubscriptions, setCategorySubscriptions] = useState([]);
  const [dbPaymentHistory, setDbPaymentHistory] = useState([]);
  const [liveProfileUser, setLiveProfileUser] = useState(null);
  const [sellerPlanPrice, setSellerPlanPrice] = useState(365);
  const [isLoading, setIsLoading] = useState(true);

  const loadBillingData = useCallback(async () => {
    const [catRes, unlockedRes, histRes, sellerRes, userRes, plansRes] = await Promise.all([
      fetchActiveCategories().catch(() => null),
      fetchSellerUnlockedCategories().catch(() => null),
      fetchPaymentHistory().catch(() => null),
      getSellerProfile().catch(() => null),
      fetchCurrentUserProfile().catch(() => null),
      fetchLiveMembershipPlans().catch(() => null),
    ]);
    if (plansRes?.success && plansRes.sellerAnnual) {
      setSellerPlanPrice(plansRes.sellerAnnual);
    }

    const cats = Array.isArray(catRes?.data)
      ? catRes.data
      : Array.isArray(catRes?.data?.categories)
      ? catRes.data.categories
      : [];
    setDbCategories(cats);

    const unlockedIds =
      unlockedRes?.raw?.categoryIds ||
      (Array.isArray(unlockedRes?.data)
        ? unlockedRes.data.map((item) => item.categoryId).filter(Boolean)
        : []);
    setUnlockedCategoryIds(unlockedIds);

    const subs = Array.isArray(unlockedRes?.raw?.subscriptions)
      ? unlockedRes.raw.subscriptions
      : [];
    setCategorySubscriptions(subs);

    const hist = filterPaymentsByRole(
      Array.isArray(histRes?.data) ? histRes.data : [],
      "SELLER"
    );
    setDbPaymentHistory(hist);

    const sellerObj =
      sellerRes?.success && sellerRes.data
        ? sellerRes.data.seller ||
          sellerRes.data.profile ||
          sellerRes.data.user ||
          sellerRes.data
        : null;
    const userObj = userRes?.success && userRes.user ? userRes.user : null;

    if (sellerObj || userObj) {
      setLiveProfileUser({
        ...(userObj || {}),
        ...(sellerObj || {}),
        sellerData: {
          ...(userObj?.sellerData || {}),
          ...(sellerObj?.sellerData || {}),
        },
      });
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      if (!isMounted) return;
      await loadBillingData();
    };
    init();
    return () => {
      isMounted = false;
    };
  }, [loadBillingData]);

  const mergedUser = useMemo(() => {
    if (!liveProfileUser) return sessionUser;
    return {
      ...liveProfileUser,
      ...sessionUser,
      sellerData: {
        ...(liveProfileUser.sellerData || {}),
        ...(sessionUser?.sellerData || {}),
      },
    };
  }, [sessionUser, liveProfileUser]);

  const profile = useMemo(
    () => getDynamicSellerProfile(mergedUser),
    [mergedUser]
  );

  const unlockedCategories = useMemo(() => {
    const idSet = new Set(unlockedCategoryIds);
    return dbCategories
      .filter((cat) => idSet.has(cat.id))
      .map((cat) => cat.name);
  }, [dbCategories, unlockedCategoryIds]);

  const activeSubs = useMemo(
    () => categorySubscriptions.filter((s) => !s.isExpired),
    [categorySubscriptions]
  );

  const expiredSubs = useMemo(
    () => categorySubscriptions.filter((s) => s.isExpired),
    [categorySubscriptions]
  );

  const enrichedSubscription = useMemo(() => {
    const base = profile.subscription || {
      plan: "Seller plan",
      price: `₹${sellerPlanPrice} / year`,
      duration: "1 year",
      startDate: "Active",
      expiryDate: "365 days from activation",
      daysRemaining: 365,
      status: "Active",
    };

    if (activeSubs.length > 0) {
      const nearestSub = [...activeSubs].sort(
        (a, b) => (a.daysRemaining ?? 365) - (b.daysRemaining ?? 365)
      )[0];
      return {
        ...base,
        plan: nearestSub.planName || base.plan,
        price: `₹${nearestSub.priceRupees || sellerPlanPrice} / year`,
        duration: nearestSub.durationDays ? `${nearestSub.durationDays} days` : base.duration,
        startDate: nearestSub.unlockedAt
          ? new Date(nearestSub.unlockedAt).toLocaleDateString("en-IN", { dateStyle: "medium" })
          : base.startDate,
        expiryDate: nearestSub.expiresAt
          ? new Date(nearestSub.expiresAt).toLocaleDateString("en-IN", { dateStyle: "medium" })
          : base.expiryDate,
        daysRemaining: nearestSub.daysRemaining ?? base.daysRemaining,
        status: "Active",
      };
    }

    if (expiredSubs.length > 0) {
      const latestExpired = expiredSubs[0];
      return {
        ...base,
        plan: latestExpired.planName || base.plan,
        expiryDate: latestExpired.expiresAt
          ? new Date(latestExpired.expiresAt).toLocaleDateString("en-IN", { dateStyle: "medium" })
          : base.expiryDate,
        daysRemaining: 0,
        status: "Expired",
      };
    }

    return base;
  }, [profile.subscription, activeSubs, expiredSubs]);

  const paymentHistory = useMemo(() => {
    return dbPaymentHistory.map((p) => {
      const rawStatus = String(p.status || "").toUpperCase();
      const uiStatus =
        rawStatus === "CONFIRMED" ||
        rawStatus === "SUCCESS" ||
        rawStatus === "PAID" ||
        rawStatus === "CAPTURED"
          ? "Success"
          : rawStatus === "FAILED"
          ? "Failed"
          : rawStatus === "CREATED" || rawStatus === "PENDING"
          ? "Pending"
          : p.status || "Pending";

      const rupeeAmount = p.amount
        ? Number(p.amount)
        : p.amountPaise
        ? Math.round(Number(p.amountPaise) / 100)
        : 365;

      const dateSource = p.paidAt || p.createdAt;
      const dateLabel = dateSource
        ? new Date(dateSource).toLocaleDateString("en-IN", { dateStyle: "medium" })
        : "Recent";

      return {
        id: p.id,
        date: dateLabel,
        amount: `₹${rupeeAmount}`,
        paymentType: p.paymentMethod || p.role || "Razorpay",
        status: uiStatus,
        transactionId: p.transactionId || p.paymentId || p.orderId || p.id,
        subscriptionDetails: `${p.plan || "Seller plan"} · ${uiStatus}`,
        receiptAction: uiStatus === "Success" ? "Download receipt" : "",
      };
    });
  }, [dbPaymentHistory]);

  const handleDownloadReceipt = (item) => {
    if (typeof window === "undefined" || !item) return;
    const blob = buildPaymentReceiptPdfBlob({
      title: "ULAVAN SANTHAI - PAYMENT RECEIPT",
      subtitle: "Verified Seller Subscription & Billing Invoice",
      rows: [
        ["Receipt / Record ID", item.id || "—"],
        ["Transaction ID", item.transactionId || "—"],
        ["Payment Date", item.date || "—"],
        ["Plan / Details", item.subscriptionDetails || "Seller Annual Plan"],
        ["Payment Method", item.paymentType || "Razorpay"],
        ["Amount Paid", String(item.amount || "Rs.365").replace("₹", "Rs. ")],
        ["Payment Status", item.status || "Success"],
        ["Seller Account", `${mergedUser?.name || "Seller"} (${mergedUser?.email || ""})`],
      ],
      footerNote: "Generated by Ulavan Santhai Seller Portal · Valid electronic payment receipt.",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeTxn = String(item.transactionId || item.id || "receipt").replace(/[^a-zA-Z0-9_-]/g, "_");
    link.download = `Ulavan_Receipt_${safeTxn}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#E6F4DE] border border-[#C8E3B8] text-[#11472C] flex items-center justify-center shrink-0 shadow-2xs">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B3C26]">
              Billing &amp; Active Plans
            </h1>
            <p className="text-xs text-[#586B5E] mt-0.5">
              Track your plans, view claimed categories, and manage your subscription easily.
            </p>
          </div>
        </div>

        <Link
          href="/seller/subscription"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#45A024] to-[#68B82B] hover:brightness-105 text-white text-xs font-extrabold shadow-[0_6px_18px_rgba(85,166,43,0.28)] transition-all hover:-translate-y-0.5 shrink-0"
        >
          <LockOpen className="w-3.5 h-3.5" />
          <span>Unlock New Category</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* 3-Card Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-[#ECF8DF] border border-[#D6E8CA] rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#E6F4DE] border border-[#C8E3B8] text-[#1B5E3A] flex items-center justify-center shrink-0">
            <Tag className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-semibold text-[#586B5E]">
              Active Categories
            </div>
            <div className="text-xl font-extrabold text-[#0B3C26] mt-0.5">
              {isLoading ? "—" : activeSubs.length || unlockedCategories.length}
            </div>
          </div>
        </div>

        <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-sky-50 border border-[#D6E8CA] rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-sky-100 border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-semibold text-[#586B5E]">
              {expiredSubs.length > 0 ? "Needs Renewal" : "Next Plan Expiry"}
            </div>
            <div className="text-lg font-extrabold text-[#0B3C26] truncate mt-0.5">
              {isLoading
                ? "—"
                : expiredSubs.length > 0
                ? `${expiredSubs.length} Expired`
                : activeSubs.length > 0
                ? `${enrichedSubscription.daysRemaining} days left`
                : "No active plan"}
            </div>
          </div>
        </div>

        <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-purple-50 border border-[#D6E8CA] rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-purple-100 border border-purple-200 text-purple-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-semibold text-[#586B5E]">
              Total Payments
            </div>
            <div className="text-xl font-extrabold text-[#0B3C26] mt-0.5">
              {isLoading ? "—" : paymentHistory.length}
            </div>
          </div>
        </div>
      </div>

      {/* Claimed Category Subscriptions & Expiry Tracking */}
      <CurrentSubscriptionCard
        subscription={enrichedSubscription}
        unlockedCategories={unlockedCategories}
        categorySubscriptions={categorySubscriptions}
      />

      {/* Payment History Table */}
      <PaymentHistoryTable
        history={paymentHistory}
        onDownloadReceipt={handleDownloadReceipt}
      />
    </div>
  );
}
