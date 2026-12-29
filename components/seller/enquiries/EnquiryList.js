"use client";

import React from "react";
import { Mail, Search, CheckCheck, Package } from "lucide-react";
import { formatTitleCase, formatSentenceCase } from "@/utils/textFormat";

export default function EnquiryList({
  enquiries = [],
  selectedId,
  onSelectEnquiry,
  filterTab = "ALL",
  onFilterTabChange,
  searchQuery = "",
  onSearchChange,
  counts = { all: 0, unread: 0, replied: 0 },
}) {
  return (
    <div className="flex flex-col h-full min-w-0 bg-white">
      {/* WhatsApp Web Left Header + Search + Filter Chips */}
      <div className="px-4 pt-4 pb-3 border-b border-[#E9EDEF] space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-[#111B21] tracking-tight">
            Chats
          </h1>
          <span className="text-[11px] font-semibold text-[#54656F]">
            {counts.all} {counts.all === 1 ? "enquiry" : "enquiries"}
          </span>
        </div>

        {/* WhatsApp Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#54656F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search buyer or product..."
            value={searchQuery}
            onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
            className="w-full pl-10 pr-8 py-2 bg-[#F0F2F5] rounded-full text-xs sm:text-[13px] text-[#111B21] placeholder:text-[#54656F] focus:outline-none focus:bg-[#E9EDEF] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange && onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#54656F] hover:text-[#111B21] cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* WhatsApp Filter Chips: All | Unread | Replied */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            { key: "ALL", label: "All" },
            { key: "NEW", label: counts.unread > 0 ? `Unread ${counts.unread}` : "Unread" },
            { key: "REPLIED", label: "Replied" },
          ].map((chip) => {
            const active = filterTab === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => onFilterTabChange && onFilterTabChange(chip.key)}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "bg-[#D9FDD3] text-[#0A5A2F]"
                    : "bg-[#F0F2F5] text-[#54656F] hover:bg-[#E9EDEF]"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Rows */}
      {enquiries.length === 0 ? (
        <div className="p-8 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
          <div className="w-11 h-11 rounded-full bg-[#E6F4DE] text-[#11472C] flex items-center justify-center mx-auto">
            <Mail className="w-5 h-5" />
          </div>
          <div className="text-sm font-bold text-[#111B21]">
            No chats found
          </div>
          <p className="text-xs text-[#54656F] leading-relaxed max-w-xs mx-auto">
            When buyers enquire about your products, their chats will appear here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#F0F2F5] overflow-y-auto max-h-[540px] flex-1">
          {enquiries.map((item) => {
            const isSelected = item.id === selectedId;
            const isNew = item.status === "New";
            const initial = String(item.buyerName || "B").trim().charAt(0).toUpperCase();
            const lastMsg =
              Array.isArray(item.messages) && item.messages.length > 0
                ? item.messages[item.messages.length - 1]?.message
                : item.message;

            return (
              <div
                key={item.id}
                onClick={() => onSelectEnquiry(item.id)}
                className={`px-4 py-3 cursor-pointer transition-colors flex items-center gap-3 ${
                  isSelected ? "bg-[#F0F2F5]" : "hover:bg-[#F5F6F6]"
                }`}
              >
                {/* Avatar */}
                <div className="relative shrink-0">
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold ${
                      isSelected
                        ? "bg-[#11472C] text-[#D4F54A]"
                        : "bg-[#E6F4DE] text-[#11472C]"
                    }`}
                  >
                    {initial}
                  </span>
                  {Boolean(item.buyerOnline) && (
                    <span
                      className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#25D366] ring-2 ring-white"
                      title="Online"
                    />
                  )}
                </div>

                {/* Buyer Name + Product + Last Message */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-[14.5px] text-[#111B21] truncate">
                      {formatTitleCase(item.buyerName)}
                    </div>
                    <span
                      className={`text-[11px] shrink-0 font-medium ${
                        isNew ? "text-[#111B21] font-bold" : "text-[#667781]"
                      }`}
                    >
                      {item.timeAgo}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <div className="flex items-center gap-1 min-w-0 flex-1 text-xs text-[#667781]">
                      {!isNew && (
                        <CheckCheck className="w-3.5 h-3.5 text-[#53BDEB] shrink-0" />
                      )}
                      <span className="truncate">
                        {formatSentenceCase(lastMsg)}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E7FCEB] text-[#0A5A2F] text-[10.5px] font-semibold shrink-0 max-w-[115px] truncate">
                      <Package className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{formatTitleCase(item.productName)}</span>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
