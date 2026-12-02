"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, FileCheck2, ShieldCheck } from "lucide-react";
import DocumentUploader from "@/components/forms/DocumentUploader";
import SellerSelect from "../ui/SellerSelect";

/**
 * Resolves required verification documents dynamically from the Admin-configured
 * PostgreSQL category (`requiredDocuments` array).
 */
export function getUnlockDocRequirements(categoryOrObj) {
  if (!categoryOrObj || typeof categoryOrObj !== "object") return [];
  const rawDocs = Array.isArray(categoryOrObj.requiredDocuments)
    ? categoryOrObj.requiredDocuments
    : [];

  return rawDocs
    .map((item, idx) => {
      if (!item) return null;
      if (typeof item === "string") {
        const cleanTitle = item.trim();
        if (!cleanTitle) return null;
        const docType =
          cleanTitle
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, "_")
            .replace(/^_|_$/g, "") || `DOC_${idx + 1}`;
        return {
          docType,
          title: cleanTitle,
          description: `Upload valid ${cleanTitle} document for verification.`,
          required: true,
        };
      }
      if (typeof item === "object") {
        const title = item.title || item.label || item.name || item.docType || `Document ${idx + 1}`;
        const docType =
          item.docType ||
          item.type ||
          title
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, "_")
            .replace(/^_|_$/g, "") ||
          `DOC_${idx + 1}`;
        return {
          docType,
          title,
          description:
            item.description || `Upload valid ${title} document for verification.`,
          required: item.required !== false,
        };
      }
      return null;
    })
    .filter(Boolean);
}

export default function UnlockCategoryFlow({
  unlockCategory = "",
  categoryObj = null,
  planPrice = "₹365",
  lockedCategoryOptions = [],
  unlockedCategories = [],
  requestedAlreadyUnlocked = false,
  onSelectCategory,
  onClearUnlock,
  uploadedDocs = {},
  onUploadSuccess,
  onRemoveDoc,
  onboardingDetails = {},
  onOnboardingDetailChange,
  showComplianceErrors = false,
  docRequirements = [],
  areDocsUploaded = false,
  missingComplianceLabels = [],
  areRequiredDocsReady = false,
  unlockResult = null,
}) {
  const onboardingSchema = Array.isArray(categoryObj?.onboardingSchema)
    ? categoryObj.onboardingSchema
    : [];

  if (unlockResult) {
    return (
      <div className="bg-white border border-[#8DC63F] rounded-2xl p-4 sm:p-6 shadow-2xs space-y-5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7EEDB]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#ECF9C4] border border-[#C5E37A] flex items-center justify-center text-[#2D8A3E]">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#0B3C26]">
                Classification Unlocked &amp; Active
              </h2>
              <p className="text-[11px] text-[#4E6D45]">
                Documents verified and ₹{unlockResult.totalAmount} payment recorded
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#ECF9C4] border border-[#C5E37A] text-[11px] font-bold text-[#0B3C26]">
            {unlockResult.category}
          </span>
        </div>

        <div className="bg-[#F2FAE0] border border-[#C5E37A] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <span className="block text-[11px] text-[#54754B]">
              Unlocked Classification
            </span>
            <span className="font-bold text-[#0B3C26] mt-0.5 block">
              {unlockResult.category}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-[#54754B]">
              Transaction ID
            </span>
            <span className="font-mono font-bold text-[#0B3C26] mt-0.5 block truncate">
              {unlockResult.transactionId}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-[#54754B]">
              Invoice &amp; Amount
            </span>
            <span className="font-bold text-[#0B3C26] mt-0.5 block">
              ₹{unlockResult.totalAmount} · {unlockResult.invoiceNumber}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClearUnlock}
              className="px-4 py-2.5 bg-white hover:bg-[#F5F7EC] text-[#0B3C26] border border-[#DDE7CE] text-xs font-bold rounded-xl transition-colors cursor-pointer text-center"
            >
              Browse All Categories
            </button>
            <Link
              href="/seller/billing"
              className="px-4 py-2.5 bg-[#F5F7EC] hover:bg-[#ECF9C4] text-[#0B3C26] border border-[#DDE7CE] text-xs font-bold rounded-xl transition-colors text-center"
            >
              View in Billing
            </Link>
          </div>
          <Link
            href={`/seller/products/add?unlocked=${encodeURIComponent(
              unlockResult.category
            )}`}
            className="px-5 py-2.5 bg-[#C5F340] hover:bg-[#d3fc59] text-[#0B3C26] text-xs font-extrabold rounded-xl transition-colors shadow-2xs text-center"
          >
            Continue to Add Product ({unlockResult.category}) &rarr;
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#DDE7CE] rounded-2xl p-4 sm:p-6 shadow-2xs space-y-5 min-w-0">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E7EEDB]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-extrabold text-[#0B3C26]">
              Unlock Classification
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#ECF9C4] border border-[#C5E37A] text-[10px] font-bold text-[#0B3C26]">
              Step 1 · Upload Documents
            </span>
          </div>
          <p className="text-xs text-[#4E6D45]">
            Upload the required verification documents below first, then complete the {planPrice} payment to unlock{" "}
            <strong className="text-[#0B3C26]">{unlockCategory || "your category"}</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/seller/products/add"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DDE7CE] bg-white hover:bg-[#F5F7EC] text-[11px] font-bold text-[#0B3C26] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Add Product</span>
          </Link>
          {onClearUnlock && (
            <button
              type="button"
              onClick={onClearUnlock}
              className="px-3 py-1.5 rounded-xl border border-[#DDE7CE] bg-[#F5F7EC] hover:bg-[#ECF9C4] text-[11px] font-bold text-[#0B3C26] transition-colors cursor-pointer"
            >
              All Categories
            </button>
          )}
        </div>
      </div>

      {/* Progress Strip */}
      <div className="grid grid-cols-2 gap-2.5">
        <div
          className={`p-3 rounded-xl border flex items-center gap-2.5 ${
            areDocsUploaded
              ? "bg-[#F2FAE0] border-[#8DC63F]"
              : "bg-[#ECF9C4] border-[#C5E37A]"
          }`}
        >
          <span
            className={`w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
              areDocsUploaded
                ? "bg-[#2D8A3E] text-white"
                : "bg-[#0B3C26] text-white"
            }`}
          >
            {areDocsUploaded ? "✓" : "1"}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#0B3C26] truncate">
              Upload Documents
            </div>
            <div className="text-[10px] text-[#4E6D45]">
              {areDocsUploaded ? "Documents uploaded" : "Required first"}
            </div>
          </div>
        </div>

        <div
          className={`p-3 rounded-xl border flex items-center gap-2.5 ${
            areDocsUploaded
              ? "bg-[#ECF9C4] border-[#C5E37A]"
              : "bg-[#F5F7EC] border-[#DDE7CE] opacity-75"
          }`}
        >
          <span
            className={`w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
              areDocsUploaded
                ? "bg-[#0B3C26] text-white"
                : "bg-[#DDE7CE] text-[#54754B]"
            }`}
          >
            2
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#0B3C26] truncate">
              Pay {planPrice} &amp; Unlock
            </div>
            <div className="text-[10px] text-[#4E6D45]">
              {areDocsUploaded ? "Enabled on Pay card" : "Locked until docs uploaded"}
            </div>
          </div>
        </div>
      </div>

      {requestedAlreadyUnlocked && (
        <div className="p-3.5 rounded-xl bg-[#F2FAE0] border border-[#C5E37A] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#0B3C26] font-semibold">
            <ShieldCheck className="w-4 h-4 text-[#2D8A3E] shrink-0" />
            <span>
              <strong>{requestedAlreadyUnlocked}</strong> is already unlocked on your Seller account.
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/seller/products/add?unlocked=${encodeURIComponent(
                requestedAlreadyUnlocked
              )}`}
              className="text-xs font-extrabold text-[#2D8A3E] hover:underline"
            >
              Use in Add Product &rarr;
            </Link>
            <Link
              href="/seller/billing"
              className="text-xs font-bold text-[#0B3C26] hover:underline"
            >
              View in Billing
            </Link>
          </div>
        </div>
      )}

      {/* Classification Selector + Active Categories */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[#3C5840] mb-1">
            Category to unlock
          </label>
          {lockedCategoryOptions.length > 0 ? (
            <SellerSelect
              value={unlockCategory}
              onChange={onSelectCategory}
              options={lockedCategoryOptions}
              placeholder="Select a locked category"
              ariaLabel="Category to unlock"
            />
          ) : (
            <div className="px-3 py-2 rounded-xl bg-[#F2FAE0] border border-[#C5E37A] text-xs font-semibold text-[#0B3C26]">
              All active Seller categories are already unlocked.
            </div>
          )}
        </div>

        <div className="min-w-0">
          <span className="block text-xs font-semibold text-[#3C5840] mb-1">
            Already active classifications
          </span>
          {unlockedCategories.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {unlockedCategories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECF9C4] border border-[#C5E37A] text-[11px] font-bold text-[#0B3C26]"
                >
                  ✓ {cat}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-xs text-[#54754B]">
              No active classifications yet. Unlock one below to start listing.
            </span>
          )}
        </div>
      </div>

      {/* Dynamic Admin-configured Compliance Questions (onboardingSchema) */}
      {unlockCategory && onboardingSchema.length > 0 && (
        <div
          id="unlock-compliance-section"
          className={`p-3.5 rounded-xl border space-y-3 text-xs transition-colors ${
            showComplianceErrors && missingComplianceLabels.length > 0
              ? "bg-[#FDF2F2] border-red-300"
              : "bg-[#F5F7EC] border-[#DDE7CE]"
          }`}
        >
          <div className="text-[11px] font-extrabold text-[#0B3C26] uppercase tracking-wide">
            Compliance &amp; License Details
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {onboardingSchema.map((field) => {
              const val = onboardingDetails?.[field.key] ?? (field.type === "yesno" ? "No" : "");
              if (field.type === "yesno") {
                const followUpVal = field.followUpKey
                  ? onboardingDetails?.[field.followUpKey] ?? ""
                  : "";
                return (
                  <div key={field.key} className="sm:col-span-2 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#0B3C26]">
                        {field.label}
                        {field.required && <span className="text-[#C53030] ml-0.5">*</span>}
                      </span>
                      <div className="flex items-center gap-4">
                        {["Yes", "No"].map((opt) => (
                          <label key={opt} className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-[#3C5840]">
                            <input
                              type="radio"
                              name={`unlock_${field.key}`}
                              checked={val === opt}
                              onChange={() => onOnboardingDetailChange?.(field.key, opt)}
                              className="accent-[#2D8A3E]"
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    {val === "Yes" && field.followUpKey && (() => {
                      const followUpErr =
                        showComplianceErrors && field.required && !String(followUpVal || "").trim();
                      return (
                        <div className="space-y-1">
                          <input
                            type="text"
                            placeholder={field.followUpLabel || "Enter license / registration number"}
                            value={followUpVal}
                            onChange={(e) => onOnboardingDetailChange?.(field.followUpKey, e.target.value)}
                            className={`w-full px-3 py-2 bg-white rounded-xl text-xs text-[#0B3C26] border ${
                              followUpErr
                                ? "border-red-400 ring-2 ring-red-100"
                                : "border-[#D2DFC0]"
                            }`}
                          />
                          {followUpErr && (
                            <span className="text-[10px] font-semibold text-[#C53030] block">
                              Please enter {field.followUpLabel || "this detail"}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                );
              }
              if (field.type === "select") {
                const hasErr =
                  showComplianceErrors && field.required && !String(val || "").trim();
                return (
                  <div key={field.key} className="min-w-0">
                    <label className="block text-[11px] font-bold text-[#3C5840] mb-1">
                      {field.label}
                      {field.required && <span className="text-[#C53030] ml-0.5">*</span>}
                    </label>
                    <select
                      value={val}
                      onChange={(e) => onOnboardingDetailChange?.(field.key, e.target.value)}
                      className={`w-full px-3 py-2 bg-white rounded-xl text-xs text-[#0B3C26] border ${
                        hasErr
                          ? "border-red-400 ring-2 ring-red-100"
                          : "border-[#D2DFC0]"
                      }`}
                    >
                      <option value="">Select {field.label}</option>
                      {(field.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    {hasErr && (
                      <span className="text-[10px] font-semibold text-[#C53030] mt-1 block">
                        Please select {field.label}
                      </span>
                    )}
                  </div>
                );
              }
              const textErr =
                showComplianceErrors && field.required && !String(val || "").trim();
              return (
                <div key={field.key} className="min-w-0">
                  <label className="block text-[11px] font-bold text-[#3C5840] mb-1">
                    {field.label}
                    {field.required && <span className="text-[#C53030] ml-0.5">*</span>}
                  </label>
                  <input
                    type={field.type || "text"}
                    value={val}
                    onChange={(e) => onOnboardingDetailChange?.(field.key, e.target.value)}
                    placeholder={`Enter ${field.label.toLowerCase()}`}
                    className={`w-full px-3 py-2 bg-white rounded-xl text-xs text-[#0B3C26] border ${
                      textErr
                        ? "border-red-400 ring-2 ring-red-100"
                        : "border-[#D2DFC0]"
                    }`}
                  />
                  {textErr && (
                    <span className="text-[10px] font-semibold text-[#C53030] mt-1 block">
                      Please enter {field.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 1: Required Verification Document Uploaders */}
      {unlockCategory && docRequirements.length > 0 && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#0B3C26]">
              <FileCheck2 className="w-4 h-4 text-[#2D8A3E]" />
              <span>Required Documents for {unlockCategory}</span>
            </div>
            <span className="text-[11px] font-semibold text-[#4E6D45]">
              {docRequirements.filter((d) => uploadedDocs[d.docType]).length} /{" "}
              {docRequirements.length} uploaded
            </span>
          </div>

          <div className="space-y-3">
            {docRequirements.map((reqDoc) => (
              <DocumentUploader
                key={`${unlockCategory}-${reqDoc.docType}`}
                documentType={reqDoc.docType}
                title={reqDoc.title}
                description={reqDoc.description}
                required={reqDoc.required}
                uploadedDoc={uploadedDocs[reqDoc.docType]}
                onUploadSuccess={(doc) => onUploadSuccess?.(reqDoc.docType, doc)}
                onRemove={() => onRemoveDoc?.(reqDoc.docType)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Status Notice before Payment */}
      {unlockCategory && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold ${
            areRequiredDocsReady
              ? "bg-[#F2FAE0] border-[#8DC63F] text-[#0B3C26]"
              : "bg-[#FFF9EE] border-[#FDE0B4] text-[#985F10]"
          }`}
        >
          {areRequiredDocsReady
            ? docRequirements.length === 0
              ? `✓ All requirements met for "${unlockCategory}". Click "Pay ${planPrice} & Unlock" on the payment card to activate.`
              : `✓ All documents and details completed for "${unlockCategory}". Click "Pay ${planPrice} & Unlock" on the payment card to complete activation.`
            : areDocsUploaded && missingComplianceLabels.length > 0
            ? `✓ Documents uploaded! Please select/fill required compliance detail(s): ${missingComplianceLabels.join(", ")} above to unlock payment.`
            : `Please upload the required document(s) and complete required compliance details above to unlock payment.`}
        </div>
      )}
    </div>
  );
}
