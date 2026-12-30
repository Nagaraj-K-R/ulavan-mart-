"use client";

import React, { useState, useEffect, useRef } from "react";
import { Plus, Trash2, Upload, Eye, EyeOff, Pencil, Film, Image as ImageIcon, CheckCircle2, ArrowUp, ArrowDown } from "lucide-react";

const DEFAULT_FORM = {
  id: null,
  title: "",
  subtitle: "",
  ctaText: "Explore Store →",
  ctaCategory: "",
  textColor: "#FFFFFF",
  textAlign: "center",
  bgFit: "auto",
  bgPosition: "center",
  bgImageUrl: "",
  sideMediaUrl: "",
  sideMediaType: "image",
  isActive: true,
  sortOrder: 0,
};

const isVideoUrl = (url = "") => /\.(mp4|webm|mov)(\?.*)?$/i.test(String(url || ""));

const DEFAULT_SLIDE_META = [
  {
    slot: "1",
    label: "Slide 1 · Farm-Fresh Produce",
    eyebrow: "Centralized Agricultural Marketplace",
    title: "Farm-Fresh Produce. Direct From Producers.",
    subtitle: "Discover verified agricultural produce and certified organic products with transparent origin, quality grade, and MOQ.",
    ctaText: "Agricultural Products →",
    badgeText: "Origin & Grade Verified",
    fallbackImg: "/images/pibi/hero-1.jpg",
  },
  {
    slot: "2",
    label: "Slide 2 · Source Raw Materials",
    eyebrow: "Raw Materials & Derived Ingredients",
    title: "Source Raw Materials. Power Your Production.",
    subtitle: "Find graded grains, flours, spices, starches, and natural ingredients for food processing, baking, and manufacturing.",
    ctaText: "Raw Materials →",
    badgeText: "For Processing & Baking",
    fallbackImg: "/images/pibi/hero-2.jpg",
  },
  {
    slot: "3",
    label: "Slide 3 · Value-Added Products",
    eyebrow: "Value-Added & Direct Connections",
    title: "Value-Added Products. Connect With Sellers.",
    subtitle: "Explore millet-based foods, cold-pressed oils, and FSSAI-certified finished goods—evaluate specs and approach Sellers directly.",
    ctaText: "Value-Added Products →",
    badgeText: "Direct Buyer-Seller Connect",
    fallbackImg: "/images/pibi/hero-3.jpg",
  },
];

export default function HeroBannersTab({ onNotify }) {
  const [banners, setBanners] = useState([]);
  const [defaultSlides, setDefaultSlides] = useState({});
  const [defaultDrafts, setDefaultDrafts] = useState({});
  const [editingDefaultSlot, setEditingDefaultSlot] = useState(null);
  const [uploadingSlot, setUploadingSlot] = useState(null);
  const [savingSlot, setSavingSlot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [uploadingSide, setUploadingSide] = useState(false);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [pageTheme, setPageTheme] = useState({
    bgType: "default",
    bgColor: "#F4FCEB",
    bgGradientEnd: "#E6F6D5",
    bgImageUrl: "",
    headingColor: "#0B311E",
    accentColor: "#68B82B",
  });
  const [savingPageTheme, setSavingPageTheme] = useState(false);
  const [uploadingPageBg, setUploadingPageBg] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);

  const getOrderedHeroItems = (orderArr = pageTheme?.slideOrder, bannerList = banners) => {
    const itemMap = new Map();
    DEFAULT_SLIDE_META.forEach((meta) => {
      itemMap.set(`default:${meta.slot}`, { key: `default:${meta.slot}`, kind: "default", meta });
    });
    (bannerList || []).forEach((b) => {
      itemMap.set(`banner:${b.id}`, { key: `banner:${b.id}`, kind: "banner", banner: b });
    });
    const ordered = [];
    const seen = new Set();
    if (Array.isArray(orderArr)) {
      orderArr.forEach((k) => {
        if (itemMap.has(k) && !seen.has(k)) {
          ordered.push(itemMap.get(k));
          seen.add(k);
        }
      });
    }
    itemMap.forEach((val, k) => {
      if (!seen.has(k)) {
        ordered.push(val);
        seen.add(k);
      }
    });
    return ordered;
  };

  const handleSaveSlideOrder = async (nextKeys) => {
    const nextTheme = { ...pageTheme, slideOrder: nextKeys };
    setPageTheme(nextTheme);
    setSavingOrder(true);
    try {
      const themeRes = await fetch("/api/v1/admin/hero-banners/page-theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slideOrder: nextKeys }),
      });
      const themeData = await themeRes.json();
      if (!themeRes.ok || !themeData?.success) {
        throw new Error(themeData?.message || "Failed to save slide order");
      }
      setPageTheme((prev) => ({
        ...prev,
        ...(themeData.pageTheme || {}),
        slideOrder: themeData.pageTheme?.slideOrder || nextKeys,
      }));
      onNotify?.("Hero slide order updated on Buyer Home!");
    } catch (err) {
      onNotify?.(err.message || "Failed to save slide order", "error");
    } finally {
      setSavingOrder(false);
    }
  };

  const moveHeroItem = (index, direction) => {
    const items = getOrderedHeroItems();
    const targetIdx = direction === "top" ? 0 : index + direction;
    if (targetIdx < 0 || targetIdx >= items.length || targetIdx === index) return;
    const nextItems = [...items];
    const [moved] = nextItems.splice(index, 1);
    nextItems.splice(targetIdx, 0, moved);
    handleSaveSlideOrder(nextItems.map((it) => it.key));
  };

  const previewFrameRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(1);
  const [bgMeta, setBgMeta] = useState({ url: "", ratio: null });
  const bgNaturalRatio = bgMeta.url === form.bgImageUrl ? bgMeta.ratio : null;

  useEffect(() => {
    const el = previewFrameRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const updateScale = () => {
      const w = el.clientWidth || 1280;
      setPreviewScale(Math.min(1, w / 1280));
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const loadBanners = async () => {
    try {
      const res = await fetch("/api/v1/admin/hero-banners/admin/all", { cache: "no-store" });
      const data = await res.json();
      if (data?.success) {
        setBanners(Array.isArray(data.banners) ? data.banners : []);
        setDefaultSlides(data.defaultSlides && typeof data.defaultSlides === "object" ? data.defaultSlides : {});
        setPageTheme((prev) => ({
          ...prev,
          ...(data.pageTheme || {}),
        }));
      }
    } catch (err) {
      onNotify?.("Failed to load hero banners", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/v1/admin/hero-banners/admin/all", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled && data?.success) {
          setBanners(Array.isArray(data.banners) ? data.banners : []);
          setDefaultSlides(data.defaultSlides && typeof data.defaultSlides === "object" ? data.defaultSlides : {});
          setPageTheme((prev) => ({
            ...prev,
            ...(data.pageTheme || {}),
          }));
        }
      } catch (err) {
        if (!cancelled) onNotify?.("Failed to load hero banners", "error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDefaultSlideUpload = async (slot, title, file) => {
    if (!file) return;
    setUploadingSlot(slot);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const upRes = await fetch("/api/v1/admin/hero-banners/upload", { method: "POST", body: fd });
      const upData = await upRes.json();
      if (!upRes.ok || !upData?.success) throw new Error(upData?.message || "Upload failed");

      const saveRes = await fetch(`/api/v1/admin/hero-banners/default/${slot}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          sideMediaUrl: upData.url,
          sideMediaType: upData.mediaType || "image",
        }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok || !saveData?.success) throw new Error(saveData?.message || "Save failed");

      setDefaultSlides((prev) => ({ ...prev, [slot]: saveData.slide }));
      onNotify?.(`Slide ${slot} media updated on Buyer Home!`);
    } catch (err) {
      onNotify?.(err.message || "Failed to update slide media", "error");
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSaveDefaultSlideContent = async (slot) => {
    const meta = DEFAULT_SLIDE_META.find((m) => m.slot === slot);
    const custom = defaultSlides[slot] || {};
    const draft = defaultDrafts[slot] || {};
    setSavingSlot(slot);
    try {
      const saveRes = await fetch(`/api/v1/admin/hero-banners/default/${slot}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eyebrow: draft.eyebrow !== undefined ? draft.eyebrow : (custom.eyebrow || meta.eyebrow),
          title: draft.title !== undefined ? draft.title : (custom.title || meta.title),
          subtitle: draft.subtitle !== undefined ? draft.subtitle : (custom.subtitle || meta.subtitle),
          ctaText: draft.ctaText !== undefined ? draft.ctaText : (custom.ctaText || meta.ctaText),
          badgeText: draft.badgeText !== undefined ? draft.badgeText : (custom.badgeText || meta.badgeText),
        }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok || !saveData?.success) throw new Error(saveData?.message || "Save failed");
      setDefaultSlides((prev) => ({ ...prev, [slot]: saveData.slide }));
      onNotify?.(`Slide ${slot} content saved!`);
    } catch (err) {
      onNotify?.(err.message || "Failed to save slide content", "error");
    } finally {
      setSavingSlot(null);
    }
  };

  const handleResetDefaultSlide = async (slot) => {
    try {
      const res = await fetch(`/api/v1/admin/hero-banners/default/${slot}`, { method: "DELETE" });
      const data = await res.json();
      if (data?.success) {
        setDefaultSlides((prev) => {
          const next = { ...prev };
          delete next[slot];
          return next;
        });
        setDefaultDrafts((prev) => {
          const next = { ...prev };
          delete next[slot];
          return next;
        });
        onNotify?.(`Slide ${slot} reset to default`);
      }
    } catch (err) {
      onNotify?.("Failed to reset slide", "error");
    }
  };

  const handleMediaUpload = async (file, target) => {
    if (!file) return;
    const setBusy = target === "bg" ? setUploadingBg : setUploadingSide;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/admin/hero-banners/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || "Upload failed");
      }
      if (target === "bg") {
        setForm((prev) => ({ ...prev, bgImageUrl: data.url }));
      } else {
        setForm((prev) => ({
          ...prev,
          sideMediaUrl: data.url,
          sideMediaType: data.mediaType || "image",
        }));
      }
      onNotify?.("Media uploaded successfully");
    } catch (err) {
      onNotify?.(err.message || "Failed to upload media", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      onNotify?.("Banner title is required", "error");
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(form.id);
      const url = isEdit
        ? `/api/v1/admin/hero-banners/${form.id}`
        : "/api/v1/admin/hero-banners";
      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title.trim(),
          subtitle: form.subtitle.trim(),
          ctaText: form.ctaText.trim() || "Explore Now",
          ctaCategory: form.ctaCategory.trim(),
          textColor: form.textColor || "#FFFFFF",
          textAlign: form.textAlign || "center",
          bgFit: form.bgFit || "auto",
          bgPosition: form.bgPosition || "center",
          bgImageUrl: form.bgImageUrl.trim(),
          sideMediaUrl: form.sideMediaUrl.trim(),
          sideMediaType: form.sideMediaType || "image",
          isActive: Boolean(form.isActive),
          sortOrder: Number(form.sortOrder || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || "Failed to save banner");
      }
      onNotify?.(isEdit ? "Hero banner updated" : "Hero banner added to Buyer Carousel");
      setForm(DEFAULT_FORM);
      await loadBanners();
    } catch (err) {
      onNotify?.(err.message || "Failed to save hero banner", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner) => {
    try {
      const res = await fetch(`/api/v1/admin/hero-banners/${banner.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !banner.isActive }),
      });
      const data = await res.json();
      if (data?.success) {
        setBanners((prev) => prev.map((b) => (b.id === banner.id ? data.banner : b)));
        onNotify?.(data.banner.isActive ? "Banner activated on Buyer Home" : "Banner hidden");
      }
    } catch (err) {
      onNotify?.("Failed to update status", "error");
    }
  };

  const handlePageBgUpload = async (file) => {
    if (!file) return;
    setUploadingPageBg(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/admin/hero-banners/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.message || "Upload failed");
      setPageTheme((prev) => ({ ...prev, bgType: "image", bgImageUrl: data.url }));
      onNotify?.("Page background image uploaded");
    } catch (err) {
      onNotify?.(err.message || "Failed to upload background image", "error");
    } finally {
      setUploadingPageBg(false);
    }
  };

  const handleSavePageTheme = async () => {
    setSavingPageTheme(true);
    try {
      const res = await fetch("/api/v1/admin/hero-banners/page-theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pageTheme),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.message || "Failed to save page background");
      setPageTheme((prev) => ({
        ...prev,
        ...(data.pageTheme || {}),
      }));
      onNotify?.("Buyer Portal background & colors saved!");
    } catch (err) {
      onNotify?.(err.message || "Failed to save page background", "error");
    } finally {
      setSavingPageTheme(false);
    }
  };

  const handleResetPageTheme = async () => {
    setSavingPageTheme(true);
    try {
      const res = await fetch("/api/v1/admin/hero-banners/page-theme", { method: "DELETE" });
      const data = await res.json();
      if (data?.success && data.pageTheme) {
        setPageTheme({
          ...data.pageTheme,
        });
        onNotify?.("Buyer Portal background & colors reset to default");
      }
    } catch (err) {
      onNotify?.("Failed to reset page background", "error");
    } finally {
      setSavingPageTheme(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const res = await fetch(`/api/v1/admin/hero-banners/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data?.success) {
        setBanners((prev) => prev.filter((b) => b.id !== id));
        if (form.id === id) setForm(DEFAULT_FORM);
        onNotify?.("Hero banner deleted");
      }
    } catch (err) {
      onNotify?.("Failed to delete banner", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-3.5 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900">
              {form.id ? "Edit Hero Banner Slide" : "Add Extra Hero Banner Slide (4th+ Slide)"}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
              Appears automatically after the 3 default slides in the Buyer Home Hero Carousel. Supports background image + side Image / GIF / auto-playing Video.
            </p>
          </div>
          {form.id && (
            <button
              type="button"
              onClick={() => setForm(DEFAULT_FORM)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-300 text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {/* Live Preview — 1:1 WYSIWYG match with Buyer Home Hero Banner (height: 350px) */}
        {(() => {
          const rawTitle = String(form.title || "HAPPY PONGAL").trim();
          const titleParts = rawTitle ? rawTitle.split(/\s+/) : [];
          const titleTop = titleParts.length > 1 ? titleParts[0] : "";
          const titleAccent = titleParts.length > 1 ? titleParts.slice(1).join(" ") : rawTitle;
          const ctaLabel = String(form.ctaText || "Explore Store").trim();
          const ctaDisplay = ctaLabel.includes("→") ? ctaLabel : `${ctaLabel} →`;
          const alignClass =
            form.textAlign === "left"
              ? "text-left items-start"
              : form.textAlign === "right"
              ? "text-right items-end"
              : "text-center items-center";
          const safeBgUrl = String(form.bgImageUrl || "").replace(/"/g, "%22");
          const maskStyle =
            "radial-gradient(ellipse 72% 74% at 50% 50%, #000000 58%, transparent 100%)";
          const bgFitMode = form.bgFit || "auto";
          const bgPos = form.bgPosition || "center";
          const resolvedBgObjectFit =
            bgFitMode === "contain"
              ? "contain"
              : bgFitMode === "cover"
              ? "cover"
              : bgNaturalRatio !== null && bgNaturalRatio < 2.2
              ? "contain"
              : "cover";
          const showBlurredBackdrop = Boolean(
            safeBgUrl && !isVideoUrl(safeBgUrl) && resolvedBgObjectFit === "contain"
          );

          return (
            <div ref={previewFrameRef} className="w-full mb-5 overflow-hidden rounded-[20px]">
              <div
                style={{
                  width: "100%",
                  height: `${Math.round(350 * previewScale)}px`,
                  overflow: "hidden",
                  position: "relative",
                  borderRadius: "20px",
                }}
              >
                <div
                  className="relative overflow-hidden rounded-[20px] border border-[#E2EBE0] shadow-[0_8px_28px_rgba(17,71,44,0.08)] flex flex-row items-center justify-between gap-6"
                  style={{
                    width: "1280px",
                    height: "350px",
                    padding: "28px 54px",
                    transform: `scale(${previewScale})`,
                    transformOrigin: "top left",
                    background: "linear-gradient(120deg, #1a4d2b 0%, #0f2e19 100%)",
                  }}
                >
                  {safeBgUrl && isVideoUrl(safeBgUrl) && (
                    <video
                      src={safeBgUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="absolute inset-0 w-full h-full object-cover z-0 pointer-events-none"
                    />
                  )}

                  {safeBgUrl && !isVideoUrl(safeBgUrl) && (
                    <>
                      {showBlurredBackdrop && (
                        <img
                          src={safeBgUrl}
                          alt=""
                          aria-hidden="true"
                          className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
                          style={{
                            filter: "blur(20px) brightness(0.75)",
                            transform: "scale(1.14)",
                          }}
                        />
                      )}
                      <img
                        src={safeBgUrl}
                        alt=""
                        aria-hidden="true"
                        onLoad={(e) => {
                          const imgEl = e.currentTarget;
                          if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
                            setBgMeta({
                              url: form.bgImageUrl,
                              ratio: imgEl.naturalWidth / imgEl.naturalHeight,
                            });
                          }
                        }}
                        className="absolute inset-0 w-full h-full pointer-events-none z-0"
                        style={{
                          objectFit: resolvedBgObjectFit,
                          objectPosition: bgPos,
                        }}
                      />
                    </>
                  )}

                  <div
                    className={`relative z-10 flex-1 min-w-0 max-w-[60%] ml-[72px] flex flex-col justify-center ${alignClass}`}
                    style={{ textShadow: "0 2px 12px rgba(0, 0, 0, 0.38)" }}
                  >
                    <div
                      className="inline-flex items-center gap-1.5 px-4 py-[5px] rounded-full text-white text-[13px] font-extrabold tracking-[0.02em] mb-3 whitespace-nowrap"
                      style={{
                        border: "1.5px solid #FCD34D",
                        background: "rgba(15, 10, 10, 0.28)",
                      }}
                    >
                      ★ Celebration Offer ★
                    </div>

                    <h2
                      className="flex flex-col gap-0.5 font-black leading-[1.04] tracking-[-0.02em] m-0 mb-[10px]"
                      style={{ color: form.textColor || "#FFFFFF" }}
                    >
                      {titleTop ? (
                        <span
                          style={{
                            fontSize: "32px",
                            color: form.textColor || "#FFFFFF",
                          }}
                        >
                          {titleTop}
                        </span>
                      ) : null}
                      <span
                        style={{
                          fontSize: "46px",
                          color: "#FCD34D",
                        }}
                      >
                        {titleAccent}
                      </span>
                    </h2>

                    <p
                      className="text-[15px] leading-[1.45] max-w-[440px] m-0 mb-[18px] opacity-95 font-medium"
                      style={{ color: form.textColor || "#FFFFFF" }}
                    >
                      {form.subtitle || "Wishing You a Prosperous and Joyfull Pongal"}
                    </p>

                    <button
                      type="button"
                      className="px-7 py-3 rounded-full bg-white text-[#174B35] text-[14.5px] font-extrabold shadow-[0_6px_18px_rgba(0,0,0,0.22)]"
                    >
                      {ctaDisplay}
                    </button>
                  </div>

                  {form.sideMediaUrl ? (
                    <div className="relative z-10 w-[480px] max-w-[48%] h-[350px] shrink-0 overflow-visible bg-transparent flex items-center justify-center">
                      {form.sideMediaType === "video" || isVideoUrl(form.sideMediaUrl) ? (
                        <video
                          src={form.sideMediaUrl}
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="w-full h-full object-contain bg-transparent"
                          style={{
                            WebkitMaskImage: maskStyle,
                            maskImage: maskStyle,
                            filter: "drop-shadow(0 12px 24px rgba(0, 0, 0, 0.28))",
                          }}
                        />
                      ) : (
                        <img
                          src={form.sideMediaUrl}
                          alt="Side media preview"
                          className="w-full h-full object-contain bg-transparent"
                          style={{
                            WebkitMaskImage: maskStyle,
                            maskImage: maskStyle,
                            filter: "drop-shadow(0 12px 24px rgba(0, 0, 0, 0.28))",
                          }}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="relative z-10 w-[340px] max-w-[40%] h-[260px] rounded-xl border-2 border-dashed border-white/40 flex flex-col items-center justify-center text-white/80 text-xs text-center p-3 shrink-0">
                      <Film className="w-6 h-6 mb-1" />
                      Side Image / GIF / Video Preview
                    </div>
                  )}

                  {/* Carousel Arrow Hints (matches Buyer Home) */}
                  <div className="flex pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-[#174B35] items-center justify-center text-xl font-bold shadow">
                    ‹
                  </div>
                  <div className="flex pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-[#174B35] items-center justify-center text-xl font-bold shadow">
                    ›
                  </div>
                </div>
              </div>
              <div className="text-[11px] font-medium text-gray-600 mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 sm:px-4">
                <span>Scaled live preview</span>
                <span className="font-semibold text-[#174B35]">Buyer Home Ratio (1280 &times; 350)</span>
              </div>
            </div>
          );
        })()}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Banner Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. MERRY CHRISTMAS"
              className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-emerald-600"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Subtitle / Tagline
            </label>
            <input
              type="text"
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              placeholder="e.g. winter harvest from 85+ Verified FPOs"
              className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Button Text
            </label>
            <input
              type="text"
              value={form.ctaText}
              onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
              placeholder="e.g. Christmas Store →"
              className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Filter Category (Optional)
              </label>
              <input
                type="text"
                value={form.ctaCategory}
                onChange={(e) => setForm({ ...form, ctaCategory: e.target.value })}
                placeholder="e.g. Organic Products"
                className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Text Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.textColor || "#FFFFFF"}
                  onChange={(e) => setForm({ ...form, textColor: e.target.value })}
                  className="h-9 w-12 rounded-lg border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={form.textColor}
                  onChange={(e) => setForm({ ...form, textColor: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-300 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              Text Alignment (Left / Center / Right)
            </label>
            <div className="inline-flex rounded-xl border border-gray-300 bg-gray-50 p-1 gap-1">
              {[
                { key: "left", label: "Left" },
                { key: "center", label: "Center" },
                { key: "right", label: "Right" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setForm({ ...form, textAlign: opt.key })}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    (form.textAlign || "center") === opt.key
                      ? "bg-[#174B35] text-white shadow-2xs"
                      : "text-gray-600 hover:bg-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Background Media (Back Side - Image / GIF / Video) */}
          <div className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/70 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-emerald-700" />
                1. Background Media (Image / GIF / Video)
              </span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer hover:bg-emerald-800">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingBg ? "Uploading..." : "Upload Media"}</span>
                <input
                  type="file"
                  accept="image/*,video/mp4,video/webm,video/quicktime,.gif,.mp4,.webm,.mov"
                  className="hidden"
                  onChange={(e) => handleMediaUpload(e.target.files?.[0], "bg")}
                />
              </label>
            </div>
            <input
              type="text"
              value={form.bgImageUrl}
              onChange={(e) => setForm({ ...form, bgImageUrl: e.target.value })}
              placeholder="Or paste Background Image / GIF / Video URL"
              className="w-full px-3 py-1.5 rounded-lg border border-gray-300 text-xs bg-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold text-gray-600 mr-1">Fit:</span>
                {[
                  { key: "auto", label: "Auto Fit" },
                  { key: "cover", label: "Full-Bleed" },
                  { key: "contain", label: "Fit Whole" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setForm({ ...form, bgFit: opt.key })}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${
                      (form.bgFit || "auto") === opt.key
                        ? "bg-[#174B35] text-white border-[#174B35]"
                        : "bg-white text-gray-600 border-gray-300 hover:bg-gray-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold text-gray-600 mr-1">Focus:</span>
                {[
                  { key: "top", label: "Top" },
                  { key: "center", label: "Center" },
                  { key: "bottom", label: "Bottom" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setForm({ ...form, bgPosition: opt.key })}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${
                      (form.bgPosition || "center") === opt.key
                        ? "bg-[#174B35] text-white border-[#174B35]"
                        : "bg-white text-gray-600 border-gray-300 hover:bg-gray-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Side Media (Image / GIF / Video) */}
          <div className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/70 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                <Film className="w-4 h-4 text-emerald-700" />
                2. Right Side Media (Image / GIF / Video)
              </span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer hover:bg-emerald-800">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingSide ? "Uploading..." : "Upload Media"}</span>
                <input
                  type="file"
                  accept="image/*,video/mp4,video/webm,video/quicktime,.gif,.mp4,.webm,.mov"
                  className="hidden"
                  onChange={(e) => handleMediaUpload(e.target.files?.[0], "side")}
                />
              </label>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={form.sideMediaUrl}
                onChange={(e) => setForm({ ...form, sideMediaUrl: e.target.value })}
                placeholder="Or paste Image / GIF / Video URL"
                className="w-full sm:flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-gray-300 text-xs bg-white"
              />
              <select
                value={form.sideMediaType}
                onChange={(e) => setForm({ ...form, sideMediaType: e.target.value })}
                className="w-full sm:w-auto px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs bg-white font-semibold shrink-0"
              >
                <option value="image">Image</option>
                <option value="gif">GIF</option>
                <option value="video">Video (Autoplay)</option>
              </select>
            </div>
          </div>

          <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="w-4 h-4 accent-emerald-700"
              />
              Show on Buyer Home Hero Carousel immediately
            </label>

            <button
              type="submit"
              disabled={saving || uploadingBg || uploadingSide}
              className="w-full sm:w-auto justify-center inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#133C26] text-white text-sm font-bold hover:bg-[#1b5235] disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{saving ? "Saving..." : form.id ? "Update Banner" : "Save & Publish Banner"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Unified Hero Banner Slides (Default 1-3 + Custom Published Banners) */}
      <div className="bg-white rounded-2xl border border-gray-200 p-3.5 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-extrabold text-gray-900">
              All Hero Banner Slides ({3 + banners.length}) — Order, Media &amp; Content
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Use ↑ / ↓ or &quot;Set #1&quot; to arrange slides. Whichever slide is #1 will show first on the Buyer Home banner.
            </p>
          </div>
          {savingOrder && (
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              Saving order...
            </span>
          )}
        </div>
        {loading ? (
          <p className="text-sm text-gray-500">Loading slides...</p>
        ) : (
          <div className="space-y-3">
            {getOrderedHeroItems().map((item, idx, arr) => {
              const orderBadge = (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || savingOrder}
                    onClick={() => moveHeroItem(idx, -1)}
                    title="Move up"
                    className="p-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === arr.length - 1 || savingOrder}
                    onClick={() => moveHeroItem(idx, 1)}
                    title="Move down"
                    className="p-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  {idx > 0 && (
                    <button
                      type="button"
                      disabled={savingOrder}
                      onClick={() => moveHeroItem(idx, "top")}
                      title="Make Slide #1"
                      className="px-2 py-1 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-[11px] font-bold hover:bg-emerald-100 cursor-pointer"
                    >
                      Set #1
                    </button>
                  )}
                </div>
              );

              if (item.kind === "default") {
                const meta = item.meta;
                const custom = defaultSlides[meta.slot];
                const draft = defaultDrafts[meta.slot] || {};
                const mediaUrl = custom?.sideMediaUrl || meta.fallbackImg;
                const isVid = custom?.sideMediaType === "video" || isVideoUrl(mediaUrl);
                const valOf = (k) => (draft[k] !== undefined ? draft[k] : (custom?.[k] || meta[k]));
                const setField = (k, v) =>
                  setDefaultDrafts((prev) => ({
                    ...prev,
                    [meta.slot]: { ...(prev[meta.slot] || {}), [k]: v },
                  }));
                const isEditing = editingDefaultSlot === meta.slot;
                return (
                  <div key={item.key} className="rounded-xl border border-gray-200 bg-white overflow-hidden">
                    <div className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                        <div className="hidden sm:block">{orderBadge}</div>
                        <div className="w-20 h-14 sm:w-24 sm:h-14 rounded-lg overflow-hidden bg-gray-900 border border-gray-200 shrink-0">
                          {isVid ? (
                            <video src={mediaUrl} autoPlay loop muted playsInline className="w-full h-full object-cover" />
                          ) : (
                            <img src={mediaUrl} alt={meta.label} className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${idx === 0 ? "bg-[#133C26] text-white" : "bg-emerald-100 text-emerald-800"}`}>
                              #{idx + 1}{idx === 0 ? " · First" : ""}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                              Default #{meta.slot}
                            </span>
                            <span className="text-sm font-extrabold text-gray-900 truncate">
                              {valOf("title")}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {custom ? "Customized" : "Active"}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 truncate mt-0.5">
                            {valOf("eyebrow")} · Button: {valOf("ctaText")} · Media: {isVid ? "video" : "image"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap pt-2.5 border-t border-gray-100 lg:border-t-0 lg:pt-0 shrink-0">
                        <div className="sm:hidden">{orderBadge}</div>
                        <div className="flex items-center gap-2 flex-wrap">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 text-xs font-bold cursor-pointer hover:bg-gray-50">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingSlot === meta.slot ? "Uploading..." : "Upload"}</span>
                          <input
                            type="file"
                            accept="image/*,video/mp4,video/webm,video/quicktime,.gif,.mp4,.webm,.mov"
                            className="hidden"
                            onChange={(e) => handleDefaultSlideUpload(meta.slot, valOf("title"), e.target.files?.[0])}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setEditingDefaultSlot(isEditing ? null : meta.slot)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border ${
                            isEditing
                              ? "bg-[#133C26] text-white border-[#133C26]"
                              : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                          }`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>{isEditing ? "Close" : "Edit"}</span>
                        </button>
                        {custom && (
                          <button
                            type="button"
                            onClick={() => handleResetDefaultSlide(meta.slot)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Reset</span>
                          </button>
                        )}
                        </div>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="border-t border-gray-200 bg-gray-50/70 p-4 space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-gray-600 mb-1">Eyebrow Tag</label>
                            <input
                              type="text"
                              value={valOf("eyebrow")}
                              onChange={(e) => setField("eyebrow", e.target.value)}
                              placeholder="Eyebrow tag"
                              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-gray-600 mb-1">Headline Title</label>
                            <input
                              type="text"
                              value={valOf("title")}
                              onChange={(e) => setField("title", e.target.value)}
                              placeholder="Headline title"
                              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-gray-600 mb-1">Subtitle Description</label>
                          <textarea
                            rows={2}
                            value={valOf("subtitle")}
                            onChange={(e) => setField("subtitle", e.target.value)}
                            placeholder="Subtitle description"
                            className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs bg-white resize-none"
                          />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-gray-600 mb-1">Button Text</label>
                            <input
                              type="text"
                              value={valOf("ctaText")}
                              onChange={(e) => setField("ctaText", e.target.value)}
                              placeholder="Button text"
                              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-gray-600 mb-1">Corner Badge</label>
                            <input
                              type="text"
                              value={valOf("badgeText")}
                              onChange={(e) => setField("badgeText", e.target.value)}
                              placeholder="Corner badge"
                              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs bg-white"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingDefaultSlot(null)}
                            className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-bold text-gray-700 hover:bg-white cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={savingSlot === meta.slot}
                            onClick={() => handleSaveDefaultSlideContent(meta.slot)}
                            className="px-4 py-1.5 rounded-lg bg-[#133C26] text-white text-xs font-bold hover:bg-[#1b5235] disabled:opacity-60 cursor-pointer"
                          >
                            {savingSlot === meta.slot ? "Saving..." : "Save Content"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              }

              const b = item.banner;
              const thumbUrl = b.bgImageUrl || b.sideMediaUrl || "";
              const isThumbVid = isVideoUrl(thumbUrl);
              return (
                <div key={item.key} className="rounded-xl border border-gray-200 bg-white overflow-hidden">
                  <div className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                      <div className="hidden sm:block">{orderBadge}</div>
                      <div
                        className="w-20 h-14 sm:w-24 sm:h-14 rounded-lg overflow-hidden border border-gray-200 shrink-0 relative flex items-center justify-center"
                        style={{
                          background: thumbUrl && !isThumbVid
                            ? `url("${thumbUrl}") center/cover no-repeat`
                            : "linear-gradient(120deg, #9f0b0b 0%, #630505 100%)",
                        }}
                      >
                        {thumbUrl && isThumbVid && (
                          <video src={thumbUrl} autoPlay loop muted playsInline className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${idx === 0 ? "bg-[#133C26] text-white" : "bg-emerald-100 text-emerald-800"}`}>
                            #{idx + 1}{idx === 0 ? " · First" : ""}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            Custom Banner
                          </span>
                          <span className="text-sm font-extrabold text-gray-900 truncate">
                            {b.title}
                          </span>
                          {b.isActive ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Active
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-gray-500 bg-gray-200 px-2 py-0.5 rounded-full">
                              Hidden
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 truncate mt-0.5">
                          {b.subtitle || "Custom hero banner"} · Button: {b.ctaText || "Explore Now"} · Align: {b.textAlign || "center"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap pt-2.5 border-t border-gray-100 lg:border-t-0 lg:pt-0 shrink-0">
                      <div className="sm:hidden">{orderBadge}</div>
                      <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(b)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 text-xs font-bold hover:bg-gray-50 cursor-pointer"
                      >
                        {b.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{b.isActive ? "Hide" : "Show"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setForm({
                            ...DEFAULT_FORM,
                            ...b,
                            textAlign: b.textAlign || "center",
                            bgFit: b.bgFit || "auto",
                            bgPosition: b.bgPosition || "center",
                          });
                          if (typeof window !== "undefined") {
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B3C26] hover:bg-[#135235] text-white text-xs font-bold cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(b.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Buyer Portal Full Page Background */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-gray-900">
              Buyer Portal Full Page Background
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Customize the full page background behind the Buyer Portal (stored in Supabase).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={savingPageTheme}
              onClick={handleResetPageTheme}
              className="px-3 py-1.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Reset Default
            </button>
            <button
              type="button"
              disabled={savingPageTheme}
              onClick={handleSavePageTheme}
              className="px-4 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {savingPageTheme ? "Saving..." : "Save Page Background"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "default", label: "Default Green" },
            { key: "color", label: "Solid Color" },
            { key: "gradient", label: "Gradient" },
            { key: "image", label: "Full Background Image" },
          ].map((mode) => (
            <button
              key={mode.key}
              type="button"
              onClick={() => setPageTheme((prev) => ({ ...prev, bgType: mode.key }))}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                pageTheme.bgType === mode.key
                  ? "bg-[#174B35] text-white border-[#174B35]"
                  : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {(pageTheme.bgType === "color" || pageTheme.bgType === "gradient") && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                {pageTheme.bgType === "gradient" ? "Start Color" : "Background Color"}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={pageTheme.bgColor || "#F4FCEB"}
                  onChange={(e) => setPageTheme((prev) => ({ ...prev, bgColor: e.target.value }))}
                  className="h-9 w-12 rounded-lg border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={pageTheme.bgColor || "#F4FCEB"}
                  onChange={(e) => setPageTheme((prev) => ({ ...prev, bgColor: e.target.value }))}
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-300 text-xs font-mono"
                />
              </div>
            </div>
            {pageTheme.bgType === "gradient" && (
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  End Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={pageTheme.bgGradientEnd || "#E6F6D5"}
                    onChange={(e) => setPageTheme((prev) => ({ ...prev, bgGradientEnd: e.target.value }))}
                    className="h-9 w-12 rounded-lg border border-gray-300 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={pageTheme.bgGradientEnd || "#E6F6D5"}
                    onChange={(e) => setPageTheme((prev) => ({ ...prev, bgGradientEnd: e.target.value }))}
                    className="flex-1 px-3 py-2 rounded-xl border border-gray-300 text-xs font-mono"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {pageTheme.bgType === "image" && (
          <div className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/70 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-gray-800">Full Page Background Image</span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer hover:bg-emerald-800">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingPageBg ? "Uploading..." : "Upload Image"}</span>
                <input
                  type="file"
                  accept="image/*,.gif"
                  className="hidden"
                  onChange={(e) => handlePageBgUpload(e.target.files?.[0])}
                />
              </label>
            </div>
            <input
              type="text"
              value={pageTheme.bgImageUrl || ""}
              onChange={(e) => setPageTheme((prev) => ({ ...prev, bgImageUrl: e.target.value }))}
              placeholder="Or paste Background Image URL"
              className="w-full px-3 py-1.5 rounded-lg border border-gray-300 text-xs bg-white"
            />
          </div>
        )}

        <div
          className="h-14 rounded-xl border border-gray-200 flex items-center justify-center text-xs font-bold text-gray-700"
          style={{
            background:
              pageTheme.bgType === "image" && pageTheme.bgImageUrl
                ? `url("${pageTheme.bgImageUrl}") center/cover no-repeat`
                : pageTheme.bgType === "color"
                ? pageTheme.bgColor || "#F4FCEB"
                : pageTheme.bgType === "gradient"
                ? `linear-gradient(180deg, ${pageTheme.bgColor || "#F4FCEB"} 0%, ${pageTheme.bgGradientEnd || "#E6F6D5"} 100%)`
                : "linear-gradient(180deg, #F4FCEB 0%, #E6F6D5 50%, #F1FAE8 100%)",
          }}
        >
          Buyer Portal Background Preview
        </div>

        <div className="pt-3 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Section Headings Color (Explore Categories, Featured Products)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={pageTheme.headingColor || "#0B311E"}
                onChange={(e) => setPageTheme((prev) => ({ ...prev, headingColor: e.target.value }))}
                className="h-9 w-12 rounded-lg border border-gray-300 cursor-pointer"
              />
              <input
                type="text"
                value={pageTheme.headingColor || "#0B311E"}
                onChange={(e) => setPageTheme((prev) => ({ ...prev, headingColor: e.target.value }))}
                className="flex-1 px-3 py-2 rounded-xl border border-gray-300 text-xs font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Category Card Border &amp; Hover Accent Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={pageTheme.accentColor || "#68B82B"}
                onChange={(e) => setPageTheme((prev) => ({ ...prev, accentColor: e.target.value }))}
                className="h-9 w-12 rounded-lg border border-gray-300 cursor-pointer"
              />
              <input
                type="text"
                value={pageTheme.accentColor || "#68B82B"}
                onChange={(e) => setPageTheme((prev) => ({ ...prev, accentColor: e.target.value }))}
                className="flex-1 px-3 py-2 rounded-xl border border-gray-300 text-xs font-mono"
              />
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
