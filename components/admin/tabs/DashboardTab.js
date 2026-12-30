"use client";

import React, { useState } from "react";
import {
  Users,
  Store,
  PackageCheck,
  ArrowUpRight,
  ShieldCheck,
  TrendingUp,
  CheckCircle2,
} from "lucide-react";

export default function DashboardTab({ stats, onNavigateTab, onNotify }) {
  const [trendTab, setTrendTab] = useState("buyers_sellers");

  const navigate = (tab, label) => {
    if (onNavigateTab) onNavigateTab(tab);
    if (onNotify) onNotify(`Viewing ${label} section`);
  };

  const topCards = [
    {
      label: "Total Buyers",
      value: stats.totalBuyers.toLocaleString(),
      sub: `${stats.activeBuyers} Active in DB`,
      subClass: "text-[#1D7A47]",
      icon: Users,
      iconClass: "text-[#1D7A47] bg-[#E8F5ED] border-[#D1EAD9]",
      tab: "buyers",
      chart: "curve-up",
    },
    {
      label: "Active Buyers",
      value: stats.activeBuyers.toLocaleString(),
      sub: "Verified access",
      subClass: "text-gray-500",
      icon: Users,
      iconClass: "text-[#1D7A47] bg-[#E8F5ED] border-[#D1EAD9]",
      tab: "buyers",
      chart: "flat",
    },
    {
      label: "Total Sellers",
      value: stats.totalSellers.toLocaleString(),
      sub: "Tamil Nadu cultivators",
      subClass: "text-gray-500",
      icon: Store,
      iconClass: "text-[#1D7A47] bg-[#E8F5ED] border-[#D1EAD9]",
      tab: "sellers",
      chart: "curve-dark",
    },
    {
      label: "Active Sellers",
      value: stats.activeSellers.toLocaleString(),
      sub: "Direct Farm Producers",
      subClass: "text-gray-500",
      icon: Store,
      iconClass: "text-[#1D7A47] bg-[#E8F5ED] border-[#D1EAD9]",
      tab: "sellers",
      chart: "curve-up",
    },
    {
      label: "Products Listed",
      value: stats.products.toLocaleString(),
      sub: "Agri & Value-added",
      subClass: "text-gray-500",
      icon: PackageCheck,
      iconClass: "text-amber-700 bg-amber-50 border-amber-200/80",
      tab: "products",
      chart: "bars",
    },
  ];

  const trendPaths = {
    buyers_sellers: {
      primary: "M 0 88 C 30 80, 55 68, 85 65 C 115 62, 135 42, 165 44 C 195 46, 215 58, 245 45 C 275 32, 295 18, 320 14",
      secondary: "M 0 98 C 35 92, 65 86, 95 82 C 125 78, 150 66, 180 68 C 210 70, 235 76, 265 62 C 290 50, 305 44, 320 40",
      endY: 14,
    },
    products: {
      primary: "M 0 92 C 40 84, 70 72, 110 66 C 150 60, 180 48, 220 38 C 260 28, 290 22, 320 18",
      secondary: "M 0 100 C 45 95, 85 88, 125 84 C 165 80, 205 70, 245 64 C 280 58, 300 52, 320 48",
      endY: 18,
    },
    revenue: {
      primary: "M 0 95 C 35 90, 75 78, 115 62 C 155 46, 195 40, 235 28 C 275 18, 300 14, 320 10",
      secondary: "M 0 102 C 45 98, 90 92, 135 84 C 180 76, 225 68, 270 56 C 295 48, 310 44, 320 42",
      endY: 10,
    },
  }[trendTab];

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Alert banner for verification queue */}
      <div className="p-4 sm:px-5 rounded-2xl bg-white border border-gray-200/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-gray-900">
              Direct Farmer &amp; Trader Verification Queue
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Review submitted Patta/Chitta land documents, FSSAI certificates, and new agricultural product listings.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              if (onNavigateTab) onNavigateTab("sellers");
              if (onNotify) onNotify("Navigated to Sellers review");
            }}
            className="flex-1 sm:flex-none justify-center px-4 py-2 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <span>Review Sellers</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (onNavigateTab) onNavigateTab("products");
              if (onNotify) onNotify("Navigated to Products review");
            }}
            className="flex-1 sm:flex-none justify-center px-4 py-2 rounded-xl bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 text-xs font-bold transition-all shadow-2xs cursor-pointer"
          >
            Review Products
          </button>
        </div>
      </div>

      {/* Top 5 Metric Cards with Mini Sparklines */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
        {topCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              onClick={() => navigate(card.tab, card.label)}
              className={`group p-3.5 sm:p-4 rounded-2xl bg-white border border-gray-200/80 shadow-2xs hover:border-[#1D7A47]/50 hover:shadow-sm transition-all flex flex-col justify-between cursor-pointer ${
                idx === topCards.length - 1 ? "col-span-2 sm:col-span-1" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <span className="text-xs font-bold text-gray-700 group-hover:text-[#174B35] transition-colors leading-snug">
                  {card.label}
                </span>
                <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${card.iconClass}`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>

              <div className="flex items-end justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-2xl font-black text-gray-900 tracking-tight leading-none">
                    {card.value}
                  </div>
                  <div className={`text-[11px] mt-1.5 font-medium leading-snug break-words ${card.subClass}`}>
                    {card.sub}
                  </div>
                </div>

                {/* Mini Sparkline / Bars */}
                <div className="w-12 sm:w-16 h-8 shrink-0 flex items-end justify-end">
                  {card.chart === "bars" ? (
                    <div className="flex items-end gap-1 h-7">
                      <span className="w-1.5 h-3 bg-[#A7D7B8] rounded-t-xs" />
                      <span className="w-1.5 h-4 bg-[#7EC498] rounded-t-xs" />
                      <span className="w-1.5 h-2.5 bg-[#A7D7B8] rounded-t-xs" />
                      <span className="w-1.5 h-5 bg-[#5BB07B] rounded-t-xs" />
                      <span className="w-1.5 h-7 bg-[#1D7A47] rounded-t-xs" />
                    </div>
                  ) : card.chart === "flat" ? (
                    <svg viewBox="0 0 64 28" className="w-16 h-7 overflow-visible">
                      <line x1="2" y1="24" x2="62" y2="24" stroke="#374151" strokeWidth="1.5" strokeLinecap="round" />
                      <line x1="26" y1="4" x2="26" y2="24" stroke="#D1D5DB" strokeWidth="1" strokeDasharray="2 2" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 64 28" className="w-16 h-7 overflow-visible">
                      <path
                        d="M 2 24 C 14 24, 18 16, 28 18 C 38 20, 44 10, 62 6"
                        fill="none"
                        stroke={card.chart === "curve-dark" ? "#174B35" : "#1D7A47"}
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle Analytics Row: Growth Trends + Subscription Breakdown + Market Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Platform Activity & Growth Trends */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-white border border-gray-200/80 shadow-2xs flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-sm font-extrabold text-gray-900">
              Platform Activity &amp; Growth Trends
            </h4>
            <div className="inline-flex items-center bg-gray-100/80 p-0.5 rounded-lg border border-gray-200/70 text-[11px] font-semibold">
              {[
                { id: "buyers_sellers", label: "Buyers & Sellers" },
                { id: "products", label: "Products" },
                { id: "revenue", label: "Revenue" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTrendTab(t.id)}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    trendTab === t.id
                      ? "bg-white text-gray-900 shadow-2xs font-bold"
                      : "text-gray-500 hover:text-gray-800"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-8">
              <svg viewBox="0 0 320 125" className="w-full h-32 overflow-visible">
                <defs>
                  <linearGradient id="trendGrad1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1D7A47" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#1D7A47" stopOpacity="0.0" />
                  </linearGradient>
                  <linearGradient id="trendGrad2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#84CC16" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#84CC16" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {/* Horizontal grid lines */}
                {[25, 55, 85].map((y) => (
                  <line key={y} x1="0" y1={y} x2="320" y2={y} stroke="#F3F4F6" strokeWidth="1" />
                ))}
                {/* Area fills */}
                <path d={`${trendPaths.primary} L 320 108 L 0 108 Z`} fill="url(#trendGrad1)" />
                <path d={`${trendPaths.secondary} L 320 108 L 0 108 Z`} fill="url(#trendGrad2)" />
                {/* Curves */}
                <path d={trendPaths.primary} fill="none" stroke="#174B35" strokeWidth="2" strokeLinecap="round" />
                <path d={trendPaths.secondary} fill="none" stroke="#84CC16" strokeWidth="1.75" strokeLinecap="round" />
                <circle cx="320" cy={trendPaths.endY} r="3.5" fill="#174B35" />
                {/* Months */}
                {["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((m, i) => (
                  <text
                    key={m}
                    x={i * 28 + 4}
                    y="122"
                    fontSize="9"
                    fill="#9CA3AF"
                    fontWeight="500"
                  >
                    {m}
                  </text>
                ))}
              </svg>
            </div>

            <div className="sm:col-span-4 space-y-3 border-t sm:border-t-0 sm:border-l border-gray-100 pt-3 sm:pt-0 sm:pl-4">
              <div
                onClick={() => navigate("categories", "Active Categories")}
                className="cursor-pointer group"
              >
                <div className="text-[11px] font-semibold text-gray-500 group-hover:text-[#174B35]">
                  Active Categories:
                </div>
                <div className="text-xl font-black text-gray-900 leading-tight mt-0.5">
                  {stats.categories.toLocaleString()}
                </div>
                <div className="text-[10px] text-gray-400">Live Seller &amp; Buyer Categories</div>
              </div>

              <div
                onClick={() => navigate("reports", "Enquiries & Connections")}
                className="cursor-pointer group"
              >
                <div className="text-[11px] font-semibold text-gray-500 group-hover:text-[#174B35]">
                  Enquiries &amp; Connections:
                </div>
                <div className="text-xl font-black text-gray-900 leading-tight mt-0.5">
                  {stats.enquiriesInteractions.toLocaleString()}
                </div>
                <div className="text-[10px] text-gray-400">Total Enquiries in Database</div>
              </div>
            </div>
          </div>
        </div>

        {/* Subscription & Payment Breakdown */}
        <div className="lg:col-span-4 p-5 rounded-2xl bg-white border border-gray-200/80 shadow-2xs flex flex-col justify-between gap-4">
          <h4 className="text-sm font-extrabold text-gray-900">
            Subscription &amp; Payment Breakdown
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 sm:gap-3 items-end">
            {/* Stacked Bar Graphic */}
            <div className="sm:col-span-5 flex items-end justify-center gap-2.5 h-28 sm:h-32 pb-1">
              <div className="w-5 flex flex-col gap-1">
                <div className="h-5 rounded-sm bg-[#65B741]" />
                <div className="h-10 rounded-sm bg-[#174B35]" />
              </div>
              <div className="w-5 flex flex-col gap-1">
                <div className="h-8 rounded-sm bg-[#5BB07B]" />
                <div className="h-16 rounded-sm bg-[#1B5E3A]" />
              </div>
              <div className="w-5 flex flex-col gap-1">
                <div className="h-7 rounded-sm bg-[#F59E0B]" />
                <div className="h-12 rounded-sm bg-[#174B35]" />
              </div>
              <div className="w-5 flex flex-col gap-1">
                <div className="h-5 rounded-sm bg-[#FBBF24]" />
              </div>
            </div>

            {/* Breakdown Metrics */}
            <div className="sm:col-span-7 space-y-2.5">
              <div
                onClick={() => navigate("payments", "Total Payments")}
                className="cursor-pointer group"
              >
                <div className="text-xs font-bold text-gray-800 group-hover:text-[#174B35]">
                  Total Payments: <span className="font-black text-gray-900">{stats.payments}</span>
                </div>
                <div className="text-[10px] text-gray-400">Membership access fees</div>
              </div>

              <div
                onClick={() => navigate("subscriptions", "Active Subscriptions")}
                className="cursor-pointer group"
              >
                <div className="text-xs font-bold text-gray-800 group-hover:text-[#174B35]">
                  Active Subscriptions:{" "}
                  <span className="font-black text-gray-900">{stats.activeSubscriptions.toLocaleString()}</span>
                </div>
                <div className="text-[10px] text-gray-400">₹365/Yr Memberships</div>
              </div>

              <div
                onClick={() => navigate("subscriptions", "Expired Subscriptions")}
                className="cursor-pointer group"
              >
                <div className="text-xs font-bold text-amber-700 group-hover:text-amber-800">
                  Expired Subscriptions:{" "}
                  <span className="font-black">{stats.expiredSubscriptions.toLocaleString()}</span>
                </div>
                <div className="text-[10px] text-gray-400">Grace period pending</div>
              </div>
            </div>
          </div>
        </div>

        {/* Market Distribution Donut */}
        <div className="lg:col-span-3 p-5 rounded-2xl bg-white border border-gray-200/80 shadow-2xs flex flex-col justify-between gap-3">
          <h4 className="text-sm font-extrabold text-gray-900">Market Distribution</h4>

          <div className="flex items-center justify-center py-1">
            <div className="relative w-32 h-32">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="36" fill="none" stroke="#174B35" strokeWidth="14" strokeDasharray="68 226" strokeDashoffset="0" />
                <circle cx="50" cy="50" r="36" fill="none" stroke="#2B8A56" strokeWidth="14" strokeDasharray="48 226" strokeDashoffset="-70" />
                <circle cx="50" cy="50" r="36" fill="none" stroke="#84CC16" strokeWidth="14" strokeDasharray="40 226" strokeDashoffset="-120" />
                <circle cx="50" cy="50" r="36" fill="none" stroke="#FACC15" strokeWidth="14" strokeDasharray="28 226" strokeDashoffset="-162" />
                <circle cx="50" cy="50" r="36" fill="none" stroke="#FB923C" strokeWidth="14" strokeDasharray="20 226" strokeDashoffset="-192" />
                <circle cx="50" cy="50" r="36" fill="none" stroke="#6366F1" strokeWidth="14" strokeDasharray="12 226" strokeDashoffset="-214" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-sm font-black text-gray-900 leading-tight">
                  {stats.categories} Active
                </span>
                <span className="text-[10px] font-medium text-gray-500">Categories</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Summary Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-gray-200/80 shadow-2xs flex flex-col justify-between">
          <div>
            <h4 className="text-sm font-extrabold text-gray-900 mb-3.5 flex items-center justify-between">
              <span>Membership &amp; Access Model</span>
              <span className="text-[11px] font-bold text-[#1D7A47] bg-[#E2F5EA] border border-[#CBEAD7] px-2.5 py-0.5 rounded-md">
                Live Rules
              </span>
            </h4>
            <div className="space-y-2.5 text-xs text-gray-600">
              <div className="flex items-center justify-between py-1">
                <span className="flex items-center gap-2 font-semibold text-gray-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1D7A47]" />
                  <span>Seller Platform Membership:</span>
                </span>
                <span className="font-bold text-gray-900">₹365 / Year (Annual)</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="flex items-center gap-2 font-semibold text-gray-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1D7A47]" />
                  <span>Buyer Direct Sourcing Access:</span>
                </span>
                <span className="font-bold text-gray-900">₹365 (Access up to 10 Sellers)</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="flex items-center gap-2 font-semibold text-gray-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1D7A47]" />
                  <span>Additional Sourcing Add-on:</span>
                </span>
                <span className="font-bold text-gray-900">₹10 per extra 10 Sellers</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-600">
            <TrendingUp className="w-3.5 h-3.5 text-[#1D7A47]" />
            <span>
              Payment Settlement Rate: <strong className="text-gray-900">100%</strong>
            </span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-gray-200/80 shadow-2xs flex flex-col justify-between">
          <div>
            <h4 className="text-sm font-extrabold text-gray-900 mb-3 flex items-center justify-between">
              <span>Direct Trade Principles</span>
              <span className="text-[11px] font-bold text-[#1D7A47] bg-[#E2F5EA] border border-[#CBEAD7] px-2.5 py-0.5 rounded-md">
                0% Middleman
              </span>
            </h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Ulavan Santhai connects farmers, FPOs, and value-added agro-manufacturers directly with wholesale commercial buyers and individual consumers. Platform eliminates commission margins, retaining transparent direct contact and certificate verification.
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-4">
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1D7A47]" />
                  <span>Platform Governance Status</span>
                </span>
                <span className="text-gray-900 font-bold">100% Direct Settlement</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                <div className="h-full w-full rounded-full bg-[#1D7A47]" />
              </div>
            </div>

            <svg viewBox="0 0 44 26" className="w-11 h-7 shrink-0">
              <path d="M 4 22 A 18 18 0 0 1 40 22" fill="none" stroke="#E5E7EB" strokeWidth="5" strokeLinecap="round" />
              <path d="M 4 22 A 18 18 0 0 1 22 4" fill="none" stroke="#F59E0B" strokeWidth="5" strokeLinecap="round" />
              <path d="M 22 4 A 18 18 0 0 1 40 22" fill="none" stroke="#1D7A47" strokeWidth="5" strokeLinecap="round" />
              <circle cx="22" cy="22" r="2.5" fill="#174B35" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
