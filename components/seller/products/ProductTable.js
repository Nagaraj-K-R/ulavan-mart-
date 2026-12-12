"use client";

import React from "react";
import Link from "next/link";
import {
  Eye,
  Pencil,
  Power,
  Trash2,
  Image as ImageIcon,
  Plus,
  Package,
  MapPin,
  Sprout,
  CheckCircle2,
  Clock,
  PauseCircle,
} from "lucide-react";

import { formatTitleCase, formatSentenceCase } from "@/utils/textFormat";

function getStatusPillMeta(listingStatus) {
  const st = String(listingStatus || "");
  if (st === "Published" || st === "Approved") {
    return {
      label: st === "Published" ? "Active" : "Approved",
      cls: "bg-[#DDF5C6] text-[#11472C] border-[#B7DB9E]",
      Icon: CheckCircle2,
    };
  }
  if (st === "Under Review" || st === "Submitted") {
    return {
      label: "Pending",
      cls: "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]",
      Icon: Clock,
    };
  }
  return {
    label: st || "Draft",
    cls: "bg-slate-100 text-slate-700 border-slate-200",
    Icon: PauseCircle,
  };
}

export default function ProductTable({
  products = [],
  totalCount = 0,
  viewMode = "grid",
  onViewProduct,
  onToggleStatus,
  onDelete,
}) {

  if (products.length === 0) {
    return (
      <div className="bg-white border border-[#D6E8CA] rounded-2xl px-4 py-16 text-center shadow-[0_6px_20px_rgba(17,71,44,0.05)]">
        <div className="max-w-sm mx-auto space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#E6F4DE] text-[#11472C] flex items-center justify-center mx-auto">
            <Package className="w-6 h-6" />
          </div>
          <div className="text-sm font-extrabold text-[#0B3C26]">
            No products found
          </div>
          <p className="text-xs text-[#586B5E] leading-relaxed">
            Start showcasing your crops and agriculture-derived products to reach bulk buyers across the state.
          </p>
          <div className="pt-2">
            <Link
              href="/seller/products/add"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#1B5E3A] hover:bg-[#11472C] text-white text-xs font-extrabold rounded-xl transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Add your first product
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {viewMode === "list" ? (
        <div className="space-y-3">
          {products.map((p) => {
            const isPublished = p.listingStatus === "Published";
            const pill = getStatusPillMeta(p.listingStatus);
            const PillIcon = pill.Icon;
            return (
              <div
                key={p.id}
                className="bg-white border border-[#D6E8CA] hover:border-[#68B82B] rounded-2xl p-4 shadow-[0_4px_16px_rgba(17,71,44,0.05)] transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div
                    onClick={() => onViewProduct && onViewProduct(p)}
                    className="w-20 h-20 rounded-xl bg-white border border-[#D6E8CA] p-1 overflow-hidden flex items-center justify-center text-[#1B5E3A] shrink-0 cursor-pointer"
                  >
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.image}
                        alt={p.name || "Product"}
                        style={{ imageOrientation: "from-image" }}
                        className="w-full h-full object-contain rounded-lg"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 opacity-60" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        onClick={() => onViewProduct && onViewProduct(p)}
                        className="text-sm sm:text-base font-bold tracking-tight text-[#0B3C26] hover:text-[#1B5E3A] cursor-pointer truncate"
                      >
                        {formatTitleCase(p.name)}
                      </h3>
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${pill.cls}`}>
                        <PillIcon className="w-3 h-3" />
                        {pill.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#586B5E] truncate">
                      {formatSentenceCase(p.description || p.type || p.category)}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#4B5E52] font-medium">
                      <span className="inline-flex items-center gap-1">
                        <Sprout className="w-3.5 h-3.5 text-[#68B82B]" />
                        {formatTitleCase(p.category)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#68B82B]" />
                        {formatTitleCase(p.origin || "India")}
                      </span>
                      <span className="font-bold text-[#0B3C26]">MOQ: {p.moq || "—"}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onViewProduct && onViewProduct(p)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D6E8CA] bg-white hover:bg-[#F4FAF0] text-xs font-bold text-[#11472C] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View</span>
                  </button>
                  <Link
                    href={`/seller/products/add?edit=${p.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D6E8CA] bg-white hover:bg-[#F4FAF0] text-xs font-bold text-[#11472C]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => onToggleStatus && onToggleStatus(p.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D6E8CA] bg-[#F4FAF0] hover:bg-[#E6F4DE] text-xs font-bold text-[#11472C] cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{isPublished ? "Deactivate" : "Publish"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete && onDelete(p.id)}
                    className="p-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                    title="Delete product"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {products.map((p) => {
            const isPublished = p.listingStatus === "Published";
            const pill = getStatusPillMeta(p.listingStatus);
            const PillIcon = pill.Icon;
            const descText =
              p.description ||
              p.raw?.description ||
              p.type ||
              `${p.category} listing`;
            const availStr = formatSentenceCase(p.availability || "Available");
            const isOutOfStock = availStr.toLowerCase().includes("out of stock");
            const isLimited = availStr.toLowerCase().includes("limited");

            return (
              <div
                key={p.id}
                className="group h-full bg-white border border-[#D6E8CA] hover:border-[#68B82B] rounded-2xl p-4 shadow-[0_3px_14px_rgba(17,71,44,0.04)] hover:shadow-[0_8px_22px_rgba(17,71,44,0.08)] transition-all flex flex-col justify-between gap-3"
              >
                {/* Top Split: Uniform 88x88 Thumbnail Left + Aligned Details Right */}
                <div className="flex items-start gap-3.5 min-w-0 min-h-[88px]">
                  <div
                    onClick={() => onViewProduct && onViewProduct(p)}
                    className="w-[88px] h-[88px] rounded-xl bg-white border border-[#E6EFE0] p-1 overflow-hidden shrink-0 cursor-pointer flex items-center justify-center"
                  >
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.image}
                        alt={p.name || "Product"}
                        style={{ imageOrientation: "from-image" }}
                        className="w-full h-full object-contain rounded-lg group-hover:scale-[1.04] transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-[#586B5E]">
                        <ImageIcon className="w-5 h-5 opacity-60" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 flex flex-col justify-between min-h-[88px]">
                    <div className="space-y-0.5">
                      <h3
                        onClick={() => onViewProduct && onViewProduct(p)}
                        className="text-[14.5px] font-bold tracking-tight text-[#0B3C26] hover:text-[#1B5E3A] cursor-pointer line-clamp-1 leading-snug"
                      >
                        {formatTitleCase(p.name)}
                      </h3>

                      <div className="text-xs font-medium text-[#4B5E52] truncate">
                        {formatTitleCase(p.category)}
                      </div>

                      <p className="text-[11px] text-[#5A6D60] line-clamp-1 leading-snug">
                        {formatSentenceCase(descText)}
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-1 text-[11px] font-medium text-[#586B5E] pt-1">
                      <MapPin className="w-3 h-3 text-[#68B82B] shrink-0" />
                      <span className="truncate">{formatTitleCase(p.origin || "India")}</span>
                    </div>
                  </div>
                </div>

                {/* Middle Row (no extra divider): MOQ & Stock Left + Price on Request Right */}
                <div className="flex items-end justify-between gap-2 pt-0.5 text-[11.5px]">
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-[#4B5E52] font-medium truncate">
                      MOQ: <strong className="font-bold text-[#0B3C26]">{p.moq || "—"}</strong>
                    </div>
                    <div className="text-[#4B5E52] font-medium truncate">
                      Stock:{" "}
                      <span
                        className={`font-semibold ${
                          isOutOfStock
                            ? "text-red-600"
                            : isLimited
                              ? "text-amber-700"
                              : "text-[#1B5E3A]"
                        }`}
                      >
                        {availStr}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-[#0B3C26]">
                      Price on request
                    </div>
                  </div>
                </div>

                {/* Bottom Footer Row: Status Pill Left + Compact Action Buttons Right */}
                <div className="flex items-center justify-between gap-2 border-t border-[#EEF5EA] pt-2.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${pill.cls}`}
                  >
                    <PillIcon className="w-3 h-3" />
                    <span>{pill.label}</span>
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onViewProduct && onViewProduct(p)}
                      className="inline-flex items-center justify-center gap-1 py-1 px-2.5 rounded-lg border border-[#D6E8CA] bg-white hover:bg-[#F4FAF0] text-[11.5px] font-bold text-[#11472C] transition-colors cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>View</span>
                    </button>

                    <Link
                      href={`/seller/products/add?edit=${p.id}`}
                      className="inline-flex items-center justify-center gap-1 py-1 px-2.5 rounded-lg border border-[#D6E8CA] bg-white hover:bg-[#F4FAF0] text-[11.5px] font-bold text-[#11472C] transition-colors"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => onToggleStatus && onToggleStatus(p.id)}
                      title={isPublished ? "Deactivate product" : "Publish product"}
                      aria-label={isPublished ? "Deactivate product" : "Publish product"}
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        isPublished
                          ? "border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700"
                          : "border-[#D6E8CA] bg-[#E6F4DE] hover:bg-[#DDF5C6] text-[#11472C]"
                      }`}
                    >
                      <Power className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete && onDelete(p.id)}
                      title="Delete product"
                      aria-label="Delete product"
                      className="w-7 h-7 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Count */}
      <div className="bg-white/90 border border-[#D6E8CA] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#586B5E]">
        <span>
          Showing <strong className="text-[#0B3C26]">{products.length}</strong> of{" "}
          <strong className="text-[#0B3C26]">{totalCount}</strong> products
        </span>
        <span className="text-[11px]">
          Admin reviews submitted listings before publishing them live to buyers.
        </span>
      </div>
    </div>
  );
}
