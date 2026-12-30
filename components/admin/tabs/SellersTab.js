"use client";

import React, { useState, useEffect } from "react";
import { Search, Filter, ListFilter, CheckCircle2, AlertCircle, Eye, FileText, Check, Store, MapPin, X, Shield, CreditCard, ExternalLink, Download, Loader2, User, Mail, ClipboardList, Receipt, Sparkles, GitMerge, PlusCircle, Clock, ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import { updateAdminSeller, getSellerDocuments, getAdminCategories, resolveSellerCategoryRequest } from "@/services/adminApi";
import { emitCategorySyncEvent } from "@/services/categoryStorage";
import {
  ensureSellerAadhaarDoc,
  normalizeOnboardingFieldsPayload,
  normalizeFormFieldsPayload,
  uploadCategoryImageFile,
  CategoryImageField,
  DocumentRequirementsSelector,
  OnboardingSchemaBuilder,
  FormSchemaBuilder,
} from "./CategorySchemaFields";
import SellerUnlockRequestsAdminCard from "./SellerUnlockRequestsAdminCard";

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

export default function SellersTab({ sellers = [], setSellers, transactions = [], autoBotEnabled = false, onLogAction, onNotify, onCategoriesChanged }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedSeller, setSelectedSeller] = useState(sellers[0] || null);
  const [fullViewSeller, setFullViewSeller] = useState(null);
  const [sellerUserDocs, setSellerUserDocs] = useState([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [docLoadError, setDocLoadError] = useState(false);
  const [adminRemarkInput, setAdminRemarkInput] = useState("");
  const [paymentModalSeller, setPaymentModalSeller] = useState(null);
  const [sellerActionPopup, setSellerActionPopup] = useState(null);
  const [sellerCategories, setSellerCategories] = useState([]);
  const [auditMode, setAuditMode] = useState("MAP_EXISTING");
  const [mapTargetCategoryId, setMapTargetCategoryId] = useState("");
  const [mapSubcategoryInput, setMapSubcategoryInput] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategorySubcategories, setNewCategorySubcategories] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [newCategoryImageUrl, setNewCategoryImageUrl] = useState("");
  const [uploadingCatImg, setUploadingCatImg] = useState(false);
  const [newCategoryDocs, setNewCategoryDocs] = useState([{ type: "ID_PROOF", required: true }]);
  const [newCategoryOnboardingFields, setNewCategoryOnboardingFields] = useState([
    { label: "Are you GST Registered?", type: "yesno", required: false, optionsStr: "", followUpLabel: "GSTIN Number" },
  ]);
  const [newCategoryFormFields, setNewCategoryFormFields] = useState([
    { label: "Variety", type: "text", required: false, optionsStr: "" },
  ]);
  const [isResolvingCategory, setIsResolvingCategory] = useState(false);

  // Load live seller categories once for "Map to Existing Classification"
  useEffect(() => {
    let active = true;
    getAdminCategories("seller")
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data.filter((c) => c.isActive !== false) : [];
        setSellerCategories(rows);
        if (rows.length > 0) {
          setMapTargetCategoryId((prev) => prev || rows[0].id);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  // Fetch user-wise uploaded documents strictly for the opened seller (user_documents bucket)
  useEffect(() => {
    const userId = fullViewSeller?.userId;
    if (!userId) return;

    let cancelled = false;

    Promise.resolve()
      .then(() => {
        if (!cancelled) setIsLoadingDocs(true);
        return getSellerDocuments(userId);
      })
      .then((res) => {
        if (cancelled) return;
        if (res?.success && Array.isArray(res.data)) {
          setSellerUserDocs(res.data);
        } else {
          setSellerUserDocs([]);
        }
      })
      .catch(() => {
        if (!cancelled) setSellerUserDocs([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingDocs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fullViewSeller?.userId]);

  const openSellerDossier = (seller) => {
    setSelectedSeller(seller);
    setFullViewSeller(seller);
    setSellerUserDocs([]);
    setAdminRemarkInput(seller?.adminComments || "");
    const req = seller?.categoryRequest;
    setAuditMode("MAP_EXISTING");
    setMapTargetCategoryId(sellerCategories[0]?.id || "");
    setMapSubcategoryInput("");
    setNewCategoryName(req?.requestedName || "");
    setNewCategorySubcategories("");
    setNewCategoryDescription(req?.description || "");
    setNewCategoryImageUrl("");
    setNewCategoryDocs([{ type: "ID_PROOF", required: true }]);
    setNewCategoryOnboardingFields([
      { label: "Are you GST Registered?", type: "yesno", required: false, optionsStr: "", followUpLabel: "GSTIN Number" },
    ]);
    setNewCategoryFormFields([
      { label: "Variety", type: "text", required: false, optionsStr: "" },
    ]);
  };

  const handleResolveCustomCategory = async (actionOverride) => {
    if (!fullViewSeller) return;
    const action = actionOverride || auditMode;
    setIsResolvingCategory(true);
    try {
      const payload = {
        action,
        requestId: fullViewSeller.categoryRequest?.id || undefined,
        comments: adminRemarkInput.trim() || undefined,
        ...(action === "MAP_EXISTING"
          ? {
              targetCategoryId: mapTargetCategoryId,
              addSubcategoryName: mapSubcategoryInput.trim() || undefined,
            }
          : action === "CREATE_NEW"
            ? {
                categoryName: newCategoryName.trim(),
                subcategories: newCategorySubcategories
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
                description: newCategoryDescription.trim(),
                imageUrl: newCategoryImageUrl.trim(),
                showOnBuyerHome: true,
                requiredDocuments: ensureSellerAadhaarDoc(newCategoryDocs, "seller"),
                onboardingSchema: normalizeOnboardingFieldsPayload(newCategoryOnboardingFields),
                formSchema: normalizeFormFieldsPayload(newCategoryFormFields),
              }
            : {}),
      };

      const res = await resolveSellerCategoryRequest(fullViewSeller.id, payload);
      if (!res?.success) {
        if (onNotify) onNotify(res?.message || "Failed to process custom classification request.", "error");
        setIsResolvingCategory(false);
        return;
      }

      const result = res.data || {};
      const resolvedCatReq = result.categoryRequest || null;
      const resolvedCat = result.category || null;
      const nextStatus = action === "REJECT" ? "Rejected" : "Details Required";
      const nextSub = fullViewSeller.sellerPaid
        ? fullViewSeller.subscription
        : nextStatus === "Rejected"
          ? "Inactive (Not Billed)"
          : "Awaiting Seller Details";

      let nextSellerTypeLabel = fullViewSeller.sellerType || "";
      if (action !== "REJECT" && resolvedCat?.name) {
        const parts = String(fullViewSeller.sellerType || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .filter((p) => !/^other\b/i.test(p));
        if (!parts.includes(resolvedCat.name)) parts.push(resolvedCat.name);
        nextSellerTypeLabel = parts.join(", ");
      }

      if (action === "CREATE_NEW" && resolvedCat) {
        setSellerCategories((prev) =>
          prev.some((c) => c.id === resolvedCat.id) ? prev : [...prev, resolvedCat]
        );
        emitCategorySyncEvent();
        if (onCategoriesChanged) onCategoriesChanged(resolvedCat);
      } else if (action === "MAP_EXISTING" && resolvedCat && mapSubcategoryInput.trim()) {
        getAdminCategories("seller")
          .then((catRes) => {
            if (Array.isArray(catRes?.data)) {
              setSellerCategories(catRes.data.filter((c) => c.isActive !== false));
            }
          })
          .catch(() => null);
      }

      const patchSeller = (s) => {
        if (s.id !== fullViewSeller.id) return s;
        return {
          ...s,
          status: nextStatus,
          subscription: nextSub,
          sellerType: nextSellerTypeLabel,
          categoryRequest: resolvedCatReq,
          adminComments: resolvedCatReq?.adminNotes || adminRemarkInput.trim() || s.adminComments,
          insights: resolveInsights({ ...s, status: nextStatus, sellerType: nextSellerTypeLabel, insights: null }),
        };
      };

      if (setSellers) setSellers((prev) => prev.map(patchSeller));
      setFullViewSeller((prev) => (prev ? patchSeller(prev) : prev));
      setSelectedSeller((prev) => (prev && prev.id === fullViewSeller.id ? patchSeller(prev) : prev));

      if (onLogAction) {
        onLogAction(
          action === "REJECT"
            ? "Custom Category Rejected"
            : action === "CREATE_NEW"
              ? "New Category Approved"
              : "Custom Category Mapped",
          res.message || `Updated "${fullViewSeller.businessName}"`
        );
      }
      if (onNotify) onNotify(res.message || "Custom classification request updated!", action === "REJECT" ? "info" : "success");
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Error resolving custom classification request.", "error");
    } finally {
      setIsResolvingCategory(false);
    }
  };

  const closeSellerDossier = () => {
    setFullViewSeller(null);
    setSellerUserDocs([]);
    setIsLoadingDocs(false);
  };

  const filteredSellers = sellers.filter((seller) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      seller.businessName?.toLowerCase().includes(q) ||
      seller.username?.toLowerCase().includes(q) ||
      seller.contactName?.toLowerCase().includes(q) ||
      seller.sellerType?.toLowerCase().includes(q) ||
      seller.district?.toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === "All" ||
      seller.status?.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  const getPendingActionTimestamp = (seller) => {
    let latestTs = 0;
    if (seller.categoryRequest?.status === "PENDING") {
      const t = new Date(
        seller.categoryRequest.updatedAt || seller.categoryRequest.createdAt || 0
      ).getTime();
      if (t > latestTs) latestTs = t;
    }
    if (Array.isArray(seller.categoryUnlockRequests)) {
      for (const req of seller.categoryUnlockRequests) {
        const stage = String(req?.businessContext?.stage || "").toUpperCase();
        if (
          stage === "PENDING_ADMIN_CATEGORY_SETUP" ||
          stage === "AWAITING_FINAL_ADMIN_APPROVAL"
        ) {
          const t = new Date(req.updatedAt || req.createdAt || 0).getTime();
          if (t > latestTs) latestTs = t;
        }
      }
    }
    return latestTs;
  };

  const sortedSellers = [...filteredSellers].sort((a, b) => {
    if (sortBy === "name") {
      return String(a.businessName || "").localeCompare(String(b.businessName || ""));
    }
    if (sortBy === "newest") {
      const pa = getPendingActionTimestamp(a);
      const pb = getPendingActionTimestamp(b);
      if (pa > 0 || pb > 0) {
        if (pa !== pb) return pb - pa;
      }
    }
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return sortBy === "oldest" ? ta - tb : tb - ta;
  });

  const PAGE_SIZE = 10;
  const totalPages = Math.max(1, Math.ceil(sortedSellers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedSellers = sortedSellers.slice(startIndex, startIndex + PAGE_SIZE);

  const totalSellersCount = sellers.length;
  const approvedCount = sellers.filter((s) => s.status === "Approved").length;
  const approvedPct = totalSellersCount > 0 ? Math.round((approvedCount / totalSellersCount) * 100) : 0;
  const inReviewCount = sellers.filter((s) => s.status === "Pending Review").length;
  const pendingPaymentCount = sellers.filter((s) => !s.sellerPaid && !s.isPaid).length;

  const handleUpdateStatus = (id, newStatus, customComments = "") => {
    let currentName = selectedSeller?.businessName || id;
    const buildUpdatedSellerFields = (s) => {
      const nextSub = s.sellerPaid
        ? s.subscription
        : newStatus === "Approved"
          ? "Payment Requested"
          : newStatus === "Rejected" || newStatus === "Suspended"
            ? "Inactive (Not Billed)"
            : "Pre-Approval (Unpaid)";
      const nextInsights = resolveInsights({
        ...s,
        status: newStatus,
        insights: null,
      });
      return {
        ...s,
        status: newStatus,
        subscription: nextSub,
        insights: nextInsights,
        ...(customComments ? { adminComments: customComments } : {}),
      };
    };

    if (setSellers) {
      setSellers((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          currentName = s.businessName || id;
          return buildUpdatedSellerFields(s);
        })
      );
    }
    if (selectedSeller?.id === id) {
      setSelectedSeller((prev) => buildUpdatedSellerFields(prev));
    }
    if (id) {
      updateAdminSeller(id, {
        status: newStatus,
        ...(customComments ? { comments: customComments } : {}),
      }).catch((err) => {
        console.warn("Backend seller status update notification:", err);
      });
    }
    if (onLogAction) onLogAction(`Seller ${newStatus}`, `Marked "${currentName}" as ${newStatus}.`);
    setSellerActionPopup({
      mode: "success",
      title: newStatus === "Approved" ? "Seller Approved" : "Action Completed",
      message:
        newStatus === "Approved"
          ? `Seller "${currentName}" approved and payment requested.`
          : `Seller "${currentName}" marked as ${newStatus}.`,
    });
  };

  const resolveInsights = (seller) => {
    if (seller?.insights) return seller.insights;
    const status = seller?.status || "Pending Review";
    const fieldCount = Array.isArray(seller?.submittedUserData) ? seller.submittedUserData.length : 0;
    const docCount = Array.isArray(seller?.certifications) ? seller.certifications.length : 0;
    const total = Math.max(1, fieldCount + docCount);
    if (status === "Approved") {
      return {
        countLabel: `${total} INSIGHTS`,
        statusCue: seller?.sellerPaid ? "ACTIVE · VERIFIED & PAID" : "APPROVED · PAYMENT REQUESTED",
        progress: 100,
        tone: "approved",
      };
    }
    if (status === "Pending Review") {
      return {
        countLabel: `${total} INSIGHTS · ADMIN DECISION REQUIRED`,
        statusCue: `${docCount} docs • Ready for verification`,
        progress: 100,
        tone: "review",
      };
    }
    if (status === "Rejected" || status === "Suspended") {
      return {
        countLabel: `${total} INSIGHTS`,
        statusCue: status.toUpperCase(),
        progress: 100,
        tone: "rejected",
      };
    }
    return {
      countLabel: "Verifying submitted records...",
      statusCue: "Awaiting completion",
      progress: 45,
      tone: "pending",
    };
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-3 sm:p-4 shadow-2xs flex items-center gap-2.5 sm:gap-3.5">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Store className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-medium text-gray-500 truncate">Total Sellers</div>
            <div className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-tight">{totalSellersCount}</div>
            <div className="text-[10px] sm:text-[11px] text-gray-400 hidden sm:block">Active &amp; registered</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-3 sm:p-4 shadow-2xs flex items-center gap-2.5 sm:gap-3.5">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-medium text-gray-500 truncate">Approved</div>
            <div className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-tight">{approvedCount}</div>
            <div className="text-[10px] sm:text-[11px] text-gray-400 hidden sm:block">{approvedPct}% verified</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-3 sm:p-4 shadow-2xs flex items-center gap-2.5 sm:gap-3.5">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-sky-50 border border-sky-100 text-sky-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-medium text-gray-500 truncate">In Review</div>
            <div className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-tight">{inReviewCount}</div>
            <div className="text-[10px] sm:text-[11px] text-gray-400 hidden sm:block">Requires review</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-3 sm:p-4 shadow-2xs flex items-center gap-2.5 sm:gap-3.5">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gray-50 border border-gray-200/80 text-gray-600 flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-medium text-gray-500 truncate">Pending Payment</div>
            <div className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-tight">{pendingPaymentCount}</div>
            <div className="text-[10px] sm:text-[11px] text-gray-400 hidden sm:block">Awaiting clearance</div>
          </div>
        </div>
      </div>

      {/* Clean White Sellers Table Card */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-2xs overflow-hidden">
        {/* Top Filter, Sort & Search Toolbar */}
        <div className="p-4 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full sm:flex-1 min-w-0">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
            <input
              type="text"
              aria-label="Search business name, owner, or district"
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
                  <span>Search business name, owner, or district... &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
                  <span>Search business name, owner, or district... &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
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
              <option value="All">All Statuses ({sellers.length})</option>
              <option value="Pending Review">In Review ({inReviewCount})</option>
              <option value="Approved">Approved ({approvedCount})</option>
              <option value="Rejected">Rejected ({sellers.filter((s) => s.status === "Rejected").length})</option>
              <option value="Suspended">Suspended ({sellers.filter((s) => s.status === "Suspended").length})</option>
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

            <span className="text-xs font-medium text-gray-500 pl-1">
              {filteredSellers.length} {filteredSellers.length === 1 ? "Seller" : "Sellers"}
            </span>
          </div>
        </div>

        {/* Main Content */}
        {sellers.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#174B35] mx-auto flex items-center justify-center">
              <Store className="w-8 h-8" />
            </div>
            <div className="max-w-md mx-auto">
              <h3 className="text-base font-extrabold text-gray-900">No Sellers Registered Yet</h3>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                Cultivator and direct farm producer registrations will appear here for verification.
              </p>
            </div>
          </div>
        ) : filteredSellers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-bold text-gray-700">No matching sellers found</p>
            <p className="text-xs text-gray-400">Try adjusting your search or status filter.</p>
          </div>
        ) : (
          <>
            {/* Mobile Quick Status Pills */}
            <div className="md:hidden flex items-center gap-2 px-3.5 py-2.5 bg-white border-b border-gray-100 overflow-x-auto">
              {[
                { key: "All", label: `All ${sellers.length}` },
                { key: "Pending Review", label: `In review ${inReviewCount}` },
                { key: "Approved", label: `Approved ${approvedCount}` },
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
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      active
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
              {paginatedSellers.map((seller) => {
                const isApproved = seller.status === "Approved";
                const isDetailsRequired = seller.status === "Details Required";
                const isReview = seller.status === "Pending Review";
                const isRejectedOrSuspended = seller.status === "Rejected" || seller.status === "Suspended";
                const statusBadgeLabel = isApproved
                  ? "Approved"
                  : isDetailsRequired
                    ? "Details required"
                    : isReview
                      ? "In review"
                      : isRejectedOrSuspended
                        ? seller.status
                        : "Pending";
                const attempts = Array.isArray(seller.paymentAttempts) ? seller.paymentAttempts : [];
                const failedCount = attempts.filter((a) => String(a.status || "").toUpperCase() === "FAILED").length;
                const isPaid = Boolean(seller.sellerPaid || seller.isPaid);
                const paidAmt = seller.amount || seller.payment?.amount;
                const onboardingStep = isPaid ? 3 : isApproved ? 2 : 1;
                const barWidthPct = Math.round((onboardingStep / 3) * 100);
                const metaParts = [
                  seller.username || seller.contactName || null,
                  seller.district || null,
                  seller.sellerType || null,
                  seller.categoryRequest?.status === "PENDING" ? "Other (category request)" : null,
                ].filter(Boolean);

                return (
                  <div
                    key={seller.id}
                    onClick={() => openSellerDossier(seller)}
                    className="w-full min-w-0 bg-white rounded-2xl border border-gray-200/85 p-3.5 shadow-2xs space-y-2.5 hover:border-emerald-200 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold text-gray-900 leading-snug break-words">{seller.businessName}</div>
                        <div className="text-[11.5px] text-gray-500 leading-snug break-words mt-0.5">
                          {metaParts.join(" · ") || "—"}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          isApproved
                            ? "bg-[#E2F5EA] text-[#1D7A47]"
                            : isDetailsRequired
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : isReview
                                ? "bg-[#E3EDFA] text-[#2F66B0]"
                                : isRejectedOrSuspended
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {statusBadgeLabel}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPaymentModalSeller(seller);
                        }}
                        className={`text-xs font-bold cursor-pointer ${
                          isPaid
                            ? "text-gray-900"
                            : isApproved
                              ? "text-[#174B35]"
                              : failedCount > 0
                                ? "text-rose-700"
                                : "text-gray-800"
                        }`}
                      >
                        {isPaid
                          ? `${paidAmt ? `₹${paidAmt} ` : ""}paid`
                          : isApproved
                            ? "Payment requested"
                            : failedCount > 0
                              ? `Failed (${failedCount})`
                              : "Unpaid"}
                      </button>

                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <span className="text-[11px] font-medium text-gray-500 mr-0.5">
                          Step {onboardingStep} of 3
                        </span>
                        <button
                          type="button"
                          onClick={() => openSellerDossier(seller)}
                          className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-gray-600 flex items-center justify-center cursor-pointer"
                          aria-label="Inspect seller"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {!autoBotEnabled && (
                          <button
                            type="button"
                            disabled={seller.status === "Approved"}
                            onClick={() => {
                              if (seller.categoryRequest?.status === "PENDING") {
                                openSellerDossier(seller);
                                return;
                              }
                              handleUpdateStatus(seller.id, "Approved");
                            }}
                            className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-[#1D7A47] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                            aria-label="Approve seller"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isApproved
                            ? "bg-[#1D7A47]"
                            : isDetailsRequired
                              ? "bg-amber-600"
                              : isReview
                                ? "bg-[#2F66B0]"
                                : isRejectedOrSuspended
                                  ? "bg-rose-500"
                                  : "bg-amber-500"
                        }`}
                        style={{ width: `${barWidthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block w-full overflow-x-auto">
              <table className="w-full min-w-[820px] table-fixed text-left border-collapse">
                <thead>
                  <tr className="bg-[#EEF0EA] border-b border-gray-200/90 text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                    <th className="py-3.5 pl-4 pr-2 w-[9%]">ID</th>
                    <th className="py-3.5 px-2 w-[16%]">Business Name</th>
                    <th className="py-3.5 px-2 w-[10%]">Owner</th>
                    <th className="py-3.5 px-2 w-[10%]">Location</th>
                    <th className="py-3.5 px-2 w-[14%]">Category</th>
                    <th className="py-3.5 px-2 w-[9%]">Status</th>
                    <th className="py-3.5 px-2 w-[10%]">Payment</th>
                    <th className="py-3.5 px-2 w-[12%]">Insights</th>
                    <th className="py-3.5 pl-2 pr-4 text-right w-[10%]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedSellers.map((seller) => {
                    const insight = resolveInsights(seller);
                    const isApproved = seller.status === "Approved";
                    const isDetailsRequired = seller.status === "Details Required";
                    const isReview = seller.status === "Pending Review";
                    const isRejectedOrSuspended = seller.status === "Rejected" || seller.status === "Suspended";
                    const statusBadgeLabel = isApproved
                      ? "Approved"
                      : isDetailsRequired
                        ? "Details Required"
                        : isReview
                          ? "In Review"
                          : isRejectedOrSuspended
                            ? seller.status
                            : "Pending";

                    const attempts = Array.isArray(seller.paymentAttempts) ? seller.paymentAttempts : [];
                    const failedCount = attempts.filter((a) => String(a.status || "").toUpperCase() === "FAILED").length;
                    const isPaid = Boolean(seller.sellerPaid || seller.isPaid);
                    const paidAmt = seller.amount || seller.payment?.amount;
                    const onboardingStep = isPaid ? 3 : isApproved ? 2 : 1;
                    const barWidthPct = Math.round((onboardingStep / 3) * 100);
                    const displayId = seller.sellerCode || (seller.id ? String(seller.id).slice(0, 8).toUpperCase() : "—");

                    return (
                      <tr
                        key={seller.id}
                        onClick={() => openSellerDossier(seller)}
                        className="hover:bg-gray-50/80 transition-colors cursor-pointer group"
                      >
                        {/* ID */}
                        <td className="py-4 pl-4 pr-2 align-middle">
                          <span className="block text-xs font-medium text-gray-500 font-mono truncate" title={displayId}>
                            {displayId}
                          </span>
                        </td>

                        {/* BUSINESS NAME */}
                        <td className="py-4 px-2 align-middle">
                          <div className="text-xs sm:text-[13px] font-bold text-gray-900 group-hover:text-[#1D7A47] transition-colors flex items-center gap-1.5 flex-wrap">
                            <span className="truncate max-w-full" title={seller.businessName}>{seller.businessName}</span>
                            {(seller.categoryRequest?.status === "PENDING" ||
                              (Array.isArray(seller.categoryUnlockRequests) &&
                                seller.categoryUnlockRequests.some((r) =>
                                  ["PENDING_ADMIN_CATEGORY_SETUP", "AWAITING_FINAL_ADMIN_APPROVAL"].includes(
                                    String(r.businessContext?.stage || "").toUpperCase()
                                  )
                                ))) && (
                              <span
                                title="Category / Unlock Request Pending"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200"
                              >
                                <Sparkles className="w-2.5 h-2.5" />
                                <span>Category Req</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* OWNER */}
                        <td className="py-4 px-2 align-middle">
                          <span className="block text-xs text-gray-700 truncate" title={seller.username || seller.contactName || "—"}>
                            {seller.username || seller.contactName || "—"}
                          </span>
                        </td>

                        {/* LOCATION */}
                        <td className="py-4 px-2 align-middle">
                          <span className="block text-xs text-gray-600 truncate" title={seller.district || "—"}>
                            {seller.district || "—"}
                          </span>
                        </td>

                        {/* CATEGORY */}
                        <td className="py-4 px-2 align-middle">
                          <span
                            title={seller.sellerType || "—"}
                            className="inline-block max-w-full truncate px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#F1F2E9] text-[#555B44] border border-[#E5E6DC]"
                          >
                            {seller.sellerType || "—"}
                          </span>
                        </td>

                        {/* STATUS */}
                        <td className="py-4 px-2 align-middle">
                          <span
                            className={`inline-flex items-center justify-center px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap ${
                              isApproved
                                ? "bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]"
                                : isReview
                                  ? "bg-[#E3EDFA] text-[#2F66B0] border border-[#CCDCF4]"
                                  : isRejectedOrSuspended
                                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                                    : "bg-gray-100 text-gray-600 border border-gray-200"
                            }`}
                          >
                            {statusBadgeLabel}
                          </span>
                        </td>

                        {/* PAYMENT */}
                        <td
                          className="py-4 px-2 align-middle"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPaymentModalSeller(seller);
                          }}
                        >
                          <button
                            type="button"
                            title="View Payment History"
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-opacity hover:opacity-85 ${
                              isPaid
                                ? "bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]"
                                : isApproved
                                  ? "bg-[#E3EDFA] text-[#2F66B0] border border-[#CCDCF4]"
                                  : failedCount > 0
                                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                                    : "bg-[#F3F4F6] text-[#4B5563] border border-[#E5E7EB]"
                            }`}
                          >
                            {isPaid && <CreditCard className="w-3 h-3 shrink-0" />}
                            <span>
                              {isPaid
                                ? `${paidAmt ? `₹${paidAmt} ` : ""}Paid`
                                : isApproved
                                  ? "Requested"
                                  : failedCount > 0
                                    ? `Failed (${failedCount})`
                                    : "Unpaid"}
                            </span>
                          </button>
                        </td>

                        {/* INSIGHTS */}
                        <td className="py-4 px-2 align-middle">
                          <div className="space-y-1.5 w-full">
                            <div
                              className={`text-xs font-semibold flex items-center gap-1.5 ${
                                isApproved
                                  ? "text-[#1D7A47]"
                                  : isReview
                                    ? "text-[#2F66B0]"
                                    : isRejectedOrSuspended
                                      ? "text-rose-700"
                                      : "text-gray-600"
                              }`}
                            >
                              {insight.tone === "pending" && (
                                <span className="inline-block w-3 h-3 rounded-full border-2 border-amber-500 border-t-transparent animate-spin shrink-0" />
                              )}
                              <span className="truncate">Step {onboardingStep} / 3</span>
                            </div>

                            <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isApproved
                                    ? "bg-[#38A169]"
                                    : isReview
                                      ? "bg-[#4A90E2]"
                                      : isRejectedOrSuspended
                                        ? "bg-rose-500"
                                        : "bg-amber-400"
                                }`}
                                style={{ width: `${barWidthPct}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* ACTIONS */}
                        <td className="py-4 pl-2 pr-4 text-right align-middle">
                          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              title="Inspect Previously Given User Data"
                              onClick={() => openSellerDossier(seller)}
                              className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-gray-900 hover:bg-gray-50 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {!autoBotEnabled && (
                              <>
                                <button
                                  type="button"
                                  disabled={seller.status === "Approved"}
                                  title={
                                    seller.status === "Approved"
                                      ? "Already Approved"
                                      : seller.categoryRequest?.status === "PENDING"
                                        ? "Inspect & resolve custom category request first"
                                        : "Approve Seller"
                                  }
                                  onClick={() => {
                                    if (seller.categoryRequest?.status === "PENDING") {
                                      openSellerDossier(seller);
                                      if (onNotify) {
                                        onNotify(
                                          `Review "${seller.categoryRequest.requestedName}" classification request first.`,
                                          "info"
                                        );
                                      }
                                      return;
                                    }
                                    handleUpdateStatus(seller.id, "Approved");
                                  }}
                                  className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-[#1D7A47] hover:bg-[#E2F5EA] hover:border-[#CBEAD7] disabled:opacity-45 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  disabled={seller.status === "Rejected"}
                                  title={seller.status === "Rejected" ? "Already Rejected" : "Reject Application"}
                                  onClick={() => handleUpdateStatus(seller.id, "Rejected")}
                                  className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-rose-500 hover:bg-rose-50 hover:border-rose-200 disabled:opacity-45 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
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
                Showing {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, sortedSellers.length)} of {sortedSellers.length} Sellers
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

      {/* Verification Document Modal */}
      {previewDoc && (() => {
        const viewSrc = previewDoc.previewUrl || previewDoc.url || "";
        const fallbackSrc = previewDoc.url || previewDoc.previewUrl || "";
        const docHint = `${previewDoc.mimeType || ""} ${previewDoc.fileName || ""} ${previewDoc.storagePath || ""} ${previewDoc.url || ""}`.toLowerCase();
        const isPdf = previewDoc.mimeType === "application/pdf" || docHint.includes(".pdf");
        const isImage =
          previewDoc.mimeType?.startsWith("image/") ||
          /\.(png|jpe?g|webp|gif|bmp)(\?|$)/i.test(docHint);

        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                <div>
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">Document Type</span>
                  <span className="font-bold text-gray-900">{previewDoc.name}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">Document ID / File</span>
                  <span className="font-semibold text-gray-900 break-all">{previewDoc.fileName || previewDoc.number}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">Status / Authority</span>
                  <span className="font-semibold text-[#174B35]">{previewDoc.validity || previewDoc.status} &bull; {previewDoc.authority}</span>
                </div>
              </div>

              {viewSrc ? (
                <div className="rounded-2xl border border-gray-200 bg-gray-50 p-3 space-y-3">
                  {docLoadError ? (
                    <div className="p-6 text-center space-y-2">
                      <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
                      <p className="text-xs font-bold text-gray-800">Inline preview could not be rendered</p>
                      <p className="text-[11px] text-gray-500">Use the Open in New Tab button below to view directly from storage.</p>
                    </div>
                  ) : isPdf ? (
                    <iframe
                      src={viewSrc}
                      title={previewDoc.fileName || previewDoc.name}
                      className="w-full h-[60vh] rounded-xl border border-gray-200 bg-white"
                      onError={() => setDocLoadError(true)}
                    />
                  ) : isImage ? (
                    <div className="flex items-center justify-center bg-white rounded-xl border border-gray-200 p-2 min-h-[220px]">
                      <img
                        src={viewSrc}
                        alt={previewDoc.fileName || previewDoc.name}
                        className="max-h-[60vh] w-auto object-contain rounded-lg"
                        onError={(e) => {
                          if (fallbackSrc && e.currentTarget.src !== fallbackSrc) {
                            e.currentTarget.src = fallbackSrc;
                          } else {
                            setDocLoadError(true);
                          }
                        }}
                      />
                    </div>
                  ) : (
                    <iframe
                      src={viewSrc}
                      title={previewDoc.fileName || previewDoc.name}
                      className="w-full h-[60vh] rounded-xl border border-gray-200 bg-white"
                      onError={() => setDocLoadError(true)}
                    />
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#E8F0E3]/60 border border-[#729B59]/30 text-center">
                  <CheckCircle2 className="w-8 h-8 text-[#174B35] mx-auto mb-1" />
                  <p className="text-xs font-bold text-[#174B35]">Metadata Verification Record</p>
                  <p className="text-[11px] text-gray-500">No uploaded file attached to this compliance entry.</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                <div className="flex items-center gap-2">
                  {viewSrc && (
                    <>
                      <a
                        href={fallbackSrc || viewSrc}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-white border border-gray-300 text-gray-800 hover:bg-gray-50 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open in New Tab</span>
                      </a>
                      <a
                        href={viewSrc}
                        download={previewDoc.fileName || previewDoc.number || "document"}
                        className="px-3.5 py-2 rounded-xl bg-white border border-gray-300 text-gray-800 hover:bg-gray-50 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </a>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewDoc(null);
                      setDocLoadError(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewDoc(null);
                      setDocLoadError(false);
                      if (onNotify) onNotify(`Certificate "${previewDoc.name}" confirmed verified`);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#174B35] text-white text-xs font-bold hover:bg-[#103A29] cursor-pointer"
                  >
                    Confirm Verification
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ======================================================== */}
      {/* 🚀 SELLER FULL VIEW CARD MODAL                           */}
      {/* ======================================================== */}
      {fullViewSeller && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200 shadow-2xl max-w-2xl w-full p-4 sm:p-7 space-y-4 sm:space-y-5 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-2 border-b border-gray-100 pb-3.5 sm:pb-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      fullViewSeller.status === "Approved"
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : fullViewSeller.status === "Pending Review"
                        ? "bg-amber-100 text-amber-800 border border-amber-200"
                        : "bg-red-100 text-red-800 border border-red-200"
                    }`}
                  >
                    &bull; {fullViewSeller.status}
                  </span>
                  <span className="text-[11px] font-mono text-gray-400 truncate">
                    {fullViewSeller.id}
                  </span>
                </div>
                <h3 className="text-lg sm:text-2xl font-black text-gray-900 tracking-tight break-words">
                  {fullViewSeller.businessName}
                </h3>
              </div>

              <button
                type="button"
                onClick={closeSellerDossier}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Registration Details (User Account) */}
            <div className="p-3 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5 sm:space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-black text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#174B35]" />
                  <span>Registration Details</span>
                </span>
                {fullViewSeller.applicationId && (
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-mono text-[10.5px] font-bold text-slate-700">
                    {fullViewSeller.applicationId}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5">
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70 min-w-0">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Username</span>
                  <span className="font-bold text-gray-900 block mt-0.5 truncate">{fullViewSeller.username || fullViewSeller.contactName || "—"}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70 min-w-0">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Mobile Number</span>
                  <span className="font-bold text-gray-900 block mt-0.5 truncate">{fullViewSeller.phone || "—"}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70 col-span-2 sm:col-span-1 min-w-0">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Submitted Date</span>
                  <span className="font-bold text-gray-900 block mt-0.5">
                    {fullViewSeller.applicationSubmittedAt
                      ? new Date(fullViewSeller.applicationSubmittedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                      : fullViewSeller.registeredDate}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70 col-span-2 sm:col-span-3 min-w-0">
                  <span className="text-[10px] font-bold text-gray-400 uppercase flex items-center gap-1 flex-wrap">
                    <Mail className="w-3 h-3" />
                    <span>Email Address</span>
                    {fullViewSeller.emailVerified && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 font-bold">Verified</span>
                    )}
                  </span>
                  <span className="font-bold text-gray-900 block mt-0.5 truncate">{fullViewSeller.email || "—"}</span>
                </div>
              </div>
            </div>

            {/* Additional Category Unlock & "Other" Requests (Post-Onboarding) */}
            <SellerUnlockRequestsAdminCard
              seller={fullViewSeller}
              sellerCategories={sellerCategories}
              onNotify={onNotify}
              onPreviewDoc={(doc) => {
                setDocLoadError(false);
                setPreviewDoc(doc);
              }}
              onUpdated={(nextList) => {
                setFullViewSeller((prev) =>
                  prev ? { ...prev, categoryUnlockRequests: nextList } : prev
                );
                setSellers((prev) =>
                  prev.map((s) =>
                    s.id === fullViewSeller.id
                      ? { ...s, categoryUnlockRequests: nextList }
                      : s
                  )
                );
              }}
            />

            {/* Custom "Other" Classification Review Audit Card */}
            {(fullViewSeller.categoryRequest || /\bother\b/i.test(String(fullViewSeller.sellerType || ""))) && (
              <div className="p-3 sm:p-4 rounded-2xl bg-amber-50/70 border border-amber-300/80 space-y-2.5 sm:space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-black text-amber-950 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-600" />
                    <span>Custom Classification (&ldquo;Other&rdquo;) Request Audit</span>
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      fullViewSeller.categoryRequest?.status === "REJECTED"
                        ? "bg-red-100 text-red-700"
                        : fullViewSeller.categoryRequest?.status === "MAPPED_EXISTING" ||
                            fullViewSeller.categoryRequest?.status === "APPROVED_NEW"
                          ? "bg-emerald-100 text-[#174B35]"
                          : "bg-amber-200/80 text-amber-900"
                    }`}
                  >
                    {fullViewSeller.categoryRequest?.status === "MAPPED_EXISTING"
                      ? `Mapped -> ${fullViewSeller.categoryRequest.resolvedCategoryName || "Existing"}`
                      : fullViewSeller.categoryRequest?.status === "APPROVED_NEW"
                        ? `Created New -> ${fullViewSeller.categoryRequest.resolvedCategoryName || "Category"}`
                        : fullViewSeller.categoryRequest?.status === "REJECTED"
                          ? "Rejected"
                          : "Pending Admin Decision"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-2.5 rounded-xl bg-white border border-amber-200">
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">
                      Seller Proposed Classification Name
                    </span>
                    <span className="font-bold text-gray-900 block mt-0.5 text-sm">
                      {fullViewSeller.categoryRequest?.requestedName ||
                        fullViewSeller.rawProfilePayload?.otherCategoryName ||
                        fullViewSeller.rawCategoryDetails?.otherCategoryRequest?.requestedName ||
                        "Custom Classification"}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-amber-200">
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">
                      Products / Activity Description
                    </span>
                    <span className="font-semibold text-gray-800 block mt-0.5">
                      {fullViewSeller.categoryRequest?.description ||
                        fullViewSeller.rawProfilePayload?.otherCategoryDescription ||
                        fullViewSeller.rawProfilePayload?.otherActivity ||
                        fullViewSeller.rawCategoryDetails?.otherCategoryRequest?.description ||
                        "—"}
                    </span>
                  </div>
                </div>

                {(!fullViewSeller.categoryRequest || fullViewSeller.categoryRequest.status === "PENDING") && (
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
                            {sellerCategories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name} (₹{cat.priceRupees || 365})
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
                            placeholder="e.g. Forest Honey (optional)"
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
                            placeholder="e.g. Apiculture & Natural Honey"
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
                            placeholder="e.g. Raw Honey, Beeswax, Royal Jelly"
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
                            placeholder="Short description shown on onboarding & marketplace"
                            className="w-full h-9 px-3 rounded-xl border border-gray-300 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#174B35]"
                          />
                        </div>
                        <div className="sm:col-span-2 pt-1 space-y-3.5 border-t border-amber-200/70">
                          <CategoryImageField
                            imageUrl={newCategoryImageUrl}
                            onChangeUrl={setNewCategoryImageUrl}
                            onUploadFile={(file) =>
                              uploadCategoryImageFile(file, {
                                setUploading: setUploadingCatImg,
                                onUrl: setNewCategoryImageUrl,
                                onNotify,
                              })
                            }
                            uploading={uploadingCatImg}
                            alt={newCategoryName || "New Category"}
                          />
                          <DocumentRequirementsSelector
                            role="seller"
                            docs={newCategoryDocs}
                            setDocs={setNewCategoryDocs}
                          />
                          <OnboardingSchemaBuilder
                            role="seller"
                            fields={newCategoryOnboardingFields}
                            setFields={setNewCategoryOnboardingFields}
                          />
                          <FormSchemaBuilder
                            fields={newCategoryFormFields}
                            setFields={setNewCategoryFormFields}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isResolvingCategory}
                        onClick={() => handleResolveCustomCategory("REJECT")}
                        className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold border border-red-200 cursor-pointer disabled:opacity-50"
                      >
                        Reject Irrelevant Request
                      </button>
                      <button
                        type="button"
                        disabled={isResolvingCategory}
                        onClick={() => handleResolveCustomCategory(auditMode)}
                        className="px-4 py-2 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {isResolvingCategory ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {auditMode === "CREATE_NEW"
                            ? "Approve Category & Request Seller Details"
                            : "Map Category & Request Seller Details"}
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
                  <span className="font-bold text-gray-900 block mt-0.5">{fullViewSeller.businessName || "—"}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7FAF4] border border-[#DDE7CE]">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">Seller Classification</span>
                  <span className="font-bold text-[#174B35] block mt-0.5">{fullViewSeller.sellerType || "—"}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7FAF4] border border-[#DDE7CE] sm:col-span-2">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">Street Address</span>
                  <span className="font-bold text-gray-900 block mt-0.5">{fullViewSeller.streetAddress || fullViewSeller.address || "—"}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7FAF4] border border-[#DDE7CE]">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">State</span>
                  <span className="font-bold text-gray-900 block mt-0.5">{fullViewSeller.state || "Tamil Nadu"}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7FAF4] border border-[#DDE7CE]">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">District &amp; PIN Code</span>
                  <span className="font-bold text-gray-900 block mt-0.5">
                    {[fullViewSeller.district || fullViewSeller.village, fullViewSeller.pinCode].filter(Boolean).join(" • ") || "—"}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7FAF4] border border-[#DDE7CE] sm:col-span-2">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">Aadhaar Number</span>
                  <span className="font-bold text-gray-900 font-mono block mt-0.5">{fullViewSeller.aadhaarNumber || "—"}</span>
                </div>
              </div>

              {/* Relevant Category Compliance Answers (Only if seller actually answered any) */}
              {Array.isArray(fullViewSeller.submittedUserData) && fullViewSeller.submittedUserData.length > 0 && (
                <div className="pt-2 border-t border-emerald-100 space-y-2">
                  <span className="font-bold text-[#174B35] uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5 text-[#174B35]" />
                    <span>Category Compliance Inputs ({fullViewSeller.submittedUserData.length})</span>
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {fullViewSeller.submittedUserData.map((entry, idx) => (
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

            {/* Verification Documents & Land Records (Strictly User-Wise) */}
            <div className="p-4 rounded-2xl bg-[#E8F0E3]/70 border border-[#729B59]/40 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-[#174B35] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-[#174B35]" />
                  <span>Submitted Land &amp; Identity Certificates</span>
                </span>
                {isLoadingDocs && (
                  <span className="text-[11px] font-semibold text-[#174B35] flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Loading user docs...</span>
                  </span>
                )}
              </div>
              <div className="divide-y divide-[#729B59]/20 pt-1">
                {(() => {
                  // Merge user-wise fetched documents from user_documents bucket with any static compliance metadata
                  const fetchedIds = new Set(sellerUserDocs.map((d) => d.documentId || d.id));
                  const metadataOnly = (fullViewSeller.certifications || []).filter(
                    (c) => !c.url && !c.previewUrl && !fetchedIds.has(c.number) && c.name !== "Cultivator Onboarding Record" && c.name !== "Verified Seller Membership"
                  );
                  const displayDocs =
                    sellerUserDocs.length > 0
                      ? [...sellerUserDocs, ...metadataOnly]
                      : fullViewSeller.certifications || [];

                  if (displayDocs.length === 0) {
                    return (
                      <p className="py-2 text-gray-500 italic">
                        No documents uploaded by this seller yet.
                      </p>
                    );
                  }

                  return displayDocs.map((doc, idx) => (
                    <div key={doc.id || doc.number || idx} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-gray-900">{doc.name || doc.documentType}</div>
                        <div className="text-[11px] text-gray-600 truncate">
                          {doc.fileName ? `${doc.fileName} • ` : ""}{doc.number || doc.id} &bull; {doc.authority}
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
                  ));
                })()}
              </div>
            </div>

            {/* Administrative Decision & Remark Bar */}
            <div className="pt-4 border-t border-gray-100 space-y-3 text-xs">
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                  Admin Verification Remark (Optional — shown to Seller)
                </label>
                <input
                  type="text"
                  value={adminRemarkInput}
                  onChange={(e) => setAdminRemarkInput(e.target.value)}
                  placeholder="Enter verification note or reason for rejection..."
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#174B35]/20 focus:border-[#174B35]"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2">
                {(!autoBotEnabled || Boolean(fullViewSeller.categoryRequest)) &&
                  fullViewSeller.status !== "Approved" && (
                  <button
                    type="button"
                    disabled={
                      fullViewSeller.categoryRequest?.status === "PENDING" ||
                      fullViewSeller.status === "Details Required"
                    }
                    title={
                      fullViewSeller.categoryRequest?.status === "PENDING"
                        ? "Resolve the Custom Classification Request above first"
                        : fullViewSeller.status === "Details Required"
                          ? "Waiting for Seller to fill the new category compliance fields & upload required documents"
                          : "Approve & Request Payment"
                    }
                    onClick={() => {
                      handleUpdateStatus(fullViewSeller.id, "Approved", adminRemarkInput.trim());
                      setFullViewSeller((p) => ({
                        ...p,
                        status: "Approved",
                        subscription: p.sellerPaid ? p.subscription : "Payment Requested",
                        ...(adminRemarkInput.trim() ? { adminComments: adminRemarkInput.trim() } : {}),
                      }));
                    }}
                    className="w-full sm:w-auto justify-center px-5 py-2.5 sm:py-2 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Check className="w-4 h-4" />
                    <span>Approve &amp; Request Payment</span>
                  </button>
                )}

                {(!autoBotEnabled || Boolean(fullViewSeller.categoryRequest)) &&
                  fullViewSeller.status !== "Rejected" && (
                  <button
                    type="button"
                    onClick={() => {
                      handleUpdateStatus(fullViewSeller.id, "Rejected", adminRemarkInput.trim());
                      setFullViewSeller((p) => ({
                        ...p,
                        status: "Rejected",
                        subscription: p.sellerPaid ? p.subscription : "Inactive (Not Billed)",
                        ...(adminRemarkInput.trim() ? { adminComments: adminRemarkInput.trim() } : {}),
                      }));
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold border border-red-200 transition-colors cursor-pointer"
                  >
                    Reject
                  </button>
                )}

                <button
                  type="button"
                  onClick={closeSellerDossier}
                  className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DEDICATED PAYMENT DETAILS & HISTORY MODAL                */}
      {/* ======================================================== */}
      {paymentModalSeller && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-2xl max-w-xl w-full p-6 space-y-5 animate-in zoom-in-95 duration-200 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-gray-100 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#174B35] uppercase tracking-wider">
                  <Receipt className="w-4 h-4" />
                  <span>Payment Details &amp; History</span>
                </div>
                <h3 className="text-lg sm:text-xl font-black text-gray-900">
                  {paymentModalSeller.businessName}
                </h3>
                <p className="text-xs text-gray-500">
                  {paymentModalSeller.username || paymentModalSeller.contactName} &bull; {paymentModalSeller.sellerType}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalSeller(null)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-800 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Active Payment Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs bg-gray-50 p-4 rounded-2xl border border-gray-200/80">
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Billing Status</span>
                <span className="font-black text-[#174B35] mt-0.5 block">
                  {paymentModalSeller.sellerPaid
                    ? "Payment Verified"
                    : paymentModalSeller.status === "Approved"
                      ? "Payment Requested"
                      : "Pre-Approval (Unpaid)"}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Amount Paid</span>
                <span className="font-black text-gray-900 mt-0.5 block">
                  {paymentModalSeller.amount ? `₹${paymentModalSeller.amount}` : "—"}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Invoice No</span>
                <span className="font-mono font-bold text-gray-800 mt-0.5 block truncate">
                  {paymentModalSeller.invoiceNumber || "—"}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-2">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Transaction Reference</span>
                <span className="font-mono font-bold text-gray-800 mt-0.5 block truncate">
                  {paymentModalSeller.transactionId || "—"}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Paid Date</span>
                <span className="font-bold text-gray-800 mt-0.5 block">
                  {paymentModalSeller.paidAt
                    ? new Date(paymentModalSeller.paidAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                    : "—"}
                </span>
              </div>
            </div>

            {/* Payment Attempts Timeline */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-gray-800 uppercase tracking-wider">
                  Transaction &amp; Retry History ({Array.isArray(paymentModalSeller.paymentAttempts) ? paymentModalSeller.paymentAttempts.length : 0})
                </span>
              </div>

              {Array.isArray(paymentModalSeller.paymentAttempts) && paymentModalSeller.paymentAttempts.length > 0 ? (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {paymentModalSeller.paymentAttempts.map((att, idx) => (
                    <div
                      key={att.id || idx}
                      className="p-3 rounded-xl border border-gray-200 bg-white flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-mono font-bold text-gray-900 truncate">
                          {att.transactionId || att.orderId || att.id}
                        </div>
                        <div className="text-[11px] text-gray-500">
                          {att.plan || "Seller Membership"} &bull; {att.method || "Razorpay"}
                        </div>
                        <div className="text-[10px] text-gray-400">
                          {att.paidAt || att.createdAt
                            ? new Date(att.paidAt || att.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
                            : "—"}
                        </div>
                        {att.failureReason && att.status !== "CONFIRMED" && (
                          <div className="text-[11px] text-rose-600 font-semibold mt-1">
                            Reason: {att.failureReason}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <div className="font-black text-gray-900">₹{att.amount || 365}</div>
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md font-bold text-[10px] ${
                            att.status === "CONFIRMED"
                              ? "bg-emerald-100 text-emerald-800"
                              : att.status === "FAILED"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {att.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-gray-50 border border-dashed border-gray-200 text-center text-xs text-gray-500">
                  No payment orders initiated yet for this seller.
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = paymentModalSeller;
                  setPaymentModalSeller(null);
                  openSellerDossier(target);
                }}
                className="px-4 py-2 rounded-xl border border-[#174B35]/30 text-[#174B35] hover:bg-[#E8F0E3] text-xs font-bold cursor-pointer"
              >
                Open Full Seller Profile
              </button>
              <button
                type="button"
                onClick={() => setPaymentModalSeller(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {sellerActionPopup && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl border border-gray-200 animate-in zoom-in-95 duration-150 space-y-4">
            <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center bg-emerald-100 text-[#174B35]">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-gray-900">
              {sellerActionPopup.title || "Action Completed"}
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              {sellerActionPopup.message}
            </p>
            <button
              type="button"
              onClick={() => setSellerActionPopup(null)}
              className="w-full sm:w-auto px-6 py-2 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
