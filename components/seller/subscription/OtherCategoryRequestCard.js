"use client";

import React, { useState } from "react";
import { Sparkles, ArrowLeft, ArrowRight, CheckCircle2, Clock, AlertCircle, LockOpen, Loader2 } from "lucide-react";

const STAGE_UI = {
  PENDING_ADMIN_CATEGORY_SETUP: {
    label: "Waiting for Admin Setup",
    cls: "bg-amber-50 border-amber-200 text-amber-800",
    hint: "Admin will create your category and define required documents & details.",
  },
  AWAITING_SELLER_DETAILS: {
    label: "Docs & Details Required",
    cls: "bg-blue-50 border-blue-200 text-blue-800",
    hint: "Admin configured your category! Upload required docs & submit for final approval.",
  },
  AWAITING_FINAL_ADMIN_APPROVAL: {
    label: "Awaiting Admin Approval",
    cls: "bg-purple-50 border-purple-200 text-purple-800",
    hint: "Submitted to Admin. Payment will unlock once Admin approves.",
  },
  APPROVED_FOR_PAYMENT: {
    label: "Approved — Pay to Unlock",
    cls: "bg-emerald-50 border-emerald-300 text-[#0B3C26]",
    hint: "Admin approved your request! Pay to activate this category.",
  },
  PAID: {
    label: "Unlocked & Active",
    cls: "bg-[#ECF9C4] border-[#C5E37A] text-[#0B3C26]",
    hint: "Category unlocked and ready for listing products.",
  },
  REJECTED: {
    label: "Needs Revision / Rejected",
    cls: "bg-red-50 border-red-200 text-red-700",
    hint: "Check Admin note below and revise or submit a new request.",
  },
};

export function SellerUnlockRequestsStrip({ requests = [], onOpenCategory }) {
  if (!Array.isArray(requests) || requests.length === 0) return null;

  return (
    <div className="bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4" />
        </span>
        <h2 className="text-sm sm:text-[15px] font-extrabold text-[#0B3C26]">
          Your Category Requests ({requests.length})
        </h2>
      </div>

      <div className="space-y-2.5">
        {requests.map((req) => {
          const ctx = req.businessContext || {};
          const stage = String(ctx.stage || "PENDING_ADMIN_CATEGORY_SETUP").toUpperCase();
          const meta = STAGE_UI[stage] || STAGE_UI.PENDING_ADMIN_CATEGORY_SETUP;
          const displayName = req.resolvedCategoryName || req.requestedName;
          const canOpenUnlock =
            Boolean(req.resolvedCategoryName || ctx.targetCategoryName) &&
            ["AWAITING_SELLER_DETAILS", "AWAITING_FINAL_ADMIN_APPROVAL", "APPROVED_FOR_PAYMENT", "REJECTED"].includes(stage);

          return (
            <div
              key={req.id}
              className="p-3.5 rounded-xl border border-[#DDE7CE] bg-[#FAFDF8] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-extrabold text-sm text-[#0B3C26] truncate">
                    {displayName}
                  </span>
                  {ctx.isOther && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      Other Request
                    </span>
                  )}
                  <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${meta.cls}`}>
                    {meta.label}
                  </span>
                </div>
                <p className="text-[11.5px] text-[#4E6D45]">
                  {req.adminNotes || meta.hint}
                </p>
              </div>

              {canOpenUnlock && (
                <button
                  type="button"
                  onClick={() => onOpenCategory?.(req.resolvedCategoryName || ctx.targetCategoryName)}
                  className={`shrink-0 px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    stage === "APPROVED_FOR_PAYMENT"
                      ? "bg-[#C5F340] hover:bg-[#d3fc59] text-[#0B3C26]"
                      : stage === "AWAITING_SELLER_DETAILS"
                        ? "bg-[#11472C] hover:bg-[#0B311E] text-white"
                        : "bg-white hover:bg-[#F4FAF0] border border-[#D6E8CA] text-[#11472C]"
                  }`}
                >
                  {stage === "APPROVED_FOR_PAYMENT" ? (
                    <>
                      <LockOpen className="w-3.5 h-3.5" />
                      <span>Pay &amp; Unlock</span>
                    </>
                  ) : stage === "AWAITING_SELLER_DETAILS" ? (
                    <>
                      <span>Upload Docs &amp; Submit</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      <span>View Status</span>
                    </>
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function OtherCategoryRequestCard({
  onSubmit,
  onBack,
  isSubmitting = false,
  error = "",
  successMsg = "",
}) {
  const [categoryName, setCategoryName] = useState("");
  const [description, setDescription] = useState("");
  const [localError, setLocalError] = useState("");

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (categoryName.trim().length < 2) {
      setLocalError("Please enter the new category name (at least 2 characters).");
      return;
    }
    setLocalError("");
    const ok = await onSubmit?.({
      categoryName: categoryName.trim(),
      description: description.trim(),
    });
    if (ok) {
      setCategoryName("");
      setDescription("");
    }
  };

  return (
    <div className="bg-white border border-[#DDE7CE] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5 max-w-2xl">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E7EEDB]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0B3C26]">
              Request New Classification (Other)
            </h2>
            <p className="text-xs text-[#4E6D45] mt-0.5">
              Need a category not listed yet? Send a request to Admin. Admin will create it with required docs &amp; fields, review your submission, and enable payment after approval.
            </p>
          </div>
        </div>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DDE7CE] bg-white hover:bg-[#F5F7EC] text-[11px] font-bold text-[#0B3C26] shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        )}
      </div>

      {/* 4-Step Flow Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10.5px] font-bold">
        {[
          "1. Request Category",
          "2. Admin Creates Rules",
          "3. Upload Docs & Approval",
          "4. Pay & Unlock",
        ].map((step, i) => (
          <div
            key={step}
            className={`px-2.5 py-2 rounded-xl border text-center ${
              i === 0
                ? "bg-[#ECF9C4] border-[#C5E37A] text-[#0B3C26]"
                : "bg-[#F5F7EC] border-[#DDE7CE] text-[#54754B]"
            }`}
          >
            {step}
          </div>
        ))}
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-[#3C5840] mb-1">
            Requested Category Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Hydroponic Herbs, Apiculture & Honey, Nursery Plants"
            value={categoryName}
            onChange={(e) => {
              setCategoryName(e.target.value);
              setLocalError("");
            }}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D2DFC0] bg-[#F8FAF3] focus:bg-white text-xs text-[#0B3C26] focus:outline-none focus:border-[#2D8A3E]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#3C5840] mb-1">
            Category Description &amp; Products You Will Sell
          </label>
          <textarea
            rows={3}
            placeholder="Describe what products fall under this classification so Admin can configure the right documents & details."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D2DFC0] bg-[#F8FAF3] focus:bg-white text-xs text-[#0B3C26] focus:outline-none focus:border-[#2D8A3E]"
          />
        </div>

        {(localError || error) && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{localError || error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-[#ECF9C4] border border-[#C5E37A] text-[#0B3C26] text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#2D8A3E] shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-1">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 rounded-xl border border-[#DDE7CE] text-xs font-bold text-[#4E6D45] hover:bg-[#F5F7EC] cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl bg-[#11472C] hover:bg-[#0B311E] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#D4F54A]" />
            )}
            <span>{isSubmitting ? "Submitting..." : "Submit Request to Admin"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

