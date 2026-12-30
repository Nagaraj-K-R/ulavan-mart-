"use client";

import React, { useState, useEffect } from "react";
import {
  Search,
  ListFilter,
  Users,
  Eye,
  X,
  Phone,
  MapPin,
  CreditCard,
  Building2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  FileText,
  ExternalLink,
  Download,
  GitMerge,
  PlusCircle,
  User,
  Mail,
  Sparkles,
  Shield,
  ClipboardList,
  Check,
  Loader2,
} from "lucide-react";
import { updateBuyerStatus, resolveBuyerCategoryRequest, getAdminCategories } from "@/services/adminApi";
import { emitCategorySyncEvent } from "@/services/categoryStorage";
import {
  toEditableDocEntries,
  ensureSellerAadhaarDoc,
  normalizeOnboardingFieldsPayload,
  normalizeQuantityLimitsPayload,
  QuantityLimitsEditor,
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

  const [adminRemarkInput, setAdminRemarkInput] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategorySubcategories, setNewCategorySubcategories] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [newRequiresBusinessName, setNewRequiresBusinessName] = useState(true);
  const [newQuantityLimits, setNewQuantityLimits] = useState([]);
  const [newCategoryDocs, setNewCategoryDocs] = useState([{ type: "ID_PROOF", required: true }]);
  const [newCategoryOnboardingFields, setNewCategoryOnboardingFields] = useState([
    { label: "Are you GST Registered?", type: "yesno", required: false, optionsStr: "", followUpLabel: "GSTIN Number" },
  ]);

  const openBuyerDossier = (buyer) => {
    setSelectedBuyer(buyer);
    setFullViewBuyer(buyer);
    setAdminRemarkInput(buyer?.adminComments || "");
    const reqName =
      buyer?.categoryRequest?.requestedName ||
      buyer?.otherCategoryRequest?.requestedName ||
      buyer?.rawProfilePayload?.otherCategoryName ||
      buyer?.rawCategoryDetails?.otherCategoryRequest?.requestedName ||
      "";
    const reqDesc =
      buyer?.categoryRequest?.description ||
      buyer?.otherCategoryRequest?.description ||
      buyer?.rawProfilePayload?.otherCategoryDescription ||
      buyer?.rawCategoryDetails?.otherCategoryRequest?.description ||
      "";
    setNewCategoryName(reqName);
    setNewCategorySubcategories("");
    setNewCategoryDescription(reqDesc);
    setNewRequiresBusinessName(true);
    setNewQuantityLimits([]);
    setNewCategoryDocs([{ type: "ID_PROOF", required: true }]);
    setNewCategoryOnboardingFields([
      { label: "Are you GST Registered?", type: "yesno", required: false, optionsStr: "", followUpLabel: "GSTIN Number" },
    ]);
    setAuditMode("MAP_EXISTING");
    setMapSubcategoryInput("");
  };

  const handleApproveBuyer = async (id, name, comments = "") => {
    const res = await updateBuyerStatus(id, {
      status: "Approved",
      ...(comments ? { comments } : {}),
    }).catch(() => null);
    if (res?.success) {
      setBuyers((prev) =>
        prev.map((b) =>
          b.id === id
            ? {
                ...b,
                status: "Approved",
                ...(comments ? { adminComments: comments } : {}),
              }
            : b
        )
      );
      if (fullViewBuyer?.id === id) {
        setFullViewBuyer((p) => ({
          ...p,
          status: "Approved",
          ...(comments ? { adminComments: comments } : {}),
        }));
      }
      if (onLogAction) onLogAction("Buyer Approved", `Approved "${name || id}" for payment.`);
      setBuyerApprovalPopup({
        mode: "success",
        message: `Buyer "${name || id}" approved for payment.`,
      });
    } else {
      setBuyerApprovalPopup({
        mode: "error",
        message: res?.error || "Failed to approve buyer.",
      });
    }
  };

  const handleRejectBuyer = async (id, name, comments = "") => {
    const res = await updateBuyerStatus(id, {
      status: "Rejected",
      ...(comments ? { comments } : {}),
    }).catch(() => null);
    if (res?.success) {
      setBuyers((prev) =>
        prev.map((b) =>
          b.id === id
            ? {
                ...b,
                status: "Rejected",
                ...(comments ? { adminComments: comments } : {}),
              }
            : b
        )
      );
      if (fullViewBuyer?.id === id) {
        setFullViewBuyer((p) => ({
          ...p,
          status: "Rejected",
          ...(comments ? { adminComments: comments } : {}),
        }));
      }
      if (onLogAction) onLogAction("Buyer Rejected", `Rejected "${name || id}".`);
      setBuyerApprovalPopup({
        mode: "success",
        message: `Buyer "${name || id}" has been rejected.`,
      });
    } else {
      setBuyerApprovalPopup({
        mode: "error",
        message: res?.error || "Failed to reject buyer.",
      });
    }
  };

  const [resolvingBuyerOtherId, setResolvingBuyerOtherId] = useState(null);
  const [buyerApprovalPopup, setBuyerApprovalPopup] = useState(null);
  const [buyerCategories, setBuyerCategories] = useState([]);
  const [auditMode, setAuditMode] = useState("MAP_EXISTING");
  const [mapTargetCategoryId, setMapTargetCategoryId] = useState("");
  const [mapSubcategoryInput, setMapSubcategoryInput] = useState("");
  const [previewDoc, setPreviewDoc] = useState(null);
  const [docLoadError, setDocLoadError] = useState(false);

  useEffect(() => {
    getAdminCategories("buyer")
      .then((res) => {
        if (Array.isArray(res?.data)) {
          const active = res.data.filter((c) => c.isActive !== false);
          setBuyerCategories(active);
          if (active.length > 0 && !mapTargetCategoryId) {
            setMapTargetCategoryId(active[0].id);
          }
        }
      })
      .catch(() => null);
  }, []);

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
      quantityLimitsEntries: [],
      requiredDocuments: [{ type: "ID_PROOF", required: true }],
      onboardingFields: [
        { label: "Are you GST Registered?", type: "yesno", required: false, optionsStr: "", followUpLabel: "GSTIN Number" },
      ],
      targetCategoryId: mapTargetCategoryId || buyerCategories[0]?.id || "",
      addSubcategoryName: mapSubcategoryInput || "",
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
      quantityLimitsEntries,
      requiredDocuments,
      onboardingFields,
      targetCategoryId,
      addSubcategoryName,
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
        ...(action === "MAP_EXISTING"
          ? {
              targetCategoryId: targetCategoryId || mapTargetCategoryId,
              addSubcategoryName: String(addSubcategoryName || mapSubcategoryInput || "").trim() || undefined,
            }
          : action === "CREATE_NEW"
            ? (() => {
                const normalized = normalizeQuantityLimitsPayload(quantityLimitsEntries || []);
                return {
                  subcategories: subList.length > 0 ? subList : [reqName],
                  requiresBusinessName: Boolean(requiresBusinessName),
                  maxKg: normalized.maxKg,
                  quantityLimits: normalized.quantityLimits,
                  requiredDocuments: ensureSellerAadhaarDoc(requiredDocuments || [], "buyer"),
                  onboardingSchema: normalizeOnboardingFieldsPayload(onboardingFields || []),
                };
              })()
            : {}),
      }).catch((err) => ({ success: false, error: err?.message || "Network error" }));
      if (res?.success) {
        const nextStatus = action === "REJECT" ? "Rejected" : "Details Required";
        const nextReqStatus =
          action === "REJECT"
            ? "REJECTED"
            : action === "MAP_EXISTING"
              ? "MAPPED_EXISTING"
              : "APPROVED_NEW";
        const resolvedCatName = res.data?.category?.name || reqName;
        const nextMapping = res.data?.buyer?.categoryDetails?.resolvedCategoryMapping || {
          action: nextReqStatus,
          requestedName: reqName,
          resolvedCategoryId: res.data?.category?.id || null,
          resolvedCategoryName: resolvedCatName,
          stage: action === "REJECT" ? "REJECTED" : "AWAITING_BUYER_DETAILS",
        };
        if (action === "CREATE_NEW" && res.data?.category) {
          setBuyerCategories((prev) =>
            prev.some((c) => c.id === res.data.category.id) ? prev : [...prev, res.data.category]
          );
        }
        setBuyers((prev) =>
          prev.map((b) =>
            b.id === buyer.id
              ? {
                  ...b,
                  status: nextStatus,
                  buyerType: resolvedCatName || b.buyerType,
                  subscriptionStatus: action === "REJECT" ? b.subscriptionStatus : "Awaiting Buyer Details",
                  resolvedCategoryMapping: nextMapping,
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
            subscriptionStatus: action === "REJECT" ? p.subscriptionStatus : "Awaiting Buyer Details",
            resolvedCategoryMapping: nextMapping,
            categoryRequest: p.categoryRequest
              ? { ...p.categoryRequest, status: nextReqStatus, resolvedCategoryName: resolvedCatName }
              : { requestedName: reqName, description: reqDesc, status: nextReqStatus, resolvedCategoryName: resolvedCatName },
          }));
        }
        emitCategorySyncEvent();
        if (onNotify) onNotify(res.message || `Buyer custom request updated (${nextStatus}) and saved to database.`);
        setBuyerApprovalPopup({
          mode: "success",
          action,
          buyer,
          reqName: resolvedCatName,
          reqDesc,
          message:
            action === "REJECT"
              ? `Custom request "${reqName}" declined.`
              : `Category "${resolvedCatName}" assigned! Buyer must now complete the requested compliance fields & upload required documents before final payment approval.`,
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
    <div className="space-y-5 min-w-0 w-full animate-in fade-in duration-150">
      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-3 sm:p-4 shadow-2xs flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-medium text-gray-500 leading-snug">Total Buyers</div>
            <div className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-tight">{totalBuyersCount}</div>
            <div className="text-[10px] sm:text-[11px] text-gray-400 hidden sm:block">Active &amp; registered</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-3 sm:p-4 shadow-2xs flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-medium text-gray-500 leading-snug">Active Buyers</div>
            <div className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-tight">{activeBuyersCount}</div>
            <div className="text-[10px] sm:text-[11px] text-gray-400 hidden sm:block">{activePct}% active</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-3 sm:p-4 shadow-2xs flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#F5F5F0] border border-[#E6E6DE] text-[#6B7262] flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-medium text-gray-500 leading-snug">Pending Payment</div>
            <div className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-tight">{pendingPaymentCount}</div>
            <div className="text-[10px] sm:text-[11px] text-gray-400 hidden sm:block">Awaiting clearance</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-3 sm:p-4 shadow-2xs flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-medium text-gray-500 leading-snug">Verified</div>
            <div className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-tight">{verifiedBuyersCount}</div>
            <div className="text-[10px] sm:text-[11px] text-gray-400 hidden sm:block">{verifiedPct}% verified</div>
          </div>
        </div>
      </div>

      {/* Clean White Buyers Table Card */}
      <div className="w-full bg-white rounded-2xl border border-gray-200/80 shadow-2xs overflow-hidden">
        {/* Search, Filter, Sort Toolbar */}
        <div className="p-4 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full sm:flex-1 min-w-0">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
            <input
              type="text"
              aria-label="Search buyers by name, contact, or district"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="peer w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-gray-50/70 border border-gray-200 text-gray-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
            />
            {!searchTerm && (
              <div aria-hidden="true" className="pointer-events-none peer-focus:hidden absolute inset-y-0 left-9 right-3 flex items-center overflow-hidden">
                <div className="admin-marquee-track whitespace-nowrap text-xs text-gray-400">
                  <span>Search buyers by name, contact, or district... &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
                  <span>Search buyers by name, contact, or district... &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
                </div>
              </div>
            )}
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
            {/* Mobile Quick Status Pills */}
            <div className="md:hidden flex items-center gap-2 px-3.5 py-2.5 bg-white border-b border-gray-100 overflow-x-auto">
              {[
                { key: "All", label: `All ${buyers.length}` },
                { key: "Active", label: `Active ${activeBuyersCount}` },
                { key: "Approved", label: `Approved ${buyers.filter((b) => b.status === "Approved").length}` },
              ].map((pill) => {
                const active = statusFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(pill.key);
                      setCurrentPage(1);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${active
                        ? "bg-[#B2F73E] text-[#142D1B] shadow-2xs"
                        : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                      }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden p-3 space-y-2.5 bg-[#F8FAF7]/70 w-full min-w-0">
              {paginatedBuyers.map((buyer) => {
                const isSubActive = String(buyer.subscriptionStatus || "").toLowerCase().includes("active");
                const isApprovedOrActive = buyer.status === "Approved" || buyer.status === "Active";
                const isSuspendedOrRejected = buyer.status === "Suspended" || buyer.status === "Rejected";
                const metaParts = [
                  buyer.email || buyer.contactName || null,
                  buyer.district || buyer.operatingDistrict || null,
                ].filter(Boolean);

                return (
                  <div
                    key={buyer.id}
                    onClick={() => setFullViewBuyer(buyer)}
                    className="w-full min-w-0 bg-white rounded-2xl border border-gray-200/85 p-3.5 shadow-2xs space-y-2.5 hover:border-emerald-200 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold text-gray-900 leading-snug break-words">{buyer.name}</div>
                        <div className="text-[11.5px] text-gray-500 leading-snug break-all mt-0.5">
                          {metaParts.join(" · ") || "—"}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${isApprovedOrActive
                            ? "bg-[#E2F5EA] text-[#1D7A47]"
                            : isSuspendedOrRejected
                              ? "bg-rose-50 text-rose-700"
                              : "bg-[#E3EDFA] text-[#2F66B0]"
                          }`}
                      >
                        {buyer.status || "Pending"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F1F5EC] text-[#3F5E36]">
                          {buyer.sellersViewable || "0 / 10"}
                        </span>
                        <span
                          className={`text-xs font-bold ${isSubActive ? "text-[#1D7A47]" : "text-gray-700"
                            }`}
                        >
                          {buyer.subscriptionStatus || "Payment Pending"}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBuyer(buyer);
                            setFullViewBuyer(buyer);
                          }}
                          className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-gray-600 flex items-center justify-center cursor-pointer"
                          aria-label="Inspect buyer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {!autoBotEnabled && buyer.status !== "Approved" && buyer.status !== "Active" ? (
                          <button
                            type="button"
                            onClick={() => handleApproveBuyer(buyer.id, buyer.name)}
                            className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-[#1D7A47] flex items-center justify-center cursor-pointer"
                            aria-label="Approve buyer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                        ) : !autoBotEnabled ? (
                          <button
                            type="button"
                            onClick={() => handleRejectBuyer(buyer.id, buyer.name)}
                            className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-rose-600 flex items-center justify-center cursor-pointer"
                            aria-label="Reject buyer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block w-full overflow-x-auto">
              <table className="w-full min-w-[760px] table-fixed text-left border-collapse">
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
                        onClick={() => openBuyerDossier(buyer)}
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
                            className={`inline-block max-w-full truncate px-2.5 py-1 rounded-md text-[11px] font-semibold ${isSubActive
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
                            className={`inline-flex items-center justify-center px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap ${isApprovedOrActive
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
                              onClick={() => openBuyerDossier(buyer)}
                              className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-gray-900 hover:bg-gray-50 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {!autoBotEnabled &&
                            buyer.status !== "Approved" &&
                            buyer.status !== "Active" &&
                            buyer.status !== "Details Required" &&
                            buyer.status !== "Rejected" &&
                            buyer.status !== "Suspended" &&
                            (buyer.resolvedCategoryMapping?.stage === "STAGE_2_SUBMITTED" ||
                              !(
                                (buyer.categoryRequest && (!buyer.categoryRequest.status || buyer.categoryRequest.status === "PENDING")) ||
                                String(buyer.buyerType || "").trim().toLowerCase() === "other"
                              )) ? (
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
                    className={`min-w-[28px] h-7 px-2 rounded-lg text-xs transition-colors cursor-pointer ${pageNum === safePage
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
      {/* 🚀 BUYER FULL VIEW CARD MODAL (MATCHING SELLER DOSSIER)  */}
      {/* ======================================================== */}
      {fullViewBuyer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200 shadow-2xl max-w-2xl w-full p-4 sm:p-7 space-y-4 sm:space-y-5 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      fullViewBuyer.status === "Active" || fullViewBuyer.status === "Approved"
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : fullViewBuyer.status === "Details Required"
                          ? "bg-blue-100 text-blue-800 border border-blue-200"
                          : fullViewBuyer.status === "Pending Review"
                            ? "bg-amber-100 text-amber-800 border border-amber-200"
                            : "bg-red-100 text-red-800 border border-red-200"
                    }`}
                  >
                    &bull; {fullViewBuyer.status}
                  </span>
                  <span className="text-[11px] font-mono text-gray-400 truncate">
                    {fullViewBuyer.id}
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                  {fullViewBuyer.businessName || fullViewBuyer.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setFullViewBuyer(null)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Registration Details (User Account) */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-black text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#174B35]" />
                  <span>Registration Details</span>
                </span>
                {fullViewBuyer.applicationId && (
                  <span className="px-2.5 py-0.5 rounded-md bg-white border border-slate-200 font-mono text-[11px] font-bold text-slate-700">
                    {fullViewBuyer.applicationId}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Username</span>
                  <span className="font-bold text-gray-900 block mt-0.5">
                    {fullViewBuyer.username || fullViewBuyer.contactName || fullViewBuyer.name || "—"}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Mobile Number</span>
                  <span className="font-bold text-gray-900 block mt-0.5">{fullViewBuyer.phone || "—"}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Submitted Date</span>
                  <span className="font-bold text-gray-900 block mt-0.5">
                    {fullViewBuyer.applicationSubmittedAt
                      ? new Date(fullViewBuyer.applicationSubmittedAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : fullViewBuyer.registeredDate}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70 sm:col-span-3">
                  <span className="text-[10px] font-bold text-gray-400 uppercase flex items-center gap-1">
                    <Mail className="w-3 h-3" />
                    <span>Email Address</span>
                    {fullViewBuyer.emailVerified && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 font-bold">
                        Verified
                      </span>
                    )}
                  </span>
                  <span className="font-bold text-gray-900 block mt-0.5 truncate">{fullViewBuyer.email || "—"}</span>
                </div>
              </div>
            </div>

            {/* Custom "Other" Classification Review Audit Card */}
            {(fullViewBuyer.categoryRequest ||
              fullViewBuyer.otherCategoryRequest ||
              String(fullViewBuyer.buyerType || "").trim().toLowerCase() === "other") && (
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-300/80 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-black text-amber-950 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-600" />
                    <span>Custom Classification (&ldquo;Other&rdquo;) Request Audit</span>
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      fullViewBuyer.categoryRequest?.status === "REJECTED"
                        ? "bg-red-100 text-red-700"
                        : fullViewBuyer.categoryRequest?.status === "MAPPED_EXISTING" ||
                            fullViewBuyer.categoryRequest?.status === "APPROVED_NEW"
                          ? "bg-emerald-100 text-[#174B35]"
                          : "bg-amber-200/80 text-amber-900"
                    }`}
                  >
                    {fullViewBuyer.categoryRequest?.status === "MAPPED_EXISTING"
                      ? `Mapped -> ${fullViewBuyer.categoryRequest.resolvedCategoryName || fullViewBuyer.buyerType || "Existing"}`
                      : fullViewBuyer.categoryRequest?.status === "APPROVED_NEW"
                        ? `Created New -> ${fullViewBuyer.categoryRequest.resolvedCategoryName || fullViewBuyer.buyerType || "Category"}`
                        : fullViewBuyer.categoryRequest?.status === "REJECTED"
                          ? "Rejected"
                          : "Pending Admin Decision"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-2.5 rounded-xl bg-white border border-amber-200">
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">
                      Buyer Proposed Classification Name
                    </span>
                    <span className="font-bold text-gray-900 block mt-0.5 text-sm">
                      {fullViewBuyer.categoryRequest?.requestedName ||
                        fullViewBuyer.otherCategoryRequest?.requestedName ||
                        fullViewBuyer.rawProfilePayload?.otherCategoryName ||
                        fullViewBuyer.rawCategoryDetails?.otherCategoryRequest?.requestedName ||
                        "Custom Buyer Classification"}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-amber-200">
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">
                      Sourcing / Activity Description
                    </span>
                    <span className="font-semibold text-gray-800 block mt-0.5">
                      {fullViewBuyer.categoryRequest?.description ||
                        fullViewBuyer.otherCategoryRequest?.description ||
                        fullViewBuyer.rawProfilePayload?.otherCategoryDescription ||
                        fullViewBuyer.rawProfilePayload?.otherPurpose ||
                        fullViewBuyer.rawCategoryDetails?.otherCategoryRequest?.description ||
                        "—"}
                    </span>
                  </div>
                </div>

                {(!fullViewBuyer.categoryRequest?.status || fullViewBuyer.categoryRequest.status === "PENDING") &&
                  !["STAGE_2_SUBMITTED", "FINAL_APPROVED"].includes(
                    String(fullViewBuyer.resolvedCategoryMapping?.stage || "").toUpperCase()
                  ) && (
                  <div className="p-3.5 rounded-xl bg-white border border-amber-200/90 space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setAuditMode("MAP_EXISTING")}
                        className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          auditMode === "MAP_EXISTING"
                            ? "bg-[#174B35] text-white"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        <span>Map to Existing Category</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuditMode("CREATE_NEW")}
                        className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          auditMode === "CREATE_NEW"
                            ? "bg-[#174B35] text-white"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>Approve &amp; Add New Category</span>
                      </button>
                    </div>

                    {auditMode === "MAP_EXISTING" ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                        <div>
                          <label className="block text-[11px] font-bold text-gray-700 mb-1">
                            Target Existing Classification *
                          </label>
                          <select
                            value={mapTargetCategoryId}
                            onChange={(e) => setMapTargetCategoryId(e.target.value)}
                            className="w-full h-9 px-3 rounded-xl border border-gray-300 bg-white text-gray-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#174B35]"
                          >
                            {buyerCategories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-gray-700 mb-1">
                            Optional: Add as Subcategory under Target
                          </label>
                          <input
                            type="text"
                            value={mapSubcategoryInput}
                            onChange={(e) => setMapSubcategoryInput(e.target.value)}
                            placeholder="e.g. Organic Wholesale (optional)"
                            className="w-full h-9 px-3 rounded-xl border border-gray-300 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#174B35]"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-gray-700 mb-1">
                            New Category Name (Public) *
                          </label>
                          <input
                            type="text"
                            value={newCategoryName}
                            onChange={(e) => setNewCategoryName(e.target.value)}
                            placeholder="e.g. Export House"
                            className="w-full h-9 px-3 rounded-xl border border-gray-300 bg-white text-gray-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#174B35]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-gray-700 mb-1">
                            Subcategories (Comma-separated)
                          </label>
                          <input
                            type="text"
                            value={newCategorySubcategories}
                            onChange={(e) => setNewCategorySubcategories(e.target.value)}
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
                            value={newCategoryDescription}
                            onChange={(e) => setNewCategoryDescription(e.target.value)}
                            placeholder="Short description shown on buyer onboarding cards"
                            className="w-full h-9 px-3 rounded-xl border border-gray-300 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#174B35]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200/80 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(newRequiresBusinessName)}
                              onChange={(e) => setNewRequiresBusinessName(e.target.checked)}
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
                        </div>
                        <div className="sm:col-span-2">
                          <QuantityLimitsEditor
                            entries={newQuantityLimits}
                            setEntries={setNewQuantityLimits}
                          />
                        </div>
                        <div className="sm:col-span-2 pt-1 space-y-3.5 border-t border-amber-200/70">
                          <DocumentRequirementsSelector
                            role="buyer"
                            docs={newCategoryDocs}
                            setDocs={setNewCategoryDocs}
                          />
                          <OnboardingSchemaBuilder
                            role="buyer"
                            fields={newCategoryOnboardingFields}
                            setFields={setNewCategoryOnboardingFields}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        disabled={resolvingBuyerOtherId === fullViewBuyer.id}
                        onClick={() =>
                          handleResolveBuyerOther({
                            buyer: fullViewBuyer,
                            action: "REJECT",
                            reqName: newCategoryName,
                            reqDesc: newCategoryDescription,
                          })
                        }
                        className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold border border-red-200 cursor-pointer disabled:opacity-50"
                      >
                        Reject Irrelevant Request
                      </button>
                      <button
                        type="button"
                        disabled={
                          resolvingBuyerOtherId === fullViewBuyer.id ||
                          (auditMode === "MAP_EXISTING" && !mapTargetCategoryId)
                        }
                        onClick={() =>
                          handleResolveBuyerOther({
                            buyer: fullViewBuyer,
                            action: auditMode,
                            reqName: newCategoryName,
                            reqDesc: newCategoryDescription,
                            subcategoriesStr: newCategorySubcategories,
                            requiresBusinessName: newRequiresBusinessName,
                            quantityLimitsEntries: newQuantityLimits,
                            requiredDocuments: newCategoryDocs,
                            onboardingFields: newCategoryOnboardingFields,
                            targetCategoryId: mapTargetCategoryId,
                            addSubcategoryName: mapSubcategoryInput,
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {resolvingBuyerOtherId === fullViewBuyer.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {auditMode === "CREATE_NEW"
                            ? "Approve Category & Request Buyer Details"
                            : "Map Category & Request Buyer Details"}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Onboarding Business & Location Details */}
            <div className="p-4 rounded-2xl bg-white border border-emerald-200/80 shadow-2xs space-y-3 text-xs">
              <span className="font-black text-[#174B35] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#174B35]" />
                <span>Onboarding Business &amp; Location Details</span>
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-xl bg-[#F7FAF4] border border-[#DDE7CE]">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">Business Name</span>
                  <span className="font-bold text-gray-900 block mt-0.5">
                    {fullViewBuyer.businessName || fullViewBuyer.name || "—"}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7FAF4] border border-[#DDE7CE]">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">Buyer Classification</span>
                  <span className="font-bold text-[#174B35] block mt-0.5">
                    {String(fullViewBuyer.buyerType || "").trim().toLowerCase() === "other" &&
                    (fullViewBuyer.categoryRequest?.requestedName || fullViewBuyer.otherCategoryRequest?.requestedName)
                      ? `Other (${fullViewBuyer.categoryRequest?.requestedName || fullViewBuyer.otherCategoryRequest?.requestedName})`
                      : fullViewBuyer.buyerType || "—"}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7FAF4] border border-[#DDE7CE] sm:col-span-2">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">Street Address</span>
                  <span className="font-bold text-gray-900 block mt-0.5">{fullViewBuyer.address || "—"}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7FAF4] border border-[#DDE7CE]">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">State</span>
                  <span className="font-bold text-gray-900 block mt-0.5">{fullViewBuyer.state || "Tamil Nadu"}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7FAF4] border border-[#DDE7CE]">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">District &amp; PIN Code</span>
                  <span className="font-bold text-gray-900 block mt-0.5">
                    {[fullViewBuyer.district, fullViewBuyer.pinCode].filter(Boolean).join(" • ") || "—"}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7FAF4] border border-[#DDE7CE] sm:col-span-2">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">Aadhaar Number</span>
                  <span className="font-bold text-gray-900 font-mono block mt-0.5">
                    {fullViewBuyer.aadhaarNumber || "—"}
                  </span>
                </div>
              </div>

              {/* Relevant Category Compliance Answers */}
              {Array.isArray(fullViewBuyer.submittedUserData) && fullViewBuyer.submittedUserData.length > 0 && (
                <div className="pt-2 border-t border-emerald-100 space-y-2">
                  <span className="font-bold text-[#174B35] uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5 text-[#174B35]" />
                    <span>Category Compliance Inputs ({fullViewBuyer.submittedUserData.length})</span>
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {fullViewBuyer.submittedUserData.map((entry, idx) => (
                      <div
                        key={`${entry.section}-${entry.label}-${idx}`}
                        className="p-2.5 rounded-xl bg-gray-50 border border-gray-200/80 space-y-0.5"
                      >
                        <span className="text-[10px] font-bold text-gray-500 uppercase block">
                          {entry.label}
                        </span>
                        <span className="font-bold text-gray-900 block break-words">
                          {entry.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Payment & Farmer Quota Details (only when paid or payment history exists) */}
            {(fullViewBuyer.buyerPaid ||
              fullViewBuyer.isPaid ||
              (Array.isArray(fullViewBuyer.paymentHistory) && fullViewBuyer.paymentHistory.length > 0)) && (() => {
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
                <div className="p-3 sm:p-4 rounded-2xl bg-gray-50/90 border border-gray-200/80 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-black text-[#174B35] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-[#174B35]" />
                      <span>Payment &amp; Reveal Quota ({fullViewBuyer.sellersViewable || "0 / 10"})</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${isPaid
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
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Payment Date</span>
                      <span className="font-bold text-gray-800 block mt-0.5">{dateDisplay}</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Submitted Verification & Identity Certificates */}
            <div className="p-4 rounded-2xl bg-[#E8F0E3]/70 border border-[#729B59]/40 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-[#174B35] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-[#174B35]" />
                  <span>Submitted Verification &amp; Identity Certificates</span>
                </span>
              </div>
              <div className="divide-y divide-[#729B59]/20 pt-1">
                {Array.isArray(fullViewBuyer.certifications) && fullViewBuyer.certifications.length > 0 ? (
                  fullViewBuyer.certifications.map((doc, idx) => (
                    <div key={doc.id || doc.number || idx} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-gray-900">{doc.name || doc.documentType}</div>
                        <div className="text-[11px] text-gray-600 truncate">
                          {doc.fileName ? `${doc.fileName} • ` : ""}
                          {doc.number || doc.id} &bull; {doc.authority}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDocLoadError(false);
                          setPreviewDoc(doc);
                        }}
                        className="shrink-0 px-2.5 py-1 rounded-lg bg-white border border-[#729B59]/50 text-[#174B35] font-bold text-[11px] hover:bg-[#174B35] hover:text-white transition-colors cursor-pointer"
                      >
                        {doc.previewUrl || doc.url ? "View Document" : "Inspect Doc"}
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="py-2 text-gray-500 italic">No documents uploaded by this buyer yet.</p>
                )}
              </div>
            </div>

            {/* Administrative Decision & Remark Bar */}
            <div className="pt-4 border-t border-gray-100 space-y-3 text-xs">
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                  Admin Verification Remark (Optional &mdash; shown to Buyer)
                </label>
                <input
                  type="text"
                  value={adminRemarkInput}
                  onChange={(e) => setAdminRemarkInput(e.target.value)}
                  placeholder="Enter verification note or reason for rejection..."
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#174B35]/20 focus:border-[#174B35]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {(!autoBotEnabled || Boolean(fullViewBuyer.categoryRequest || fullViewBuyer.resolvedCategoryMapping)) &&
                  fullViewBuyer.status !== "Approved" &&
                  fullViewBuyer.status !== "Active" && (
                  <button
                    type="button"
                    disabled={
                      (fullViewBuyer.categoryRequest?.status === "PENDING" &&
                        fullViewBuyer.resolvedCategoryMapping?.stage !== "STAGE_2_SUBMITTED") ||
                      fullViewBuyer.status === "Details Required"
                    }
                    title={
                      fullViewBuyer.categoryRequest?.status === "PENDING" &&
                      fullViewBuyer.resolvedCategoryMapping?.stage !== "STAGE_2_SUBMITTED"
                        ? "Resolve the Custom Classification Request above first"
                        : fullViewBuyer.status === "Details Required"
                          ? "Waiting for Buyer to fill the new category compliance fields & upload required documents"
                          : "Approve & Request Payment"
                    }
                    onClick={() => handleApproveBuyer(fullViewBuyer.id, fullViewBuyer.name, adminRemarkInput.trim())}
                    className="px-5 py-2 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Check className="w-4 h-4" />
                    <span>Approve &amp; Request Payment</span>
                  </button>
                )}

                {(!autoBotEnabled || Boolean(fullViewBuyer.categoryRequest || fullViewBuyer.resolvedCategoryMapping)) &&
                  fullViewBuyer.status !== "Rejected" && (
                  <button
                    type="button"
                    onClick={() => handleRejectBuyer(fullViewBuyer.id, fullViewBuyer.name, adminRemarkInput.trim())}
                    className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold border border-red-200 transition-colors cursor-pointer"
                  >
                    Reject
                  </button>
                )}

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
        </div>
      )}

      {/* Centered Confirmation / Result Popup for Custom Buyer Classification */}
      {buyerApprovalPopup && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div
            className={`w-full ${buyerApprovalPopup.mode === "confirm" && buyerApprovalPopup.action === "CREATE_NEW"
                ? "max-w-lg text-left"
                : "max-w-md text-center"
              } rounded-2xl bg-white border border-gray-200 shadow-2xl p-6 space-y-4 my-auto animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto`}
          >
            <div
              className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center ${buyerApprovalPopup.mode === "error"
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
                    : buyerApprovalPopup.action === "MAP_EXISTING"
                      ? "Map Category & Request Buyer Details?"
                      : "Approve & Configure New Buyer Category"
                  : buyerApprovalPopup.mode === "success"
                    ? "Action Completed"
                    : "Action Failed"}
              </h3>
              {buyerApprovalPopup.mode === "confirm" ? (
                buyerApprovalPopup.action === "MAP_EXISTING" ? (
                  <div className="text-xs sm:text-sm text-gray-600 space-y-1.5 text-center">
                    <p>
                      Buyer: <strong className="text-gray-900">{buyerApprovalPopup.buyer?.businessName || buyerApprovalPopup.buyer?.name}</strong>
                    </p>
                    <p>
                      Map &ldquo;{buyerApprovalPopup.reqName}&rdquo; &rarr;{" "}
                      <strong className="text-[#174B35]">
                        {buyerCategories.find((c) => c.id === (buyerApprovalPopup.targetCategoryId || mapTargetCategoryId))?.name || "Existing Category"}
                      </strong>
                    </p>
                    <p className="text-xs text-gray-500">
                      Buyer status will change to <strong>Details Required</strong> so they can complete compliance questions &amp; upload documents before final approval.
                    </p>
                  </div>
                ) : buyerApprovalPopup.action === "CREATE_NEW" ? (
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

                    <QuantityLimitsEditor
                      entries={buyerApprovalPopup.quantityLimitsEntries || []}
                      setEntries={(updater) =>
                        setBuyerApprovalPopup((p) => ({
                          ...p,
                          quantityLimitsEntries:
                            typeof updater === "function"
                              ? updater(p.quantityLimitsEntries || [])
                              : updater,
                        }))
                      }
                    />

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
                    className={`px-5 py-2 rounded-xl text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer disabled:opacity-60 ${buyerApprovalPopup.action === "REJECT"
                        ? "bg-red-600 hover:bg-red-700"
                        : "bg-[#174B35] hover:bg-[#103A29]"
                      }`}
                  >
                    {resolvingBuyerOtherId
                      ? "Saving..."
                      : buyerApprovalPopup.action === "REJECT"
                        ? "Confirm Decline"
                        : "Confirm & Request Details"}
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

      {/* Buyer Document Preview Modal */}
      {previewDoc && (() => {
        const viewSrc = previewDoc.previewUrl || previewDoc.url || "";
        const fallbackSrc = previewDoc.url || previewDoc.previewUrl || "";
        const docHint = `${previewDoc.mimeType || ""} ${previewDoc.fileName || ""} ${previewDoc.storagePath || ""} ${previewDoc.url || ""}`.toLowerCase();
        const isPdf = previewDoc.mimeType === "application/pdf" || docHint.includes(".pdf");
        const isImage =
          previewDoc.mimeType?.startsWith("image/") ||
          /\.(png|jpe?g|webp|gif|bmp)(\?|$)/i.test(docHint);

        return (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
            <div className="bg-white rounded-3xl max-w-3xl w-full p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h4 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#174B35]" />
                  <span>Document Preview &bull; {previewDoc.name}</span>
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewDoc(null);
                    setDocLoadError(false);
                  }}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 text-lg font-bold cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {viewSrc && (
                <div className="rounded-2xl border border-gray-200 bg-gray-50 p-3">
                  {docLoadError ? (
                    <div className="p-6 text-center space-y-2">
                      <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
                      <p className="text-xs font-bold text-gray-800">Inline preview could not be rendered</p>
                    </div>
                  ) : isPdf ? (
                    <iframe src={viewSrc} title={previewDoc.fileName || previewDoc.name} className="w-full h-[60vh] rounded-xl bg-white" onError={() => setDocLoadError(true)} />
                  ) : isImage ? (
                    <div className="flex items-center justify-center bg-white rounded-xl p-2 min-h-[220px]">
                      <img
                        src={viewSrc}
                        alt={previewDoc.fileName || previewDoc.name}
                        className="max-h-[60vh] w-auto object-contain rounded-lg"
                        onError={(e) => {
                          if (fallbackSrc && e.currentTarget.src !== fallbackSrc) e.currentTarget.src = fallbackSrc;
                          else setDocLoadError(true);
                        }}
                      />
                    </div>
                  ) : (
                    <iframe src={viewSrc} title={previewDoc.fileName || previewDoc.name} className="w-full h-[60vh] rounded-xl bg-white" onError={() => setDocLoadError(true)} />
                  )}
                </div>
              )}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                {viewSrc && (
                  <div className="flex items-center gap-2">
                    <a href={fallbackSrc || viewSrc} target="_blank" rel="noopener noreferrer" className="px-3.5 py-2 rounded-xl bg-white border border-gray-300 text-gray-800 hover:bg-gray-50 text-xs font-bold inline-flex items-center gap-1.5">
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open in New Tab</span>
                    </a>
                    <a href={viewSrc} download={previewDoc.fileName || previewDoc.number || "document"} className="px-3.5 py-2 rounded-xl bg-white border border-gray-300 text-gray-800 hover:bg-gray-50 text-xs font-bold inline-flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </a>
                  </div>
                )}
                <button type="button" onClick={() => { setPreviewDoc(null); setDocLoadError(false); }} className="ml-auto px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer">
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
