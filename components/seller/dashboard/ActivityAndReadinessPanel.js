"use client";

import React from "react";
import Link from "next/link";
import { Store, Check, Circle, Star, ArrowRight, Zap } from "lucide-react";
import { formatTitleCase, formatSentenceCase } from "@/utils/textFormat";

export default function ActivityAndReadinessPanel({
  enquiries = [],
  products = [],
  hasProducts = false,
}) {
  const checklist = [
    { label: "Account Verified", done: true, href: "/seller/profile" },
    { label: "Business Details", done: true, href: "/seller/profile" },
    { label: "Annual Seller Pass", done: true, href: "/seller/billing" },
    { label: "Publish First Product", done: hasProducts, href: "/seller/products/add" },
  ];
  const doneCount = checklist.filter((c) => c.done).length;
  const pct = Math.round((doneCount / checklist.length) * 100);

  const recentFeed = [
    ...products.slice(0, 2).map((p) => ({
      id: `prod-${p.id}`,
      title: `Product "${formatTitleCase(p.name)}" ${
        p.listingStatus === "Published" ? "is live" : p.listingStatus || "added"
      }`,
      sub: `${formatTitleCase(p.category || "Agri Product")} · MOQ ${p.moq || "—"}`,
      href: "/seller/products",
    })),
    ...enquiries.slice(0, 3).map((enq) => ({
      id: `enq-${enq.id}`,
      title: `Enquiry from ${formatTitleCase(enq.buyerName)}`,
      sub: `${formatTitleCase(enq.productName)} · ${formatSentenceCase(enq.timeAgo || "Recent")}`,
      href: "/seller/enquiries",
    })),
  ].slice(0, 4);

  return (
    <div className="space-y-5 min-w-0">
      {/* Storefront Setup Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-[#DDE7CE] shadow-[0_4px_18px_rgba(17,71,44,0.04)] space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Store className="w-5 h-5 text-[#1B5E3A] shrink-0" />
            <h2 className="text-base font-bold text-[#0B3C26]">
              Storefront Setup
            </h2>
          </div>
          <span className="text-xs font-bold text-[#3C6A2E]">
            {doneCount} of {checklist.length} Steps
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-[#EDF3DF] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#174B35] to-[#6EC434] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="space-y-2.5">
          {checklist.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="flex items-center justify-between gap-2 py-1.5 px-1 rounded-xl hover:bg-[#F8FCF5] transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {item.done ? (
                  <span className="w-4 h-4 rounded-full bg-[#22A83B] text-white flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                ) : (
                  <Circle className="w-4 h-4 text-[#94A39B] shrink-0" />
                )}
                <span className="text-xs sm:text-[13px] font-semibold text-[#0B3C26] truncate">
                  {item.label}
                </span>
              </span>
              {item.done ? (
                <span className="text-[11px] font-semibold text-[#2D8A3E] shrink-0">
                  Completed
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full border border-[#174B35]/30 bg-white text-[11px] font-bold text-[#174B35] shrink-0">
                  Add
                </span>
              )}
            </Link>
          ))}
        </div>

        <Link
          href={hasProducts ? "/seller/products/add" : "/seller/products/add"}
          className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] hover:border-[#F59E0B] transition-colors group"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <Star className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#0B3C26] truncate">
                {hasProducts
                  ? "Add more crops to reach more buyers!"
                  : "Complete your setup to get more buyers!"}
              </div>
              <div className="text-[11px] text-[#586B5E] truncate">
                {hasProducts
                  ? "Keep your catalog fresh with seasonal produce."
                  : "Publish your first crop listing to unlock buyer enquiries."}
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#174B35] group-hover:translate-x-0.5 transition-transform shrink-0" />
        </Link>
      </div>

      {/* Recent Activity Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-[#DDE7CE] shadow-[0_4px_18px_rgba(17,71,44,0.04)] space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-[#22A83B] fill-[#22A83B] shrink-0" />
            <h2 className="text-base font-bold text-[#0B3C26]">
              Recent Activity
            </h2>
          </div>

          <Link
            href="/seller/enquiries"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#174B35] hover:underline shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentFeed.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#F8FCF5] border border-[#E2EBE0] space-y-1">
            <div className="text-xs font-bold text-[#0B3C26]">No recent activity yet</div>
            <p className="text-[11px] text-[#4E6D45] leading-relaxed">
              Listing updates and incoming buyer enquiries will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentFeed.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="flex items-start gap-2.5 p-1.5 -mx-1.5 rounded-xl hover:bg-[#F8FCF5] transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-[#3F9A24] mt-1.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#0B3C26] truncate">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-[#586B5E] truncate mt-0.5">
                    {item.sub}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
