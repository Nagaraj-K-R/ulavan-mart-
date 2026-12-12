"use client";

import React from "react";
import Link from "next/link";
import { formatTitleCase } from "@/utils/textFormat";
import {
  LockOpen,
  Plus,
  CalendarClock,
  Calendar,
  RotateCcw,
  Sprout,
  Info,
  History,
} from "lucide-react";

export default function CurrentSubscriptionCard({
  subscription,
  unlockedCategories = [],
  categorySubscriptions = [],
}) {
  if (!subscription) return null;

  const isOverallActive = String(subscription.status || "").toLowerCase() === "active";

  return (
    <div className="bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-6 shadow-[0_8px_24px_rgba(17,71,44,0.06)] space-y-5 min-w-0">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="w-1 h-5 rounded-full bg-[#68B82B] mt-0.5 shrink-0" />
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#0B3C26]">
              Claimed Categories &amp; Active Plans
            </h2>
            <p className="text-[11.5px] text-[#586B5E] mt-0.5">
              Categories and plans you&apos;ve claimed, and their renewal validity status.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
            isOverallActive
              ? "bg-[#EAF5EC] text-[#1D7446] border-[#BEE3C8]"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isOverallActive ? "bg-[#2D8A3E]" : "bg-red-500"
            }`}
          />
          {subscription.status}
        </span>
      </div>

      {/* Claimed Category Subscriptions List */}
      {categorySubscriptions.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categorySubscriptions.map((sub) => {
            const startLabel = sub.unlockedAt
              ? new Date(sub.unlockedAt).toLocaleDateString("en-IN", { dateStyle: "medium" })
              : "Active";
            const expLabel = sub.expiresAt
              ? new Date(sub.expiresAt).toLocaleDateString("en-IN", { dateStyle: "medium" })
              : "365 days";
            const priceLabel = `₹${sub.priceRupees || 365} / year`;

            return (
              <div
                key={sub.categoryId}
                className={`relative overflow-hidden p-4 sm:p-5 rounded-2xl border flex flex-col justify-between gap-4 transition-all hover:shadow-[0_8px_22px_rgba(17,71,44,0.08)] ${
                  sub.isExpired
                    ? "bg-gradient-to-br from-[#FFF5F5] to-white border-red-200"
                    : "bg-gradient-to-br from-[#F3FBE9] via-[#F9FDF5] to-[#ECF8DF] border-[#D6E8CA]"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#DDF2C8] border border-[#B7DB9E] text-[#11472C] flex items-center justify-center shrink-0">
                      <Sprout className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm sm:text-[15px] font-extrabold text-[#0B3C26] leading-snug">
                        {formatTitleCase(sub.name)}
                      </div>
                      <div className="text-[11.5px] text-[#4E6D45] font-medium mt-0.5">
                        {sub.planName || "Verified Seller Annual Membership"} · {priceLabel}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 border ${
                      sub.isExpired
                        ? "bg-red-100 text-red-700 border-red-200"
                        : "bg-[#E6F4DE] text-[#1B5E3A] border-[#B7DB9E]"
                    }`}
                  >
                    {sub.isExpired ? "Expired" : `✓ Active · ${sub.daysRemaining}d left`}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                  <div className="grid grid-cols-2 gap-2 flex-1 min-w-0">
                    <div className="bg-white/90 border border-[#E2EBE0] rounded-xl px-2.5 py-2 flex items-center gap-2 min-w-0">
                      <Calendar className="w-3.5 h-3.5 text-[#586B5E] shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[#586B5E] block text-[10px]">Activated On</span>
                        <span className="font-bold text-[11.5px] sm:text-xs text-[#0B3C26] block whitespace-nowrap">
                          {startLabel}
                        </span>
                      </div>
                    </div>
                    <div className="bg-white/90 border border-[#E2EBE0] rounded-xl px-2.5 py-2 flex items-center gap-2 min-w-0">
                      <Calendar className="w-3.5 h-3.5 text-[#586B5E] shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[#586B5E] block text-[10px]">Expires On</span>
                        <span className="font-bold text-[11.5px] sm:text-xs text-[#0B3C26] block whitespace-nowrap">
                          {expLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  {sub.isExpired ? (
                    <Link
                      href={`/seller/subscription?unlock=${encodeURIComponent(sub.name)}`}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-[#11472C] hover:bg-[#0B311E] text-white text-xs font-bold transition-colors shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Renew Plan</span>
                    </Link>
                  ) : (
                    <Link
                      href={`/seller/products/add?unlocked=${encodeURIComponent(sub.name)}`}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#EBF8E1] border border-[#C8E3B8] text-[#11472C] text-xs font-extrabold shadow-2xs transition-colors shrink-0"
                    >
                      <span className="w-4 h-4 rounded-full bg-[#68B82B] text-white flex items-center justify-center">
                        <Plus className="w-3 h-3 stroke-[2.8]" />
                      </span>
                      <span>Add Product</span>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : unlockedCategories.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {unlockedCategories.map((cat) => (
            <Link
              key={cat}
              href={`/seller/products/add?unlocked=${encodeURIComponent(cat)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#E6F4DE] border border-[#B7DB9E] text-xs font-bold text-[#11472C] hover:bg-[#D4F54A] transition-colors"
            >
              <span>✓ {cat}</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="p-8 rounded-2xl bg-[#F4FAF0] border border-[#D6E8CA] text-center space-y-3">
          <CalendarClock className="w-8 h-8 text-[#4E6D45] mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-extrabold text-[#0B3C26]">
              No claimed categories yet
            </p>
            <p className="text-xs text-[#586B5E]">
              Unlock a product category in Subscription to activate your plan and start listing products.
            </p>
          </div>
          <Link
            href="/seller/subscription"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#45A024] to-[#68B82B] text-white text-xs font-extrabold transition-all"
          >
            <LockOpen className="w-3.5 h-3.5" />
            <span>Unlock Categories</span>
          </Link>
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EEF5EA]">
        <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#586B5E]">
          <Info className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span>Plan pricing and terms are managed from Admin configuration.</span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/seller/subscription"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#45A024] to-[#68B82B] hover:brightness-105 text-white text-xs font-extrabold shadow-xs transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Claim New Category</span>
          </Link>
          <a
            href="#payment-history"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-[#F4FAF0] text-[#11472C] border border-[#D6E8CA] text-xs font-bold rounded-full transition-colors"
          >
            <History className="w-3.5 h-3.5" />
            <span>Payment History</span>
          </a>
        </div>
      </div>
    </div>
  );
}
