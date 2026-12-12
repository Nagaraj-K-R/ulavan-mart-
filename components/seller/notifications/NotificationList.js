"use client";

import React from "react";
import { Bell, Mail, Package, ShieldCheck, CreditCard } from "lucide-react";
import StatusBadge from "../ui/StatusBadge";
import { formatTitleCase } from "@/utils/textFormat";

function getCategoryMeta(category) {
  const key = String(category || "").toLowerCase();
  if (key.includes("enquir")) {
    return {
      icon: Mail,
      badgeBg: "bg-teal-100 text-teal-700",
    };
  }
  if (key.includes("list")) {
    return {
      icon: Package,
      badgeBg: "bg-[#D4F54A] text-[#0B311E]",
    };
  }
  if (key.includes("pay") || key.includes("sub")) {
    return {
      icon: CreditCard,
      badgeBg: "bg-amber-100 text-amber-700",
    };
  }
  return {
    icon: ShieldCheck,
    badgeBg: "bg-emerald-100 text-emerald-700",
  };
}

export default function NotificationList({
  notifications = [],
  onToggleRead,
}) {
  if (notifications.length === 0) {
    return (
      <div className="bg-white border border-[#D6E8CA] rounded-2xl p-10 text-center space-y-2 shadow-[0_6px_20px_rgba(17,71,44,0.05)]">
        <div className="w-11 h-11 rounded-full bg-[#E6F4DE] text-[#11472C] flex items-center justify-center mx-auto">
          <Bell className="w-5 h-5" />
        </div>
        <div className="text-sm font-extrabold text-[#0B3C26]">
          No notifications here
        </div>
        <p className="text-xs text-[#586B5E]">
          You are all caught up in this category.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#D6E8CA] rounded-2xl overflow-hidden shadow-[0_6px_20px_rgba(17,71,44,0.05)] divide-y divide-[#EEF5EA]">
      {notifications.map((notif) => {
        const meta = getCategoryMeta(notif.category);
        const Icon = meta.icon;
        return (
          <div
            key={notif.id}
            onClick={() => onToggleRead && onToggleRead(notif.id)}
            className={`p-4 flex items-start justify-between gap-3 cursor-pointer transition-all ${
              notif.unread
                ? "bg-[#F4FAF0]/85 border-l-4 border-l-[#68B82B] hover:bg-[#EBF8E1]"
                : "border-l-4 border-l-transparent hover:bg-[#F9FCF7]"
            }`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.badgeBg}`}
              >
                <Icon className="w-4 h-4 stroke-[2.2]" />
              </span>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-[13px] text-[#0B3C26]">
                    {formatTitleCase(notif.title)}
                  </span>
                  <StatusBadge status={notif.category} />
                  {notif.unread && (
                    <span className="w-2 h-2 rounded-full bg-[#68B82B] shrink-0" title="Unread" />
                  )}
                </div>
                <p className="text-xs text-[#4B5E52] mt-1 leading-relaxed">
                  {notif.message}
                </p>
              </div>
            </div>

            <span className="text-[11px] font-semibold text-[#586B5E] shrink-0 whitespace-nowrap mt-0.5">
              {notif.time}
            </span>
          </div>
        );
      })}
    </div>
  );
}
