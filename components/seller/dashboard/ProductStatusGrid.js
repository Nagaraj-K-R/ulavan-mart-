"use client";

import React from "react";
import Link from "next/link";
import { Leaf, ArrowRight, Image as ImageIcon, Plus, Eye } from "lucide-react";
import { formatTitleCase } from "@/utils/textFormat";

function getPillStyle(status) {
  const s = String(status || "");
  if (s === "Published" || s === "Approved") {
    return { label: "Active", cls: "bg-[#DDF5C6] text-[#11472C] border-[#B7DB9E]" };
  }
  if (s === "Under Review" || s === "Submitted") {
    return { label: "Pending", cls: "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]" };
  }
  return { label: s || "Draft", cls: "bg-slate-100 text-slate-700 border-slate-200" };
}

export default function ProductStatusGrid({ products = [] }) {
  const previewProducts = products.slice(0, 4);

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-[#DDE7CE] shadow-[0_4px_18px_rgba(17,71,44,0.04)] space-y-4 min-w-0">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Leaf className="w-5 h-5 text-[#22A83B] fill-[#22A83B]/20 shrink-0" />
          <h2 className="text-base sm:text-lg font-bold text-[#0B3C26]">
            Your Products
          </h2>
        </div>

        <Link
          href="/seller/products"
          className="inline-flex items-center gap-1 text-xs font-bold text-[#174B35] hover:underline shrink-0"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {previewProducts.length === 0 ? (
        <div className="p-6 rounded-2xl bg-[#F8FCF5] border border-dashed border-[#CBE0BA] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-[#0B3C26]">
              No products listed yet
            </div>
            <p className="text-xs text-[#54754B] mt-0.5">
              Add your first agricultural produce listing to start receiving buyer enquiries.
            </p>
          </div>
          <Link
            href="/seller/products/add"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#11472C] hover:bg-[#0B311E] text-white text-xs font-bold shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-[#D4F54A]" />
            <span>Add Product</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {previewProducts.map((p) => {
            const pill = getPillStyle(p.listingStatus);
            const viewsCount = Number(p.viewsCount ?? p.raw?.viewsCount ?? p.raw?.views_count ?? 0);
            return (
              <Link
                key={p.id}
                href="/seller/products"
                className="group relative rounded-2xl border border-[#E2EBE0] hover:border-[#68B82B] bg-white overflow-hidden transition-all shadow-2xs hover:shadow-md flex flex-col"
              >
                <div className="h-28 sm:h-32 w-full bg-white p-2 flex items-center justify-center overflow-hidden">
                  {p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.image}
                      alt={p.name || "Product"}
                      className="max-w-full max-h-full w-auto h-auto object-contain rounded-lg group-hover:scale-[1.04] transition-transform duration-300"
                    />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-[#586B5E] opacity-50" />
                  )}
                </div>

                <div className="px-2.5 pb-2.5 pt-1 flex items-center justify-between gap-1.5 min-w-0">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0B3C26] leading-snug break-words">
                      {formatTitleCase(p.name)}
                    </div>
                    <div className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#586B5E] mt-0.5">
                      <Eye className="w-3 h-3 text-[#68B82B] shrink-0" />
                      <span>{viewsCount.toLocaleString("en-IN")} {viewsCount === 1 ? "view" : "views"}</span>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${pill.cls}`}
                  >
                    {pill.label}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
