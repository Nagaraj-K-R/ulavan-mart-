"use client";

import React, { useState, useEffect } from "react";
import {
  Search,
  CheckCircle,
  XCircle,
  ShieldCheck,
  Tag,
  Edit2,
  Check,
  Trash2,
  PackageCheck,
  Plus,
  Eye,
  X,
  Store,
  MapPin,
  Maximize2,
  Layers,
  Scale,
  ReceiptIndianRupee,
  Calendar,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Sparkles,
  LayoutGrid,
  Table2,
  PauseCircle,
} from "lucide-react";
import { getSellerCategories, saveSellerCategories } from "@/services/categoryStorage";
import { getAdminCategories, updateAdminProductStatus } from "@/services/adminApi";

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

export const PRODUCT_STATUS_TABS = [
  "All",
  "Submitted",
  "Under Review",
  "Approved",
  "Published",
  "Paused",
  "Rejected",
  "Inactive",
];

export default function ProductsTab({
  products = [],
  setProducts,
  sellers = [],
  autoBotEnabled = false,
  onLogAction,
  onNotify,
}) {
  const [activeTab, setActiveTab] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [districtFilter, setDistrictFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [viewMode, setViewMode] = useState("grid");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState(products[0] || null);

  // Dedicated Product Full View Card Modal State
  const [fullViewProduct, setFullViewProduct] = useState(null);

  // Dynamic Live Categories Sync strictly from PostgreSQL
  const [categoriesList, setCategoriesList] = useState(() => {
    const fromStore = getSellerCategories();
    return Array.isArray(fromStore) && fromStore.length > 0
      ? fromStore.map((c) => c.name)
      : [];
  });

  useEffect(() => {
    let active = true;
    const loadSellerCatsFromDb = async () => {
      try {
        const res = await getAdminCategories("seller");
        if (active && res?.success && Array.isArray(res.data)) {
          saveSellerCategories(res.data);
          setCategoriesList(res.data.map((c) => c.name));
        }
      } catch {
        // ignore transient fetch errors
      }
    };
    loadSellerCatsFromDb();

    let lastSyncAt = Date.now();
    const handleCategoriesUpdate = (force = false) => {
      const now = Date.now();
      if (!force && now - lastSyncAt < 10000) return;
      lastSyncAt = now;
      loadSellerCatsFromDb();
    };
    const onCatEvent = () => handleCategoriesUpdate(true);
    const onFocusEvent = () => handleCategoriesUpdate(false);
    window.addEventListener("ulavan_categories_updated", onCatEvent);
    window.addEventListener("focus", onFocusEvent);
    return () => {
      active = false;
      window.removeEventListener("ulavan_categories_updated", onCatEvent);
      window.removeEventListener("focus", onFocusEvent);
    };
  }, []);

  // Edit Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editFormData, setEditFormData] = useState(null);
  const [editFormError, setEditFormError] = useState("");

  // Add Product Listing Modal State (Zero Static Pre-fills)
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [newProdData, setNewProdData] = useState({
    title: "",
    seller: "",
    customSeller: "",
    category: "",
    variety: "",
    grade: "Grade A Export Quality",
    moq: "",
    price: "",
    district: "Coimbatore",
    certifications: "",
  });

  const handleOpenAddModal = () => {
    setFormError("");
    setNewProdData({
      title: "",
      seller: "",
      customSeller: "",
      category: "",
      variety: "",
      grade: "Grade A Export Quality",
      moq: "",
      price: "",
      district: "Coimbatore",
      certifications: "",
    });
    setAddModalOpen(true);
  };

  const productDistricts = Array.from(
    new Set(
      products
        .map((p) => p.location || p.district)
        .filter(Boolean)
    )
  ).sort();

  const filteredProducts = products.filter((prod) => {
    if (String(prod?.status || "").toLowerCase() === "draft") return false;
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      prod.title?.toLowerCase().includes(q) ||
      prod.seller?.toLowerCase().includes(q) ||
      prod.category?.toLowerCase().includes(q) ||
      prod.variety?.toLowerCase().includes(q) ||
      (prod.location || prod.district || "").toLowerCase().includes(q);
    const matchesTab =
      activeTab === "All" || prod.status?.toLowerCase() === activeTab.toLowerCase();
    const matchesCategory =
      categoryFilter === "All" || prod.category?.toLowerCase() === categoryFilter.toLowerCase();
    const prodLoc = prod.location || prod.district || "";
    const matchesDistrict =
      districtFilter === "All" || prodLoc.toLowerCase() === districtFilter.toLowerCase();
    return matchesSearch && matchesTab && matchesCategory && matchesDistrict;
  });

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (sortBy === "name") {
      return String(a.title || "").localeCompare(String(b.title || ""));
    }
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return sortBy === "oldest" ? ta - tb : tb - ta;
  });

  const PAGE_SIZE = 10;
  const totalPages = Math.max(1, Math.ceil(sortedProducts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedProducts = sortedProducts.slice(startIndex, startIndex + PAGE_SIZE);

  const handleUpdateStatus = async (id, newStatus) => {
    const normalized = String(newStatus || "").trim().toUpperCase().replace(/\s+/g, "_");
    const backendStatus = normalized === "PAUSED" ? "INACTIVE" : normalized;
    const res = await updateAdminProductStatus(id, { status: backendStatus }).catch(() => null);
    if (!res || res.success === false) {
      if (onNotify) onNotify(res?.error || "Failed to update product status in database.");
      return;
    }

    let title = "";
    if (setProducts) {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          title = p.title;
          return { ...p, status: newStatus };
        })
      );
    }
    if (selectedProduct?.id === id) {
      setSelectedProduct((prev) => ({ ...prev, status: newStatus }));
    }
    if (fullViewProduct?.id === id) {
      setFullViewProduct((prev) => ({ ...prev, status: newStatus }));
    }
    if (onLogAction)
      onLogAction(
        `Product ${newStatus}`,
        `Listing "${title || id}" transitioned to ${newStatus}.`
      );
    if (onNotify) onNotify(`Product "${title || id}" marked as ${newStatus}`);
  };

  const handleRemoveProduct = (id) => {
    const prodToRemove = products.find((p) => p.id === id);
    if (
      !confirm(
        `Are you sure you want to remove listing "${prodToRemove?.title || id}"?`
      )
    )
      return;

    if (setProducts) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
    }
    if (selectedProduct?.id === id) {
      setSelectedProduct(products.find((p) => p.id !== id) || null);
    }
    if (fullViewProduct?.id === id) {
      setFullViewProduct(null);
    }
    if (onLogAction)
      onLogAction(
        "Product Removed",
        `Removed listing "${prodToRemove?.title || id}".`
      );
    if (onNotify) onNotify(`Listing "${prodToRemove?.title || id}" removed.`);
  };

  const handleOpenEdit = (prod) => {
    setEditFormError("");
    setEditFormData({ ...prod });
    setEditModalOpen(true);
  };

  const handleSaveEdit = () => {
    if (!editFormData) return;
    if (!editFormData.title?.trim()) {
      setEditFormError("Produce listing title cannot be empty.");
      return;
    }
    if (!editFormData.price?.trim()) {
      setEditFormError("Direct farmer price cannot be empty.");
      return;
    }
    if (!editFormData.moq?.trim()) {
      setEditFormError("Minimum Order Quantity (MOQ) cannot be empty.");
      return;
    }

    if (setProducts) {
      setProducts((prev) =>
        prev.map((p) => (p.id === editFormData.id ? { ...editFormData } : p))
      );
    }
    if (selectedProduct?.id === editFormData.id) {
      setSelectedProduct({ ...editFormData });
    }
    if (fullViewProduct?.id === editFormData.id) {
      setFullViewProduct({ ...editFormData });
    }
    setEditModalOpen(false);
    if (onLogAction)
      onLogAction(
        "Product Specifications Modified",
        `Edited details for "${editFormData.title}".`
      );
    if (onNotify)
      onNotify(`Product specifications for "${editFormData.title}" updated.`);
  };

  const handleAddNewProduct = () => {
    setFormError("");
    const title = newProdData.title.trim();
    const finalSeller =
      newProdData.seller === "custom"
        ? newProdData.customSeller.trim()
        : newProdData.seller.trim();
    const category = newProdData.category.trim();
    const price = newProdData.price.trim();
    const moq = newProdData.moq.trim();

    if (!title) {
      setFormError("Please enter the agricultural produce / item name.");
      return;
    }
    if (!finalSeller) {
      setFormError("Please select or specify the associated cultivator or farm.");
      return;
    }
    if (!category) {
      setFormError("Please choose a produce category.");
      return;
    }
    if (!moq) {
      setFormError("Please enter the minimum order quantity (e.g. 50 kg or 1 Tonne).");
      return;
    }
    if (!price) {
      setFormError("Please enter the direct farmer price (e.g. ₹140 / kg).");
      return;
    }

    const newRecord = {
      id: `PRD-${Date.now().toString().slice(-4)}`,
      title,
      seller: finalSeller,
      category,
      variety: newProdData.variety.trim() || "Traditional Native Produce",
      grade: newProdData.grade || "Grade A Export Quality",
      moq,
      price: price.startsWith("₹") ? price : `₹${price}`,
      status: "Published",
      district: newProdData.district || "Coimbatore",
      location: `${newProdData.district || "Coimbatore"}, Tamil Nadu`,
      certifications:
        newProdData.certifications.trim() || "Verified by Platform Quality Desk",
      dateAdded: new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };

    if (setProducts) {
      setProducts((prev) => [newRecord, ...prev]);
    }
    setSelectedProduct(newRecord);
    setAddModalOpen(false);
    setNewProdData({
      title: "",
      seller: "",
      customSeller: "",
      category: "",
      variety: "",
      grade: "Grade A Export Quality",
      moq: "",
      price: "",
      district: "Coimbatore",
      certifications: "",
    });
    if (onLogAction)
      onLogAction(
        "Product Created",
        `Published new agricultural listing "${newRecord.title}".`
      );
    if (onNotify)
      onNotify(`Listing "${newRecord.title}" published to marketplace.`);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Header Bar: Status Filter Tabs & Table/Grid Switcher */}
      <div className="bg-white p-2.5 sm:p-3 rounded-2xl border border-gray-200/80 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex-1 flex items-center justify-between gap-1 overflow-x-auto pb-1 lg:pb-0">
          {PRODUCT_STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab;
            const count =
              tab === "All"
                ? products.length
                : products.filter(
                    (p) => p.status?.toLowerCase() === tab.toLowerCase()
                  ).length;

            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  setCurrentPage(1);
                  if (onNotify) onNotify(`Filtered: ${tab} listings`);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  isActive
                    ? "bg-[#1B5E3A] text-white shadow-2xs"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-100/80"
                }`}
              >
                <span>{tab}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                    isActive ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center rounded-xl border border-gray-200 bg-gray-50/70 p-0.5 shrink-0 self-end lg:self-auto">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === "table"
                ? "bg-white text-gray-900 shadow-2xs"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>Table</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === "grid"
                ? "bg-white text-gray-900 shadow-2xs"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Grid</span>
          </button>
        </div>
      </div>

      {/* Search, Category, District & Sort Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-gray-200/80 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative w-full sm:flex-1 min-w-0">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
          <input
            type="text"
            aria-label="Search by produce name, cultivator, or category"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="peer w-full pl-9 pr-4 py-2 text-xs bg-gray-50/70 border border-gray-200 text-gray-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
          />
          {!searchTerm && (
            <div aria-hidden="true" className="pointer-events-none peer-focus:hidden absolute inset-y-0 left-9 right-3 flex items-center overflow-hidden">
              <div className="admin-marquee-track whitespace-nowrap text-xs text-gray-400">
                <span>Search by produce name, cultivator, or category... &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
                <span>Search by produce name, cultivator, or category... &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <div className="relative inline-flex items-center">
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="appearance-none pl-3.5 pr-8 py-2 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 cursor-pointer text-gray-700 hover:bg-gray-50"
            >
              <option value="All">Category: All</option>
              {categoriesList.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2.5 pointer-events-none" />
          </div>

          <div className="relative inline-flex items-center">
            <select
              value={districtFilter}
              onChange={(e) => {
                setDistrictFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="appearance-none pl-3.5 pr-8 py-2 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 cursor-pointer text-gray-700 hover:bg-gray-50"
            >
              <option value="All">District: All</option>
              {productDistricts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2.5 pointer-events-none" />
          </div>

          <div className="relative inline-flex items-center">
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setCurrentPage(1);
              }}
              className="appearance-none pl-3.5 pr-8 py-2 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 cursor-pointer text-gray-700 hover:bg-gray-50"
            >
              <option value="newest">Sort: Newest</option>
              <option value="oldest">Sort: Oldest</option>
              <option value="name">Sort: Name A–Z</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2.5 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Empty State */}
      {products.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-2xs p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#E8F5ED] text-[#1D7A47] mx-auto flex items-center justify-center">
            <PackageCheck className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="text-base font-extrabold text-gray-900">
              No Produce Listings Found
            </h3>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
              No agricultural listings match your current filters. Add a new farm harvest lot or adjust your search filter.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="px-5 py-2.5 rounded-xl bg-[#2B8A56] hover:bg-[#237347] text-white text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Produce Listing</span>
          </button>
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl border border-gray-200/80 shadow-2xs overflow-hidden">
          {/* Directory Card Header */}
          <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] flex items-center justify-center text-[#1D7A47] shrink-0">
                <PackageCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-gray-900">
                  Agricultural Produce Directory
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Manage produce specifications, pricing, and cultivator details
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-bold text-[#1D7A47] bg-[#EBF4EC] px-2.5 py-1.5 rounded-full border border-[#D5E6D7] shrink-0">
                {filteredProducts.length} {filteredProducts.length === 1 ? "Listing" : "Listings"}
              </span>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <p className="text-sm font-bold text-gray-700">No matching listings found</p>
              <p className="text-xs text-gray-400">Try adjusting your search, category, or district filter.</p>
            </div>
          ) : viewMode === "grid" ? (
            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {paginatedProducts.map((prod) => {
                const isPublished = prod.status === "Published";
                const isPaused = prod.status === "Paused";
                const isApproved = isPublished || isPaused || prod.status === "Approved";
                const isRejected = prod.status === "Rejected";
                const displayId = prod.productCode || (prod.id ? String(prod.id).slice(0, 8).toUpperCase() : "—");
                const thumbUrl =
                  (Array.isArray(prod.images) && (prod.images[0]?.url || (typeof prod.images[0] === "string" ? prod.images[0] : ""))) ||
                  prod.imageUrl ||
                  prod.image ||
                  "";
                return (
                  <div
                    key={prod.id}
                    onClick={() => setFullViewProduct(prod)}
                    className="rounded-2xl border border-gray-200/90 bg-white overflow-hidden hover:border-[#1D7A47]/50 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
                  >
                    <div>
                      <div className="relative h-56 w-full bg-[#E8EFE2] overflow-hidden">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={prod.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-[#1D7A47]/60 gap-1.5">
                            <PackageCheck className="w-10 h-10" />
                            <span className="text-xs font-semibold">No Image</span>
                          </div>
                        )}
                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                          <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-black/60 text-white backdrop-blur-xs">
                            {displayId}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shadow-xs ${
                              isPublished
                                ? "bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]"
                                : prod.status === "Approved"
                                  ? "bg-[#E3EDFA] text-[#2F66B0] border border-[#CCDCF4]"
                                  : prod.status === "Paused" || prod.status === "Under Review" || prod.status === "Submitted"
                                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                                    : "bg-rose-50 text-rose-700 border border-rose-200"
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-current" />
                            <span>{prod.status}</span>
                          </span>
                        </div>
                        {prod.category && (
                          <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full text-xs font-bold bg-white/95 text-[#174B35] border border-emerald-200 shadow-xs max-w-[85%] truncate">
                            {prod.category}
                          </span>
                        )}
                      </div>

                      <div className="p-4 space-y-2.5">
                        <div className="text-base sm:text-lg font-extrabold text-gray-900 group-hover:text-[#1D7A47] transition-colors leading-snug break-words" title={prod.title}>
                          {prod.title}
                        </div>

                        <div className="text-sm text-gray-700 bg-[#F5F6F2] border border-[#E5E6DF] rounded-xl px-3 py-2 leading-snug break-words">
                          <strong className="text-[#174B35]">{prod.price}</strong> &bull; MOQ: <strong className="text-gray-900">{prod.moq || "—"}</strong>
                        </div>

                        <div className="flex items-start justify-between gap-2 text-sm text-gray-600 pt-1">
                          <span className="inline-flex items-start gap-1.5 min-w-0" title={prod.seller}>
                            <Store className="w-4 h-4 text-[#1D7A47] shrink-0 mt-0.5" />
                            <span className="font-semibold text-gray-800 leading-snug break-words">{prod.seller}</span>
                          </span>
                          <span className="text-xs font-medium text-gray-500 shrink-0 text-right">
                            {prod.location || prod.district || "Tamil Nadu"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className="px-4 pb-4 pt-1 space-y-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="w-full rounded-full bg-[#174B35] p-1 flex items-center justify-between gap-0.5 shadow-sm">
                        <button
                          type="button"
                          title="Inspect Full Product Card"
                          onClick={() => setFullViewProduct(prod)}
                          className="flex-1 px-1.5 py-1.5 rounded-full bg-white text-[#174B35] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-xs hover:bg-emerald-50 transition-all cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="w-3 h-3 shrink-0" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          title={isApproved ? "Approved (One-time)" : "Approve & Publish Listing"}
                          disabled={isApproved}
                          onClick={() => handleUpdateStatus(prod.id, "Published")}
                          className={`flex-1 px-1.5 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap ${
                            isApproved
                              ? "bg-emerald-600/40 text-emerald-100 cursor-default"
                              : "text-white/95 hover:bg-[#FACC15] hover:text-[#111827] cursor-pointer"
                          }`}
                        >
                          <Check className="w-3 h-3 shrink-0" />
                          <span>{isApproved ? "Approved" : "Approve"}</span>
                        </button>
                        <button
                          type="button"
                          title={isPaused ? "Paused — Click to Unpause & show on Buyer site" : "Pause Listing (Hide from Buyer site)"}
                          onClick={() => handleUpdateStatus(prod.id, isPaused ? "Published" : "Paused")}
                          className={`flex-1 px-1.5 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap cursor-pointer ${
                            isPaused
                              ? "bg-amber-500 text-white hover:bg-amber-600"
                              : "text-amber-200 hover:bg-amber-500 hover:text-white"
                          }`}
                        >
                          <PauseCircle className="w-3 h-3 shrink-0" />
                          <span>{isPaused ? "Paused" : "Pause"}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[920px] table-fixed text-left border-collapse">
                <thead>
                  <tr className="bg-[#EEF0EA] border-b border-gray-200/90 text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                    <th className="py-3.5 pl-4 pr-2 w-[8%]">ID</th>
                    <th className="py-3.5 px-2 w-[16%]">Produce Name</th>
                    <th className="py-3.5 px-2 w-[19%]">Price &amp; MOQ</th>
                    <th className="py-3.5 px-2 w-[13%]">Cultivator / Farm</th>
                    <th className="py-3.5 px-2 w-[10%]">Location</th>
                    <th className="py-3.5 px-2 w-[11%]">Category</th>
                    <th className="py-3.5 px-2 w-[10%]">Status</th>
                    <th className="py-3.5 pl-2 pr-4 text-right w-[13%]">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {paginatedProducts.map((prod) => {
                    const isPublished = prod.status === "Published";
                    const isPaused = prod.status === "Paused";
                    const isApproved = isPublished || isPaused || prod.status === "Approved";
                    const isRejected = prod.status === "Rejected";
                    const displayId = prod.productCode || (prod.id ? String(prod.id).slice(0, 8).toUpperCase() : "—");

                    return (
                      <tr
                        key={prod.id}
                        onClick={() => setFullViewProduct(prod)}
                        className="hover:bg-gray-50/80 transition-colors cursor-pointer group"
                      >
                        {/* ID */}
                        <td className="py-4 pl-4 pr-2 align-middle">
                          <span className="block text-xs font-medium text-gray-500 font-mono truncate" title={displayId}>
                            {displayId}
                          </span>
                        </td>

                        {/* PRODUCE NAME */}
                        <td className="py-4 px-2 align-middle">
                          <div className="flex items-center gap-2 min-w-0">
                            {(() => {
                              const tUrl =
                                (Array.isArray(prod.images) && (prod.images[0]?.url || (typeof prod.images[0] === "string" ? prod.images[0] : ""))) ||
                                prod.imageUrl ||
                                prod.image ||
                                "";
                              return tUrl ? (
                                <img
                                  src={tUrl}
                                  alt={prod.title}
                                  className="w-9 h-9 rounded-lg object-cover shrink-0 border border-gray-200 bg-gray-50"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-[#D1EAD9] bg-[#E8F5ED] text-[#1D7A47]">
                                  <PackageCheck className="w-4 h-4" />
                                </div>
                              );
                            })()}
                            <span
                              className="text-xs sm:text-[13px] font-bold text-gray-900 group-hover:text-[#1D7A47] transition-colors truncate"
                              title={prod.title}
                            >
                              {prod.title}
                            </span>
                          </div>
                        </td>

                        {/* PRICE & MOQ */}
                        <td className="py-4 px-2 align-middle">
                          <span
                            title={`${prod.price} • MOQ: ${prod.moq}`}
                            className="inline-block max-w-full truncate px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#F5F6F2] text-gray-700 border border-[#E5E6DF]"
                          >
                            {prod.price} &bull; MOQ: <strong className="text-gray-900">{prod.moq}</strong>
                          </span>
                        </td>

                        {/* CULTIVATOR / FARM */}
                        <td className="py-4 px-2 align-middle">
                          <div className="text-xs font-semibold text-gray-800 flex items-center gap-1.5 min-w-0">
                            <Store className="w-3.5 h-3.5 text-[#1D7A47] shrink-0" />
                            <div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap" title={prod.seller}>
                              {String(prod.seller || "").length > 14 ? (
                                <div className="admin-marquee-track whitespace-nowrap">
                                  <span>{prod.seller} &nbsp;&nbsp;&nbsp;&nbsp;</span>
                                  <span>{prod.seller} &nbsp;&nbsp;&nbsp;&nbsp;</span>
                                </div>
                              ) : (
                                <span>{prod.seller}</span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* LOCATION */}
                        <td className="py-4 px-2 align-middle">
                          <span
                            className="block text-xs text-gray-600 truncate"
                            title={prod.location || prod.district || "Tamil Nadu"}
                          >
                            {prod.location || prod.district || "Tamil Nadu"}
                          </span>
                        </td>

                        {/* CATEGORY */}
                        <td className="py-4 px-2 align-middle">
                          <div
                            title={prod.category}
                            className="w-full max-w-[120px] overflow-hidden whitespace-nowrap px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#F1F2E9] text-[#555B44] border border-[#E5E6DC]"
                          >
                            {String(prod.category || "").length > 15 ? (
                              <div className="admin-marquee-track whitespace-nowrap">
                                <span>{prod.category} &nbsp;&nbsp;&nbsp;&nbsp;</span>
                                <span>{prod.category} &nbsp;&nbsp;&nbsp;&nbsp;</span>
                              </div>
                            ) : (
                              <span>{prod.category}</span>
                            )}
                          </div>
                        </td>

                        {/* STATUS */}
                        <td className="py-4 px-2 align-middle">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${
                              isPublished
                                ? "bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]"
                                : prod.status === "Approved"
                                  ? "bg-[#E3EDFA] text-[#2F66B0] border border-[#CCDCF4]"
                                  : prod.status === "Paused" || prod.status === "Under Review" || prod.status === "Submitted"
                                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                                    : "bg-rose-50 text-rose-700 border border-rose-200"
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                            <span>{prod.status}</span>
                          </span>
                        </td>

                        {/* ACTIONS */}
                        <td className="py-4 pl-2 pr-4 text-right align-middle">
                          <div
                            className="flex items-center justify-end gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              title="Inspect Full Product Card"
                              onClick={() => setFullViewProduct(prod)}
                              className="w-8 h-8 shrink-0 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-700 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 shadow-xs flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              title={isApproved ? "Approved (One-time)" : "Approve & Publish Listing"}
                              disabled={isApproved}
                              onClick={() => handleUpdateStatus(prod.id, "Published")}
                              className={`w-8 h-8 shrink-0 rounded-full border shadow-xs flex items-center justify-center transition-colors ${
                                isApproved
                                  ? "bg-emerald-100 border-emerald-300 text-emerald-600 cursor-default opacity-60"
                                  : "bg-[#FACC15] border-[#EAB308] text-[#111827] hover:bg-[#EAB308] cursor-pointer"
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              title={isPaused ? "Paused — Click to Unpause & show on Buyer site" : "Pause Listing (Hide from Buyer site)"}
                              onClick={() => handleUpdateStatus(prod.id, isPaused ? "Published" : "Paused")}
                              className={`w-8 h-8 shrink-0 rounded-full border shadow-xs flex items-center justify-center transition-colors cursor-pointer ${
                                isPaused
                                  ? "bg-amber-500 border-amber-600 text-white hover:bg-amber-600"
                                  : "bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-500 hover:text-white hover:border-amber-500"
                              }`}
                            >
                              <PauseCircle className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {filteredProducts.length > 0 && (
            <div className="py-3.5 px-5 bg-white border-t border-gray-100 text-xs text-gray-500 flex items-center justify-between flex-wrap gap-3">
              <span>
                Showing {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, sortedProducts.length)} of {sortedProducts.length} Listings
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
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* 🚀 PRODUCT FULL VIEW CARD MODAL (REQUESTED BY USER)     */}
      {/* ======================================================== */}
      {fullViewProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-2xl max-w-2xl w-full p-6 sm:p-7 space-y-5 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E8F0E3] text-[#174B35] border border-[#729B59]/40">
                    {fullViewProduct.category}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      fullViewProduct.status === "Published"
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : fullViewProduct.status === "Approved"
                        ? "bg-blue-100 text-blue-800 border border-blue-200"
                        : fullViewProduct.status === "Under Review"
                        ? "bg-amber-100 text-amber-800 border border-amber-200"
                        : "bg-red-100 text-red-800 border border-red-200"
                    }`}
                  >
                    &bull; {fullViewProduct.status}
                  </span>
                  <span className="text-[11px] font-mono text-gray-400">
                    {fullViewProduct.id}
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                  {fullViewProduct.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setFullViewProduct(null)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Farm & Commercial Highlight Hero Banner */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#174B35] to-[#0E2F21] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
              <div className="space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-emerald-200 font-bold flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5" />
                  <span>Associated Producer / Farm</span>
                </div>
                <h4 className="text-base sm:text-lg font-black">{fullViewProduct.seller}</h4>
                <div className="text-xs text-emerald-100/90 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-emerald-300" />
                  <span>
                    {fullViewProduct.location || fullViewProduct.district || "Tamil Nadu"} &bull; Direct Farm Producer
                  </span>
                </div>
              </div>

              <div className="sm:text-right shrink-0 bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/15">
                <div className="text-[10px] uppercase font-bold text-emerald-200">
                  Direct Farmer Price
                </div>
                <div className="text-2xl font-black text-white">{fullViewProduct.price}</div>
                <div className="text-[11px] text-emerald-200">
                  MOQ: {fullViewProduct.moq}
                </div>
              </div>
            </div>

            {/* Uploaded Product Images Gallery */}
            {Array.isArray(fullViewProduct.images) && fullViewProduct.images.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block">
                  Uploaded Product Images ({fullViewProduct.images.length})
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {fullViewProduct.images.map((imgObj, idx) => (
                    <a
                      key={imgObj?.url || idx}
                      href={imgObj?.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded-xl overflow-hidden border border-gray-200 bg-gray-50 aspect-square hover:border-[#174B35] transition-colors"
                    >
                      <img
                        src={imgObj?.url}
                        alt={`${fullViewProduct.title} ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Seller Description */}
            {fullViewProduct.description && (
              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 text-xs space-y-1">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">
                  Product Description
                </span>
                <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">
                  {fullViewProduct.description}
                </p>
              </div>
            )}

            {/* Detailed Technical Specifications Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Category / Type</span>
                <span className="font-extrabold text-gray-900 block mt-1">
                  {fullViewProduct.category}
                  {fullViewProduct.subcategory ? ` • ${fullViewProduct.subcategory}` : ""}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Variety / Grade</span>
                <span className="font-extrabold text-[#174B35] block mt-1">
                  {fullViewProduct.variety || "Standard"} · {fullViewProduct.grade}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Origin &amp; Location</span>
                <span className="font-extrabold text-gray-900 block mt-1">
                  {fullViewProduct.originLocation?.placeOfOrigin || fullViewProduct.location || "—"}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Availability</span>
                <span className="font-extrabold text-gray-900 block mt-1">
                  {fullViewProduct.availability || "Available"}
                </span>
              </div>
            </div>

            {/* Dynamic Category Fields & Processing Details */}
            {((fullViewProduct.dynamicFields && Object.keys(fullViewProduct.dynamicFields).length > 0) ||
              (fullViewProduct.processing && Object.keys(fullViewProduct.processing).length > 0) ||
              (Array.isArray(fullViewProduct.specifications) && fullViewProduct.specifications.length > 0)) && (
              <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-2 text-xs">
                <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">
                  Submitted Specifications &amp; Category Attributes
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.entries(fullViewProduct.dynamicFields || {}).map(([k, v]) => (
                    <div key={k} className="bg-white px-3 py-2 rounded-xl border border-gray-100">
                      <span className="text-[10px] text-gray-400 uppercase block">{k.replace(/([A-Z])/g, " $1")}</span>
                      <span className="font-bold text-gray-800">{String(v)}</span>
                    </div>
                  ))}
                  {Object.entries(fullViewProduct.processing || {}).map(([k, v]) => (
                    <div key={k} className="bg-white px-3 py-2 rounded-xl border border-gray-100">
                      <span className="text-[10px] text-gray-400 uppercase block">{k.replace(/([A-Z])/g, " $1")}</span>
                      <span className="font-bold text-gray-800">{String(v)}</span>
                    </div>
                  ))}
                  {(Array.isArray(fullViewProduct.specifications) ? fullViewProduct.specifications : []).map((sp, i) => (
                    <div key={i} className="bg-white px-3 py-2 rounded-xl border border-gray-100">
                      <span className="text-[10px] text-gray-400 uppercase block">{sp.name || "Specification"}</span>
                      <span className="font-bold text-gray-800">{sp.value || "—"}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Certifications & Quality Compliance Section */}
            <div className="p-4 rounded-2xl bg-[#E8F0E3]/70 border border-[#729B59]/40 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-black text-[#174B35] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#174B35]" />
                  <span>Accreditation &amp; Certifications</span>
                </span>
                <span className="text-[10px] font-bold text-emerald-800 bg-white px-2 py-0.5 rounded border border-[#729B59]/40">
                  Admin Review
                </span>
              </div>
              {Array.isArray(fullViewProduct.certificationsList) && fullViewProduct.certificationsList.length > 0 ? (
                <div className="space-y-1.5">
                  {fullViewProduct.certificationsList.map((c, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-[#DDE7CE]">
                      <div>
                        <span className="font-bold text-gray-900 block">{c.certificationName || c.name || "Certificate"}</span>
                        <span className="text-[11px] text-gray-500">
                          {c.certificateNumber ? `No: ${c.certificateNumber}` : ""} {c.issuingAuthority ? `· ${c.issuingAuthority}` : ""}
                        </span>
                      </div>
                      {c.documentUrl && (
                        <a
                          href={c.documentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-bold text-[#174B35] underline shrink-0"
                        >
                          View Doc ↗
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="font-bold text-gray-900">
                  {fullViewProduct.certifications}
                </p>
              )}
              <p className="text-[11px] text-gray-600 leading-relaxed">
                Approve &amp; Publish this listing to make it visible to Buyers on Web and Mobile App.
              </p>
            </div>

            {/* Administrative Action Bar inside the Full Card */}
            <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-end gap-2 text-xs">
              {!["Published", "Paused", "Approved"].includes(fullViewProduct.status) && (
                <button
                  type="button"
                  onClick={() => {
                    handleUpdateStatus(fullViewProduct.id, "Published");
                  }}
                  className="px-5 py-2 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Approve &amp; Publish</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  handleUpdateStatus(
                    fullViewProduct.id,
                    fullViewProduct.status === "Paused" ? "Published" : "Paused"
                  );
                }}
                className={`px-4 py-2 rounded-xl font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                  fullViewProduct.status === "Paused"
                    ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600"
                    : "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                }`}
              >
                <PauseCircle className="w-4 h-4" />
                <span>{fullViewProduct.status === "Paused" ? "Unpause (Resume)" : "Pause"}</span>
              </button>

              <button
                type="button"
                onClick={() => setFullViewProduct(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* ======================================================== */}
      {/* Create Agricultural Produce Listing Modal                */}
      {/* ======================================================== */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-5 bg-black/60 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
          <div className="relative bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-200 my-auto">
            {/* Top Green Accent Ribbon */}
            <div className="h-2 w-full bg-gradient-to-r from-[#174B35] via-emerald-500 to-[#174B35]" />

            {/* Header */}
            <div className="px-6 py-5 bg-white border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[#174B35] shadow-xs">
                  <PackageCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base sm:text-lg font-black text-gray-900 tracking-tight flex items-center gap-2">
                    <span>Create Produce Listing</span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#174B35] border border-emerald-200/80">
                      Marketplace
                    </span>
                  </h4>
                  <p className="text-xs text-gray-500 font-medium">
                    Publish verified farm harvest directly to statewide mandi buyers
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-900 flex items-center justify-center transition-all cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Body */}
            <div className="p-6 space-y-4.5 max-h-[75vh] overflow-y-auto text-xs">
              {formError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-rose-800 font-bold animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Produce Title */}
              <div>
                <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                  Produce / Item Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Organic Traditional Karuppu Kavuni Black Rice"
                  value={newProdData.title}
                  onChange={(e) => {
                    setNewProdData({ ...newProdData, title: e.target.value });
                    if (formError) setFormError("");
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 placeholder:text-gray-400 placeholder:font-normal focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                />
              </div>

              {/* Cultivator & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Cultivator / Seller <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={newProdData.seller}
                    onChange={(e) => {
                      const selectedVal = e.target.value;
                      const matchedSeller = sellers.find(
                        (s) => s.businessName === selectedVal
                      );
                      setNewProdData({
                        ...newProdData,
                        seller: selectedVal,
                        district: matchedSeller?.district || newProdData.district,
                      });
                      if (formError) setFormError("");
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  >
                    <option value="">-- Choose Registered Cultivator --</option>
                    {sellers.map((s) => (
                      <option key={s.id} value={s.businessName}>
                        {s.businessName} ({s.district || "TN"})
                      </option>
                    ))}
                    <option value="custom">+ Other / Custom Cultivator</option>
                  </select>
                  {newProdData.seller === "custom" && (
                    <input
                      type="text"
                      placeholder="Enter Farm / Cultivator Name"
                      value={newProdData.customSeller}
                      onChange={(e) =>
                        setNewProdData({
                          ...newProdData,
                          customSeller: e.target.value,
                        })
                      }
                      className="mt-2 w-full px-3.5 py-2 rounded-xl bg-white border border-[#174B35]/40 text-xs font-semibold text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#174B35]/20 shadow-2xs"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={newProdData.category}
                    onChange={(e) => {
                      setNewProdData({ ...newProdData, category: e.target.value });
                      if (formError) setFormError("");
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  >
                    <option value="">-- Select Produce Category --</option>
                    {categoriesList.map((catName) => (
                      <option key={catName} value={catName}>
                        {catName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Commercials Card Section (Price & MOQ Highlight) */}
              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-[#174B35] uppercase tracking-wider flex items-center gap-1.5">
                    <ReceiptIndianRupee className="w-3.5 h-3.5 text-[#174B35]" />
                    <span>Commercial &amp; Minimum Lot Terms</span>
                  </span>
                  <span className="text-[10px] font-bold text-emerald-900 bg-white px-2 py-0.5 rounded-full border border-emerald-200/80">
                    Direct Farm Gate
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                      Minimum Order Qty (MOQ) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 100 kg or 2 Tonnes"
                      value={newProdData.moq}
                      onChange={(e) => {
                        setNewProdData({ ...newProdData, moq: e.target.value });
                        if (formError) setFormError("");
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 placeholder:text-gray-400 placeholder:font-normal focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                      Direct Farmer Price <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. ₹140 / kg or ₹28 / kg"
                      value={newProdData.price}
                      onChange={(e) => {
                        setNewProdData({ ...newProdData, price: e.target.value });
                        if (formError) setFormError("");
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-extrabold text-[#174B35] placeholder:text-gray-400 placeholder:font-normal focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                    />
                  </div>
                </div>
              </div>

              {/* Variety & Quality Grade */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Crop Variety / Origin
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Karuppu Kavuni Heritage"
                    value={newProdData.variety}
                    onChange={(e) =>
                      setNewProdData({ ...newProdData, variety: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 placeholder:text-gray-400 placeholder:font-normal focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Quality Grade
                  </label>
                  <select
                    value={newProdData.grade}
                    onChange={(e) =>
                      setNewProdData({ ...newProdData, grade: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  >
                    <option value="Grade A Export Quality">Grade A Export Quality</option>
                    <option value="Grade A Sun-Dried (&lt;12% Moisture)">
                      Grade A Sun-Dried (&lt;12% Moisture)
                    </option>
                    <option value="Grade A First Press Cold Extraction">
                      Grade A First Press Cold Extraction
                    </option>
                    <option value="Grade A Fresh Early Harvest">
                      Grade A Fresh Early Harvest
                    </option>
                    <option value="Grade B Standard Mandi Lot">
                      Grade B Standard Mandi Lot
                    </option>
                    <option value="Grade C Bulk Processing Lot">
                      Grade C Bulk Processing Lot
                    </option>
                  </select>
                </div>
              </div>

              {/* District & Certifications */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Origin District (Tamil Nadu)
                  </label>
                  <select
                    value={newProdData.district}
                    onChange={(e) =>
                      setNewProdData({ ...newProdData, district: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  >
                    {TAMIL_NADU_DISTRICTS.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Certification / Proof
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. TNOCD Certified / FSSAI / Tested Pesticide Free"
                    value={newProdData.certifications}
                    onChange={(e) =>
                      setNewProdData({
                        ...newProdData,
                        certifications: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 placeholder:text-gray-400 placeholder:font-normal focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-white border-t border-gray-100 flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-bold border border-emerald-200/80">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Instant live sync to marketplace</span>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddNewProduct}
                  className="px-6 py-2.5 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs font-bold shadow-md hover:shadow-emerald-950/20 active:scale-[0.98] transition-all cursor-pointer flex items-center gap-2"
                >
                  <PackageCheck className="w-4 h-4" />
                  <span>Publish Listing</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* Edit Product Modal                                       */}
      {/* ======================================================== */}
      {editModalOpen && editFormData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-5 bg-black/60 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
          <div className="relative bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-200 my-auto">
            {/* Top Green Accent Ribbon */}
            <div className="h-2 w-full bg-gradient-to-r from-[#174B35] via-emerald-500 to-[#174B35]" />

            {/* Header */}
            <div className="px-6 py-5 bg-white border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[#174B35] shadow-xs">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base sm:text-lg font-black text-gray-900 tracking-tight flex items-center gap-2">
                    <span>Edit Produce Listing</span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                      {editFormData.id}
                    </span>
                  </h4>
                  <p className="text-xs text-gray-500 font-medium">
                    Update listing specifications and farm commercial terms
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-900 flex items-center justify-center transition-all cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Body */}
            <div className="p-6 space-y-4.5 max-h-[75vh] overflow-y-auto text-xs">
              {editFormError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-rose-800 font-bold animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{editFormError}</span>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                  Produce / Item Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={editFormData.title || ""}
                  onChange={(e) => {
                    setEditFormData({ ...editFormData, title: e.target.value });
                    if (editFormError) setEditFormError("");
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                />
              </div>

              {/* Seller & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Cultivator / Seller <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={editFormData.seller || ""}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, seller: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={editFormData.category || ""}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, category: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  >
                    {categoriesList.map((catName) => (
                      <option key={catName} value={catName}>
                        {catName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Commercials Card Section (Price & MOQ Highlight) */}
              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-[#174B35] uppercase tracking-wider flex items-center gap-1.5">
                    <ReceiptIndianRupee className="w-3.5 h-3.5 text-[#174B35]" />
                    <span>Commercial &amp; Minimum Lot Terms</span>
                  </span>
                  <span className="text-[10px] font-bold text-emerald-900 bg-white px-2 py-0.5 rounded-full border border-emerald-200/80">
                    Direct Farm Gate
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                      Minimum Order Qty (MOQ) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={editFormData.moq || ""}
                      onChange={(e) => {
                        setEditFormData({ ...editFormData, moq: e.target.value });
                        if (editFormError) setEditFormError("");
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                      Direct Farmer Price <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={editFormData.price || ""}
                      onChange={(e) => {
                        setEditFormData({ ...editFormData, price: e.target.value });
                        if (editFormError) setEditFormError("");
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-extrabold text-[#174B35] focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                    />
                  </div>
                </div>
              </div>

              {/* Variety & Quality Grade */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Crop Variety / Origin
                  </label>
                  <input
                    type="text"
                    value={editFormData.variety || ""}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, variety: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Quality Grade
                  </label>
                  <input
                    type="text"
                    value={editFormData.grade || ""}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, grade: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  />
                </div>
              </div>

              {/* District & Certifications */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Origin District (Tamil Nadu)
                  </label>
                  <select
                    value={editFormData.district || "Coimbatore"}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        district: e.target.value,
                        location: `${e.target.value}, Tamil Nadu`,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  >
                    {TAMIL_NADU_DISTRICTS.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Certification / Proof
                  </label>
                  <input
                    type="text"
                    value={editFormData.certifications || ""}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        certifications: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                  />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-white border-t border-gray-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="px-6 py-2.5 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs font-bold shadow-md hover:shadow-emerald-950/20 active:scale-[0.98] transition-all cursor-pointer flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>Save Changes</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
