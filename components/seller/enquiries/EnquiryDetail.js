"use client";

import React from "react";
import StatusBadge from "../ui/StatusBadge";

export default function EnquiryDetail({
  enquiry,
  replyText,
  onReplyChange,
  feedbackNotice,
  onSaveDraft,
  onSendResponse,
  onToggleReviewAccess,
  isUpdatingReviewAccess = false,
}) {
  if (!enquiry) return null;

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

      {/* Product Delivery & Review Access Control */}
      <div className="bg-[#F6FBEF] border border-[#C5E37A] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-[#0B3C26]">
              Product Delivery &amp; Review Access
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                enquiry.reviewAccessGranted
                  ? "bg-[#EAF5EC] text-[#1D7446] border-[#BEE3C8]"
                  : "bg-[#FFF6E7] text-[#B06D16] border-[#FDE0B4]"
              }`}
            >
              {enquiry.reviewAccessGranted
                ? "✓ Delivered · Review Unlocked"
                : "Pending Delivery · Review Locked"}
            </span>
          </div>
          <p className="text-[11px] text-[#4E6D45]">
            {enquiry.reviewAccessGranted
              ? "Buyer has access to rate, write a review, and upload product photos."
              : "Grant access once the buyer receives this product so they can write a review & upload images."}
          </p>
        </div>
        {typeof onToggleReviewAccess === "function" && (
          <div className="shrink-0 flex items-center gap-2">
            {enquiry.reviewAccessGranted ? (
              <button
                type="button"
                disabled={isUpdatingReviewAccess}
                onClick={() => onToggleReviewAccess(false)}
                className="px-3 py-1.5 bg-white hover:bg-[#FDECEC] text-[#C53030] border border-[#FAC7C7] text-[11px] font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                {isUpdatingReviewAccess ? "Updating..." : "Pause Access"}
              </button>
            ) : (
              <button
                type="button"
                disabled={isUpdatingReviewAccess}
                onClick={() => onToggleReviewAccess(true)}
                className="px-3.5 py-2 bg-[#14532D] hover:bg-[#0B3C26] text-white text-xs font-bold rounded-xl transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
              >
                {isUpdatingReviewAccess ? "Granting..." : "Mark Delivered & Allow Review"}
              </button>
            )}
          </div>
        )}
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
          </div>
        )}

        <div className="flex flex-col xs:flex-row items-stretch xs:items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onSaveDraft}
            className="px-4 py-2 bg-white hover:bg-[#F5F7EC] text-[#0B3C26] border border-[#DDE7CE] text-xs font-semibold rounded-xl transition-colors text-center cursor-pointer"
          >
            Save reply draft
          </button>
          <button
            type="button"
            onClick={onSendResponse}
            className="px-4 py-2 bg-[#C5F340] hover:bg-[#d3fc59] text-[#0B3C26] text-xs font-extrabold rounded-xl transition-colors shadow-2xs text-center cursor-pointer"
          >
            Send response
          </button>
        </div>
      </div>
    </div>
  );
}
