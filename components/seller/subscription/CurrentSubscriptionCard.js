"use client";

import React from "react";
import Link from "next/link";
import { LockOpen, PackagePlus, CalendarClock, RotateCcw } from "lucide-react";
import StatusBadge from "../ui/StatusBadge";

export default function CurrentSubscriptionCard({
  subscription,
  unlockedCategories = [],
  categorySubscriptions = [],
}) {
  if (!subscription) return null;

  return (
    <div className="bg-white border border-[#DDE7CE] rounded-2xl p-4 sm:p-6 shadow-2xs space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7EEDB]">
        <div>
          <h2 className="text-sm font-extrabold text-[#0B3C26]">
            Claimed Categories &amp; Active Plans
          </h2>
          <p className="text-[11px] text-[#54754B] mt-0.5">
            Categories you have already unlocked and their annual validity status
          </p>
        </div>
        <StatusBadge status={subscription.status} />
      </div>

      {/* Claimed Category Subscriptions List */}
      {categorySubscriptions.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-colors ${
                  sub.isExpired
                    ? "bg-[#FFF5F5] border-red-200"
                    : "bg-[#F5F7EC] border-[#DDE7CE]"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-[#0B3C26] truncate">
                        {sub.name}
                      </div>
                      <div className="text-[11px] text-[#54754B] font-medium">
                        {sub.planName || "Seller Plan"} · {priceLabel}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        sub.isExpired
                          ? "bg-red-100 text-red-700 border border-red-200"
                          : "bg-[#ECF9C4] text-[#0B3C26] border border-[#C5E37A]"
                      }`}
                    >
                      {sub.isExpired ? "Expired" : `Active · ${sub.daysRemaining}d left`}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div className="bg-white/80 border border-[#E7EEDB] rounded-xl px-2.5 py-1.5">
                      <span className="text-[#54754B] block text-[10px]">Activated</span>
                      <span className="font-bold text-[#0B3C26]">{startLabel}</span>
                    </div>
                    <div className="bg-white/80 border border-[#E7EEDB] rounded-xl px-2.5 py-1.5">
                      <span className="text-[#54754B] block text-[10px]">Expires on</span>
                      <span className="font-bold text-[#0B3C26]">{expLabel}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#E7EEDB]">
                  {sub.isExpired ? (
                    <Link
                      href={`/seller/subscription?unlock=${encodeURIComponent(sub.name)}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B3C26] hover:bg-[#135235] text-white text-xs font-bold transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Renew Plan</span>
                    </Link>
                  ) : (
                    <Link
                      href={`/seller/products/add?unlocked=${encodeURIComponent(sub.name)}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ECF9C4] hover:bg-[#C5F340] border border-[#C5E37A] text-[#0B3C26] text-xs font-bold transition-colors"
                    >
                      <PackagePlus className="w-3.5 h-3.5 text-[#2D8A3E]" />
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECF9C4] border border-[#C5E37A] text-xs font-bold text-[#0B3C26] hover:bg-[#C5F340] transition-colors"
            >
              <span>✓ {cat}</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="p-6 rounded-2xl bg-[#F5F7EC] border border-[#DDE7CE] text-center space-y-3">
          <CalendarClock className="w-7 h-7 text-[#4E6D45] mx-auto" />
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#0B3C26]">
              No claimed categories yet
            </p>
            <p className="text-[11px] text-[#54754B]">
              Unlock a product category in Subscription to activate your plan and start listing products.
            </p>
          </div>
          <Link
            href="/seller/subscription"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C5F340] hover:bg-[#d3fc59] text-[#0B3C26] text-xs font-extrabold transition-colors"
          >
            <LockOpen className="w-3.5 h-3.5" />
            <span>Unlock Categories</span>
          </Link>
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E7EEDB]">
        <span className="text-[11px] text-[#54754B]">
          Plan pricing and annual duration are managed from Admin configuration.
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/seller/subscription"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C5F340] hover:bg-[#d3fc59] text-[#0B3C26] text-xs font-extrabold rounded-xl transition-colors shadow-2xs"
          >
            <LockOpen className="w-3.5 h-3.5" />
            <span>Claim New Category</span>
          </Link>
          <a
            href="#payment-history"
            className="px-4 py-2 bg-white hover:bg-[#F5F7EC] text-[#0B3C26] border border-[#DDE7CE] text-xs font-bold rounded-xl transition-colors"
          >
            Payment History
          </a>
        </div>
      </div>
    </div>
  );
}
