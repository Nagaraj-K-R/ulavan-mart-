"use client";

import React, { useState, useEffect, useMemo } from "react";
import DashboardMetricCards from "@/components/seller/dashboard/DashboardMetricCards";
import PerformanceChartCard from "@/components/seller/dashboard/PerformanceChartCard";
import ProductStatusGrid from "@/components/seller/dashboard/ProductStatusGrid";
import ActivityAndReadinessPanel from "@/components/seller/dashboard/ActivityAndReadinessPanel";
import { useSessionUser } from "@/services/sessionAuth";
import { getSellerProducts } from "@/services/productApi";
import { getSellerEnquiries } from "@/services/enquiryApi";
import { getDynamicSellerProfile, getSellerDashboardData } from "@/services/sellerApi";
import { formatTitleCase } from "@/utils/textFormat";

export default function SellerDashboardClient() {
  const sessionUser = useSessionUser();
  const profile = useMemo(
    () => getDynamicSellerProfile(sessionUser),
    [sessionUser]
  );
  const [products, setProducts] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [dashboardData, setDashboardData] = useState(null);
  const [loadedAt, setLoadedAt] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function loadDashboardData() {
      const sellerId = sessionUser?.id || sessionUser?.userId || profile?.id;
      const [productsResult, enquiriesResult, dashResult] = await Promise.allSettled([
        getSellerProducts(),
        getSellerEnquiries(sellerId),
        getSellerDashboardData("7D"),
      ]);

      if (!isMounted) return;

      setLoadedAt(Date.now());

      if (
        productsResult.status === "fulfilled" &&
        productsResult.value?.success &&
        Array.isArray(productsResult.value.data)
      ) {
        setProducts(productsResult.value.data);
      }

      if (
        enquiriesResult.status === "fulfilled" &&
        enquiriesResult.value?.success &&
        Array.isArray(enquiriesResult.value.data)
      ) {
        setEnquiries(enquiriesResult.value.data);
      }

      if (
        dashResult.status === "fulfilled" &&
        dashResult.value?.success &&
        dashResult.value?.data
      ) {
        setDashboardData(dashResult.value.data);
      }
    }

    loadDashboardData();
    let lastDashSyncAt = Date.now();
    const handleThrottledSync = () => {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastDashSyncAt < 12000) return;
      lastDashSyncAt = now;
      loadDashboardData();
    };
    window.addEventListener("focus", handleThrottledSync);
    document.addEventListener("visibilitychange", handleThrottledSync);
    return () => {
      isMounted = false;
      window.removeEventListener("focus", handleThrottledSync);
      document.removeEventListener("visibilitychange", handleThrottledSync);
    };
  }, [sessionUser, profile?.id]);

  const liveMetrics = useMemo(() => {
    const countsByStatus = new Map();
    for (const p of products) {
      const statusLabel = p.listingStatus || "Draft";
      countsByStatus.set(
        statusLabel,
        (countsByStatus.get(statusLabel) || 0) + 1
      );
    }

    const publishedCount =
      (countsByStatus.get("Published") || 0) + (countsByStatus.get("Approved") || 0);
    const pendingCount =
      (countsByStatus.get("Under Review") || 0) + (countsByStatus.get("Submitted") || 0);
    const activePct = products.length > 0 ? Math.round((publishedCount / products.length) * 100) : 0;
    const awaitingCount = enquiries.filter(
      (e) => !e.responseMessage && String(e.status || "").toLowerCase() !== "replied"
    ).length;

    const normalizedEnquiries = enquiries.slice(0, 5).map((e, idx) => ({
      id: e.id || `enq-${idx}`,
      buyerName: e.buyerName || "Verified Buyer",
      productName: e.productTitle || e.productName || "Produce Enquiry",
      message: e.message || "",
      status: e.status || "New",
      timeAgo: e.createdAt
        ? new Date(e.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
        : "",
    }));

    return {
      totalProducts: {
        count: products.length,
        subtext: `${publishedCount} published live`,
      },
      activeProducts: {
        count: publishedCount,
        subtext: `${activePct}% of total`,
      },
      pendingProducts: {
        count: pendingCount,
        subtext: pendingCount > 0 ? "Review in progress" : "All reviewed",
      },
      buyerEnquiries: {
        count: enquiries.length,
        subtext: `${awaitingCount} awaiting reply`,
      },
      recentEnquiries: normalizedEnquiries,
    };
  }, [products, enquiries]);

  return (
    <div className="space-y-5 min-w-0">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#0B3C26] leading-tight break-words">
            Hello, {formatTitleCase(profile.businessName || "Seller")}
          </h1>
          <p className="text-xs sm:text-sm text-[#4E6D45] mt-0.5">
            Here&apos;s what&apos;s happening with your account today
          </p>
        </div>
      </div>

      {/* 4 Pastel KPI Metric Cards */}
      <DashboardMetricCards metrics={liveMetrics} />

      {/* 12-Col Analytics, Products & Activity Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5 min-w-0">
          <PerformanceChartCard
            products={products}
            enquiries={enquiries}
            dashboardData={dashboardData}
            anchorTimeMs={loadedAt}
          />
          <ProductStatusGrid products={products} />
        </div>

        <div className="lg:col-span-4 min-w-0">
          <ActivityAndReadinessPanel
            enquiries={liveMetrics.recentEnquiries}
            products={products}
            hasProducts={products.length > 0}
          />
        </div>
      </div>
    </div>
  );
}

