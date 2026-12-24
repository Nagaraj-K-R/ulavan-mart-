"use client";

import React, { useState } from "react";
import { Search, ListFilter, Users, Eye, X, Phone, MapPin, CreditCard, Building2, CheckCircle2, XCircle, AlertCircle, ShieldCheck, ChevronRight, ChevronDown } from "lucide-react";
import { updateBuyerStatus, resolveBuyerCategoryRequest } from "@/services/adminApi";
import { emitCategorySyncEvent } from "@/services/categoryStorage";
import {
  normalizeOnboardingFieldsPayload,
  DocumentRequirementsSelector,
  OnboardingSchemaBuilder,
} from "./CategorySchemaFields";

export const TAMIL_NADU_DISTRICTS = [
  "Coimbatore",
  "Thanjavur",
  "Madurai",
  "Erode",
  "Tiruppur",
  "Salem",
  "Dindigul",
  "Tiruchirappalli",
  "Tirunelveli",
  "Dharmapuri",
  "Krishnagiri",
  "Theni",
  "Virudhunagar",
  "Namakkal",
  "Karur",
  "Cuddalore",
  "Villupuram",
  "Kallakurichi",
  "Tiruvannamalai",
  "Vellore",
  "Ranipet",
  "Tirupathur",
  "Kanchipuram",
  "Chengalpattu",
  "Thiruvallur",
  "Chennai",
  "Nagapattinam",
  "Mayiladuthurai",
  "Tiruvarur",
  "Pudukkottai",
  "Sivagangai",
  "Ramanathapuram",
  "Thoothukudi",
  "Tenkasi",
  "Kanniyakumari",
  "Nilgiris",
  "Ariyalur",
  "Perambalur",
];

export default function BuyersTab({ buyers = [], setBuyers, autoBotEnabled = false, onLogAction, onNotify }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedBuyer, setSelectedBuyer] = useState(buyers[0] || null);
  const [fullViewBuyer, setFullViewBuyer] = useState(null);

  const filteredBuyers = buyers.filter((buyer) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      buyer.name?.toLowerCase().includes(q) ||
      buyer.businessName?.toLowerCase().includes(q) ||
      buyer.contactName?.toLowerCase().includes(q) ||
      buyer.email?.toLowerCase().includes(q) ||
      buyer.district?.toLowerCase().includes(q) ||
      buyer.operatingDistrict?.toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === "All" ||
      buyer.status?.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  const sortedBuyers = [...filteredBuyers].sort((a, b) => {
    if (sortBy === "name") {
      return String(a.name || a.businessName || "").localeCompare(String(b.name || b.businessName || ""));
    }
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return sortBy === "oldest" ? ta - tb : tb - ta;
  });

  const PAGE_SIZE = 10;
  const totalPages = Math.max(1, Math.ceil(sortedBuyers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedBuyers = sortedBuyers.slice(startIndex, startIndex + PAGE_SIZE);

  const totalBuyersCount = buyers.length;
  const activeBuyersCount = buyers.filter((b) => b.status === "Active" || b.status === "Approved").length;
  const activePct = totalBuyersCount > 0 ? Math.round((activeBuyersCount / totalBuyersCount) * 100) : 0;
  const pendingPaymentCount = buyers.filter((b) => {
    const sub = String(b.subscriptionStatus || "").toLowerCase();
    return !b.buyerPaid && !sub.includes("active");
  }).length;
  const verifiedBuyersCount = buyers.filter((b) => b.status === "Approved" || b.status === "Active").length;
  const verifiedPct = totalBuyersCount > 0 ? Math.round((verifiedBuyersCount / totalBuyersCount) * 100) : 0;

  const handleApproveBuyer = async (id, name) => {
    const res = await updateBuyerStatus(id, { status: "Approved" }).catch(() => null);
    if (res?.success) {
      setBuyers((prev) => prev.map((b) => (b.id === id ? { ...b, status: "Approved" } : b)));
      if (fullViewBuyer?.id === id) setFullViewBuyer((p) => ({ ...p, status: "Approved" }));
      if (onLogAction) onLogAction("Buyer Approved", `Approved "${name || id}" for payment.`);
      if (onNotify) onNotify(`Buyer "${name || id}" approved for payment.`);
    } else if (onNotify) {
      onNotify(res?.error || "Failed to approve buyer.");
    }
  };

  const handleRejectBuyer = async (id, name) => {
    const res = await updateBuyerStatus(id, { status: "Rejected" }).catch(() => null);
    if (res?.success) {
      setBuyers((prev) => prev.map((b) => (b.id === id ? { ...b, status: "Rejected" } : b)));
      if (fullViewBuyer?.id === id) setFullViewBuyer((p) => ({ ...p, status: "Rejected" }));
      if (onLogAction) onLogAction("Buyer Rejected", `Rejected "${name || id}".`);
      if (onNotify) onNotify(`Buyer "${name || id}" rejected.`);
    } else if (onNotify) {
      onNotify(res?.error || "Failed to reject buyer.");
    }
  };

  const [resolvingBuyerOtherId, setResolvingBuyerOtherId] = useState(null);
  const [buyerApprovalPopup, setBuyerApprovalPopup] = useState(null);

  const openBuyerOtherConfirmPopup = (buyer, action) => {
    const reqName =
      buyer.categoryRequest?.requestedName ||
      buyer.otherCategoryRequest?.requestedName ||
      buyer.businessName ||
      "Custom Buyer Classification";
    const reqDesc =
      buyer.categoryRequest?.description || buyer.otherCategoryRequest?.description || "";
    setBuyerApprovalPopup({
      mode: "confirm",
      action,
      buyer,
      reqName,
      reqDesc,
      subcategoriesStr: "",
      requiresBusinessName: true,
      maxKg: "",
      requiredDocuments: [],
      onboardingFields: [],
      message: "",
    });
  };

  const handleResolveBuyerOther = async (popupState) => {
    const {
      buyer,
      action,
      reqName: editedName,
      reqDesc: editedDesc,
      subcategoriesStr,
      requiresBusinessName,
      maxKg,
      requiredDocuments,
      onboardingFields,
    } = popupState || {};
    if (!buyer || resolvingBuyerOtherId) return;
    setResolvingBuyerOtherId(buyer.id);
    try {
      const reqName =
        String(editedName || "").trim() ||
        buyer.categoryRequest?.requestedName ||
        buyer.otherCategoryRequest?.requestedName ||
        buyer.businessName ||
        "Custom Buyer Classification";
      const reqDesc = String(editedDesc ?? "").trim();
      const subList = String(subcategoriesStr || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await resolveBuyerCategoryRequest(buyer.id, {
        action,
        requestId: buyer.categoryRequest?.id,
        categoryName: reqName,
        description: reqDesc,
        ...(action === "CREATE_NEW"
          ? {
              subcategories: subList.length > 0 ? subList : [reqName],
              requiresBusinessName: Boolean(requiresBusinessName),
              maxKg: maxKg !== "" && Number(maxKg) > 0 ? Number(maxKg) : null,
              requiredDocuments: Array.isArray(requiredDocuments) ? requiredDocuments : [],
              onboardingSchema: normalizeOnboardingFieldsPayload(onboardingFields || []),
            }
          : {}),
      }).catch((err) => ({ success: false, error: err?.message || "Network error" }));
      if (res?.success) {
        const nextStatus = action === "REJECT" ? "Rejected" : "Approved";
        const nextReqStatus = action === "REJECT" ? "REJECTED" : "APPROVED_NEW";
        const resolvedCatName = res.data?.category?.name || reqName;
        setBuyers((prev) =>
          prev.map((b) =>
            b.id === buyer.id
              ? {
                  ...b,
                  status: nextStatus,
                  buyerType: resolvedCatName || b.buyerType,
                  categoryRequest: b.categoryRequest
                    ? { ...b.categoryRequest, status: nextReqStatus, resolvedCategoryName: resolvedCatName }
                    : { requestedName: reqName, description: reqDesc, status: nextReqStatus, resolvedCategoryName: resolvedCatName },
                }
              : b
          )
        );
        if (fullViewBuyer?.id === buyer.id) {
          setFullViewBuyer((p) => ({
            ...p,
            status: nextStatus,
            buyerType: resolvedCatName || p.buyerType,
            categoryRequest: p.categoryRequest
              ? { ...p.categoryRequest, status: nextReqStatus, resolvedCategoryName: resolvedCatName }
              : { requestedName: reqName, description: reqDesc, status: nextReqStatus, resolvedCategoryName: resolvedCatName },
          }));
        }
        emitCategorySyncEvent();
        if (onNotify) onNotify(res.message || `Buyer custom request ${nextStatus.toLowerCase()} and saved to database.`);
        setBuyerApprovalPopup({
          mode: "success",
          action,
          buyer,
          reqName: resolvedCatName,
          reqDesc,
          message:
            res.message ||
            (action === "REJECT"
              ? `Custom request "${reqName}" declined.`
              : `Approved! Buyer category "${resolvedCatName}" saved and Buyer can now proceed to payment.`),
        });
      } else {
        const errMsg = res?.error || res?.message || "Failed to resolve buyer classification request.";
        if (onNotify) onNotify(errMsg);
        setBuyerApprovalPopup({
          mode: "error",
          action,
          buyer,
          reqName,
          reqDesc,
          message: errMsg,
        });
      }
    } finally {
      setResolvingBuyerOtherId(null);
    }
  };

  const handleToggleStatus = (id) => {
    let updatedName = "";
    let nextStatus = "";
    if (setBuyers) {
      setBuyers((prev) =>
        prev.map((b) => {
          if (b.id !== id) return b;
          nextStatus = b.status === "Active" ? "Suspended" : "Active";
          updatedName = b.name;
          return { ...b, status: nextStatus };
        })
      );
    }
    if (selectedBuyer?.id === id) {
      setSelectedBuyer((prev) => ({
        ...prev,
        status: prev.status === "Active" ? "Suspended" : "Active",
      }));
    }
    if (onLogAction) onLogAction("Buyer Status Changed", `Changed "${updatedName || id}" status to ${nextStatus}.`);
    if (onNotify) onNotify(`Buyer "${updatedName || id}" status changed to ${nextStatus}`);
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-gray-500">Total Buyers</div>
            <div className="text-2xl font-extrabold text-gray-900 leading-tight">{totalBuyersCount}</div>
            <div className="text-[11px] text-gray-400">Active &amp; registered</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-gray-500">Active Buyers</div>
            <div className="text-2xl font-extrabold text-gray-900 leading-tight">{activeBuyersCount}</div>
            <div className="text-[11px] text-gray-400">{activePct}% active</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#F5F5F0] border border-[#E6E6DE] text-[#6B7262] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-gray-500">Pending Payment</div>
            <div className="text-2xl font-extrabold text-gray-900 leading-tight">{pendingPaymentCount}</div>
            <div className="text-[11px] text-gray-400">Awaiting clearance</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-gray-500">Verified</div>
            <div className="text-2xl font-extrabold text-gray-900 leading-tight">{verifiedBuyersCount}</div>
            <div className="text-[11px] text-gray-400">{verifiedPct}% verified</div>
          </div>
        </div>
      </div>

      {/* Clean White Buyers Table Card */}
      <div className="w-full bg-white rounded-2xl border border-gray-200/80 shadow-2xs overflow-hidden">
        {/* Search, Filter, Sort Toolbar */}
        <div className="p-4 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search buyers by name, contact, or district..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-gray-50/70 border border-gray-200 text-gray-900 placeholder:text-gray-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 cursor-pointer text-gray-700 hover:bg-gray-50"
            >
              <option value="All">All Buyers ({buyers.length})</option>
              <option value="Active">Active</option>
              <option value="Approved">Approved</option>
              <option value="Suspended">Suspended</option>
              <option value="Rejected">Rejected</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("All");
                setSortBy("newest");
                setCurrentPage(1);
              }}
              title="Reset Filters"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <ListFilter className="w-3.5 h-3.5 text-gray-500" />
              <span>Filter</span>
            </button>

            <div className="relative inline-flex items-center">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                className="appearance-none pl-3 pr-7 py-2 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 cursor-pointer text-gray-700 hover:bg-gray-50"
              >
                <option value="newest">Sort by: Newest</option>
                <option value="oldest">Sort by: Oldest</option>
                <option value="name">Sort by: Name A–Z</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 pointer-events-none" />
            </div>

            <span className="text-xs font-bold text-[#1D7A47] bg-[#EBF4EC] px-2.5 py-1.5 rounded-lg border border-[#D5E6D7]">
              {filteredBuyers.length} {filteredBuyers.length === 1 ? "Buyer" : "Buyers"}
            </span>
          </div>
        </div>

        {/* Main Content */}
        {buyers.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-[#E8F0E3] text-[#174B35] mx-auto flex items-center justify-center">
              <Users className="w-8 h-8" />
            </div>
            <div className="max-w-md mx-auto">
              <h3 className="text-base font-extrabold text-gray-900">No Buyers Registered Yet</h3>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                Wholesale mandi buyers and commercial food processors will appear here once registered.
              </p>
            </div>
          </div>
        ) : filteredBuyers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-bold text-gray-700">No matching buyers found</p>
            <p className="text-xs text-gray-400">Try adjusting your search or status filter.</p>
          </div>
        ) : (
          <>
            <div className="w-full">
              <table className="w-full table-fixed text-left border-collapse">
                <thead>
                  <tr className="bg-[#EEF0EA] border-b border-gray-200/90 text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                    <th className="py-3.5 pl-4 pr-2 w-[10%]">ID</th>
                    <th className="py-3.5 px-2 w-[13%]">Buyer</th>
                    <th className="py-3.5 px-2 w-[21%]">Contact</th>
                    <th className="py-3.5 px-2 w-[12%]">District</th>
                    <th className="py-3.5 px-2 w-[12%]">Sellers Viewable</th>
                    <th className="py-3.5 px-2 w-[14%]">Subscription</th>
                    <th className="py-3.5 px-2 w-[9%]">Status</th>
                    <th className="py-3.5 pl-2 pr-4 text-left w-[9%]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedBuyers.map((buyer) => {
                    const isSubActive = String(buyer.subscriptionStatus || "").toLowerCase().includes("active");
                    const isApprovedOrActive = buyer.status === "Approved" || buyer.status === "Active";
                    const isSuspendedOrRejected = buyer.status === "Suspended" || buyer.status === "Rejected";
                    const displayId = buyer.buyerCode || (buyer.id ? String(buyer.id).slice(0, 8).toUpperCase() : "—");

                    return (
                      <tr
                        key={buyer.id}
                        onClick={() => setFullViewBuyer(buyer)}
                        className="hover:bg-gray-50/80 transition-colors cursor-pointer group"
                      >
                        {/* ID */}
                        <td className="py-4 pl-4 pr-2 align-middle">
                          <span className="block text-xs font-medium text-gray-500 font-mono truncate" title={displayId}>
                            {displayId}
                          </span>
                        </td>

                        {/* BUYER */}
                        <td className="py-4 px-2 align-middle">
                          <div
                            className="text-xs sm:text-[13px] font-bold text-gray-900 group-hover:text-[#1D7A47] transition-colors truncate"
                            title={buyer.name}
                          >
                            {buyer.name}
                          </div>
                        </td>

                        {/* CONTACT */}
                        <td className="py-4 px-2 align-middle">
                          <div
                            className="text-xs text-gray-700 truncate"
                            title={buyer.email || buyer.contactName || "—"}
                          >
                            {buyer.email || buyer.contactName || "—"}
                          </div>
                        </td>

                        {/* DISTRICT */}
                        <td className="py-4 px-2 align-middle">
                          <span
                            className="block text-xs text-gray-700 truncate"
                            title={buyer.district || buyer.operatingDistrict || "—"}
                          >
                            {buyer.district || buyer.operatingDistrict || "—"}
                          </span>
                        </td>

                        {/* SELLERS VIEWABLE */}
                        <td className="py-4 px-2 align-middle">
                          <div className="inline-flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#F1F5EC] text-[#3F5E36] border border-[#DCE6D3] whitespace-nowrap">
                              {buyer.sellersViewable || "0 / 10"}
                            </span>
                            {Number(buyer.sellerSlotsLimit || 10) > 10 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7] whitespace-nowrap">
                                +{Number(buyer.sellerSlotsLimit) - 10}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* SUBSCRIPTION */}
                        <td className="py-4 px-2 align-middle">
                          <span
                            title={buyer.subscriptionStatus || "Payment Pending"}
                            className={`inline-block max-w-full truncate px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                              isSubActive
                                ? "bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]"
                                : "bg-[#F3F4F6] text-[#4B5563] border border-[#E5E7EB]"
                            }`}
                          >
                            {buyer.subscriptionStatus || "Payment Pending"}
                          </span>
                        </td>

                        {/* STATUS */}
                        <td className="py-4 px-2 align-middle">
                          <span
                            className={`inline-flex items-center justify-center px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap ${
                              isApprovedOrActive
                                ? "bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]"
                                : isSuspendedOrRejected
                                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                                  : "bg-[#E3EDFA] text-[#2F66B0] border border-[#CCDCF4]"
                            }`}
                          >
                            {buyer.status || "Pending"}
                          </span>
                        </td>

                        {/* ACTIONS */}
                        <td className="py-4 pl-2 pr-4 text-left align-middle">
                          <div className="flex items-center justify-start gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              title="Inspect Full Buyer Profile"
                              onClick={() => {
                                setSelectedBuyer(buyer);
                                setFullViewBuyer(buyer);
                              }}
                              className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-gray-900 hover:bg-gray-50 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {!autoBotEnabled && buyer.status !== "Approved" && buyer.status !== "Active" ? (
                              <button
                                type="button"
                                title="Approve Buyer for Payment"
                                onClick={() => handleApproveBuyer(buyer.id, buyer.name)}
                                className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-[#1D7A47] hover:bg-[#E2F5EA] hover:border-[#CBEAD7] flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            ) : !autoBotEnabled ? (
                              <button
                                type="button"
                                title="Reject Buyer"
                                onClick={() => handleRejectBuyer(buyer.id, buyer.name)}
                                className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="py-3.5 px-5 bg-white border-t border-gray-100 text-xs text-gray-500 flex items-center justify-between flex-wrap gap-3">
              <span>
                Showing {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, sortedBuyers.length)} of {sortedBuyers.length} Buyers
              </span>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`min-w-[28px] h-7 px-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      pageNum === safePage
                        ? "bg-white border border-gray-300 text-gray-900 font-bold shadow-2xs"
                        : "text-gray-500 hover:bg-gray-100"
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ======================================================== */}
      {/* 🚀 BUYER FULL VIEW CARD MODAL                            */}
      {/* ======================================================== */}
      {fullViewBuyer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-2xl max-w-2xl w-full p-6 sm:p-7 space-y-5 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E8F0E3] text-[#174B35] border border-[#729B59]/40">
                    {fullViewBuyer.buyerType}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      fullViewBuyer.status === "Active"
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : "bg-red-100 text-red-800 border border-red-200"
                    }`}
                  >
                    &bull; {fullViewBuyer.status}
                  </span>
                  <span className="text-[11px] font-mono text-gray-400">
                    {fullViewBuyer.id}
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                  {fullViewBuyer.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setFullViewBuyer(null)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Buyer Commercial Profile Banner */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#174B35] to-[#0E2F21] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
              <div className="space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-emerald-200 font-bold flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Wholesale Procurement Buyer</span>
                </div>
                <h4 className="text-base sm:text-lg font-black">{fullViewBuyer.businessName || fullViewBuyer.contactName}</h4>
                <div className="text-xs text-emerald-100/90 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-emerald-300" />
                  <span>{fullViewBuyer.phone}</span>
                  <span>&bull;</span>
                  <MapPin className="w-3 h-3 text-emerald-300" />
                  <span>{fullViewBuyer.district || fullViewBuyer.operatingDistrict}</span>
                </div>
              </div>

              <div className="sm:text-right shrink-0 bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/15">
                <div className="text-[10px] uppercase font-bold text-emerald-200 flex items-center gap-1 justify-end">
                  <CreditCard className="w-3 h-3" />
                  <span>Farmer Reveal Quota</span>
                </div>
                <div className="text-lg font-black text-white">{fullViewBuyer.sellersViewable || "0 / 10"}</div>
                <div className="text-[10px] text-emerald-200">
                  {Number(fullViewBuyer.sellerSlotsLimit || 10) > 10
                    ? `Base 10 + ${Number(fullViewBuyer.sellerSlotsLimit) - 10} Extra Slots`
                    : "Verified Mandi Access"}
                </div>
              </div>
            </div>

            {/* Procurement Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Operating Regions</span>
                <span className="font-bold text-gray-800 block">
                  {fullViewBuyer.operatingDistrict || fullViewBuyer.district || "Tamil Nadu"}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Target Commodities</span>
                <span className="font-bold text-[#174B35] block">
                  {fullViewBuyer.interestCommodities || "General Agricultural Produce"}
                </span>
              </div>
            </div>

            {/* Payment & Membership Details */}
            {(() => {
              const pObj = fullViewBuyer.payment || {};
              const isPaid = Boolean(fullViewBuyer.buyerPaid || fullViewBuyer.isPaid || pObj.status === "SUCCESS");
              const rawAmt = pObj.amount ?? fullViewBuyer.amount ?? "";
              const amtDisplay = rawAmt ? `₹${rawAmt}` : isPaid ? "Paid" : "Pending";
              const rawDate = pObj.paidAt || fullViewBuyer.paidAt || "";
              let dateDisplay = "—";
              if (rawDate) {
                const parsed = new Date(rawDate);
                dateDisplay = Number.isNaN(parsed.getTime())
                  ? String(rawDate)
                  : parsed.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
              }
              return (
                <div className="p-4 rounded-2xl bg-gray-50/90 border border-gray-200/80 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-[#174B35] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-[#174B35]" />
                      <span>Payment &amp; Membership Details</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        isPaid
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          : "bg-amber-100 text-amber-800 border border-amber-200"
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>{isPaid ? "Payment Verified" : "Payment Pending"}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Plan</span>
                      <span className="font-bold text-gray-900 block mt-0.5 truncate">
                        {pObj.planName || fullViewBuyer.subscriptionStatus || "Verified Buyer Plan"}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Amount Paid</span>
                      <span className="font-black text-[#174B35] block mt-0.5">{amtDisplay}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Payment Method</span>
                      <span className="font-bold text-gray-900 block mt-0.5">
                        {pObj.paymentMethod || fullViewBuyer.paymentMethod || (isPaid ? "Razorpay" : "—")}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Transaction ID</span>
                      <span className="font-mono font-bold text-gray-800 block mt-0.5 truncate">
                        {pObj.transactionId || fullViewBuyer.transactionId || "—"}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Invoice No</span>
                      <span className="font-mono font-bold text-gray-800 block mt-0.5 truncate">
                        {pObj.invoiceNumber || fullViewBuyer.invoiceNumber || "—"}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Payment Date</span>
                      <span className="font-bold text-gray-800 block mt-0.5">{dateDisplay}</span>
                    </div>
                  </div>

                  {Array.isArray(fullViewBuyer.paymentHistory) && fullViewBuyer.paymentHistory.length > 0 && (
                    <div className="pt-2 border-t border-gray-200/80 space-y-2">
                      <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                        Payment History ({fullViewBuyer.paymentHistory.length})
                      </span>
                      <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                        {fullViewBuyer.paymentHistory.map((ph, idx) => {
                          const phStatus = String(ph.status || "").toUpperCase();
                          const phOk = phStatus === "CONFIRMED" || phStatus === "SUCCESS";
                          const phDate = ph.paidAt || ph.createdAt;
                          const phDateStr = phDate
                            ? new Date(phDate).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
                            : "—";
                          return (
                            <div
                              key={ph.id || idx}
                              className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-gray-200/80 text-[11px]"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-gray-900 truncate">{ph.plan || "Buyer Plan"}</div>
                                <div className="text-[10px] text-gray-500 font-mono truncate">
                                  {ph.transactionId || ph.orderId || "—"} &bull; {phDateStr}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-black text-[#174B35]">₹{Number(ph.amount || 0)}</span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    phOk
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {phOk ? "Paid" : phStatus || "Pending"}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Custom "Other" Classification Request Section */}
            {(fullViewBuyer.categoryRequest || fullViewBuyer.otherCategoryRequest || String(fullViewBuyer.buyerType || "").toLowerCase() === "other") && (
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-amber-900 uppercase tracking-wider text-[11px]">
                    Custom &quot;Other&quot; Buyer Classification Request
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white border border-amber-300 text-amber-800">
                    {fullViewBuyer.categoryRequest?.status || "PENDING"}
                  </span>
                </div>
                <div className="text-gray-800">
                  <strong>Proposed Name:</strong>{" "}
                  {fullViewBuyer.categoryRequest?.requestedName ||
                    fullViewBuyer.otherCategoryRequest?.requestedName ||
                    "—"}
                </div>
                {(fullViewBuyer.categoryRequest?.description || fullViewBuyer.otherCategoryRequest?.description) && (
                  <div className="text-gray-700">
                    <strong>Description:</strong>{" "}
                    {fullViewBuyer.categoryRequest?.description || fullViewBuyer.otherCategoryRequest?.description}
                  </div>
                )}
                {(!fullViewBuyer.categoryRequest?.status || fullViewBuyer.categoryRequest.status === "PENDING") && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={resolvingBuyerOtherId === fullViewBuyer.id}
                      onClick={() => openBuyerOtherConfirmPopup(fullViewBuyer, "CREATE_NEW")}
                      className="px-3 py-1.5 rounded-xl bg-[#174B35] hover:bg-[#103A29] disabled:opacity-60 text-white font-bold cursor-pointer"
                    >
                      {resolvingBuyerOtherId === fullViewBuyer.id ? "Saving..." : "Approve & Create New Category"}
                    </button>
                    <button
                      type="button"
                      disabled={resolvingBuyerOtherId === fullViewBuyer.id}
                      onClick={() => openBuyerOtherConfirmPopup(fullViewBuyer, "REJECT")}
                      className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 disabled:opacity-60 text-red-700 border border-red-200 font-bold cursor-pointer"
                    >
                      Decline Request
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Administrative Action Bar inside the Full Card */}
            <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-2 text-xs">
              {!autoBotEnabled && fullViewBuyer.status !== "Approved" && fullViewBuyer.status !== "Active" && (
                <button
                  type="button"
                  onClick={() => handleApproveBuyer(fullViewBuyer.id, fullViewBuyer.name)}
                  className="px-4 py-2 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold cursor-pointer"
                >
                  Approve for Payment
                </button>
              )}
              {!autoBotEnabled && fullViewBuyer.status !== "Rejected" && (
                <button
                  type="button"
                  onClick={() => handleRejectBuyer(fullViewBuyer.id, fullViewBuyer.name)}
                  className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold cursor-pointer"
                >
                  Reject
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  handleToggleStatus(fullViewBuyer.id);
                  setFullViewBuyer((p) => ({
                    ...p,
                    status: p.status === "Active" ? "Suspended" : "Active",
                  }));
                }}
                className={`px-4 py-2 rounded-xl font-bold border transition-colors cursor-pointer ${
                  fullViewBuyer.status === "Active"
                    ? "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                    : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                }`}
              >
                {fullViewBuyer.status === "Active" ? "Suspend Account" : "Activate Account"}
              </button>

              <button
                type="button"
                onClick={() => setFullViewBuyer(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Centered Confirmation / Result Popup for Custom Buyer Classification */}
      {buyerApprovalPopup && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div
            className={`w-full ${
              buyerApprovalPopup.mode === "confirm" && buyerApprovalPopup.action === "CREATE_NEW"
                ? "max-w-lg text-left"
                : "max-w-md text-center"
            } rounded-2xl bg-white border border-gray-200 shadow-2xl p-6 space-y-4 my-auto animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto`}
          >
            <div
              className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center ${
                buyerApprovalPopup.mode === "error"
                  ? "bg-red-100 text-red-600"
                  : buyerApprovalPopup.action === "REJECT" && buyerApprovalPopup.mode === "confirm"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-emerald-100 text-[#174B35]"
              }`}
            >
              {buyerApprovalPopup.mode === "error" ? (
                <AlertCircle className="w-6 h-6" />
              ) : (
                <CheckCircle2 className="w-6 h-6" />
              )}
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-extrabold text-gray-900 text-center">
                {buyerApprovalPopup.mode === "confirm"
                  ? buyerApprovalPopup.action === "REJECT"
                    ? "Decline Buyer Classification?"
                    : "Approve & Configure New Buyer Category"
                  : buyerApprovalPopup.mode === "success"
                    ? "Action Completed"
                    : "Action Failed"}
              </h3>
              {buyerApprovalPopup.mode === "confirm" ? (
                buyerApprovalPopup.action === "CREATE_NEW" ? (
                  <div className="space-y-3 text-xs pt-2">
                    <p className="text-gray-600 text-center">
                      Buyer: <strong className="text-gray-900">{buyerApprovalPopup.buyer?.businessName || buyerApprovalPopup.buyer?.name}</strong>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                          New Category Name (Public) *
                        </label>
                        <input
                          type="text"
                          value={buyerApprovalPopup.reqName || ""}
                          onChange={(e) =>
                            setBuyerApprovalPopup((p) => ({ ...p, reqName: e.target.value }))
                          }
                          className="w-full h-9 px-3 rounded-xl border border-gray-300 bg-white text-gray-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#174B35]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                          Subcategories (Comma-separated)
                        </label>
                        <input
                          type="text"
                          value={buyerApprovalPopup.subcategoriesStr || ""}
                          onChange={(e) =>
                            setBuyerApprovalPopup((p) => ({ ...p, subcategoriesStr: e.target.value }))
                          }
                          placeholder="e.g. Bulk Paddy, Organic Millets"
                          className="w-full h-9 px-3 rounded-xl border border-gray-300 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#174B35]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                          Category Description
                        </label>
                        <input
                          type="text"
                          value={buyerApprovalPopup.reqDesc || ""}
                          onChange={(e) =>
                            setBuyerApprovalPopup((p) => ({ ...p, reqDesc: e.target.value }))
                          }
                          placeholder="Short description shown on buyer onboarding cards"
                          className="w-full h-9 px-3 rounded-xl border border-gray-300 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#174B35]"
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(buyerApprovalPopup.requiresBusinessName)}
                        onChange={(e) =>
                          setBuyerApprovalPopup((p) => ({
                            ...p,
                            requiresBusinessName: e.target.checked,
                          }))
                        }
                        className="mt-0.5 w-4 h-4 accent-[#174B35] rounded cursor-pointer"
                      />
                      <div>
                        <span className="block text-xs font-bold text-[#174B35]">
                          Collect Business / Organization / Shop Name
                        </span>
                        <span className="block text-[11px] text-gray-500">
                          Turn ON for B2B buyers; turn OFF for individual household buyers.
                        </span>
                      </div>
                    </label>

                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1">
                        Max Quantity Limit (kg)
                      </label>
                      <input
                        type="number"
                        min="1"
                        placeholder="e.g. 40 (leave blank for Unlimited)"
                        value={buyerApprovalPopup.maxKg || ""}
                        onChange={(e) =>
                          setBuyerApprovalPopup((p) => ({ ...p, maxKg: e.target.value }))
                        }
                        className="w-full h-9 px-3 rounded-xl border border-gray-300 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#174B35]"
                      />
                    </div>

                    <DocumentRequirementsSelector
                      role="buyer"
                      docs={buyerApprovalPopup.requiredDocuments || []}
                      setDocs={(updater) =>
                        setBuyerApprovalPopup((p) => ({
                          ...p,
                          requiredDocuments:
                            typeof updater === "function"
                              ? updater(p.requiredDocuments || [])
                              : updater,
                        }))
                      }
                    />

                    <OnboardingSchemaBuilder
                      role="buyer"
                      fields={buyerApprovalPopup.onboardingFields || []}
                      setFields={(updater) =>
                        setBuyerApprovalPopup((p) => ({
                          ...p,
                          onboardingFields:
                            typeof updater === "function"
                              ? updater(p.onboardingFields || [])
                              : updater,
                        }))
                      }
                    />
                  </div>
                ) : (
                  <div className="text-xs sm:text-sm text-gray-600 space-y-1 text-center">
                    <p>
                      Buyer: <strong className="text-gray-900">{buyerApprovalPopup.buyer?.businessName || buyerApprovalPopup.buyer?.name}</strong>
                    </p>
                    <p>
                      Proposed Category: <strong className="text-[#174B35]">{buyerApprovalPopup.reqName}</strong>
                    </p>
                    {buyerApprovalPopup.reqDesc && (
                      <p className="text-gray-500">Description: {buyerApprovalPopup.reqDesc}</p>
                    )}
                  </div>
                )
              ) : (
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed text-center">
                  {buyerApprovalPopup.message}
                </p>
              )}
            </div>

            <div className="flex items-center justify-center gap-2.5 pt-2">
              {buyerApprovalPopup.mode === "confirm" ? (
                <>
                  <button
                    type="button"
                    disabled={Boolean(resolvingBuyerOtherId)}
                    onClick={() => setBuyerApprovalPopup(null)}
                    className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 text-xs sm:text-sm font-bold hover:bg-gray-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(resolvingBuyerOtherId)}
                    onClick={() => handleResolveBuyerOther(buyerApprovalPopup)}
                    className={`px-5 py-2 rounded-xl text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer disabled:opacity-60 ${
                      buyerApprovalPopup.action === "REJECT"
                        ? "bg-red-600 hover:bg-red-700"
                        : "bg-[#174B35] hover:bg-[#103A29]"
                    }`}
                  >
                    {resolvingBuyerOtherId
                      ? "Saving..."
                      : buyerApprovalPopup.action === "REJECT"
                        ? "Confirm Decline"
                        : "Confirm & Approve"}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setBuyerApprovalPopup(null)}
                  className="px-6 py-2 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  OK
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
