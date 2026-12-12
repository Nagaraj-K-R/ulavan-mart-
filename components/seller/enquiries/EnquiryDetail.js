"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  MapPin,
  Phone,
  Mail,
  Send,
  Package,
  CheckCheck,
  ShieldCheck,
  Image as ImageIcon,
  Scale,
  Calendar,
} from "lucide-react";
import { formatTitleCase, formatSentenceCase } from "@/utils/textFormat";

export default function EnquiryDetail({
  enquiry,
  buyerEnquiries = [],
  onSelectEnquiry,
  onMobileBack,
  replyText,
  onReplyChange,
  feedbackNotice,
  onSendResponse,
  onToggleReviewAccess,
  isUpdatingReviewAccess = false,
}) {
  const [showMobileProduct, setShowMobileProduct] = useState(false);
  if (!enquiry) {
    return (
      <div className="p-10 text-center text-xs text-[#54656F] flex-1 flex flex-col items-center justify-center bg-[#EFEAE2]/60 gap-2">
        <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-xs text-[#11472C]">
          <Mail className="w-5 h-5" />
        </div>
        <div className="text-sm font-semibold text-[#111B21]">
          Select a buyer chat
        </div>
        <p className="text-xs text-[#54656F]">
          Click any buyer name on the left to view their product enquiry and reply.
        </p>
      </div>
    );
  }

  const buyerInitial = String(enquiry.buyerName || "B").trim().charAt(0).toUpperCase();
  const productTabs =
    Array.isArray(buyerEnquiries) && buyerEnquiries.length > 0
      ? buyerEnquiries
      : [enquiry];

  return (
    <div className="bg-white border border-[#DDE7CE] rounded-2xl p-4 sm:p-6 shadow-xs space-y-5 min-w-0">
      {/* Detail Header */}
      <div className="flex flex-col xs:flex-row xs:items-start justify-between gap-2.5 pb-3 border-b border-[#E7EEDB]">
        <div>
          <h2 className="text-base font-bold text-[#0B3C26]">
            {enquiry.buyerName}
          </h2>
          <p className="text-xs text-[#4E6D45] mt-0.5">
            Buyer type: {enquiry.buyerType} · Thread ID: {enquiry.id}
          </p>
        </div>
        <div className="shrink-0">
          <StatusBadge status={enquiry.status} />
        </div>
      </div>

      {/* Information Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div>
          <span className="text-[#54754B] block text-[11px]">Product</span>
          <span className="font-bold text-[#0B3C26] mt-0.5 block">
            {enquiry.productName}
          </span>
        </div>
        <div>
          <span className="text-[#54754B] block text-[11px]">Enquiry type</span>
          <span className="font-bold text-[#0B3C26] mt-0.5 block">
            {enquiry.enquiryType}
          </span>
        </div>
        <div>
          <span className="text-[#54754B] block text-[11px]">Received</span>
          <span className="font-bold text-[#0B3C26] mt-0.5 block">
            {enquiry.receivedDate}
          </span>
        </div>
      </div>

      {/* Buyer Conversation Thread */}
      <div>
        <label className="block text-xs font-semibold text-[#3C5840] mb-1.5">
          Enquiry conversation
        </label>
        {Array.isArray(enquiry.messages) && enquiry.messages.length > 0 ? (
          <div className="space-y-2 max-h-64 overflow-y-auto bg-[#F5F7EC] border border-[#DDE7CE] rounded-xl p-3.5">
            {enquiry.messages.map((m) => {
              const isSellerMsg = String(m.senderRole || "").toUpperCase() === "SELLER";
              const timeStr = m.createdAt
                ? new Date(m.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })
                : "";
              return (
                <div
                  key={m.id}
                  className={`p-2.5 rounded-xl text-xs leading-relaxed ${
                    isSellerMsg
                      ? "bg-[#ECF9C4] border border-[#C5E37A] text-[#0B3C26] ml-6"
                      : "bg-white border border-[#DDE7CE] text-[#0B3C26] mr-6"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#4E6D45] mb-1">
                    <span>{isSellerMsg ? "You (Seller)" : enquiry.buyerName}</span>
                    <span>{timeStr}</span>
                  </div>
                  <div>{m.message}</div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-[#F5F7EC] border border-[#DDE7CE] rounded-xl p-3.5 text-xs text-[#0B3C26] leading-relaxed">
            {enquiry.message}
          </div>
        )}
      </div>

      {/* Quantity & Intended Use */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <span className="text-[#54754B] block text-[11px]">
            Quantity required (if given)
          </span>
          <span className="font-bold text-[#0B3C26] mt-0.5 block">
            {enquiry.quantityRequired || "—"}
          </span>
        </div>
        <div>
          <span className="text-[#54754B] block text-[11px]">
            Delivery location (if given)
          </span>
          <span className="font-bold text-[#0B3C26] mt-0.5 block">
            {enquiry.intendedUse || "—"}
          </span>
        </div>
      </div>

      {/* Buyer Contact Details Box */}
      <div>
        <span className="block text-xs font-semibold text-[#3C5840] mb-1.5">
          Buyer details
        </span>
        <div className="bg-[#F2FAE0] border border-[#C5E37A] rounded-xl p-3 text-xs text-[#0B3C26] leading-relaxed space-y-0.5">
          <div>
            <strong>Location:</strong> {enquiry.buyerLocation || "India"}
          </div>
          {enquiry.buyerMobile && (
            <div>
              <strong>Mobile:</strong> {enquiry.buyerMobile}
            </div>
          )}
          {enquiry.buyerEmail && (
            <div>
              <strong>Email:</strong> {enquiry.buyerEmail}
            </div>
          )}
        </div>
      </div>

      {/* Response Section */}
      <div className="space-y-3 pt-2">
        <label className="block text-xs font-semibold text-[#3C5840]">
          Your response
        </label>
        <textarea
          rows={4}
          placeholder="Write your reply to the Buyer (Press Enter to send, Shift+Enter for new line)"
          value={replyText}
          onChange={(e) => onReplyChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSendResponse();
            }
          }}
          className="w-full p-3 bg-white border border-[#D2DFC0] rounded-xl text-xs text-[#0B3C26] placeholder:text-[#7A877E] focus:outline-none focus:border-[#2D8A3E] leading-relaxed"
        />

        {feedbackNotice && (
          <div className="text-xs text-[#0B3C26] font-semibold bg-[#ECF9C4] px-3 py-1.5 rounded-lg">
            {feedbackNotice}
    <div className="grid grid-cols-1 lg:grid-cols-9 divide-y lg:divide-y-0 lg:divide-x divide-[#E2EBE0] h-full min-w-0 overflow-hidden">
      {/* Column 2 (Center): Compact WhatsApp Chat */}
      <div className="lg:col-span-6 flex flex-col justify-between min-w-0 h-full overflow-hidden bg-[#EFEAE2]">
        {/* Top WhatsApp Buyer Header */}
        <div className="bg-[#F0F2F5] px-3 sm:px-4 py-2.5 border-b border-[#E2E5E9] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            {onMobileBack && (
              <button
                type="button"
                onClick={onMobileBack}
                aria-label="Back to chats"
                className="lg:hidden w-8 h-8 rounded-full hover:bg-black/5 flex items-center justify-center text-[#11472C] shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <span className="w-9 h-9 rounded-full bg-[#11472C] text-[#D4F54A] font-bold text-xs flex items-center justify-center shrink-0">
              {buyerInitial}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-[#111B21] truncate">
                  {formatTitleCase(enquiry.buyerName)}
                </h2>
                <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold bg-white text-[#11472C] border border-[#D6E8CA] uppercase shrink-0">
                  {enquiry.buyerType}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 text-[10.5px] text-[#54656F]">
                <span className="inline-flex items-center gap-1 truncate">
                  <MapPin className="w-3 h-3 text-[#1FA855] shrink-0" />
                  {formatTitleCase(enquiry.buyerLocation || "India")}
                </span>
                {enquiry.buyerMobile && (
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <Phone className="w-3 h-3 text-[#1FA855]" />
                    {enquiry.buyerMobile}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMobileProduct((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E7FCEB] text-[#0A5A2F] text-[11px] font-semibold shrink-0 cursor-pointer"
          >
            <Package className="w-3 h-3" />
            <span className="truncate max-w-[85px]">
              {formatTitleCase(enquiry.productName)}
            </span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${showMobileProduct ? "rotate-180" : ""}`}
            />
          </button>

          <span className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E7FCEB] text-[#0A5A2F] text-[11px] font-semibold shrink-0">
            <Package className="w-3 h-3" />
            <span className="truncate max-w-[110px]">
              {formatTitleCase(enquiry.productName)}
            </span>
          </span>
        </div>

        {/* Mobile-only Compact Product Strip + Expandable Delivery & Review */}
        <div className="lg:hidden bg-white border-b border-[#E2E5E9] px-3 py-2 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-[#F8FCF5] border border-[#E2EBE0] overflow-hidden shrink-0 flex items-center justify-center">
                {enquiry.productImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={enquiry.productImage}
                    alt={enquiry.productName}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <ImageIcon className="w-4 h-4 text-[#586B5E] opacity-50" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#0B3C26] truncate">
                  {formatTitleCase(enquiry.productName)}
                </div>
                <div className="text-[10.5px] text-[#54656F] truncate">
                  Qty: <strong className="text-[#0B3C26]">{enquiry.quantityRequired || "—"}</strong>
                  {enquiry.intendedUse && enquiry.intendedUse !== "—"
                    ? ` · ${enquiry.intendedUse.replace(/^Delivery:\s*/i, "")}`
                    : ""}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={isUpdatingReviewAccess}
              onClick={() =>
                onToggleReviewAccess && onToggleReviewAccess(!enquiry.reviewAccessGranted)
              }
              className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border shrink-0 cursor-pointer ${
                enquiry.reviewAccessGranted
                  ? "bg-[#D9FDD3] border-[#A7E6A0] text-[#0A5A2F]"
                  : "bg-[#11472C] border-[#11472C] text-white"
              }`}
            >
              {enquiry.reviewAccessGranted ? "✓ Delivered" : "Mark Delivered"}
            </button>
          </div>

          {showMobileProduct && productTabs.length > 1 && (
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#F0F2F5]">
              {productTabs.map((tab) => {
                const isActive = tab.id === enquiry.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectEnquiry && onSelectEnquiry(tab.id)}
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border cursor-pointer ${
                      isActive
                        ? "bg-[#11472C] border-[#11472C] text-white"
                        : "bg-[#F0F2F5] border-transparent text-[#111B21]"
                    }`}
                  >
                    {formatTitleCase(tab.productName)}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* WhatsApp Wallpaper & Chat Messages */}
        <div
          className="flex-1 p-3.5 sm:p-4 space-y-2 overflow-y-auto flex flex-col min-h-[260px]"
          style={{
            backgroundColor: "#EFEAE2",
            backgroundImage:
              "radial-gradient(rgba(17, 71, 44, 0.06) 1px, transparent 1px), radial-gradient(rgba(17, 71, 44, 0.04) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            backgroundPosition: "0 0, 12px 12px",
          }}
        >
          <div className="self-center px-2.5 py-0.5 rounded-lg bg-white/95 text-[10.5px] font-medium text-[#54656F] shadow-2xs mb-1">
            {enquiry.receivedDate}
          </div>

          {Array.isArray(enquiry.messages) && enquiry.messages.length > 0 ? (
            <div className="space-y-1.5 flex flex-col">
              {enquiry.messages.map((m) => {
                const isSellerMsg = String(m.senderRole || "").toUpperCase() === "SELLER";
                const timeStr = m.createdAt
                  ? new Date(m.createdAt).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "";
                return (
                  <div
                    key={m.id}
                    className={`max-w-[85%] sm:max-w-[78%] px-3 py-1.5 text-[12.5px] leading-relaxed shadow-2xs ${
                      isSellerMsg
                        ? "self-end bg-[#D9FDD3] text-[#111B21] rounded-xl rounded-tr-none"
                        : "self-start bg-white text-[#111B21] rounded-xl rounded-tl-none"
                    }`}
                  >
                    {!isSellerMsg && (
                      <div className="text-[10.5px] font-semibold text-[#1FA855] mb-0.5">
                        {formatTitleCase(enquiry.buyerName)}
                      </div>
                    )}
                    <div className="whitespace-pre-line">{m.message}</div>
                    <div className="flex items-center justify-end gap-1 mt-0.5 text-[9.5px] text-[#667781]">
                      <span>{timeStr}</span>
                      {isSellerMsg && <CheckCheck className="w-3.5 h-3.5 text-[#53BDEB]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-xl rounded-tl-none px-3 py-2 text-[12.5px] text-[#111B21] leading-relaxed self-start max-w-[85%] shadow-2xs">
              <div className="text-[10.5px] font-semibold text-[#1FA855] mb-0.5">
                {formatTitleCase(enquiry.buyerName)}
              </div>
              <div>{formatSentenceCase(enquiry.message)}</div>
              <div className="text-right text-[9.5px] text-[#667781] mt-0.5">
                {enquiry.timeAgo}
              </div>
            </div>
          )}
        </div>

        {/* Bottom WhatsApp Composer */}
        <div className="px-3 py-2.5 bg-[#F0F2F5] border-t border-[#E2E5E9] space-y-1.5 shrink-0">
          {feedbackNotice && (
            <div className="text-[11px] text-[#0A5A2F] font-semibold bg-[#D9FDD3] border border-[#A7E6A0] px-3 py-1 rounded-lg">
              {feedbackNotice}
            </div>
          )}

          <div className="flex items-center gap-2">
            <div className="flex-1 bg-white rounded-full px-3.5 py-1.5 shadow-2xs flex items-center">
              <input
                type="text"
                placeholder={`Reply about ${formatTitleCase(enquiry.productName)}...`}
                value={replyText}
                onChange={(e) => onReplyChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    onSendResponse();
                  }
                }}
                className="w-full bg-transparent text-xs text-[#111B21] placeholder:text-[#667781] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={onSendResponse}
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-[#1FA855] hover:bg-[#168A44] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-xs"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Column 3 (Right): Desktop Product Card + Delivery & Review */}
      <div className="hidden lg:flex lg:col-span-3 bg-[#FAFDF8] p-4 flex-col justify-between gap-3 min-w-0 h-full">
        <div className="space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#11472C]">
            Enquired Product
          </div>

          {/* Compact Product Card: Small Fitted Image Left + Details Right */}
          <div className="bg-white border border-[#D6E8CA] rounded-2xl p-3 shadow-2xs space-y-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-16 h-16 rounded-xl bg-[#F8FCF5] border border-[#E2EBE0] overflow-hidden shrink-0 flex items-center justify-center">
                {enquiry.productImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={enquiry.productImage}
                    alt={enquiry.productName}
                    style={{ imageOrientation: "from-image" }}
                    className="w-full h-full object-cover object-[center_30%]"
                  />
                ) : (
                  <ImageIcon className="w-6 h-6 text-[#586B5E] opacity-50" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[#0B3C26] leading-snug line-clamp-2">
                  {formatTitleCase(enquiry.productName)}
                </div>
                <div className="text-[11px] font-medium text-[#54656F] truncate mt-0.5">
                  {formatTitleCase(enquiry.enquiryType)}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2.5 border-t border-[#EEF5EA] text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#586B5E] inline-flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-[#1FA855]" />
                  Qty Needed
                </span>
                <span className="font-bold text-[#0B3C26]">
                  {enquiry.quantityRequired || "—"}
                </span>
              </div>

              {enquiry.intendedUse && enquiry.intendedUse !== "—" && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#586B5E] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#1FA855]" />
                    Delivery
                  </span>
                  <span className="font-semibold text-[#0B3C26] text-right truncate max-w-[130px]">
                    {enquiry.intendedUse.replace(/^Delivery:\s*/i, "")}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#586B5E] inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#1FA855]" />
                  Received
                </span>
                <span className="font-semibold text-[#0B3C26]">{enquiry.receivedDate}</span>
              </div>
            </div>
          </div>

          {/* Buyer Contact Card */}
          <div className="bg-white border border-[#E2EBE0] rounded-2xl p-3 space-y-1.5 text-[11.5px]">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#54656F]">
              Buyer Contact
            </div>
            <div className="font-semibold text-[#0B3C26] truncate">
              {formatTitleCase(enquiry.buyerName)} · {formatTitleCase(enquiry.buyerLocation || "India")}
            </div>
            {enquiry.buyerMobile && (
              <div className="text-[#54656F] truncate">{enquiry.buyerMobile}</div>
            )}
            {enquiry.buyerEmail && (
              <div className="text-[#54656F] truncate">{enquiry.buyerEmail}</div>
            )}
          </div>

          {/* Switcher if Buyer Enquired About Multiple Products */}
          {productTabs.length > 1 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[#54656F]">
                Other Products from {formatTitleCase(enquiry.buyerName)}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {productTabs.map((tab) => {
                  const isActive = tab.id === enquiry.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onSelectEnquiry && onSelectEnquiry(tab.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer border ${
                        isActive
                          ? "bg-[#11472C] border-[#11472C] text-white"
                          : "bg-white border-[#D6E8CA] text-[#11472C] hover:bg-[#E7FCEB]"
                      }`}
                    >
                      {formatTitleCase(tab.productName)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Delivery & Review Access */}
        <div className="pt-3 border-t border-[#E2EBE0] space-y-2 shrink-0">
          <div className="text-xs font-bold text-[#0B3C26] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1FA855]" />
            <span>Delivery &amp; Review</span>
          </div>
          <button
            type="button"
            disabled={isUpdatingReviewAccess}
            onClick={() =>
              onToggleReviewAccess && onToggleReviewAccess(!enquiry.reviewAccessGranted)
            }
            className={`w-full px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
              enquiry.reviewAccessGranted
                ? "border-[#A7E6A0] bg-[#D9FDD3] hover:bg-[#C6F6C0] text-[#0A5A2F]"
                : "border-[#11472C] bg-[#11472C] hover:bg-[#0B311E] text-white"
            }`}
          >
            {isUpdatingReviewAccess
              ? "Updating..."
              : enquiry.reviewAccessGranted
                ? "✓ Delivered · Review Unlocked"
                : "Mark Delivered & Allow Review"}
          </button>
        </div>
      </div>
    </div>
  );
}
