"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, Check, Clock, Mail, ArrowRight } from "lucide-react";

export default function DashboardMetricCards({ metrics }) {
  if (!metrics) return null;

  const cards = [
    {
      title: "Total Products",
      href: "/seller/products",
      icon: ShoppingBag,
      value: metrics.totalProducts?.count ?? 0,
      subtext: metrics.totalProducts?.subtext || "0 published live",
      cardClass:
        "bg-gradient-to-br from-[#ECF9E2] via-white to-white border-[#CBE6B4] hover:border-[#68B82B]",
      iconClass: "bg-[#22A83B] text-white shadow-[0_4px_12px_rgba(34,168,59,0.28)]",
      subClass: "text-[#1A7A3E]",
    },
    {
      title: "Active Products",
      href: "/seller/products?status=Published",
      icon: Check,
      value: metrics.activeProducts?.count ?? 0,
      subtext: metrics.activeProducts?.subtext || "0% of total",
      cardClass:
        "bg-gradient-to-br from-[#EDF6FF] via-white to-white border-[#CFE2F7] hover:border-[#3B82F6]",
      iconClass: "bg-[#2574F4] text-white shadow-[0_4px_12px_rgba(37,116,244,0.28)]",
      subClass: "text-[#1D63D8]",
    },
    {
      title: "Pending Approval",
      href: "/seller/products?status=Under%20Review",
      icon: Clock,
      value: metrics.pendingProducts?.count ?? 0,
      subtext: metrics.pendingProducts?.subtext || "Review in progress",
      cardClass:
        "bg-gradient-to-br from-[#FFF7E6] via-white to-white border-[#F6DFB0] hover:border-[#D97706]",
      iconClass: "bg-[#F59E0B] text-white shadow-[0_4px_12px_rgba(245,158,11,0.28)]",
      subClass: "text-[#B45309]",
    },
    {
      title: "Buyer Enquiries",
      href: "/seller/enquiries",
      icon: Mail,
      value: metrics.buyerEnquiries?.count ?? 0,
      subtext: metrics.buyerEnquiries?.subtext || "0 awaiting reply",
      cardClass:
        "bg-gradient-to-br from-[#F3EEFF] via-white to-white border-[#DFD4F8] hover:border-[#7C3AED]",
      iconClass: "bg-[#7C3AED] text-white shadow-[0_4px_12px_rgba(124,58,237,0.28)]",
      subClass: "text-[#6D28D9]",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Link
            key={card.title}
            href={card.href}
            className={`min-w-0 rounded-2xl p-3.5 sm:p-5 border shadow-[0_4px_18px_rgba(17,71,44,0.04)] hover:shadow-[0_10px_26px_rgba(17,71,44,0.09)] hover:-translate-y-0.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 lg:gap-3 transition-all cursor-pointer group ${card.cardClass}`}
          >
            <div className="flex items-center justify-between lg:hidden w-full">
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ring-2 ring-white/80 transition-transform group-hover:scale-105 ${card.iconClass}`}
              >
                <Icon className="w-4 h-4 stroke-[2.4]" aria-hidden="true" />
              </span>
              <span className="w-6 h-6 rounded-full bg-white/90 border border-black/5 shadow-2xs flex items-center justify-center shrink-0 text-[#4E6D45] group-hover:text-[#0B3C26] transition-all">
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>

            <div className="flex items-start gap-3.5 min-w-0">
              <span
                className={`hidden lg:flex w-11 h-11 rounded-full items-center justify-center shrink-0 ring-4 ring-white/80 transition-transform group-hover:scale-105 ${card.iconClass}`}
              >
                <Icon className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
              </span>

              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#4E6D45] leading-snug">
                  {card.title}
                </div>
                <div className="font-space text-2xl sm:text-[28px] font-bold tracking-tight text-[#0B3C26] leading-tight mt-0.5">
                  {card.value}
                </div>
                <div className={`text-[11px] font-semibold leading-snug mt-0.5 ${card.subClass}`}>
                  {card.subtext}
                </div>
              </div>
            </div>

            <span className="hidden lg:flex w-7 h-7 rounded-full bg-white/90 border border-black/5 shadow-2xs items-center justify-center shrink-0 text-[#4E6D45] group-hover:text-[#0B3C26] group-hover:translate-x-0.5 transition-all">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        );
      })}
    </div>
  );
}
