"use client";

import React, { useState, useEffect } from "react";
import { Plus, Trash2, Upload, Eye, EyeOff, Pencil, Film, Image as ImageIcon, CheckCircle2 } from "lucide-react";

const DEFAULT_FORM = {
  id: null,
  title: "",
  subtitle: "",
  ctaText: "Explore Store →",
  ctaCategory: "",
  textColor: "#FFFFFF",
  bgImageUrl: "",
  sideMediaUrl: "",
  sideMediaType: "image",
  isActive: true,
  sortOrder: 0,
};

export default function HeroBannersTab({ onNotify }) {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [uploadingSide, setUploadingSide] = useState(false);
  const [form, setForm] = useState(DEFAULT_FORM);

  const loadBanners = async () => {
    try {
      const res = await fetch("/api/v1/admin/hero-banners/admin/all", { cache: "no-store" });
      const data = await res.json();
      if (data?.success) {
        setBanners(Array.isArray(data.banners) ? data.banners : []);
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
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-extrabold text-gray-900">
              {form.id ? "Edit Hero Banner Slide" : "Add Extra Hero Banner Slide (4th+ Slide)"}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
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

        {/* Live Preview */}
        <div
          className="relative overflow-hidden rounded-2xl border border-gray-200 mb-5 min-h-[190px] flex items-center justify-between px-6 py-5"
          style={{
            background: form.bgImageUrl
              ? `url("${form.bgImageUrl}") center/cover no-repeat`
              : "linear-gradient(120deg, #9f0b0b 0%, #630505 100%)",
          }}
        >
          <div className="relative z-10 max-w-[60%]">
            <div
              className="text-2xl sm:text-3xl font-black tracking-tight"
              style={{ color: form.textColor || "#FFFFFF" }}
            >
              {form.title || "MERRY CHRISTMAS"}
            </div>
            <div
              className="text-sm mt-1.5 opacity-95 font-medium"
              style={{ color: form.textColor || "#FFFFFF" }}
            >
              {form.subtitle || "winter harvest from 85+ Verified FPOs"}
            </div>
            <button
              type="button"
              className="mt-4 px-4 py-2 rounded-xl bg-white text-gray-900 text-xs font-bold shadow-sm"
            >
              {form.ctaText || "Christmas Store →"}
            </button>
          </div>

          {form.sideMediaUrl ? (
            <div className="relative z-10 w-[180px] sm:w-[230px] h-[160px] rounded-xl overflow-hidden bg-white/10 backdrop-blur-xs flex items-center justify-center shrink-0">
              {form.sideMediaType === "video" ? (
                <video
                  src={form.sideMediaUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={form.sideMediaUrl}
                  alt="Side media preview"
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          ) : (
            <div className="relative z-10 w-[180px] h-[150px] rounded-xl border-2 border-dashed border-white/40 flex flex-col items-center justify-center text-white/80 text-xs text-center p-3 shrink-0">
              <Film className="w-6 h-6 mb-1" />
              Side Image / GIF / Video Preview
            </div>
          )}
        </div>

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

          <div className="grid grid-cols-2 gap-3">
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

          {/* Background Image (Back Side) */}
          <div className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/70 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-emerald-700" />
                1. Background Image (Back Side)
              </span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer hover:bg-emerald-800">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingBg ? "Uploading..." : "Upload Image"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleMediaUpload(e.target.files?.[0], "bg")}
                />
              </label>
            </div>
            <input
              type="text"
              value={form.bgImageUrl}
              onChange={(e) => setForm({ ...form, bgImageUrl: e.target.value })}
              placeholder="Or paste Background Image URL"
              className="w-full px-3 py-1.5 rounded-lg border border-gray-300 text-xs bg-white"
            />
          </div>

          {/* Right Side Media (Image / GIF / Video) */}
          <div className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/70 space-y-2">
            <div className="flex items-center justify-between">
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
            <div className="flex gap-2">
              <input
                type="text"
                value={form.sideMediaUrl}
                onChange={(e) => setForm({ ...form, sideMediaUrl: e.target.value })}
                placeholder="Or paste Image / GIF / Video URL"
                className="flex-1 px-3 py-1.5 rounded-lg border border-gray-300 text-xs bg-white"
              />
              <select
                value={form.sideMediaType}
                onChange={(e) => setForm({ ...form, sideMediaType: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs bg-white font-semibold"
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
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#133C26] text-white text-sm font-bold hover:bg-[#1b5235] disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{saving ? "Saving..." : form.id ? "Update Banner" : "Save & Publish Banner"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Existing Banners List */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h3 className="text-base font-extrabold text-gray-900 mb-3">
          Published Hero Banners ({banners.length})
        </h3>
        {loading ? (
          <p className="text-sm text-gray-500">Loading banners...</p>
        ) : banners.length === 0 ? (
          <p className="text-sm text-gray-500">
            No extra hero banners added yet. Use the form above to add a 4th banner slide (with background image + side image/GIF/video).
          </p>
        ) : (
          <div className="space-y-3">
            {banners.map((b, idx) => (
              <div
                key={b.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3.5 rounded-xl border border-gray-200 bg-gray-50/50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-24 h-14 rounded-lg overflow-hidden shrink-0 border border-gray-200 flex items-center justify-center bg-gray-900"
                    style={{
                      background: b.bgImageUrl ? `url("${b.bgImageUrl}") center/cover no-repeat` : undefined,
                    }}
                  >
                    {b.sideMediaUrl ? (
                      b.sideMediaType === "video" ? (
                        <video src={b.sideMediaUrl} autoPlay loop muted playsInline className="w-full h-full object-cover" />
                      ) : (
                        <img src={b.sideMediaUrl} alt={b.title} className="w-full h-full object-cover" />
                      )
                    ) : (
                      <ImageIcon className="w-5 h-5 text-white/70" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        Slide #{4 + idx}
                      </span>
                      <span className="font-extrabold text-sm text-gray-900 truncate">{b.title}</span>
                      {b.isActive ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold text-gray-400">Hidden</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 truncate mt-0.5">
                      {b.subtitle || "No subtitle"} · Button: {b.ctaText} · Media: {b.sideMediaType}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(b)}
                    className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-bold text-gray-700 hover:bg-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    {b.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{b.isActive ? "Hide" : "Show"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm(b)}
                    className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-bold text-gray-700 hover:bg-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(b.id)}
                    className="px-3 py-1.5 rounded-lg border border-red-200 text-xs font-bold text-red-600 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
