"use client";

import React, { useEffect, useState, useMemo } from "react";
import {
  ArrowLeft,
  X,
  Image as ImageIcon,
  ShieldCheck,
  CheckCircle2,
  MapPin,
  Package,
  FileText,
  Eye,
  ExternalLink,
} from "lucide-react";
import StatusBadge from "../ui/StatusBadge";
import { formatTitleCase, formatSentenceCase } from "@/utils/textFormat";
import { fetchProductReviews } from "@/services/buyerApi";

const RATING_SENTIMENT_META = [
  { star: 5, label: "Very Good", color: "#1C9C4B" },
  { star: 4, label: "Good", color: "#1C9C4B" },
  { star: 3, label: "Ok-Ok", color: "#F4B400" },
  { star: 2, label: "Bad", color: "#F59E0B" },
  { star: 1, label: "Very Bad", color: "#E07A16" },
];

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
  const [previewDoc, setPreviewDoc] = useState(null);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [reviewData, setReviewData] = useState({
    averageRating: 0,
    totalCount: 0,
    distribution: [],
    reviews: [],
  });

  const productId = String(raw._id || raw.id || product?.id || "").trim();

  useEffect(() => {
    if (!productId) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setShowAllReviews(false);
      setReviewsLoading(true);
    });
    fetchProductReviews(productId)
      .then((res) => {
        if (!active) return;
        const payload = res?.data && typeof res.data === "object" ? res.data : res?.raw || {};
        const reviews = Array.isArray(payload.reviews) ? payload.reviews : [];
        const totalCount = Number(payload.totalCount ?? reviews.length ?? 0);
        let averageRating = Number(payload.averageRating ?? 0);
        if (!averageRating && reviews.length > 0) {
          const sum = reviews.reduce((acc, r) => acc + Number(r?.rating || 0), 0);
          averageRating = sum / reviews.length;
        }
        const rawDist = Array.isArray(payload.distribution) ? payload.distribution : [];
        setReviewData({
          averageRating,
          totalCount,
          distribution: rawDist,
          reviews,
        });
      })
      .catch(() => {
        if (!active) return;
        setReviewData({ averageRating: 0, totalCount: 0, distribution: [], reviews: [] });
      })
      .finally(() => {
        if (active) setReviewsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!product) return null;

  const currentImg = images[activeImgIdx] || images[0] || "";
  const moqQty = raw.moq?.quantity ?? "";
  const moqUnit = raw.moq?.unit || "kg";
  const moqDisplay = moqQty ? `${moqQty} ${moqUnit}` : product.moq || "";
  const numericPrice = Number(raw.price ?? product.price);
  const hasPrice = Number.isFinite(numericPrice) && numericPrice > 0;
  const viewsCount = Number(
    raw.viewsCount ?? raw.views_count ?? product.viewsCount ?? product.views_count ?? 0
  );

  const descriptionText =
    raw.description ||
    product.description ||
    raw.shortDescription ||
    raw.summary ||
    "";

  const certList = Array.isArray(raw.certifications)
    ? raw.certifications.filter(
      (c) =>
        c &&
        (typeof c === "string" ||
          c.name ||
          c.certificationName ||
          c.number ||
          c.certificationNumber ||
          c.authority ||
          c.issuingAuthority ||
          c.documentUrl ||
          c.url ||
          c.documentName)
    )
    : [];

  const placeOfOrigin = raw.originLocation?.placeOfOrigin || "";
  const productionLocation = raw.originLocation?.productionLocation || "";
  const packagingText =
    raw.processing?.packagingDetails || raw.packaging?.details || raw.packaging?.type || "";

  const specsText = Array.isArray(raw.specifications)
    ? raw.specifications.map((s) => `${s.name}: ${s.value}`).join(", ")
    : typeof raw.specifications === "string"
      ? raw.specifications
      : raw.processing?.specificationsText || "";

  const dynamicEntries =
    raw.processing?.dynamicFields && typeof raw.processing.dynamicFields === "object"
      ? Object.entries(raw.processing.dynamicFields).filter(([, v]) => Boolean(String(v || "").trim()))
      : [];

  const detailRows = [
    ["Category", formatTitleCase(raw.category || product.category)],
    ...(raw.subcategory ? [["Subcategory", formatTitleCase(raw.subcategory)]] : []),
    ...(raw.productType ? [["Product Type", formatTitleCase(raw.productType)]] : []),
    ...(hasPrice
      ? [["Price", `₹${numericPrice.toLocaleString("en-IN")} / ${moqUnit}`]]
      : []),
    ...(moqDisplay ? [["Minimum Order (MOQ)", moqDisplay]] : []),
    ...(raw.moq?.availability || product.availability
      ? [["Availability", formatSentenceCase(raw.moq?.availability || product.availability)]]
      : []),
    ["Product Views", viewsCount.toLocaleString("en-IN")],
    ...(placeOfOrigin ? [["Place of Origin", formatTitleCase(placeOfOrigin)]] : []),
    ...(productionLocation ? [["Production Location", formatTitleCase(productionLocation)]] : []),
    ...(specsText ? [["Specifications", specsText]] : []),
    ...(packagingText ? [["Packaging Details", packagingText]] : []),
    ...(raw.variety ? [["Variety", formatTitleCase(raw.variety)]] : []),
    ...(raw.grade || raw.qualityGrade
      ? [["Quality Grade", formatTitleCase(raw.grade || raw.qualityGrade)]]
      : []),
    ...(raw.size ? [["Size / Count", raw.size]] : []),
    ...(raw.processing?.details ? [["Processing Details", raw.processing.details]] : []),
    ...(raw.processing?.location ? [["Processing Location", formatTitleCase(raw.processing.location)]] : []),
    ...(raw.manufacturing?.details ? [["Manufacturing Details", raw.manufacturing.details]] : []),
    ...(raw.manufacturing?.location ? [["Manufacturing Location", formatTitleCase(raw.manufacturing.location)]] : []),
    ...dynamicEntries.map(([k, v]) => [formatTitleCase(k.replace(/_/g, " ")), String(v)]),
  ].filter(([, val]) => Boolean(val));

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-5 bg-black/55 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl sm:rounded-3xl bg-[#F4FCEB] border border-[#CFE4BD] shadow-2xl overflow-hidden flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Back + Close Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-6 pt-3.5 sm:pt-5 pb-2.5 sm:pb-3 border-b border-[#DCECCB] bg-[#F4FCEB] shrink-0">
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

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="w-9 h-9 rounded-full bg-white border border-[#D6E8CA] text-[#11472C] hover:bg-[#E6F4DE] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-3.5 sm:space-y-4 [scrollbar-width:thin] [scrollbar-color:#B8D4A3_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[#B8D4A3] [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-[#8DB871]">

          {/* Top 2-Box Row (Images Left + Submitted Product Summary Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 items-stretch">
            {/* Top-Left Box: Product Images */}
            <div className="lg:col-span-5 bg-white border border-[#D6E8CA] rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col justify-between gap-3">
              <div className="relative aspect-[4/3] sm:aspect-square w-full rounded-xl bg-white overflow-hidden flex items-center justify-center">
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
                      className={`w-14 h-14 rounded-xl border-2 overflow-hidden shrink-0 cursor-pointer bg-white ${idx === activeImgIdx ? "border-[#1B5E3A]" : "border-[#E2EBE0]"
                        }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Top-Right Box: Submitted Product Summary */}
            <div className="lg:col-span-7 bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="space-y-2 border-b border-[#EEF5EA] pb-3.5">
                  <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#0B3C26] leading-snug">
                    {formatTitleCase(product.name)}
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={product.listingStatus} />
                    {(raw.category || product.category) && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F4DE] text-[#1B5E3A] text-[11px] font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {formatTitleCase(raw.category || product.category)}
                      </span>
                    )}
                    {(raw.moq?.availability || product.availability) && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F8FCF5] border border-[#D6E8CA] text-[#1B5E3A] text-[11px] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#68B82B]" />
                        {formatSentenceCase(raw.moq?.availability || product.availability)}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5F8F1] border border-[#D6E8CA] text-[#0B3C26] text-[11px] font-bold">
                      <Eye className="w-3.5 h-3.5 text-[#2D8A3E]" />
                      {viewsCount.toLocaleString("en-IN")} {viewsCount === 1 ? "view" : "views"}
                    </span>
                  </div>
                </div>

                {/* Submitted Price & MOQ */}
                {(hasPrice || moqDisplay) && (
                  <div
                    className={`grid gap-2.5 ${hasPrice && moqDisplay ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
                      }`}
                  >
                    {hasPrice && (
                      <div className="bg-gradient-to-br from-[#F8FCF5] to-[#EFF8E4] border border-[#D6E8CA] rounded-xl p-3.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#586B5E]">
                            Selling Price
                          </div>
                          <div className="text-xl font-extrabold text-[#0B3C26] mt-0.5">
                            ₹{numericPrice.toLocaleString("en-IN")}{" "}
                            <span className="text-xs font-semibold text-[#586B5E]">/ {moqUnit}</span>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-white border border-[#D6E8CA] text-[10px] font-bold text-[#1B5E3A]">
                          Per {moqUnit}
                        </span>
                      </div>
                    )}

                    {moqDisplay && (
                      <div className="bg-gradient-to-br from-[#F8FCF5] to-[#EFF8E4] border border-[#D6E8CA] rounded-xl p-3.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#586B5E]">
                            Minimum Order Quantity (MOQ)
                          </div>
                          <div className="text-xl font-extrabold text-[#0B3C26] mt-0.5">
                            {moqDisplay}
                          </div>
                        </div>
                        <div className="w-9 h-9 rounded-xl bg-white border border-[#D6E8CA] flex items-center justify-center text-[#2D8A3E] shrink-0">
                          <Package className="w-4 h-4" />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Submitted Description */}
                {descriptionText && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-[#0B3C26]">Product Description</div>
                    <p className="text-xs sm:text-sm text-[#3C5840] leading-relaxed whitespace-pre-line">
                      {formatSentenceCase(descriptionText)}
                    </p>
                  </div>
                )}

                {/* Submitted Certifications & Uploaded Documents (only if present) */}
                {certList.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-[#0B3C26]">
                      Certifications &amp; Uploaded Documents
                    </div>
                    <div className="space-y-2">
                      {certList.map((cert, idx) => {
                        const isObj = typeof cert === "object" && cert !== null;
                        const label = isObj ? cert.name || cert.certificationName || "Certificate" : cert;
                        const certNum = isObj ? cert.number || cert.certificationNumber || "" : "";
                        const certAuth = isObj ? cert.authority || cert.issuingAuthority || "" : "";
                        const docUrl = isObj ? cert.documentUrl || cert.url || "" : "";
                        const docName = isObj
                          ? cert.documentName ||
                          (docUrl
                            ? decodeURIComponent(String(docUrl).split("/").pop().split("?")[0])
                            : "Certificate Document")
                          : "";
                        const validFrom = isObj && cert.validFrom ? String(cert.validFrom).slice(0, 10) : "";
                        const validUntil = isObj && cert.validUntil ? String(cert.validUntil).slice(0, 10) : "";
                        const validityStr =
                          validFrom || validUntil ? `${validFrom || "—"} to ${validUntil || "—"}` : "";
                        return (
                          <div
                            key={`${label}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-[#F8FCF5] border border-[#D6E8CA]"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B3C26]">
                                <ShieldCheck className="w-4 h-4 text-[#2D8A3E] shrink-0" />
                                <span className="truncate">{label}</span>
                                {certNum && (
                                  <span className="text-[11px] font-semibold text-[#586B5E]">
                                    · #{certNum}
                                  </span>
                                )}
                              </div>
                              {(certAuth || validityStr) && (
                                <div className="text-[11px] text-[#586B5E] pl-5">
                                  {certAuth ? `Issued by ${certAuth}` : ""}
                                  {certAuth && validityStr ? " · " : ""}
                                  {validityStr ? `Valid: ${validityStr}` : ""}
                                </div>
                              )}
                              {docName && !docUrl && (
                                <div className="inline-flex items-center gap-1 text-[11px] text-[#3C5840] pl-5">
                                  <FileText className="w-3 h-3" />
                                  <span>{docName}</span>
                                </div>
                              )}
                            </div>

                            {docUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewDoc({
                                    name: docName || label,
                                    url: docUrl,
                                  })
                                }
                                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-[#11472C] hover:bg-[#0B311E] text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#D4F54A]" />
                                <span>View Document</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Summary Strip (only submitted fields) */}
              <div className="border-t border-[#EEF5EA] pt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                {placeOfOrigin && (
                  <span className="inline-flex items-center gap-1 text-[#586B5E]">
                    <MapPin className="w-3.5 h-3.5 text-[#68B82B]" />
                    Origin: <strong className="text-[#0B3C26]">{formatTitleCase(placeOfOrigin)}</strong>
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-[#586B5E]">
                  <Package className="w-3.5 h-3.5 text-[#68B82B]" />
                  Status: <strong className="text-[#0B3C26]">{product.listingStatus}</strong>
                </span>
                <span className="inline-flex items-center gap-1 text-[#586B5E]">
                  <Eye className="w-3.5 h-3.5 text-[#68B82B]" />
                  Views: <strong className="text-[#0B3C26]">{viewsCount.toLocaleString("en-IN")}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Full-Width Box above Product Details: Buyer Ratings & Reviews (Star ratings left, Comments right) */}
          <div className="bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-extrabold text-[#0B3C26]">
                Buyer Ratings &amp; Reviews
              </h3>
              {reviewData.totalCount > 0 && (
                <span className="text-xs font-semibold text-[#586B5E]">
                  {reviewData.totalCount} {reviewData.totalCount === 1 ? "rating" : "ratings"}
                </span>
              )}
            </div>

            {reviewsLoading ? (
              <div className="p-3.5 rounded-xl bg-[#F8FCF5] border border-[#D6E8CA] text-xs text-[#586B5E]">
                Loading buyer ratings...
              </div>
            ) : reviewData.totalCount === 0 && reviewData.reviews.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-[#F8FCF5] border border-[#D6E8CA] text-xs text-[#586B5E]">
                No buyer ratings or reviews yet for this product.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-stretch">
                {/* Left Side: Star Ratings Summary & Sentiment Bars */}
                <div className="h-full p-3.5 sm:p-4 rounded-xl bg-[#F8FCF5] border border-[#D6E8CA] flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="bg-[#0B5D29] text-white rounded-xl px-4 py-3.5 flex flex-col items-center justify-center shrink-0 min-w-[108px]">
                    <div className="text-2xl font-black leading-none flex items-center gap-1">
                      <span>{Number(reviewData.averageRating || 0).toFixed(1)}</span>
                      <span className="text-lg">★</span>
                    </div>
                    <div className="text-[11px] text-white/90 mt-1.5 font-medium">
                      {reviewData.totalCount} {reviewData.totalCount === 1 ? "rating" : "ratings"}
                    </div>
                    <div className="text-[11px] text-white/80 font-medium">
                      {reviewData.reviews.length} {reviewData.reviews.length === 1 ? "review" : "reviews"}
                    </div>
                  </div>

                  <div className="flex-1 space-y-1.5 min-w-0">
                    {RATING_SENTIMENT_META.map((meta) => {
                      const fromApi = reviewData.distribution.find(
                        (d) => Number(d?.star) === meta.star
                      );
                      let pct = fromApi ? Number(fromApi.percent || 0) : 0;
                      if (!fromApi && reviewData.reviews.length > 0) {
                        const cnt = reviewData.reviews.filter(
                          (r) => Math.round(Number(r?.rating || 0)) === meta.star
                        ).length;
                        pct = Math.round((cnt / reviewData.reviews.length) * 100);
                      }
                      pct = Math.max(0, Math.min(100, pct));
                      return (
                        <div
                          key={meta.star}
                          className="grid grid-cols-[64px_1fr_36px] items-center gap-2 text-[11px]"
                        >
                          <span className="font-medium text-[#1F2937] truncate">{meta.label}</span>
                          <div className="h-2 bg-[#E6ECE4] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                minWidth: pct > 0 ? "6px" : "0px",
                                backgroundColor: meta.color,
                              }}
                            />
                          </div>
                          <span className="text-right font-semibold text-[#374151]">{pct}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right Side: Buyer Comments & Reviews */}
                <div className="h-full p-3.5 sm:p-4 rounded-xl bg-[#F8FCF5] border border-[#D6E8CA] flex flex-col justify-between gap-2.5">
                  {reviewData.reviews.length === 0 ? (
                    <div className="text-xs text-[#586B5E] my-auto">No written buyer comments yet.</div>
                  ) : (
                    <>
                      <div className="space-y-2.5">
                        {(showAllReviews ? reviewData.reviews : reviewData.reviews.slice(0, 2)).map((rev, rIdx) => {
                          const buyerLabel = rev?.buyerName || "Verified Buyer";
                          const initial = String(buyerLabel).trim().charAt(0).toUpperCase() || "B";
                          const starNum = Math.max(1, Math.min(5, Math.round(Number(rev?.rating || 5))));
                          const dateStr = rev?.timeLabel
                            ? rev.timeLabel
                            : rev?.createdAt
                              ? new Date(rev.createdAt).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })
                              : "Recent";
                          const revImages = [
                            ...(Array.isArray(rev?.images) ? rev.images : []),
                            ...(Array.isArray(rev?.photos) ? rev.photos : []),
                            ...(rev?.imageUrl ? [rev.imageUrl] : []),
                          ].filter((u, i, arr) => u && arr.indexOf(u) === i);
                          return (
                            <div
                              key={rev?.id || rev?._id || `rev-${rIdx}`}
                              className="bg-white rounded-lg border border-[#E3EEDB] p-2.5 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-6 h-6 rounded-full bg-[#E8F4E2] text-[#0B5D29] text-[11px] font-extrabold flex items-center justify-center shrink-0">
                                    {initial}
                                  </div>
                                  <span className="text-xs font-bold text-[#0B3C26] truncate">
                                    {buyerLabel}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#0B5D29] text-white text-[10px] font-extrabold">
                                {starNum} ★
                              </span>
                              <span className="text-[10px] text-[#64748b]">{dateStr}</span>
                            </div>
                          </div>
                      {rev?.comment && (
                        <p className="text-xs text-[#3C5840] leading-relaxed">
                          {rev.comment}
                        </p>
                      )}
                      {revImages.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {revImages.map((imgUrl, imgIdx) => (
                            <img
                              key={`${imgUrl}-${imgIdx}`}
                              src={imgUrl}
                              alt="Buyer review"
                              className="w-12 h-12 rounded-md object-cover border border-[#D6E8CA]"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                    })}
                </div>
                {reviewData.reviews.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setShowAllReviews((prev) => !prev)}
                    className="w-full py-2 px-3 rounded-lg bg-white hover:bg-[#E8F4E2] border border-[#D6E8CA] text-[#0B5D29] text-xs font-bold transition-colors cursor-pointer"
                  >
                    {showAllReviews
                      ? "Show Less"
                      : `View More (${reviewData.reviews.length - 2} more)`}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
            )}
      </div>

      {/* Bottom Full-Width Box: Submitted Details & Specifications */}
      {
        detailRows.length > 0 && (
          <div className="bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-6 shadow-xs space-y-2.5">
            <h3 className="text-sm sm:text-base font-extrabold text-[#0B3C26]">
              Product Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-xs sm:text-sm">
              {detailRows.map(([label, val]) => (
                <div
                  key={label}
                  className="py-2 border-b border-[#EEF5EA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3"
                >
                  <span className="text-[11px] sm:text-sm text-[#586B5E]">{label}</span>
                  <span className="font-bold text-[#0B3C26] text-left sm:text-right break-words">{val}</span>
                </div>
              ))}
            </div>
          </div>
        )
      }
    </div >
        </div >

    {/* In-Modal Uploaded Certificate Document Viewer */ }
  {
    previewDoc && (
      <div
        className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-xs"
        onClick={(e) => {
          e.stopPropagation();
          setPreviewDoc(null);
        }}
      >
        <div
          className="w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl border border-[#D6E8CA] shadow-2xl overflow-hidden flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#EEF5EA] bg-[#F8FCF5]">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-[#2D8A3E] shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold text-[#0B3C26] truncate">
                {previewDoc.name}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={previewDoc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#D6E8CA] text-[11px] font-bold text-[#11472C] hover:bg-[#E6F4DE]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open</span>
              </a>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close document preview"
                className="w-8 h-8 rounded-full bg-white border border-[#D6E8CA] text-[#11472C] hover:bg-[#E6F4DE] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[360px] max-h-[75vh] bg-[#F4FCEB] flex items-center justify-center p-3 overflow-auto">
            {/\.pdf($|\?)/i.test(previewDoc.url) ? (
              <iframe
                src={previewDoc.url}
                title={previewDoc.name}
                className="w-full h-[60vh] sm:h-[68vh] rounded-xl border border-[#D6E8CA] bg-white"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewDoc.url}
                alt={previewDoc.name}
                className="max-w-full max-h-[60vh] sm:max-h-[68vh] object-contain rounded-xl bg-white shadow-xs"
              />
            )}
          </div>
        </div>
      </div>
    )
  }
      </div >
      );
}
