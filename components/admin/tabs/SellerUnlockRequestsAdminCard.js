"use client";

import React, { useState } from "react";
import { Sparkles, Check, X, Loader2, GitMerge, PlusCircle, FileText } from "lucide-react";
import {
  resolveSellerCategoryRequest,
  approveSellerCategoryUnlockRequest,
} from "@/services/adminApi";
import { emitCategorySyncEvent } from "@/services/categoryStorage";
import {
  ensureSellerAadhaarDoc,
  normalizeOnboardingFieldsPayload,
  normalizeFormFieldsPayload,
  DocumentRequirementsSelector,
  OnboardingSchemaBuilder,
  FormSchemaBuilder,
} from "./CategorySchemaFields";

const STAGE_META = {
  PENDING_ADMIN_CATEGORY_SETUP: {
    label: "Pending Admin Setup",
    cls: "bg-amber-200/90 text-amber-950",
  },
  AWAITING_SELLER_DETAILS: {
    label: "Awaiting Seller Docs",
    cls: "bg-blue-100 text-blue-800",
  },
  AWAITING_FINAL_ADMIN_APPROVAL: {
    label: "Needs Final Approval",
    cls: "bg-purple-100 text-purple-800",
  },
  APPROVED_FOR_PAYMENT: {
    label: "Approved — Pay Ready",
    cls: "bg-emerald-100 text-[#174B35]",
  },
  PAID: {
    label: "Paid & Unlocked",
    cls: "bg-emerald-200 text-[#0B3C26]",
  },
  REJECTED: {
    label: "Rejected",
    cls: "bg-red-100 text-red-700",
  },
};

export default function SellerUnlockRequestsAdminCard({
  seller,
  sellerCategories = [],
  onUpdated,
  onNotify,
  onPreviewDoc,
}) {
  const requests = Array.isArray(seller?.categoryUnlockRequests)
    ? seller.categoryUnlockRequests
    : [];

  const [activeId, setActiveId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [mode, setMode] = useState("CREATE_NEW");
  const [mapTargetId, setMapTargetId] = useState(sellerCategories[0]?.id || "");
  const [mapSubInput, setMapSubInput] = useState("");
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catSubs, setCatSubs] = useState("");
  const [catDocs, setCatDocs] = useState([{ type: "ID_PROOF", required: true }]);
  const [catOnboardingFields, setCatOnboardingFields] = useState([
    { label: "Are you GST Registered?", type: "yesno", required: false, optionsStr: "", followUpLabel: "GSTIN Number", exactLength: "15", followUpExactLength: "15" },
  ]);
  const [catFormFields, setCatFormFields] = useState([
    { label: "Variety", type: "text", required: false, optionsStr: "" },
  ]);
  const [remark, setRemark] = useState("");

  if (requests.length === 0) return null;

  const openSetupFor = (req) => {
    setActiveId(req.id);
    setMode("CREATE_NEW");
    setCatName(req.requestedName || "");
    setCatDesc(req.description || "");
    setCatSubs("");
    setCatDocs([{ type: "ID_PROOF", required: true }]);
    setCatOnboardingFields([
      { label: "Are you GST Registered?", type: "yesno", required: false, optionsStr: "", followUpLabel: "GSTIN Number", exactLength: "15", followUpExactLength: "15" },
    ]);
    setCatFormFields([{ label: "Variety", type: "text", required: false, optionsStr: "" }]);
    setMapTargetId(sellerCategories[0]?.id || "");
    setMapSubInput("");
    setRemark("");
  };

  const replaceRequestInState = (updatedReq) => {
    if (!updatedReq || !onUpdated) return;
    const nextList = requests.map((r) => (r.id === updatedReq.id ? updatedReq : r));
    onUpdated(nextList);
  };

  const handleResolveSetup = async (req, actionOverride) => {
    const action = actionOverride || mode;
    setBusyId(req.id);
    try {
      const payload = {
        action,
        requestId: req.id,
        comments: remark.trim() || undefined,
        ...(action === "MAP_EXISTING"
          ? {
              targetCategoryId: mapTargetId,
              addSubcategoryName: mapSubInput.trim() || undefined,
            }
          : action === "CREATE_NEW"
            ? {
                categoryName: catName.trim(),
                subcategories: catSubs
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
                description: catDesc.trim(),
                showOnBuyerHome: true,
                requiredDocuments: ensureSellerAadhaarDoc(catDocs, "seller"),
                onboardingSchema: normalizeOnboardingFieldsPayload(catOnboardingFields),
                formSchema: normalizeFormFieldsPayload(catFormFields),
              }
            : {}),
      };
      const res = await resolveSellerCategoryRequest(seller.id, payload);
      if (!res?.success) {
        onNotify?.(res?.message || "Failed to resolve unlock request.", "error");
        return;
      }
      if (res.data?.categoryRequest) replaceRequestInState(res.data.categoryRequest);
      if (action === "CREATE_NEW" || action === "MAP_EXISTING") {
        emitCategorySyncEvent();
      }
      setActiveId(null);
      onNotify?.(
        action === "REJECT"
          ? `Rejected category request "${req.requestedName}".`
          : `Category configured! Seller can now upload required docs & details for final approval.`,
        "success"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleFinalApproval = async (req, decision) => {
    setBusyId(req.id);
    try {
      const res = await approveSellerCategoryUnlockRequest(seller.id, req.id, {
        decision,
        comments: remark.trim() || undefined,
      });
      if (!res?.success) {
        onNotify?.(res?.message || "Failed to update approval.", "error");
        return;
      }
      if (res.data?.categoryRequest) replaceRequestInState(res.data.categoryRequest);
      setRemark("");
      onNotify?.(
        decision === "APPROVED"
          ? `Approved! Seller can now pay to unlock "${req.resolvedCategoryName || req.requestedName}".`
          : `Rejected unlock request "${req.resolvedCategoryName || req.requestedName}".`,
        "success"
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-3 sm:p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="font-black text-indigo-950 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-indigo-600" />
          <span>Additional Category Unlock &amp; &ldquo;Other&rdquo; Requests ({requests.length})</span>
        </span>
      </div>

      <div className="space-y-3">
        {requests.map((req) => {
          const ctx = req.businessContext || {};
          const stage = String(ctx.stage || req.status || "PENDING_ADMIN_CATEGORY_SETUP").toUpperCase();
          const badge = STAGE_META[stage] || STAGE_META.PENDING_ADMIN_CATEGORY_SETUP;
          const detailsObj =
            ctx.complianceDetails && typeof ctx.complianceDetails === "object"
              ? ctx.complianceDetails
              : {};
          const docsObj =
            ctx.uploadedDocs && typeof ctx.uploadedDocs === "object" ? ctx.uploadedDocs : {};
          const detailEntries = Object.entries(detailsObj).filter(
            ([, v]) => v !== null && v !== undefined && String(v).trim() !== ""
          );
          const docEntries = Object.entries(docsObj).filter(([, v]) => Boolean(v));
          const isEditingThis = activeId === req.id;

          return (
            <div
              key={req.id}
              className="p-3 rounded-xl bg-white border border-indigo-200/80 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="min-w-0">
                  <div className="font-extrabold text-gray-900 text-sm">
                    {req.resolvedCategoryName || req.requestedName}
                    {ctx.isOther && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                        Other
                      </span>
                    )}
                  </div>
                  {req.description && (
                    <p className="text-[11px] text-gray-600 mt-0.5">{req.description}</p>
                  )}
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${badge.cls}`}>
                  {badge.label}
                </span>
              </div>

              {/* Submitted compliance details & docs */}
              {(detailEntries.length > 0 || docEntries.length > 0) && (
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-2">
                  {detailEntries.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {detailEntries.map(([k, v]) => (
                        <div key={k} className="text-[11px]">
                          <span className="text-gray-500 capitalize">
                            {k.replace(/_/g, " ")}:{" "}
                          </span>
                          <strong className="text-gray-900">{String(v)}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                  {docEntries.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {docEntries.map(([docType, d]) => (
                        <button
                          key={docType}
                          type="button"
                          onClick={() =>
                            onPreviewDoc?.({
                              id: d.documentId || docType,
                              documentId: d.documentId || null,
                              name: docType,
                              fileName: d.fileName || docType,
                              url: d.url || d.publicUrl || "",
                              previewUrl: d.documentId
                                ? `/api/v1/admin/documents/${encodeURIComponent(d.documentId)}/view?userId=${encodeURIComponent(seller.userId)}`
                                : d.url || "",
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-indigo-200 text-[#174B35] font-bold text-[10.5px] hover:bg-indigo-50 cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>{docType}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Stage 1: Admin creates/maps category for "Other" */}
              {stage === "PENDING_ADMIN_CATEGORY_SETUP" && !isEditingThis && (
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleResolveSetup(req, "REJECT")}
                    disabled={busyId === req.id}
                    className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold border border-red-200 cursor-pointer disabled:opacity-50"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => openSetupFor(req)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#174B35] hover:bg-[#103A29] text-white font-bold cursor-pointer inline-flex items-center gap-1"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Configure &amp; Approve Category</span>
                  </button>
                </div>
              )}

              {stage === "PENDING_ADMIN_CATEGORY_SETUP" && isEditingThis && (
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setMode("CREATE_NEW")}
                      className={`px-3 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 border cursor-pointer ${
                        mode === "CREATE_NEW"
                          ? "bg-[#174B35] text-white border-[#174B35]"
                          : "bg-white text-gray-700 border-gray-200"
                      }`}
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      Create New Category
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("MAP_EXISTING")}
                      className={`px-3 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 border cursor-pointer ${
                        mode === "MAP_EXISTING"
                          ? "bg-[#174B35] text-white border-[#174B35]"
                          : "bg-white text-gray-700 border-gray-200"
                      }`}
                    >
                      <GitMerge className="w-3.5 h-3.5" />
                      Map to Existing
                    </button>
                  </div>

                  {mode === "MAP_EXISTING" ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={mapTargetId}
                        onChange={(e) => setMapTargetId(e.target.value)}
                        className="px-2.5 py-2 rounded-lg border border-gray-300 bg-white text-xs"
                      >
                        {sellerCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Optional subcategory to add"
                        value={mapSubInput}
                        onChange={(e) => setMapSubInput(e.target.value)}
                        className="px-2.5 py-2 rounded-lg border border-gray-300 bg-white text-xs"
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Category name"
                          value={catName}
                          onChange={(e) => setCatName(e.target.value)}
                          className="px-2.5 py-2 rounded-lg border border-gray-300 bg-white text-xs font-semibold"
                        />
                        <input
                          type="text"
                          placeholder="Subcategories (comma separated)"
                          value={catSubs}
                          onChange={(e) => setCatSubs(e.target.value)}
                          className="px-2.5 py-2 rounded-lg border border-gray-300 bg-white text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Description"
                        value={catDesc}
                        onChange={(e) => setCatDesc(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-gray-300 bg-white text-xs"
                      />
                      <DocumentRequirementsSelector role="seller" docs={catDocs} setDocs={setCatDocs} />
                      <OnboardingSchemaBuilder
                        role="seller"
                        fields={catOnboardingFields}
                        setFields={setCatOnboardingFields}
                      />
                      <FormSchemaBuilder fields={catFormFields} setFields={setCatFormFields} />
                    </div>
                  )}

                  <input
                    type="text"
                    placeholder="Admin note for seller (optional)"
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-gray-300 bg-white text-xs"
                  />

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveId(null)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-gray-300 text-gray-700 font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleResolveSetup(req)}
                      className="px-4 py-1.5 rounded-lg bg-[#174B35] hover:bg-[#103A29] text-white font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {busyId === req.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Save &amp; Ask Seller Docs</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Stage 3: Admin Final Approval before Seller pays ₹365 */}
              {stage === "AWAITING_FINAL_ADMIN_APPROVAL" && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Remark (optional — shown to Seller)"
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white text-xs"
                  />
                  <div className="flex gap-2 justify-end shrink-0">
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleFinalApproval(req, "REJECTED")}
                      className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold border border-red-200 cursor-pointer disabled:opacity-50"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleFinalApproval(req, "APPROVED")}
                      className="px-3.5 py-1.5 rounded-lg bg-[#174B35] hover:bg-[#103A29] text-white font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      {busyId === req.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Approve &amp; Enable Payment</span>
                    </button>
                  </div>
                </div>
              )}

              {req.adminNotes && (
                <p className="text-[11px] text-gray-600 italic bg-gray-50 px-2.5 py-1.5 rounded-lg border border-gray-200">
                  Admin Note: {req.adminNotes}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

