"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  X,
  Image as ImageIcon,
  Pencil,
  ShieldCheck,
  Tag,
  CheckCircle2,
  MapPin,
  Package,
} from "lucide-react";
import StatusBadge from "../ui/StatusBadge";
import { formatTitleCase, formatSentenceCase } from "@/utils/textFormat";

export default function ProductViewModal({ product, onClose }) {
  const raw = useMemo(() => product?.raw || {}, [product]);

  const images = useMemo(() => {
    const arr = Array.isArray(raw.images)
      ? raw.images.map((i) => i?.url || i).filter(Boolean)
      : [];
    if (arr.length === 0 && product?.image) arr.push(product.image);
    return arr;
  }, [raw.images, product]);

  const [activeImgIdx, setActiveImgIdx] = useState(0);

  const moqQty = Number(raw.moq?.quantity) || parseInt(String(product?.moq || "1"), 10) || 1;
  const moqUnit = raw.moq?.unit || String(product?.moq || "").replace(/[0-9.\s]/g, "") || "kg";
  const qtyOptions = useMemo(
    () => [
      { qty: `${moqQty} ${moqUnit}`, tag: "MOQ" },
      { qty: `${moqQty * 2} ${moqUnit}`, tag: "Bulk" },
      { qty: `${moqQty * 5} ${moqUnit}`, tag: "Bulk" },
    ],
    [moqQty, moqUnit]
  );
  const [selectedQtyIdx, setSelectedQtyIdx] = useState(0);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!product) return null;

  const currentImg = images[activeImgIdx] || images[0] || "";
  const descriptionText =
    product.description ||
    raw.description ||
    raw.shortDescription ||
    raw.summary ||
    "No product description provided yet. Click Edit Product to add full details for buyers.";

  const certList = Array.isArray(raw.certifications)
    ? raw.certifications.map((c) => c?.name || c).filter(Boolean)
    : [];

  const specs = [
    ["Product Name", formatTitleCase(product.name)],
    ["Product Type", formatTitleCase(product.type)],
    ["Category", formatTitleCase(product.category)],
    ["Place of Origin", formatTitleCase(product.origin)],
    ["Minimum Order (MOQ)", product.moq],
    ["Availability", formatSentenceCase(product.availability)],
    ...(raw.packaging?.type ? [["Packaging", formatTitleCase(raw.packaging.type)]] : []),
    ...(raw.shelfLife ? [["Shelf Life", raw.shelfLife]] : []),
    ...(raw.grade ? [["Quality Grade", formatTitleCase(raw.grade)]] : []),
  ].filter(([, val]) => Boolean(val));

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-5 bg-black/55 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#F4FCEB] border border-[#CFE4BD] shadow-2xl p-4 sm:p-6 space-y-4 relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Back + Actions Bar (Buyer-style) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 text-xs font-bold text-[#11472C] hover:text-[#0B311E] cursor-pointer"
          >
            <span className="w-9 h-9 rounded-full bg-white border border-[#D6E8CA] shadow-2xs flex items-center justify-center">
              <ArrowLeft className="w-4 h-4" />
            </span>
            <span>Back to My Products</span>
          </button>

          <div className="flex items-center gap-2">
            <Link
              href={`/seller/products/add?edit=${product.id}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#11472C] hover:bg-[#0B311E] text-white text-xs font-extrabold transition-colors shadow-xs"
            >
              <Pencil className="w-3.5 h-3.5 text-[#D4F54A]" />
              <span>Edit Product</span>
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="w-9 h-9 rounded-full bg-white border border-[#D6E8CA] text-[#11472C] hover:bg-[#E6F4DE] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Top 2-Box Row (Images Left + Price on Request Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          {/* Top-Left Box: Product Images */}
          <div className="lg:col-span-5 bg-white border border-[#D6E8CA] rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col justify-between gap-3">
            <div className="relative aspect-square w-full rounded-xl bg-white overflow-hidden flex items-center justify-center">
              {currentImg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={currentImg}
                  alt={product.name}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-[#586B5E]">
                  <ImageIcon className="w-10 h-10 opacity-50 mb-1" />
                  <span className="text-xs font-semibold">No product image</span>
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {images.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveImgIdx(idx)}
                    className={`w-14 h-14 rounded-xl border-2 overflow-hidden shrink-0 cursor-pointer bg-white ${
                      idx === activeImgIdx ? "border-[#1B5E3A]" : "border-[#E2EBE0]"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Top-Right Box: Price on Request & Order Details */}
          <div className="lg:col-span-7 bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="space-y-2 border-b border-[#EEF5EA] pb-3.5">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#0B3C26] leading-snug">
                  {formatTitleCase(product.name)} | {moqUnit} | {formatTitleCase(product.origin)} Origin
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={product.listingStatus} />
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F4DE] text-[#1B5E3A] text-[11px] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {formatTitleCase(product.category)}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F8FCF5] border border-[#D6E8CA] text-[#1B5E3A] text-[11px] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#68B82B]" />
                    {formatSentenceCase(product.availability || "Available")}
                  </span>
                </div>
              </div>

              {/* Price & MOQ Selection */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-xl sm:text-2xl font-extrabold text-[#0B3C26]">
                    Price on request
                  </div>
                  <div className="text-xs font-semibold text-[#586B5E]">
                    MOQ {product.moq} · {qtyOptions[selectedQtyIdx]?.qty} selected
                  </div>
                </div>
                <p className="text-xs text-[#586B5E]">
                  Minimum order {product.moq} · confirm rate, packing and terms with the seller
                </p>

                <div className="pt-1">
                  <div className="text-xs font-bold text-[#0B3C26] mb-2">
                    Quantity needed
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {qtyOptions.map((opt, idx) => {
                      const isSel = idx === selectedQtyIdx;
                      return (
                        <button
                          key={opt.qty}
                          type="button"
                          onClick={() => setSelectedQtyIdx(idx)}
                          className={`px-3.5 py-2 rounded-full border text-center transition-all cursor-pointer ${
                            isSel
                              ? "bg-[#11472C] border-[#11472C] text-white"
                              : "bg-[#F8FCF5] border-[#D6E8CA] text-[#0B3C26] hover:bg-[#E6F4DE]"
                          }`}
                        >
                          <div className="text-xs font-extrabold leading-tight">{opt.qty}</div>
                          <div className={`text-[10px] ${isSel ? "text-[#D4F54A]" : "text-[#586B5E]"}`}>
                            {opt.tag}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 4 Buyer-style Info Boxes */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="bg-[#F8FCF5] border border-[#E2EBE0] rounded-xl p-3">
                  <div className="text-[11px] text-[#586B5E]">Price</div>
                  <div className="text-xs font-extrabold text-[#0B3C26] mt-0.5">On request</div>
                  <div className="text-[10.5px] text-[#586B5E] mt-0.5">Quote shared in chat</div>
                </div>

                <div className="bg-[#F8FCF5] border border-[#E2EBE0] rounded-xl p-3">
                  <div className="text-[11px] text-[#586B5E]">Certification</div>
                  <div className="text-xs font-extrabold text-[#0B3C26] mt-0.5 truncate">
                    {certList.length > 0 ? certList.join(", ") : "None submitted"}
                  </div>
                  <div className="text-[10.5px] text-[#586B5E] mt-0.5">
                    {certList.length > 0 ? "Verified documents" : "Ask for document"}
                  </div>
                </div>

                <div className="bg-[#F8FCF5] border border-[#E2EBE0] rounded-xl p-3">
                  <div className="text-[11px] text-[#586B5E]">Samples</div>
                  <div className="text-xs font-extrabold text-[#0B3C26] mt-0.5">
                    {raw.samplesAvailable ? "Available" : "Ask seller"}
                  </div>
                  <div className="text-[10.5px] text-[#586B5E] mt-0.5">Request in chat</div>
                </div>

                <div className="bg-[#F8FCF5] border border-[#E2EBE0] rounded-xl p-3">
                  <div className="text-[11px] text-[#586B5E]">Delivery</div>
                  <div className="text-xs font-extrabold text-[#0B3C26] mt-0.5">
                    Confirm with seller
                  </div>
                  <div className="text-[10.5px] text-[#586B5E] mt-0.5">Not handled by platform</div>
                </div>
              </div>
            </div>

            {/* Bottom Summary Bar inside Price on Request card */}
            <div className="border-t border-[#EEF5EA] pt-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                <span className="inline-flex items-center gap-1 text-[#586B5E]">
                  <MapPin className="w-3.5 h-3.5 text-[#68B82B]" />
                  Ships from: <strong className="text-[#0B3C26]">{formatTitleCase(product.origin)}</strong>
                </span>
                <span className="inline-flex items-center gap-1 text-[#586B5E]">
                  <Tag className="w-3.5 h-3.5 text-[#68B82B]" />
                  Payment: <strong className="text-[#0B3C26]">Direct with seller</strong>
                </span>
                <span className="inline-flex items-center gap-1 text-[#586B5E]">
                  <Package className="w-3.5 h-3.5 text-[#68B82B]" />
                  Status: <strong className="text-[#0B3C26]">{product.listingStatus}</strong>
                </span>
              </div>

              <Link
                href={`/seller/products/add?edit=${product.id}`}
                onClick={onClose}
                className="px-5 py-2.5 rounded-full bg-[#11472C] hover:bg-[#0B311E] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors shadow-xs"
              >
                <Pencil className="w-3.5 h-3.5 text-[#D4F54A]" />
                <span>Edit This Listing</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Full-Width Box: Product Description & Specifications */}
        <div className="bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
          <div className="space-y-2">
            <h3 className="text-sm sm:text-base font-extrabold text-[#0B3C26]">
              Product Description
            </h3>
            <p className="text-xs sm:text-sm text-[#3C5840] leading-relaxed whitespace-pre-line">
              {formatSentenceCase(descriptionText)}
            </p>
          </div>

          <div className="pt-4 border-t border-[#EEF5EA] space-y-2.5">
            <h3 className="text-sm sm:text-base font-extrabold text-[#0B3C26]">
              Specifications
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-xs sm:text-sm">
              {specs.map(([label, val]) => (
                <div
                  key={label}
                  className="py-2 border-b border-[#EEF5EA] flex items-center justify-between gap-3"
                >
                  <span className="text-[#586B5E]">{label}</span>
                  <span className="font-bold text-[#0B3C26] text-right">{val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
