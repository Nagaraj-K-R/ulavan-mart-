"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Plus,
  Package,
  CheckCircle2,
  Clock,
  PauseCircle,
  Search,
  LayoutGrid,
  List,
} from "lucide-react";
import SellerSelect from "@/components/seller/ui/SellerSelect";
import { saveSellerCategories } from "@/services/categoryStorage";
import { fetchActiveCategories } from "@/services/categoryApi";
import ProductTable from "@/components/seller/products/ProductTable";
import ProductViewModal from "@/components/seller/products/ProductViewModal";
import {
  getSellerProducts,
  toggleProductStatus,
  deleteSellerProduct,
} from "@/services/productApi";

export default function MyProductsPage() {
  const [products, setProducts] = useState([]);
  const [dbCategories, setDbCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchName, setSearchName] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [availabilityFilter, setAvailabilityFilter] = useState("All");
  const [sortBy, setSortBy] = useState("Latest First");
  const [viewMode, setViewMode] = useState("grid");
  const [selectedProductForView, setSelectedProductForView] = useState(null);

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getSellerProducts();
      if (res.success && Array.isArray(res.data)) {
        setProducts(res.data);
      }
    } catch (err) {
      console.error("Failed to load products:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function init() {
      try {
        const [prodRes, catRes] = await Promise.all([
          getSellerProducts(),
          fetchActiveCategories("seller").catch(() => null),
        ]);
        if (isMounted && prodRes?.success && Array.isArray(prodRes.data)) {
          setProducts(prodRes.data);
        }
        if (isMounted && catRes?.success && Array.isArray(catRes.data)) {
          setDbCategories(catRes.data);
          saveSellerCategories(catRes.data);
        }
      } catch (err) {
        console.error("Failed to load products:", err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }
    init();

    let lastProdSyncAt = Date.now();
    const handleSync = (force = false) => {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      const now = Date.now();
      if (!force && now - lastProdSyncAt < 10000) return;
      lastProdSyncAt = now;
      init();
    };
    const onCatEvent = () => handleSync(true);
    const onFocusOrVis = () => handleSync(false);
    window.addEventListener("focus", onFocusOrVis);
    window.addEventListener("ulavan_categories_updated", onCatEvent);
    document.addEventListener("visibilitychange", onFocusOrVis);
    return () => {
      isMounted = false;
      window.removeEventListener("focus", onFocusOrVis);
      window.removeEventListener("ulavan_categories_updated", onCatEvent);
      document.removeEventListener("visibilitychange", onFocusOrVis);
    };
  }, []);

  // Dynamic filter & sort processing (live seller products only)
  const filteredProducts = useMemo(() => {
    const list = products.filter((item) => {
      if (
        searchName &&
        !item.name?.toLowerCase().includes(searchName.toLowerCase()) &&
        !item.type?.toLowerCase().includes(searchName.toLowerCase())
      ) {
        return false;
      }
      if (
        categoryFilter !== "All categories" &&
        item.category !== categoryFilter
      ) {
        return false;
      }
      if (
        statusFilter !== "All statuses" &&
        item.listingStatus !== statusFilter
      ) {
        return false;
      }
      if (
        availabilityFilter !== "All" &&
        item.availability !== availabilityFilter
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === "Name A-Z") {
      return [...list].sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    }
    return list;
  }, [products, searchName, categoryFilter, statusFilter, availabilityFilter, sortBy]);

  const handleToggleStatus = async (id) => {
    const target = products.find((p) => p.id === id);
    if (!target) return;
    const nextStatus =
      target.listingStatus === "Published" ? "INACTIVE" : "PUBLISHED";

    const res = await toggleProductStatus(id, nextStatus);
    if (res.success) {
      loadProducts();
    }
  };

  const handleDelete = async (id) => {
    if (confirm("Are you sure you want to delete this product listing?")) {
      const res = await deleteSellerProduct(id);
      if (res.success) {
        loadProducts();
      }
    }
  };

  const summaryCounts = useMemo(() => {
    let active = 0;
    let pending = 0;
    let inactive = 0;
    for (const p of products) {
      const st = String(p.listingStatus || "");
      if (st === "Published" || st === "Approved") active += 1;
      else if (st === "Under Review" || st === "Submitted") pending += 1;
      else inactive += 1;
    }
    return { total: products.length, active, pending, inactive };
  }, [products]);

  const dynamicCategories = dbCategories
    .filter((c) => c.isActive !== false && c.status !== "Inactive")
    .map((c) => c.name);
  const categoryOptions = ["All categories", ...dynamicCategories];
  const statusOptions = [
    "All statuses",
    "Published",
    "Approved",
    "Under Review",
    "Draft",
    "Inactive",
    "Rejected",
  ];
  const sortOptions = ["Latest First", "Name A-Z"];

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#E6F4DE] border border-[#C8E3B8] text-[#11472C] flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B3C26]">
            My Products
          </h1>
        </div>

        <Link
          href="/seller/products/add"
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#1B5E3A] hover:bg-[#11472C] text-white text-xs font-extrabold rounded-xl transition-colors shadow-xs w-full sm:w-auto cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Add Product</span>
        </Link>
      </div>

      {/* 4-Card Summary Strip (harmonized with soft mint/green background) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white/90 backdrop-blur-xs border border-[#CFE4BD] rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 shadow-[0_6px_18px_rgba(17,71,44,0.05)]">
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-[#E6F4DE] border border-[#C8E3B8] text-[#11472C] flex items-center justify-center shrink-0">
            <Package className="w-4 h-4 sm:w-5 sm:h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#4B5E52] leading-snug">Total Products</div>
            <div className="text-2xl font-extrabold tabular-nums text-[#0B3C26] mt-0.5">{summaryCounts.total}</div>
          </div>
        </div>

        <div className="bg-white/90 backdrop-blur-xs border border-[#CFE4BD] rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 shadow-[0_6px_18px_rgba(17,71,44,0.05)]">
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-[#DDF5C6] border border-[#B7DB9E] text-[#1B5E3A] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#4B5E52] leading-snug">Active Products</div>
            <div className="text-2xl font-extrabold tabular-nums text-[#0B3C26] mt-0.5">{summaryCounts.active}</div>
          </div>
        </div>

        <div className="bg-white/90 backdrop-blur-xs border border-[#CFE4BD] rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 shadow-[0_6px_18px_rgba(17,71,44,0.05)]">
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#4B5E52] leading-snug">Pending Approval</div>
            <div className="text-2xl font-extrabold tabular-nums text-[#0B3C26] mt-0.5">{summaryCounts.pending}</div>
          </div>
        </div>

        <div className="bg-white/90 backdrop-blur-xs border border-[#CFE4BD] rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 shadow-[0_6px_18px_rgba(17,71,44,0.05)]">
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-[#EEF3EB] border border-[#D6E2CF] text-[#4B5E52] flex items-center justify-center shrink-0">
            <PauseCircle className="w-4 h-4 sm:w-5 sm:h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#4B5E52] leading-snug">Inactive Products</div>
            <div className="text-2xl font-extrabold tabular-nums text-[#0B3C26] mt-0.5">{summaryCounts.inactive}</div>
          </div>
        </div>
      </div>

      {/* Quick Status Tabs (All | Active | Pending | Inactive) */}
      <div className="flex items-center gap-5 border-b border-[#CFE4BD] overflow-x-auto no-scrollbar">
        {[
          { label: `All Products (${summaryCounts.total})`, value: "All statuses" },
          { label: `Active (${summaryCounts.active})`, value: "Published" },
          { label: `Pending (${summaryCounts.pending})`, value: "Under Review" },
          { label: `Inactive (${summaryCounts.inactive})`, value: "Inactive" },
        ].map((tab) => {
          const isActive = statusFilter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`pb-2.5 text-xs sm:text-[13px] font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? "border-[#11472C] text-[#0B3C26]"
                  : "border-transparent text-[#4B5E52] hover:text-[#0B3C26]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Filter & View Toggle Toolbar */}
      <div className="bg-white border border-[#D6E8CA] rounded-2xl p-3 sm:p-3.5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="relative w-full lg:max-w-xs">
          <Search className="w-4 h-4 text-[#586B5E] absolute left-3.5 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by product name..."
            value={searchName}
            onChange={(e) => setSearchName(e.target.value)}
            className="w-full pl-9 pr-8 py-2 bg-[#F8FCF5] border border-[#D6E8CA] rounded-xl text-xs text-[#0B3C26] placeholder:text-[#6B7D71] focus:outline-none focus:bg-white focus:border-[#68B82B]"
          />
          {searchName && (
            <button
              type="button"
              onClick={() => setSearchName("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#586B5E] hover:text-[#0B3C26] cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex items-center gap-2 shrink-0">
          <div className="lg:w-44">
            <SellerSelect
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={categoryOptions}
              ariaLabel="Filter by category"
              triggerClassName="bg-white border-[#D6E8CA]"
            />
          </div>
          <div className="lg:w-36">
            <SellerSelect
              value={statusFilter}
              onChange={setStatusFilter}
              options={statusOptions}
              ariaLabel="Filter by status"
              triggerClassName="bg-white border-[#D6E8CA]"
            />
          </div>
          <div className="col-span-2 sm:col-span-1 lg:w-40">
            <SellerSelect
              value={sortBy}
              onChange={setSortBy}
              options={sortOptions}
              ariaLabel="Sort products"
              triggerClassName="bg-white border-[#D6E8CA]"
            />
          </div>

          <div className="hidden sm:inline-flex items-center p-1 bg-[#F4FAF0] border border-[#D6E8CA] rounded-xl gap-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === "grid"
                  ? "bg-[#1B5E3A] text-white"
                  : "text-[#586B5E] hover:text-[#0B3C26]"
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === "list"
                  ? "bg-[#1B5E3A] text-white"
                  : "text-[#586B5E] hover:text-[#0B3C26]"
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Products Grid / List */}
      <ProductTable
        products={filteredProducts}
        totalCount={products.length}
        viewMode={viewMode}
        onViewProduct={(p) => setSelectedProductForView(p)}
        onToggleStatus={handleToggleStatus}
        onDelete={handleDelete}
      />

      {/* Quick View Modal */}
      {selectedProductForView && (
        <ProductViewModal
          product={selectedProductForView}
          onClose={() => setSelectedProductForView(null)}
        />
      )}
    </div>
  );
}
