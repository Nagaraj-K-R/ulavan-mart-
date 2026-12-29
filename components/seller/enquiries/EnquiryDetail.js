"use client";

import React, { useState, useEffect } from "react";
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
  Smile,
  Pencil,
  Trash2,
} from "lucide-react";
import { formatTitleCase, formatSentenceCase } from "@/utils/textFormat";

const REACTION_CHOICES = ["👍", "❤️", "😂", "😮", "🙏", "✅"];

function getMsgDateKey(rawDt) {
  if (!rawDt) return "unknown";
  const d = new Date(rawDt);
  if (Number.isNaN(d.getTime())) return "unknown";
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}

function fmtDateDivider(rawDt, fallbackStr) {
  if (!rawDt) return fallbackStr || "Recent";
  const d = new Date(rawDt);
  if (Number.isNaN(d.getTime())) return fallbackStr || "Recent";
  const dateLabel = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const now = new Date();
  const todayKey = getMsgDateKey(now);
  const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const msgKey = getMsgDateKey(d);
  if (msgKey === todayKey) return `Today · ${dateLabel}`;
  if (msgKey === getMsgDateKey(yest)) return `Yesterday · ${dateLabel}`;
  return dateLabel;
}

export default function EnquiryDetail({
  enquiry,
  buyerEnquiries = [],
  currentUserId = "",
  onSelectEnquiry,
  onMobileBack,
  replyText,
  onReplyChange,
  feedbackNotice,
  onSendResponse,
  onEditMessage,
  onDeleteMessage,
  onReactMessage,
  onInteractionChange,
  onToggleReviewAccess,
  isUpdatingReviewAccess = false,
}) {
  const [showMobileProduct, setShowMobileProduct] = useState(false);
  const [reactPickerMsgId, setReactPickerMsgId] = useState("");
  const [editingMsgId, setEditingMsgId] = useState("");
  const [editDraft, setEditDraft] = useState("");
  const [deleteConfirmMsgId, setDeleteConfirmMsgId] = useState("");
  const [isMutating, setIsMutating] = useState(false);

  useEffect(() => {
    const busy = Boolean(reactPickerMsgId || editingMsgId || deleteConfirmMsgId);
    onInteractionChange?.(busy);
  }, [reactPickerMsgId, editingMsgId, deleteConfirmMsgId, onInteractionChange]);

  const handleSaveEdit = async (msgId) => {
    const clean = String(editDraft || "").trim();
    if (!clean || !onEditMessage || !enquiry) return;
    setIsMutating(true);
    try {
      const ok = await onEditMessage(enquiry.id, msgId, clean);
      if (ok !== false) {
        setEditingMsgId("");
        setEditDraft("");
      }
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmDelete = async (msgId) => {
    if (!onDeleteMessage || !enquiry) return;
    setIsMutating(true);
    try {
      await onDeleteMessage(enquiry.id, msgId);
      setDeleteConfirmMsgId("");
    } finally {
      setIsMutating(false);
    }
  };

  const handlePickReaction = async (msgId, emoji) => {
    setReactPickerMsgId("");
    if (!onReactMessage || !enquiry) return;
    await onReactMessage(enquiry.id, msgId, emoji);
  };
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
            <div className="relative shrink-0">
              <span className="w-9 h-9 rounded-full bg-[#11472C] text-[#D4F54A] font-bold text-xs flex items-center justify-center shrink-0">
                {buyerInitial}
              </span>
              {Boolean(enquiry.buyerOnline) && (
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#25D366] ring-2 ring-[#F0F2F5]"
                  title="Online"
                />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-[#111B21] truncate">
                  {formatTitleCase(enquiry.buyerName)}
                </h2>
                <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold bg-white text-[#11472C] border border-[#D6E8CA] uppercase shrink-0">
                  {enquiry.buyerType}
                </span>
                {Boolean(enquiry.buyerOnline) ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-[#E7FCEB] text-[#15803D] shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#25D366]" />
                    Online
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-[#667781] shrink-0">
                    Offline
                  </span>
                )}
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
          onClick={() => {
            if (reactPickerMsgId || deleteConfirmMsgId) {
              setReactPickerMsgId("");
              setDeleteConfirmMsgId("");
            }
          }}
          className="flex-1 p-3.5 sm:p-4 space-y-2 overflow-y-auto flex flex-col min-h-[260px]"
          style={{
            backgroundColor: "#EFEAE2",
            backgroundImage:
              "radial-gradient(rgba(17, 71, 44, 0.06) 1px, transparent 1px), radial-gradient(rgba(17, 71, 44, 0.04) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            backgroundPosition: "0 0, 12px 12px",
          }}
        >
          {Array.isArray(enquiry.messages) && enquiry.messages.length > 0 ? (
            <div className="space-y-1.5 flex flex-col">
              {enquiry.messages.map((m, idx) => {
                const dateKey = getMsgDateKey(m.createdAt);
                const prevKey = idx > 0 ? getMsgDateKey(enquiry.messages[idx - 1].createdAt) : "";
                const showDate = idx === 0 || dateKey !== prevKey;
                const isSellerMsg = String(m.senderRole || "").toUpperCase() === "SELLER";
                const isDeleted = Boolean(m.isDeleted);
                const isEditing = Boolean(editingMsgId && editingMsgId === m.id);
                const isConfirmDel = Boolean(deleteConfirmMsgId && deleteConfirmMsgId === m.id);
                const isReactOpen = Boolean(reactPickerMsgId && reactPickerMsgId === m.id);
                const canMutate = Boolean(isSellerMsg && !isDeleted && m.id);
                const timeStr = m.createdAt
                  ? new Date(m.createdAt).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "";
                const reactionCounts = {};
                const myReactions = {};
                if (!isDeleted && m.reactions && typeof m.reactions === "object" && !Array.isArray(m.reactions)) {
                  Object.entries(m.reactions).forEach(([uid, em]) => {
                    if (!em) return;
                    reactionCounts[em] = (reactionCounts[em] || 0) + 1;
                    if (currentUserId && String(uid) === String(currentUserId)) {
                      myReactions[em] = true;
                    }
                  });
                }
                const reactionEntries = Object.entries(reactionCounts);

                const actionBar =
                  !isDeleted && m.id && !isEditing ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={`relative flex items-center gap-0.5 shrink-0 transition-opacity ${
                        isReactOpen || isConfirmDel
                          ? "opacity-100"
                          : "opacity-100 sm:opacity-20 sm:group-hover:opacity-100"
                      }`}
                    >
                      {isConfirmDel ? (
                        <span className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-full px-2 py-0.5 text-[10px] font-bold text-red-700 whitespace-nowrap">
                          <span>Delete?</span>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => handleConfirmDelete(m.id)}
                            className="px-1.5 py-0.5 rounded-full bg-red-600 text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmMsgId("")}
                            className="px-1.5 py-0.5 rounded-full bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 cursor-pointer"
                          >
                            No
                          </button>
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            title="React"
                            aria-label="React to message"
                            onClick={() => {
                              setDeleteConfirmMsgId("");
                              setReactPickerMsgId((prev) => (prev === m.id ? "" : m.id));
                            }}
                            className="w-6 h-6 rounded-full bg-white/95 border border-[#DDE7CE] text-[#3E5A48] hover:bg-[#ECF8E5] hover:text-[#11472C] flex items-center justify-center shadow-2xs cursor-pointer"
                          >
                            <Smile className="w-3.5 h-3.5" />
                          </button>
                          {canMutate && (
                            <>
                              <button
                                type="button"
                                title="Edit message"
                                aria-label="Edit message"
                                onClick={() => {
                                  setReactPickerMsgId("");
                                  setDeleteConfirmMsgId("");
                                  setEditingMsgId(m.id);
                                  setEditDraft(String(m.message || ""));
                                }}
                                className="w-6 h-6 rounded-full bg-white/95 border border-[#DDE7CE] text-[#3E5A48] hover:bg-[#ECF8E5] hover:text-[#11472C] flex items-center justify-center shadow-2xs cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                title="Delete message"
                                aria-label="Delete message"
                                onClick={() => {
                                  setReactPickerMsgId("");
                                  setEditingMsgId("");
                                  setDeleteConfirmMsgId((prev) => (prev === m.id ? "" : m.id));
                                }}
                                className="w-6 h-6 rounded-full bg-white/95 border border-[#DDE7CE] text-[#3E5A48] hover:bg-red-50 hover:text-red-600 hover:border-red-200 flex items-center justify-center shadow-2xs cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </>
                      )}

                      {isReactOpen && (
                        <div
                          className={`absolute bottom-full mb-1.5 z-30 flex items-center gap-0.5 bg-white border border-[#D8E7CF] rounded-full px-1.5 py-1 shadow-lg ${
                            isSellerMsg ? "right-0" : "left-0"
                          }`}
                        >
                          {REACTION_CHOICES.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => handlePickReaction(m.id, em)}
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-[15px] leading-none transition-transform hover:scale-115 cursor-pointer ${
                                myReactions[em] ? "bg-[#DCF2CB]" : "hover:bg-[#F1FAEB]"
                              }`}
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null;

                return (
                  <React.Fragment key={m.id}>
                    {showDate && (
                      <div className="self-center px-2.5 py-0.5 rounded-lg bg-white/95 text-[10.5px] font-medium text-[#54656F] shadow-2xs my-1">
                        {fmtDateDivider(m.createdAt, enquiry.receivedDate)}
                      </div>
                    )}
                    <div
                      className={`group max-w-[90%] sm:max-w-[82%] flex flex-col ${
                        isSellerMsg ? "self-end items-end" : "self-start items-start"
                      }`}
                    >
                      <div
                        className={`flex items-center gap-1.5 max-w-full ${
                          isSellerMsg ? "justify-end" : "justify-start"
                        }`}
                      >
                        {isSellerMsg && actionBar}
                        <div
                          className={`px-3 py-1.5 text-[12.5px] leading-relaxed shadow-2xs min-w-[90px] ${
                            isDeleted
                              ? "bg-[#F1F3F2] text-[#667781] rounded-xl italic"
                              : isSellerMsg
                              ? "bg-[#D9FDD3] text-[#111B21] rounded-xl rounded-tr-none"
                              : "bg-white text-[#111B21] rounded-xl rounded-tl-none"
                          }`}
                        >
                          {!isSellerMsg && !isDeleted && (
                            <div className="text-[10.5px] font-semibold text-[#1FA855] mb-0.5">
                              {formatTitleCase(enquiry.buyerName)}
                            </div>
                          )}

                          {isDeleted ? (
                            <div className="whitespace-pre-line">
                              🚫 This message was deleted
                            </div>
                          ) : isEditing ? (
                            <div className="space-y-1.5 min-w-[200px]" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="text"
                                autoFocus
                                value={editDraft}
                                onChange={(e) => setEditDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleSaveEdit(m.id);
                                  } else if (e.key === "Escape") {
                                    setEditingMsgId("");
                                    setEditDraft("");
                                  }
                                }}
                                className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#2D8A3E] rounded-lg focus:outline-none text-[#111B21]"
                              />
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMsgId("");
                                    setEditDraft("");
                                  }}
                                  className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={isMutating || !editDraft.trim()}
                                  onClick={() => handleSaveEdit(m.id)}
                                  className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#11472C] text-white hover:bg-[#0B311E] cursor-pointer disabled:opacity-50"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="whitespace-pre-line">{m.message}</div>
                          )}

                          <div className="flex items-center justify-end gap-1 mt-0.5 text-[9.5px] text-[#667781]">
                            {!isDeleted && m.editedAt && <span className="italic mr-0.5">Edited</span>}
                            <span>{timeStr}</span>
                            {isSellerMsg && !isDeleted && <CheckCheck className="w-3.5 h-3.5 text-[#53BDEB]" />}
                          </div>
                        </div>
                        {!isSellerMsg && actionBar}
                      </div>

                      {reactionEntries.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {reactionEntries.map(([em, cnt]) => {
                            const isMine = Boolean(myReactions[em]);
                            return (
                              <button
                                key={em}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handlePickReaction(m.id, em);
                                }}
                                title="Toggle reaction"
                                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[10.5px] shadow-2xs cursor-pointer transition-colors ${
                                  isMine
                                    ? "bg-[#E7F7DB] border-[#7AC42B]"
                                    : "bg-white border-[#D8E7CF] hover:bg-[#F4FAF0]"
                                }`}
                              >
                                <span>{em}</span>
                                <span className="font-semibold text-[#174B35]">{cnt}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          ) : (
            <>
              <div className="self-center px-2.5 py-0.5 rounded-lg bg-white/95 text-[10.5px] font-medium text-[#54656F] shadow-2xs mb-1">
                {enquiry.receivedDate}
              </div>
              <div className="bg-white rounded-xl rounded-tl-none px-3 py-2 text-[12.5px] text-[#111B21] leading-relaxed self-start max-w-[85%] shadow-2xs">
                <div className="text-[10.5px] font-semibold text-[#1FA855] mb-0.5">
                  {formatTitleCase(enquiry.buyerName)}
                </div>
                <div>{formatSentenceCase(enquiry.message)}</div>
                <div className="text-right text-[9.5px] text-[#667781] mt-0.5">
                  {enquiry.timeAgo}
                </div>
              </div>
            </>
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

      </div>
    </div>
  );
}
