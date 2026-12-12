"use client";

import React from "react";
import { ShieldCheck, CreditCard, Mail, Package } from "lucide-react";

const EVENT_GROUPS = [
  {
    title: "Account",
    desc: "Registration · Verification · Password reset · Account activation · Account suspension",
    icon: ShieldCheck,
    iconClass: "bg-emerald-100 text-emerald-700",
  },
  {
    title: "Subscription & Payments",
    desc: "Purchase · Payment confirmation · Activation · Expiry reminder · Renewal · Failed payment",
    icon: CreditCard,
    iconClass: "bg-amber-100 text-amber-700",
  },
  {
    title: "Buyer Enquiries",
    desc: "New buyer enquiry · Contact request · Business interaction · Communication updates",
    icon: Mail,
    iconClass: "bg-teal-100 text-teal-700",
  },
  {
    title: "Listings",
    desc: "Approved or rejected by Admin · Listing status changes",
    icon: Package,
    iconClass: "bg-[#D4F54A] text-[#0B311E]",
  },
];

export default function EventsCoveredCard() {
  return (
    <div className="bg-white border border-[#D6E8CA] rounded-2xl overflow-hidden shadow-[0_6px_20px_rgba(17,71,44,0.05)] min-w-0">
      <div className="px-4 sm:px-5 py-3.5 bg-[#F4FAF0] border-b border-[#E2EBE0] flex items-center justify-between gap-2">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#11472C]">
          Events Covered
        </h2>
        <span className="text-[11px] font-bold text-[#11472C] bg-[#D4F54A] px-2.5 py-0.5 rounded-full">
          Activity Triggers
        </span>
      </div>

      <div className="p-4 sm:p-5 divide-y divide-[#EEF5EA]">
        {EVENT_GROUPS.map((group, idx) => {
          const Icon = group.icon;
          return (
            <div
              key={group.title}
              className={`flex items-start gap-3 ${idx === 0 ? "pb-3.5" : "py-3.5"} ${
                idx === EVENT_GROUPS.length - 1 ? "pb-0" : ""
              }`}
            >
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${group.iconClass}`}
              >
                <Icon className="w-4 h-4 stroke-[2.2]" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#0B3C26]">
                  {group.title}
                </div>
                <p className="text-[11px] text-[#586B5E] leading-relaxed mt-0.5">
                  {group.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
