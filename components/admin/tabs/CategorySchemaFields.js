"use client";

import React, { useState } from "react";
import { Trash2, X, Upload, Image as ImageIcon } from "lucide-react";

export const DOCUMENT_OPTIONS = [
  "LAND_PROOF",
  "ORGANIC_CERTIFICATE",
  "GST_CERTIFICATE",
  "FSSAI_LICENSE",
  "FPO_CERTIFICATE",
  "ID_PROOF",
];

export const toEditableDocEntries = (docs = []) => {
  if (!Array.isArray(docs)) return [];
  const seen = new Set();
  const result = [];
  for (const item of docs) {
    if (item && typeof item === "object") {
      const type = String(item.type || item.documentType || item.code || "")
        .trim()
        .toUpperCase();
      if (!type || seen.has(type)) continue;
      seen.add(type);
      result.push({ type, required: Boolean(item.required) });
    } else {
      const type = String(item || "").trim().toUpperCase();
      if (!type || seen.has(type)) continue;
      seen.add(type);
      result.push({ type, required: true });
    }
  }
  return result;
};

export const ensureSellerAadhaarDoc = (docs = [], role = "seller") => {
  const entries = toEditableDocEntries(docs);
  if (role !== "seller" && role !== "buyer") return entries;
  const hasIdProof = entries.some((d) => d.type === "ID_PROOF");
  if (!hasIdProof) {
    return [{ type: "ID_PROOF", required: true }, ...entries];
  }
  return entries.map((d) =>
    d.type === "ID_PROOF" ? { ...d, required: true } : d
  );
};

export const normalizeOnboardingFieldsPayload = (fields = []) =>
  (Array.isArray(fields) ? fields : [])
    .filter((f) => f && String(f.label || "").trim())
    .map((f) => {
      const parsedLen = Number(f.exactLength ?? f.maxLength);
      const parsedFollowUpLen = Number(f.followUpExactLength ?? f.exactLength ?? f.maxLength);
      return {
        ...(f.key ? { key: String(f.key).trim() } : {}),
        label: String(f.label).trim(),
        type: f.type || "text",
        required: Boolean(f.required),
        ...(Number.isFinite(parsedLen) && parsedLen > 0
          ? { exactLength: Math.round(parsedLen) }
          : {}),
        ...(f.type === "select"
          ? {
              options: String(f.optionsStr ?? (Array.isArray(f.options) ? f.options.join(", ") : ""))
                .split(",")
                .map((o) => o.trim())
                .filter(Boolean),
            }
          : {}),
        ...(f.type === "yesno" && String(f.followUpLabel || "").trim()
          ? {
              followUpKey:
                f.followUpKey ||
                String(f.followUpLabel)
                  .trim()
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "_"),
              followUpLabel: String(f.followUpLabel).trim(),
              ...(Number.isFinite(parsedFollowUpLen) && parsedFollowUpLen > 0
                ? { followUpExactLength: Math.round(parsedFollowUpLen) }
                : {}),
            }
          : {}),
      };
    });

export const normalizeFormFieldsPayload = (fields = []) =>
  (Array.isArray(fields) ? fields : [])
    .filter((f) => f && String(f.label || "").trim())
    .map((f) => ({
      ...(f.key ? { key: String(f.key).trim() } : {}),
      label: String(f.label).trim(),
      type: f.type || "text",
      required: Boolean(f.required),
      ...(f.type === "select"
        ? {
            options: String(f.optionsStr ?? (Array.isArray(f.options) ? f.options.join(", ") : ""))
              .split(",")
              .map((o) => o.trim())
              .filter(Boolean),
          }
        : {}),
    }));

export const toEditableOnboardingField = (f = {}) => ({
  key: f.key || "",
  label: f.label || "",
  type: f.type || "text",
  required: Boolean(f.required),
  exactLength: f.exactLength ? String(f.exactLength) : "",
  followUpExactLength: f.followUpExactLength ? String(f.followUpExactLength) : (f.exactLength ? String(f.exactLength) : ""),
  optionsStr: Array.isArray(f.options) ? f.options.join(", ") : f.optionsStr || "",
  followUpKey: f.followUpKey || "",
  followUpLabel: f.followUpLabel || "",
});

export const uploadCategoryImageFile = async (file, { setUploading, onUrl, onNotify }) => {
  if (!file) return;
  if (setUploading) setUploading(true);
  try {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/v1/admin/hero-banners/upload", {
      method: "POST",
      body: fd,
    });
    const data = await res.json().catch(() => null);
    const url = data?.data?.url || data?.url;
    if (!res.ok || !data?.success || !url) {
      throw new Error(data?.message || "Failed to upload category image.");
    }
    if (onUrl) onUrl(url);
    if (onNotify) onNotify("Category image uploaded.");
  } catch (err) {
    if (onNotify) onNotify(err?.message || "Image upload failed.", "error");
  } finally {
    if (setUploading) setUploading(false);
  }
};

export function CategoryImageField({
  imageUrl = "",
  onChangeUrl,
  onUploadFile,
  uploading = false,
  alt = "Category Preview",
}) {
  return (
    <div>
      <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
        Category Image (Buyer Side Display)
      </label>
      <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-200">
        <div className="w-14 h-14 rounded-xl bg-white border border-gray-200 flex items-center justify-center overflow-hidden shrink-0">
          {imageUrl ? (
            <img src={imageUrl} alt={alt} className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="w-6 h-6 text-gray-300" />
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#174B35] text-white text-[11px] font-bold cursor-pointer hover:bg-[#103A29]">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? "Uploading..." : "Upload Image"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file && onUploadFile) onUploadFile(file);
                  e.target.value = "";
                }}
              />
            </label>
            {imageUrl && (
              <button
                type="button"
                onClick={() => onChangeUrl("")}
                className="px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
          <input
            type="text"
            placeholder="Or paste image URL..."
            value={imageUrl}
            onChange={(e) => onChangeUrl(e.target.value)}
            className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-gray-200 rounded-lg text-gray-800"
          />
        </div>
      </div>
    </div>
  );
}

export function DocumentRequirementsSelector({ role = "seller", docs = [], setDocs }) {
  const [customInput, setCustomInput] = useState("");
  const editableDocs = ensureSellerAadhaarDoc(docs, role);
  const selectedTypes = new Set(editableDocs.map((d) => d.type));

  const isMandatoryRoleDoc = (docType) =>
    (role === "seller" || role === "buyer") && docType === "ID_PROOF";

  const toggleDoc = (docType) => {
    if (isMandatoryRoleDoc(docType)) return;
    setDocs((prev) => {
      const current = ensureSellerAadhaarDoc(prev, role);
      const exists = current.some((d) => d.type === docType);
      if (exists) {
        return current.filter((d) => d.type !== docType);
      }
      return [...current, { type: docType, required: role === "seller" }];
    });
  };

  const setDocRequired = (docType, isRequired) => {
    if (isMandatoryRoleDoc(docType)) return;
    setDocs((prev) =>
      ensureSellerAadhaarDoc(prev, role).map((d) =>
        d.type === docType ? { ...d, required: isRequired } : d
      )
    );
  };

  const handleAddCustomDoc = () => {
    const code = customInput
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!code) return;
    setDocs((prev) => {
      const current = toEditableDocEntries(prev);
      if (current.some((d) => d.type === code)) return current;
      return [...current, { type: code, required: role === "seller" }];
    });
    setCustomInput("");
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase">
          Onboarding Documents (Required / Optional)
        </label>
        <span className="text-[10px] font-semibold text-gray-500">
          {editableDocs.length === 0 ? "None selected" : `${editableDocs.length} selected`}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {DOCUMENT_OPTIONS.map((doc) => {
          const checked = selectedTypes.has(doc);
          return (
            <button
              key={doc}
              type="button"
              onClick={() => toggleDoc(doc)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-all ${
                checked
                  ? "bg-[#174B35] text-white border-[#174B35]"
                  : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
              }`}
            >
              {doc}
            </button>
          );
        })}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          placeholder="Add custom doc (e.g. APEDA Certificate, Trade License)"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
        />
        <button
          type="button"
          onClick={handleAddCustomDoc}
          className="px-3 py-1.5 rounded-lg bg-[#174B35] text-white text-xs font-bold cursor-pointer"
        >
          + Add Doc
        </button>
      </div>

      {editableDocs.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {editableDocs.map((doc) => {
            const isLockedMandatoryDoc = isMandatoryRoleDoc(doc.type);
            return (
              <div
                key={doc.type}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-gray-50 border border-gray-200"
              >
                <span className="text-[11px] font-bold text-gray-800 truncate">
                  {doc.type === "ID_PROOF" && role === "seller"
                    ? "ID_PROOF (Aadhaar · Mandatory for Seller)"
                    : doc.type === "ID_PROOF" && role === "buyer"
                      ? "ID_PROOF (Aadhaar / Govt ID · Always Selected)"
                      : doc.type}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDocRequired(doc.type, true)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                      doc.required
                        ? "bg-[#174B35] text-white border-[#174B35]"
                        : "bg-white text-gray-600 border-gray-300 hover:bg-gray-100"
                    } ${isLockedMandatoryDoc ? "cursor-default" : "cursor-pointer"}`}
                  >
                    Required
                  </button>
                  {!isLockedMandatoryDoc && (
                    <>
                      <button
                        type="button"
                        onClick={() => setDocRequired(doc.type, false)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer transition-colors ${
                          !doc.required
                            ? "bg-amber-600 text-white border-amber-600"
                            : "bg-white text-gray-600 border-gray-300 hover:bg-gray-100"
                        }`}
                      >
                        Optional
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleDoc(doc.type)}
                        className="text-rose-500 hover:text-rose-700 pl-1 cursor-pointer"
                        title="Remove document"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function OnboardingSchemaBuilder({ role = "seller", fields = [], setFields }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase">
          {role === "seller"
            ? "Seller Onboarding Compliance Fields"
            : "Buyer Onboarding Green-Box Fields"}
        </label>
        <button
          type="button"
          onClick={() =>
            setFields((prev) => [
              ...prev,
              { label: "", type: "text", required: false, optionsStr: "", followUpLabel: "" },
            ])
          }
          className="text-[11px] font-bold text-[#174B35] hover:underline cursor-pointer"
        >
          + Add Question
        </button>
      </div>

      {fields.length === 0 ? (
        <p className="text-[11px] text-gray-500 italic p-2.5 rounded-xl bg-gray-50 border border-dashed border-gray-200">
          No custom fields configured. Only location details will appear unless you add questions above.
        </p>
      ) : (
        <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
          {fields.map((field, idx) => (
            <div key={idx} className="p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200/70 space-y-2">
              <div className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Field label (e.g. Business Name, FSSAI?)"
                  value={field.label}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, label: val } : f)));
                  }}
                  className="col-span-12 sm:col-span-5 px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                />
                <select
                  value={field.type}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, type: val } : f)));
                  }}
                  className="col-span-6 sm:col-span-4 px-2 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                >
                  <option value="text">Text</option>
                  <option value="yesno">Yes / No</option>
                  <option value="select">Dropdown</option>
                  <option value="number">Number</option>
                  <option value="date">Date</option>
                  <option value="textarea">Long Text</option>
                </select>
                <label className="col-span-4 sm:col-span-2 flex items-center gap-1 text-[11px] font-semibold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(field.required)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setFields((prev) =>
                        prev.map((f, i) => (i === idx ? { ...f, required: checked } : f))
                      );
                    }}
                  />
                  Req
                </label>
                <button
                  type="button"
                  onClick={() => setFields((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-2 sm:col-span-1 flex justify-end text-rose-500 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {(field.type === "text" || field.type === "number") && (
                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-semibold text-gray-600 shrink-0">
                    Exact / Max Length:
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    placeholder="Auto (GST=15, FSSAI=14, PAN=10) or enter digits"
                    value={field.exactLength || ""}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "");
                      setFields((prev) =>
                        prev.map((f, i) => (i === idx ? { ...f, exactLength: val } : f))
                      );
                    }}
                    className="w-full px-2.5 py-1 text-xs bg-white border border-gray-300 rounded-lg"
                  />
                </div>
              )}

              {field.type === "yesno" && (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    placeholder="If Yes, ask for (optional, e.g. GSTIN Number)"
                    value={field.followUpLabel || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFields((prev) =>
                        prev.map((f, i) => (i === idx ? { ...f, followUpLabel: val } : f))
                      );
                    }}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                  />
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-semibold text-gray-600 shrink-0">
                      Exact / Max Length:
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      placeholder="Auto (GST=15, FSSAI=14, PAN=10) or enter digits"
                      value={field.followUpExactLength ?? field.exactLength ?? ""}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "");
                        setFields((prev) =>
                          prev.map((f, i) =>
                            i === idx
                              ? { ...f, exactLength: val, followUpExactLength: val }
                              : f
                          )
                        );
                      }}
                      className="w-full px-2.5 py-1 text-xs bg-white border border-gray-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {field.type === "select" && (
                <input
                  type="text"
                  placeholder="Dropdown options (comma separated)"
                  value={field.optionsStr || ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFields((prev) =>
                      prev.map((f, i) => (i === idx ? { ...f, optionsStr: val } : f))
                    );
                  }}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function FormSchemaBuilder({ fields = [], setFields, emptyHint }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase">
          Add-Product Dynamic Fields
        </label>
        <button
          type="button"
          onClick={() =>
            setFields((prev) => [
              ...prev,
              { label: "", type: "text", required: false, optionsStr: "" },
            ])
          }
          className="text-[11px] font-bold text-[#174B35] hover:underline cursor-pointer"
        >
          + Add Field
        </button>
      </div>

      {fields.length === 0 ? (
        <div className="p-3 rounded-xl bg-gray-50 border border-dashed border-gray-200 text-[11px] text-gray-500 italic">
          {emptyHint ||
            'No Add-Product dynamic fields configured yet. Click "+ Add Field" above to add fields.'}
        </div>
      ) : (
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {fields.map((field, idx) => (
            <div
              key={idx}
              className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 space-y-2"
            >
              <div className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Field label (e.g. Moisture %)"
                  value={field.label}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFields((prev) =>
                      prev.map((f, i) => (i === idx ? { ...f, label: val } : f))
                    );
                  }}
                  className="col-span-12 sm:col-span-5 px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                />
                <select
                  value={field.type}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFields((prev) =>
                      prev.map((f, i) => (i === idx ? { ...f, type: val } : f))
                    );
                  }}
                  className="col-span-6 sm:col-span-4 px-2 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="select">Dropdown</option>
                  <option value="textarea">Textarea</option>
                  <option value="date">Date</option>
                </select>
                <label className="col-span-4 sm:col-span-2 flex items-center gap-1 text-[11px] font-semibold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(field.required)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setFields((prev) =>
                        prev.map((f, i) => (i === idx ? { ...f, required: checked } : f))
                      );
                    }}
                  />
                  Req
                </label>
                <button
                  type="button"
                  onClick={() => setFields((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {field.type === "select" && (
                <input
                  type="text"
                  placeholder="Dropdown options (comma separated: Grade A, Grade B)"
                  value={field.optionsStr || ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFields((prev) =>
                      prev.map((f, i) => (i === idx ? { ...f, optionsStr: val } : f))
                    );
                  }}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export const toEditableQuantityLimits = (cat = {}) => {
  const rawMap =
    cat?.quantityLimits && typeof cat.quantityLimits === "object"
      ? cat.quantityLimits
      : cat?.quantity_limits && typeof cat.quantity_limits === "object"
        ? cat.quantity_limits
        : {};
  const unifiedVal = rawMap.max ?? rawMap.default ?? rawMap.all ?? rawMap.kg ?? cat?.maxKg ?? cat?.max_kg;
  if (unifiedVal != null && Number(unifiedVal) > 0) {
    return [{ unit: "max", limit: String(Number(unifiedVal)) }];
  }
  return [];
};

export const normalizeQuantityLimitsPayload = (entries = []) => {
  let unified = null;
  if (Array.isArray(entries)) {
    const first = entries.find((e) => e && Number(e.limit) > 0);
    if (first) unified = Math.round(Number(first.limit));
  } else if (entries && typeof entries === "object") {
    const v = entries.max ?? entries.default ?? entries.all ?? entries.kg;
    if (v != null && Number(v) > 0) unified = Math.round(Number(v));
  }
  return {
    quantityLimits: unified ? { max: unified, appliesToAllUnits: true } : {},
    maxKg: unified,
  };
};

export const formatQuantityLimitsList = (cat = {}) => {
  const entries = toEditableQuantityLimits(cat);
  if (entries.length === 0) return [];
  return [`${entries[0].limit} (All units)`];
};

export function QuantityLimitsEditor({ entries = [], setEntries }) {
  const currentLimit =
    Array.isArray(entries) && entries.length > 0 ? String(entries[0]?.limit ?? "") : "";

  return (
    <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-1.5">
      <label className="block text-xs font-bold text-[#174B35]">
        Max Quantity Limit (All Units: kg, litre, tonne, etc.)
      </label>
      <input
        type="number"
        min="1"
        placeholder="e.g. 10 (leave blank for Unlimited)"
        value={currentLimit}
        onChange={(e) => {
          const val = e.target.value;
          setEntries(val !== "" ? [{ unit: "max", limit: val }] : []);
        }}
        className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-[#174B35]"
      />
      <span className="block text-[11px] text-gray-500">
        Same limit applies across all product units (kg, litre, quintal, tonne, box, piece). Saved as JSON in database.
      </span>
    </div>
  );
}

