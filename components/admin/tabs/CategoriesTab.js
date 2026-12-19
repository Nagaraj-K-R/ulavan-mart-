"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Layers,
  Edit2,
  ArrowUpDown,
  Check,
  X,
  Search,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Trash2,
  Store,
  Users,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Upload,
  Image as ImageIcon,
} from "lucide-react";
import {
  getSellerCategories,
  getBuyerCategories,
} from "@/services/categoryStorage";
import {
  getAdminCategories,
  createAdminCategory,
  updateAdminCategory,
  toggleAdminCategoryStatus,
  deleteAdminCategory,
} from "@/services/adminApi";

const mapCategoryRow = (cat) => ({
  ...cat,
  status: cat.isActive ? "Active" : "Inactive",
  subcategories: Array.isArray(cat.subcategories) ? cat.subcategories : [],
  requiredDocuments: Array.isArray(cat.requiredDocuments) ? cat.requiredDocuments : [],
  formSchema: Array.isArray(cat.formSchema) ? cat.formSchema : [],
  onboardingSchema: Array.isArray(cat.onboardingSchema) ? cat.onboardingSchema : [],
});

const fetchCategoriesSnapshot = async () => {
  try {
    const [sellerRes, buyerRes] = await Promise.all([
      getAdminCategories("seller"),
      getAdminCategories("buyer"),
    ]);

    return {
      seller:
        sellerRes?.success && Array.isArray(sellerRes.data)
          ? sellerRes.data.map(mapCategoryRow)
          : getSellerCategories(),
      buyer:
        buyerRes?.success && Array.isArray(buyerRes.data)
          ? buyerRes.data.map(mapCategoryRow)
          : getBuyerCategories(),
    };
  } catch (err) {
    console.error("Failed to load categories from backend:", err);
    return {
      seller: getSellerCategories(),
      buyer: getBuyerCategories(),
    };
  }
};

const DOCUMENT_OPTIONS = [
  "LAND_PROOF",
  "ORGANIC_CERTIFICATE",
  "GST_CERTIFICATE",
  "FSSAI_LICENSE",
  "FPO_CERTIFICATE",
  "ID_PROOF",
];

const toEditableDocEntries = (docs = []) => {
  if (!Array.isArray(docs)) return [];
  const seen = new Set();
  const result = [];
  for (const item of docs) {
    if (item && typeof item === "object") {
      const type = String(item.type || item.documentType || item.code || "").trim().toUpperCase();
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

const ensureSellerAadhaarDoc = (docs = [], role = "seller") => {
  const entries = toEditableDocEntries(docs);
  if (role !== "seller") return entries;
  const hasIdProof = entries.some((d) => d.type === "ID_PROOF");
  if (!hasIdProof) {
    return [{ type: "ID_PROOF", required: true }, ...entries];
  }
  return entries.map((d) =>
    d.type === "ID_PROOF" ? { ...d, required: true } : d
  );
};

function DocumentRequirementsSelector({ role, docs, setDocs }) {
  const [customInput, setCustomInput] = useState("");
  const editableDocs = ensureSellerAadhaarDoc(docs, role);
  const selectedTypes = new Set(editableDocs.map((d) => d.type));

  const toggleDoc = (docType) => {
    if (role === "seller" && docType === "ID_PROOF") return;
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
    if (role === "seller" && docType === "ID_PROOF") return;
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
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-all ${checked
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
          const isLockedSellerAadhaar = role === "seller" && doc.type === "ID_PROOF";
          return (
            <div
              key={doc.type}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-gray-50 border border-gray-200"
            >
              <span className="text-[11px] font-bold text-gray-800 truncate">
                {doc.type === "ID_PROOF" && role === "seller"
                  ? "ID_PROOF (Aadhaar · Mandatory for Seller)"
                  : doc.type}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setDocRequired(doc.type, true)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${doc.required
                    ? "bg-[#174B35] text-white border-[#174B35]"
                    : "bg-white text-gray-600 border-gray-300 hover:bg-gray-100"
                    } ${isLockedSellerAadhaar ? "cursor-default" : "cursor-pointer"}`}
                >
                  Required
                </button>
                {!isLockedSellerAadhaar && (
                  <>
                    <button
                      type="button"
                      onClick={() => setDocRequired(doc.type, false)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer transition-colors ${!doc.required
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

const normalizeOnboardingFieldsPayload = (fields = []) =>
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
      ...(f.type === "yesno" && String(f.followUpLabel || "").trim()
        ? {
          followUpKey:
            f.followUpKey ||
            String(f.followUpLabel)
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "_"),
          followUpLabel: String(f.followUpLabel).trim(),
        }
        : {}),
    }));

const toEditableOnboardingField = (f = {}) => ({
  key: f.key || "",
  label: f.label || "",
  type: f.type || "text",
  required: Boolean(f.required),
  optionsStr: Array.isArray(f.options) ? f.options.join(", ") : f.optionsStr || "",
  followUpKey: f.followUpKey || "",
  followUpLabel: f.followUpLabel || "",
});

function OnboardingSchemaBuilder({ role, fields, setFields }) {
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
                  className="col-span-5 px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                />
                <select
                  value={field.type}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, type: val } : f)));
                  }}
                  className="col-span-4 px-2 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                >
                  <option value="text">Text</option>
                  <option value="yesno">Yes / No</option>
                  <option value="select">Dropdown</option>
                  <option value="number">Number</option>
                  <option value="date">Date</option>
                </select>
                <label className="col-span-2 flex items-center gap-1 text-[11px] font-semibold text-gray-700 cursor-pointer">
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

              {field.type === "yesno" && (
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

export default function CategoriesTab({ onNotify }) {
  // Role Tab: 'seller' | 'buyer'
  const [activeRole, setActiveRole] = useState("seller");
  const [searchTerm, setSearchTerm] = useState("");

  // Category State loaded from shared categoryStorage
  const [sellerCats, setSellerCats] = useState([]);
  const [buyerCats, setBuyerCats] = useState([]);

  // Modals State
  const [showAddCatModal, setShowAddCatModal] = useState(false);
  const [showAddSubcatModal, setShowAddSubcatModal] = useState(false);
  const [showEditCatModal, setShowEditCatModal] = useState(false);

  // Form State for Create Category
  const [newCatRole, setNewCatRole] = useState("seller");
  const [newCatName, setNewCatName] = useState("");
  const [newCatImageUrl, setNewCatImageUrl] = useState("");
  const [uploadingCatImg, setUploadingCatImg] = useState(false);
  const [newCatSubcategories, setNewCatSubcategories] = useState("");
  const [newCatRequiresBusinessName, setNewCatRequiresBusinessName] = useState(true);
  const [newCatMaxKg, setNewCatMaxKg] = useState("");

  // Dynamic Add-Product form fields & required docs for Create Category modal
  const [newCatDocs, setNewCatDocs] = useState([{ type: "ID_PROOF", required: true }]);
  const [newCatOnboardingFields, setNewCatOnboardingFields] = useState([
    { label: "Are you GST Registered?", type: "yesno", required: false, optionsStr: "", followUpLabel: "GSTIN Number" },
  ]);
  const [newCatFields, setNewCatFields] = useState([
    { label: "Variety", type: "text", required: true, optionsStr: "" },
  ]);

  // Form State for Create Subcategory
  const [subcatRole, setSubcatRole] = useState("seller");
  const [subcatParentId, setSubcatParentId] = useState("");
  const [subcatName, setSubcatName] = useState("");

  // Form State for Edit Category
  const [editingCategory, setEditingCategory] = useState(null);
  const [savingEditCat, setSavingEditCat] = useState(false);
  const [editCatError, setEditCatError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingCat, setDeletingCat] = useState(false);
  const [creatingCat, setCreatingCat] = useState(false);
  const [createError, setCreateError] = useState("");
  const [catSuccessMsg, setCatSuccessMsg] = useState("");

  // Configuration Modals (Grades, Statuses, Attributes)
  const [gradeModal, setGradeModal] = useState(false);
  const [grades, setGrades] = useState(["Grade A", "Grade B", "Grade C"]);
  const [newGradeInput, setNewGradeInput] = useState("");

  const [statusModal, setStatusModal] = useState(false);
  const [statuses, setStatuses] = useState(["Available", "Harvest Ready", "Seasonal", "Out of Stock"]);
  const [newStatusInput, setNewStatusInput] = useState("");

  const [attributeModal, setAttributeModal] = useState(false);
  const [attributes, setAttributes] = useState([
    { name: "MOQ Units", values: "Quintal, Tonne, kg, Bag (50kg)" },
    { name: "Moisture Content %", values: "Standard max 12%, Sun-dried" },
    { name: "Origin Geo-tag", values: "District / Taluk certification" },
  ]);

  // Load and refresh Seller & Buyer categories from PostgreSQL backend
  const loadCategories = useCallback(async () => {
    const snapshot = await fetchCategoriesSnapshot();
    setSellerCats(snapshot.seller);
    setBuyerCats(snapshot.buyer);
  }, []);

  useEffect(() => {
    let active = true;
    fetchCategoriesSnapshot().then((snapshot) => {
      if (!active) return;
      setSellerCats(snapshot.seller);
      setBuyerCats(snapshot.buyer);
    });

    const handleUpdate = () => {
      loadCategories();
    };

    window.addEventListener("ulavan_categories_updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      active = false;
      window.removeEventListener("ulavan_categories_updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [loadCategories]);

  const currentCategories = activeRole === "seller" ? sellerCats : buyerCats;

  const filteredCategories = currentCategories.filter((cat) => {
    const term = searchTerm.toLowerCase();
    const matchesName = cat.name.toLowerCase().includes(term);
    const matchesSub = cat.subcategories?.some((sub) => sub.toLowerCase().includes(term));
    return matchesName || matchesSub;
  });

  const emitCategorySyncEvent = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("ulavan_categories_updated"));
    }
  };

  // Handle Toggle Active/Inactive in PostgreSQL
  const handleToggle = async (catId) => {
    const target = currentCategories.find((c) => c.id === catId);
    const nextActive = target ? !target.isActive : true;
    const res = await toggleAdminCategoryStatus(catId, nextActive, activeRole);
    if (res?.success) {
      await loadCategories();
      emitCategorySyncEvent();
      if (onNotify) onNotify(`Category marked as ${nextActive ? "Active" : "Inactive"} in database.`);
    } else if (onNotify) {
      onNotify(res?.error || res?.message || "Failed to update category status.");
    }
  };

  // Handle Toggle "Show on Buyer Home" checkbox in PostgreSQL
  const handleToggleBuyerHome = async (cat) => {
    const nextVal = !Boolean(cat.showOnBuyerHome);
    const res = await updateAdminCategory(cat.id, { showOnBuyerHome: nextVal }, "seller");
    if (res?.success) {
      await loadCategories();
      emitCategorySyncEvent();
      if (onNotify) {
        onNotify(
          nextVal
            ? `"${cat.name}" will now show on Buyer Home (Website & Mobile App).`
            : `"${cat.name}" hidden from Buyer Home.`
        );
      }
    } else if (onNotify) {
      onNotify(res?.error || res?.message || "Failed to update Buyer Home visibility.");
    }
  };

  // Open Centered Delete Confirmation Modal
  const handleDelete = (cat) => {
    setDeleteTarget(cat);
  };

  // Confirm Permanent Delete from PostgreSQL database
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingCat(true);
    try {
      const res = await deleteAdminCategory(deleteTarget.id, activeRole);
      if (res?.success) {
        await loadCategories();
        emitCategorySyncEvent();
        if (onNotify) {
          onNotify(`Category "${deleteTarget.name}" permanently deleted from database.`);
        }
        setDeleteTarget(null);
      } else if (onNotify) {
        onNotify(res?.error || res?.message || "Failed to delete category.");
      }
    } finally {
      setDeletingCat(false);
    }
  };

  // Handle Reorder (persists sortOrder swap to PostgreSQL)
  const handleReorder = async (catId, dir) => {
    const idx = currentCategories.findIndex((c) => c.id === catId);
    if (idx === -1) return;
    const swapIdx = dir === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= currentCategories.length) return;

    const currentItem = currentCategories[idx];
    const targetItem = currentCategories[swapIdx];
    const baseOrderA = Number.isFinite(Number(currentItem.sortOrder)) ? Number(currentItem.sortOrder) : idx + 1;
    const baseOrderB = Number.isFinite(Number(targetItem.sortOrder)) ? Number(targetItem.sortOrder) : swapIdx + 1;
    const nextOrderCurrent = baseOrderA === baseOrderB ? swapIdx + 1 : baseOrderB;
    const nextOrderTarget = baseOrderA === baseOrderB ? idx + 1 : baseOrderA;

    const [resA, resB] = await Promise.all([
      updateAdminCategory(currentItem.id, { sortOrder: nextOrderCurrent }, activeRole),
      updateAdminCategory(targetItem.id, { sortOrder: nextOrderTarget }, activeRole),
    ]);

    if (resA?.success && resB?.success) {
      await loadCategories();
      emitCategorySyncEvent();
      if (onNotify) {
        onNotify(`Category order updated in database.`);
      }
    } else if (onNotify) {
      onNotify("Failed to update category order.");
    }
  };

  // Upload Category Image to Backend Storage
  const handleUploadCategoryImage = async (file, onUrl) => {
    if (!file) return;
    setUploadingCatImg(true);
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
      onUrl(url);
      if (onNotify) onNotify("Category image uploaded.");
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Image upload failed.");
    } finally {
      setUploadingCatImg(false);
    }
  };

  // Handle Submit Create Category (Seller & Buyer -> PostgreSQL)
  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (creatingCat) return;
    if (!newCatName.trim()) {
      setCreateError("Please enter a category name.");
      return;
    }

    setCreatingCat(true);
    setCreateError("");
    try {
      const subList = newCatSubcategories
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const onboardingSchema = normalizeOnboardingFieldsPayload(newCatOnboardingFields);

      const formSchema =
        newCatRole === "seller"
          ? newCatFields
            .filter((f) => f.label.trim())
            .map((f) => ({
              label: f.label.trim(),
              type: f.type || "text",
              required: Boolean(f.required),
              ...(f.type === "select"
                ? {
                  options: String(f.optionsStr || "")
                    .split(",")
                    .map((o) => o.trim())
                    .filter(Boolean),
                }
                : {}),
            }))
          : undefined;

      const roleCategories = newCatRole === "seller" ? sellerCats : buyerCats;
      const res = await createAdminCategory(
        {
          role: newCatRole,
          name: newCatName.trim(),
          subcategories: subList.length > 0 ? subList : ["General Agricultural Produce"],
          requiredDocuments: ensureSellerAadhaarDoc(newCatDocs, newCatRole),
          onboardingSchema,
          ...(newCatRole === "seller"
            ? { formSchema, imageUrl: newCatImageUrl.trim(), showOnBuyerHome: true }
            : {
                requiresBusinessName: Boolean(newCatRequiresBusinessName),
                maxKg: newCatMaxKg !== "" && Number(newCatMaxKg) > 0 ? Number(newCatMaxKg) : null,
              }),
          planId: newCatRole === "buyer" ? "BUYER_ANNUAL" : "SELLER_ANNUAL",
          sortOrder: roleCategories.length + 1,
        },
        newCatRole
      );

      if (res?.success) {
        const createdName = res?.data?.name || newCatName.trim();
        if (newCatRole === "buyer" && typeof window !== "undefined") {
          try {
            const map = JSON.parse(localStorage.getItem("ulavan_buyer_cat_max_kg") || "{}");
            const val = newCatMaxKg !== "" && Number(newCatMaxKg) > 0 ? Number(newCatMaxKg) : null;
            if (res?.data?.id) map[res.data.id] = val;
            map[createdName.toLowerCase()] = val;
            localStorage.setItem("ulavan_buyer_cat_max_kg", JSON.stringify(map));
          } catch {}
        }
        await loadCategories();
        emitCategorySyncEvent();
        setActiveRole(newCatRole);
        setShowAddCatModal(false);
        setNewCatName("");
        setNewCatImageUrl("");
        setNewCatSubcategories("");
        setNewCatRequiresBusinessName(true);
        setNewCatMaxKg("");
        setNewCatDocs(newCatRole === "seller" ? [{ type: "ID_PROOF", required: true }] : []);
        setNewCatOnboardingFields(
          newCatRole === "seller"
            ? [{ label: "Are you GST Registered?", type: "yesno", required: false, optionsStr: "", followUpLabel: "GSTIN Number" }]
            : []
        );
        setNewCatFields([{ label: "Variety", type: "text", required: true, optionsStr: "" }]);
        const msg = `Category "${createdName}" saved to database for ${newCatRole === "seller" ? "Seller" : "Buyer"} onboarding!`;
        setCatSuccessMsg(msg);
        setTimeout(() => setCatSuccessMsg(""), 5000);
        if (onNotify) onNotify(msg);
      } else {
        const errText = res?.error || res?.message || "Failed to save category to database.";
        setCreateError(errText);
        if (onNotify) onNotify(errText);
      }
    } catch (err) {
      const errText = err?.message || "Network error while saving category.";
      setCreateError(errText);
      if (onNotify) onNotify(errText);
    } finally {
      setCreatingCat(false);
    }
  };

  // Handle Submit Create Subcategory (persists to PostgreSQL)
  const handleCreateSubcategory = async (e) => {
    e.preventDefault();
    const trimmedSub = subcatName.trim();
    if (!trimmedSub || !subcatParentId) return;

    const roleList = subcatRole === "seller" ? sellerCats : buyerCats;
    const parentCat = roleList.find((c) => c.id === subcatParentId);
    if (!parentCat) return;

    const existingSubs = Array.isArray(parentCat.subcategories) ? parentCat.subcategories : [];
    const alreadyExists = existingSubs.some((s) => s.toLowerCase() === trimmedSub.toLowerCase());
    if (alreadyExists) {
      if (onNotify) onNotify(`Subcategory "${trimmedSub}" already exists under ${parentCat.name}.`);
      return;
    }

    const res = await updateAdminCategory(
      subcatParentId,
      { subcategories: [...existingSubs, trimmedSub] },
      subcatRole
    );

    if (res?.success) {
      await loadCategories();
      emitCategorySyncEvent();
      setShowAddSubcatModal(false);
      setSubcatName("");
      if (onNotify) {
        onNotify(`Added subcategory "${trimmedSub}" to ${parentCat.name} in database.`);
      }
    } else if (onNotify) {
      onNotify(res?.error || res?.message || "Failed to add subcategory.");
    }
  };

  // Handle Open Edit Modal
  const handleOpenEdit = (cat) => {
    let fallbackMaxKg = cat.maxKg ?? cat.max_kg ?? null;
    if (fallbackMaxKg == null && typeof window !== "undefined") {
      try {
        const map = JSON.parse(localStorage.getItem("ulavan_buyer_cat_max_kg") || "{}");
        fallbackMaxKg = map[cat.id] ?? map[String(cat.name || "").toLowerCase()] ?? null;
      } catch {}
    }
    setEditingCategory({
      ...cat,
      requiresBusinessName: cat.requiresBusinessName !== false,
      maxKg: fallbackMaxKg != null && Number(fallbackMaxKg) > 0 ? String(fallbackMaxKg) : "",
      requiredDocuments: toEditableDocEntries(cat.requiredDocuments),
      onboardingFields: Array.isArray(cat.onboardingSchema)
        ? cat.onboardingSchema.map(toEditableOnboardingField)
        : [],
      formFields: Array.isArray(cat.formSchema)
        ? cat.formSchema.map((f) => ({
            label: f.label || f.key || "",
            type: f.type || "text",
            required: Boolean(f.required),
            optionsStr: Array.isArray(f.options) ? f.options.join(", ") : "",
          }))
        : [],
      subcategoriesStr: cat.subcategories?.join(", ") || "",
    });
    setEditCatError("");
    setShowEditCatModal(true);
  };

  // Handle Save Edit (persists to PostgreSQL)
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingCategory || savingEditCat) return;
    if (!editingCategory.name.trim()) {
      setEditCatError("Category name is required.");
      return;
    }

    setEditCatError("");
    setSavingEditCat(true);
    try {

    const subList = editingCategory.subcategoriesStr
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const onboardingSchema = normalizeOnboardingFieldsPayload(editingCategory.onboardingFields || []);
    const formSchema =
      activeRole === "seller"
        ? (editingCategory.formFields || [])
            .filter((f) => String(f.label || "").trim())
            .map((f) => ({
              label: String(f.label).trim(),
              type: f.type || "text",
              required: Boolean(f.required),
              ...(f.type === "select"
                ? {
                    options: String(f.optionsStr || "")
                      .split(",")
                      .map((o) => o.trim())
                      .filter(Boolean),
                  }
                : {}),
            }))
        : undefined;

    const res = await updateAdminCategory(
      editingCategory.id,
      {
        name: editingCategory.name.trim(),
        subcategories: subList,
        requiredDocuments: ensureSellerAadhaarDoc(editingCategory.requiredDocuments || [], activeRole),
        onboardingSchema,
        ...(activeRole === "buyer"
          ? {
              requiresBusinessName: Boolean(editingCategory.requiresBusinessName),
              maxKg:
                editingCategory.maxKg !== "" && Number(editingCategory.maxKg) > 0
                  ? Number(editingCategory.maxKg)
                  : null,
            }
          : { imageUrl: String(editingCategory.imageUrl || "").trim(), formSchema }),
      },
      activeRole
    );

    if (res?.success) {
      if (activeRole === "buyer" && typeof window !== "undefined") {
        try {
          const map = JSON.parse(localStorage.getItem("ulavan_buyer_cat_max_kg") || "{}");
          const val =
            editingCategory.maxKg !== "" && Number(editingCategory.maxKg) > 0
              ? Number(editingCategory.maxKg)
              : null;
          map[editingCategory.id] = val;
          map[String(editingCategory.name || "").trim().toLowerCase()] = val;
          localStorage.setItem("ulavan_buyer_cat_max_kg", JSON.stringify(map));
        } catch {}
      }
      await loadCategories();
      emitCategorySyncEvent();
      setShowEditCatModal(false);
      if (onNotify) {
        onNotify(`Updated "${editingCategory.name}" in database. Changes live in onboarding forms.`);
      }
    } else {
      const errMsg = res?.error || res?.message || "Failed to update category.";
      setEditCatError(errMsg);
      if (onNotify) onNotify(errMsg);
    }
    } catch (err) {
      const errMsg = err?.message || "Failed to update category.";
      setEditCatError(errMsg);
      if (onNotify) onNotify(errMsg);
    } finally {
      setSavingEditCat(false);
    }
  };

  // Handle Refresh / Sync from PostgreSQL
  const handleResetDefaults = async () => {
    await loadCategories();
    if (onNotify) {
      onNotify(`Synced live ${activeRole} categories from PostgreSQL database.`);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Top Role Switcher (Underline Tabs) & Live Sync Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 px-1">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveRole("seller")}
            className={`relative flex items-center gap-2 pb-3 pt-1 text-xs sm:text-sm transition-colors cursor-pointer border-b-2 -mb-px ${activeRole === "seller"
              ? "border-[#0F6E5D] text-[#0F6E5D] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-800 font-semibold"
              }`}
          >
            <Store className="w-4 h-4 shrink-0" />
            <span>Seller Categories</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${activeRole === "seller"
                ? "bg-[#E6F4F1] text-[#0F6E5D] border border-[#B8E3D9]"
                : "bg-gray-100 text-gray-600"
                }`}
            >
              {sellerCats.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveRole("buyer")}
            className={`relative flex items-center gap-2 pb-3 pt-1 text-xs sm:text-sm transition-colors cursor-pointer border-b-2 -mb-px ${activeRole === "buyer"
              ? "border-[#0F6E5D] text-[#0F6E5D] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-800 font-semibold"
              }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>Buyer Categories</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${activeRole === "buyer"
                ? "bg-[#E6F4F1] text-[#0F6E5D] border border-[#B8E3D9]"
                : "bg-gray-100 text-gray-600"
                }`}
            >
              {buyerCats.length}
            </span>
          </button>
        </div>

        {/* Live Onboarding Synchronization Indicator */}
        <div className="flex items-center gap-2 px-3 py-1.5 mb-2 sm:mb-1.5 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-xs font-semibold text-[#1D7A47] self-start sm:self-auto">
          <div className="w-2 h-2 rounded-full bg-[#1D7A47] animate-pulse shrink-0" />
          <span>Live Sync Active: Real-time update to Onboarding Forms</span>
        </div>
      </div>

      {/* Visible Success Banner after saving category to DB */}
      {catSuccessMsg && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{catSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setCatSuccessMsg("")}
            className="text-emerald-700 hover:text-emerald-950 font-extrabold cursor-pointer"
          >
            âœ•
          </button>
        </div>
      )}

      {/* Full-Width Categories Table Card */}
      <div className="w-full bg-white rounded-2xl border border-gray-200/80 shadow-2xs overflow-hidden flex flex-col justify-between">
        <div>
          {/* Card Header */}
          <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-gray-900">
                  {activeRole === "seller" ? "Seller Categories" : "Buyer Categories"} ({currentCategories.length})
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {activeRole === "seller"
                    ? "Categories and crop types used in Seller Registration & Onboarding"
                    : "Categories and commodities used in Buyer Registration & Discovery"}
                </p>
              </div>
            </div>

            {/* Action Buttons: Create Category & Create Subcategory */}
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setNewCatRole(activeRole);
                  if (activeRole === "buyer") {
                    setNewCatOnboardingFields([]);
                    setNewCatDocs(newCatRole === "seller" ? [{ type: "ID_PROOF", required: true }] : []);
                    setNewCatRequiresBusinessName(true);
                  } else {
                    setNewCatDocs((prev) => ensureSellerAadhaarDoc(prev, "seller"));
                    if (newCatOnboardingFields.length === 0) {
                      setNewCatOnboardingFields([
                        { label: "Are you GST Registered?", type: "yesno", required: false, optionsStr: "", followUpLabel: "GSTIN Number" },
                      ]);
                    }
                  }
                  setShowAddCatModal(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#2B8A56] hover:bg-[#237347] text-white text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Category</span>
              </button>
            </div>
          </div>

          {/* Search & Sync Bar */}
          <div className="p-3.5 sm:px-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={`Search ${activeRole} categories or subcategories...`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-gray-50/70 border border-gray-200 text-gray-900 placeholder:text-gray-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
              />
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="px-3 py-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 transition-colors cursor-pointer"
              >
                Sync from DB
              </button>
              <span className="text-xs font-bold text-[#1D7A47] bg-[#EBF4EC] px-2.5 py-1.5 rounded-lg border border-[#D5E6D7]">
                {filteredCategories.length} {filteredCategories.length === 1 ? "Category" : "Categories"}
              </span>
            </div>
          </div>

          {/* Categories Table View */}
          <div className="w-full">
            <table className="w-full table-fixed text-left border-collapse">
              <thead>
                <tr className="bg-[#EEF0EA] border-b border-gray-200/90 text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                  <th className={`py-3.5 pl-4 pr-2 ${activeRole === "buyer" ? "w-[18%]" : "w-[20%]"}`}>Category</th>
                  {activeRole === "buyer" && (
                    <th className="py-3.5 px-2 w-[17%]">Registration Type</th>
                  )}
                  <th className={`py-3.5 px-2 ${activeRole === "buyer" ? "w-[34%]" : "w-[25%]"}`}>Subcategories</th>
                  {activeRole === "seller" && (
                    <th className="py-3.5 px-2 w-[18%]">Onboarding Document</th>
                  )}
                  {activeRole === "seller" && (
                    <th className="py-3.5 px-2 w-[11%] text-center">Buyer Home</th>
                  )}
                  <th className={`py-3.5 px-2 ${activeRole === "buyer" ? "w-[9%]" : "w-[9%]"}`}>Status</th>
                  <th className={`py-3.5 pl-2 pr-4 text-left ${activeRole === "buyer" ? "w-[22%]" : "w-[24%]"}`}>Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredCategories.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-xs text-gray-500">
                      No categories found matching &quot;{searchTerm}&quot;.
                    </td>
                  </tr>
                ) : (
                  filteredCategories.map((cat, idx) => {
                    const isActive = cat.status === "Active";
                    const requiresBiz = cat.requiresBusinessName !== false;
                    const docEntries = activeRole === "seller" ? toEditableDocEntries(cat.requiredDocuments) : [];

                    return (
                      <tr
                        key={cat.id}
                        className="hover:bg-gray-50/80 transition-colors group"
                      >
                        {/* Category Name Column */}
                        <td className="py-4 pl-4 pr-2 align-middle">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0 overflow-hidden">
                              {cat.imageUrl ? (
                                <img
                                  src={cat.imageUrl}
                                  alt={cat.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Layers className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <span className="text-xs sm:text-[13px] font-bold text-gray-900 truncate block" title={cat.name}>
                                {cat.name}
                              </span>
                              {activeRole === "seller" && Array.isArray(cat.formSchema) && cat.formSchema.length > 0 && (
                                <span className="text-[10px] font-semibold text-[#174B35]">
                                  {cat.formSchema.length} product {cat.formSchema.length === 1 ? "field" : "fields"}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Registration Type Column (Buyer only) */}
                        {activeRole === "buyer" && (
                          <td className="py-4 px-2 align-middle">
                            <div className="flex flex-col items-start gap-1">
                              <span
                                title={requiresBiz ? "Business Name Required" : "Personal / No Business Name"}
                                className={`inline-block max-w-full truncate px-2.5 py-1 rounded-md text-[11px] font-semibold ${requiresBiz
                                  ? "bg-[#E3EDFA] text-[#2F66B0] border border-[#CCDCF4]"
                                  : "bg-[#F3F4F6] text-[#4B5563] border border-[#E5E7EB]"
                                  }`}
                              >
                                {requiresBiz ? "Business Name Required" : "Personal / No Business Name"}
                              </span>
                              {(() => {
                                let kgVal = cat.maxKg ?? cat.max_kg ?? null;
                                if (kgVal == null && typeof window !== "undefined") {
                                  try {
                                    const map = JSON.parse(localStorage.getItem("ulavan_buyer_cat_max_kg") || "{}");
                                    kgVal = map[cat.id] ?? map[String(cat.name || "").toLowerCase()] ?? null;
                                  } catch {}
                                }
                                return (
                                  <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-[#174B35] border border-emerald-200 text-[10.5px] font-bold">
                                    {kgVal && Number(kgVal) > 0 ? `Max: ${kgVal} kg` : "Max: Unlimited"}
                                  </span>
                                );
                              })()}
                            </div>
                          </td>
                        )}

                        {/* Subcategories Column */}
                        <td className="py-4 px-2 align-middle">
                          <div className="flex flex-wrap gap-1.5">
                            {cat.subcategories && cat.subcategories.length > 0 ? (
                              cat.subcategories.map((sub, i) => (
                                <span
                                  key={i}
                                  className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#F5F6F2] border border-[#E5E6DC] text-[#4E5A36]"
                                >
                                  {sub}
                                </span>
                              ))
                            ) : (
                              <span className="text-[11px] text-gray-400 italic">
                                No subcategories defined
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Onboarding Document Column (Seller only) */}
                        {activeRole === "seller" && (
                          <td className="py-4 px-2 align-middle">
                            <div className="flex flex-wrap gap-1.5">
                              {docEntries.length > 0 ? (
                                docEntries.map((doc) => (
                                  <span
                                    key={doc.type}
                                    title={`${doc.type} (${doc.required ? "Required" : "Optional"})`}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${doc.required
                                      ? "bg-[#E8F5ED] text-[#1D7A47] border-[#CBEAD7]"
                                      : "bg-gray-100 text-gray-600 border-gray-200"
                                      }`}
                                  >
                                    <span>{doc.type}</span>
                                    <span className="opacity-70 text-[9px] uppercase">
                                      {doc.required ? "Req" : "Opt"}
                                    </span>
                                  </span>
                                ))
                              ) : (
                                <span className="text-[11px] text-gray-400 italic">
                                  No documents required
                                </span>
                              )}
                            </div>
                          </td>
                        )}

                        {/* Buyer Home Visibility Checkbox (Seller only) */}
                        {activeRole === "seller" && (
                          <td className="py-4 px-2 align-middle text-center">
                            <label className="inline-flex items-center justify-center gap-1.5 cursor-pointer select-none px-2 py-1 rounded-lg hover:bg-emerald-50/70 transition-colors">
                              <input
                                type="checkbox"
                                checked={Boolean(cat.showOnBuyerHome)}
                                onChange={() => handleToggleBuyerHome(cat)}
                                className="w-4 h-4 accent-[#174B35] rounded cursor-pointer"
                              />
                              <span className={`text-[11px] font-bold ${cat.showOnBuyerHome ? "text-[#174B35]" : "text-gray-400"}`}>
                                {cat.showOnBuyerHome ? "Show" : "Hide"}
                              </span>
                            </label>
                          </td>
                        )}

                        {/* Status Column */}
                        <td className="py-4 px-2 align-middle">
                          <span
                            className={`inline-flex items-center justify-center px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap ${isActive
                              ? "bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]"
                              : "bg-gray-100 text-gray-500 border border-gray-200"
                              }`}
                          >
                            {cat.status}
                          </span>
                        </td>

                        {/* Actions Column */}
                        <td className="py-4 pl-2 pr-4 text-left align-middle">
                          <div className="flex items-center justify-start gap-1.5 flex-nowrap">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(cat)}
                              className="px-2 py-1 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 shrink-0"
                            >
                              <Edit2 className="w-3 h-3 text-gray-500" />
                              <span>Edit</span>
                            </button>

                            <div className="inline-flex rounded-lg border border-gray-200 bg-white overflow-hidden shrink-0">
                              <button
                                type="button"
                                title="Move Up"
                                disabled={idx === 0}
                                onClick={() => handleReorder(cat.id, "up")}
                                className="p-1.5 hover:bg-gray-50 text-gray-600 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                title="Move Down"
                                disabled={idx === filteredCategories.length - 1}
                                onClick={() => handleReorder(cat.id, "down")}
                                className="p-1.5 hover:bg-gray-50 text-gray-600 border-l border-gray-200 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggle(cat.id)}
                              className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer shrink-0 ${isActive
                                ? "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                                : "bg-[#E2F5EA] hover:bg-emerald-100 text-[#1D7A47] border-[#CBEAD7]"
                                }`}
                            >
                              {isActive ? "Deactivate" : "Activate"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Note */}
        <div className="py-3.5 px-5 bg-white border-t border-gray-100 text-xs text-gray-500 flex items-center justify-between flex-wrap gap-2">
          <span>
            Changes save instantly into active registration forms across the platform.
          </span>
          <span className="font-bold text-[#1D7A47]">
            {filteredCategories.length} Categories Listed
          </span>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODAL 1: CREATE NEW CATEGORY                              */}
      {/* ======================================================== */}
      {showAddCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-5 bg-black/60 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
          <div className="relative bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-200 my-auto">
            {/* Top Green Accent Ribbon */}
            <div className="h-2 w-full bg-gradient-to-r from-[#174B35] via-emerald-500 to-[#174B35]" />

            <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[#174B35] shadow-xs">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-gray-900 tracking-tight flex items-center gap-2">
                    <span>Create New Category</span>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-[#174B35]">
                      Taxonomy
                    </span>
                  </h3>
                  <p className="text-xs text-gray-500 font-medium">
                    Adds a new category directly to Onboarding Forms &amp; Marketplace
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddCatModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-900 flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="p-6 space-y-4.5 text-xs max-h-[78vh] overflow-y-auto">
              {/* Target Role Selector */}
              <div>
                <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                  Target Onboarding Form <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setNewCatRole("seller");
                      setNewCatDocs((prev) => ensureSellerAadhaarDoc(prev, "seller"));
                      if (newCatOnboardingFields.length === 0) {
                        setNewCatOnboardingFields([
                          { label: "Are you GST Registered?", type: "yesno", required: false, optionsStr: "", followUpLabel: "GSTIN Number" },
                        ]);
                      }
                    }}
                    className={`py-2.5 px-3 rounded-xl font-bold flex items-center justify-center gap-2 border text-xs transition-all cursor-pointer ${newCatRole === "seller"
                      ? "bg-[#174B35] text-white border-[#174B35] shadow-sm"
                      : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
                      }`}
                  >
                    <Store className="w-4 h-4" />
                    <span>Seller Category</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewCatRole("buyer");
                      setNewCatOnboardingFields([]);
                      setNewCatDocs(newCatRole === "seller" ? [{ type: "ID_PROOF", required: true }] : []);
                      setNewCatRequiresBusinessName(true);
                    }}
                    className={`py-2.5 px-3 rounded-xl font-bold flex items-center justify-center gap-2 border text-xs transition-all cursor-pointer ${newCatRole === "buyer"
                      ? "bg-[#174B35] text-white border-[#174B35] shadow-sm"
                      : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
                      }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>Buyer Category</span>
                  </button>
                </div>
              </div>

              {/* Category Name */}
              <div>
                <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                  Category Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    newCatRole === "seller"
                      ? "e.g. Hydroponic & Protected Cultivation"
                      : "e.g. Agri-Exporters & Global Sourcing"
                  }
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-300 hover:border-gray-400 rounded-xl text-gray-900 font-semibold placeholder:text-gray-400 placeholder:font-normal focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                />
              </div>

              {/* Business / Organization Name Toggle + Max Quantity (kg) (Buyer only) */}
              {newCatRole === "buyer" && (
                <div className="space-y-3">
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(newCatRequiresBusinessName)}
                      onChange={(e) => setNewCatRequiresBusinessName(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#174B35] rounded cursor-pointer"
                    />
                    <div>
                      <span className="block text-xs font-bold text-[#174B35]">
                        Collect Business / Organization / Shop Name
                      </span>
                      <span className="block text-[11px] text-gray-500 mt-0.5">
                        Turn ON for B2B buyers (Traders, Retailers, Companies). Turn OFF for personal household buyers.
                      </span>
                    </div>
                  </label>
                  <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/80">
                    <label className="block text-xs font-bold text-[#174B35] mb-1">
                      Max Quantity Limit (kg)
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="e.g. 40 (leave blank for Unlimited)"
                      value={newCatMaxKg}
                      onChange={(e) => setNewCatMaxKg(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-[#174B35]"
                    />
                    <span className="block text-[11px] text-gray-500 mt-1">
                      Products above this kg still show to buyers, but chatting above this limit asks for confirmation.
                    </span>
                  </div>
                </div>
              )}

              {/* Category Image (Seller only - shown on Buyer Home Categories) */}
              {newCatRole === "seller" && (
                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Category Image (Buyer Side Display)
                  </label>
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-200">
                    <div className="w-14 h-14 rounded-xl bg-white border border-gray-200 flex items-center justify-center overflow-hidden shrink-0">
                      {newCatImageUrl ? (
                        <img src={newCatImageUrl} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-gray-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#174B35] text-white text-[11px] font-bold cursor-pointer hover:bg-[#103A29]">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingCatImg ? "Uploading..." : "Upload Image"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingCatImg}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleUploadCategoryImage(file, setNewCatImageUrl);
                              e.target.value = "";
                            }}
                          />
                        </label>
                        {newCatImageUrl && (
                          <button
                            type="button"
                            onClick={() => setNewCatImageUrl("")}
                            className="px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder="Or paste image URL..."
                        value={newCatImageUrl}
                        onChange={(e) => setNewCatImageUrl(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-gray-200 rounded-lg text-gray-800"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Subcategories */}

              <div>
                <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                  Subcategories (comma separated)
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Cherry Tomatoes, Baby Spinach, Bell Peppers, Microgreens"
                  value={newCatSubcategories}
                  onChange={(e) => setNewCatSubcategories(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-300 hover:border-gray-400 rounded-xl text-gray-900 font-medium placeholder:text-gray-400 placeholder:font-normal focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs leading-relaxed"
                />
                <p className="text-[11px] text-gray-500 mt-1 font-medium">
                  Separate each subcategory with a comma (,). These appear dynamically in the onboarding form.
                </p>
              </div>

              <div className="space-y-4 pt-2 border-t border-gray-100">
                {/* Onboarding Documents (Admin decides Required vs Optional per doc) */}
                <DocumentRequirementsSelector
                  role={newCatRole}
                  docs={newCatDocs}
                  setDocs={setNewCatDocs}
                />

                {/* Dynamic Onboarding Compliance Questions */}
                <OnboardingSchemaBuilder
                  role={newCatRole}
                  fields={newCatOnboardingFields}
                  setFields={setNewCatOnboardingFields}
                />

                {/* Dynamic Add-Product Form Fields Builder (Seller Product Listings only) */}
                {newCatRole === "seller" && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase">
                        Add-Product Dynamic Fields
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setNewCatFields((prev) => [
                            ...prev,
                            { label: "", type: "text", required: false, optionsStr: "" },
                          ])
                        }
                        className="text-[11px] font-bold text-[#174B35] hover:underline cursor-pointer"
                      >
                        + Add Field
                      </button>
                    </div>

                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {newCatFields.map((field, idx) => (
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
                                setNewCatFields((prev) =>
                                  prev.map((f, i) => (i === idx ? { ...f, label: val } : f))
                                );
                              }}
                              className="col-span-5 px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                            />
                            <select
                              value={field.type}
                              onChange={(e) => {
                                const val = e.target.value;
                                setNewCatFields((prev) =>
                                  prev.map((f, i) => (i === idx ? { ...f, type: val } : f))
                                );
                              }}
                              className="col-span-4 px-2 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                            >
                              <option value="text">Text</option>
                              <option value="number">Number</option>
                              <option value="select">Dropdown</option>
                              <option value="textarea">Textarea</option>
                              <option value="date">Date</option>
                            </select>
                            <label className="col-span-2 flex items-center gap-1 text-[11px] font-semibold text-gray-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={field.required}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setNewCatFields((prev) =>
                                    prev.map((f, i) => (i === idx ? { ...f, required: checked } : f))
                                  );
                                }}
                              />
                              Req
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setNewCatFields((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="col-span-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {field.type === "select" && (
                            <input
                              type="text"
                              placeholder="Dropdown options (comma separated: Grade A, Grade B)"
                              value={field.optionsStr}
                              onChange={(e) => {
                                const val = e.target.value;
                                setNewCatFields((prev) =>
                                  prev.map((f, i) => (i === idx ? { ...f, optionsStr: val } : f))
                                );
                              }}
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Live Info Banner */}
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-[11px] text-emerald-900 font-medium flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" />
                <span>
                  Once saved, this category immediately syncs to the <strong>{newCatRole === "seller" ? "Farmer / Seller" : "Mandi Buyer"}</strong> Onboarding Form!
                </span>
              </div>

              {createError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {createError}
                </div>
              )}

              {/* Form Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={creatingCat}
                  onClick={() => {
                    setCreateError("");
                    setShowAddCatModal(false);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingCat}
                  className="px-5 py-2.5 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold shadow-md hover:shadow-emerald-950/20 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{creatingCat ? "Saving to Database..." : "Create Category"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: CREATE SUBCATEGORY                               */}
      {/* ======================================================== */}
      {showAddSubcatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-5 bg-black/60 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
          <div className="relative bg-white rounded-3xl max-w-md w-full shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-200 my-auto">
            {/* Top Green Accent Ribbon */}
            <div className="h-2 w-full bg-gradient-to-r from-[#174B35] via-emerald-500 to-[#174B35]" />

            <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[#174B35] shadow-xs">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-gray-900 tracking-tight">Create Subcategory</h3>
                  <p className="text-xs text-gray-500 font-medium">
                    Adds a specific crop or commodity under a category
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSubcatModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-900 flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubcategory} className="p-6 space-y-4 text-xs">
              {/* Role Toggle */}
              <div>
                <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">Target Form</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSubcatRole("seller");
                      setSubcatParentId(sellerCats[0]?.id || "");
                    }}
                    className={`py-2 px-3 rounded-xl font-bold border text-xs transition-all cursor-pointer ${subcatRole === "seller"
                      ? "bg-[#174B35] text-white border-[#174B35] shadow-sm"
                      : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
                      }`}
                  >
                    Farmer / Seller
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubcatRole("buyer");
                      setSubcatParentId(buyerCats[0]?.id || "");
                    }}
                    className={`py-2 px-3 rounded-xl font-bold border text-xs transition-all cursor-pointer ${subcatRole === "buyer"
                      ? "bg-[#174B35] text-white border-[#174B35] shadow-sm"
                      : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
                      }`}
                  >
                    Mandi Buyer
                  </button>
                </div>
              </div>

              {/* Parent Category Selection */}
              <div>
                <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                  Parent Category <span className="text-rose-500">*</span>
                </label>
                <select
                  value={subcatParentId}
                  onChange={(e) => setSubcatParentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-300 hover:border-gray-400 rounded-xl text-gray-900 font-semibold focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                >
                  {(subcatRole === "seller" ? sellerCats : buyerCats).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Subcategory Name */}
              <div>
                <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                  Subcategory Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Country Jaggery Powder"
                  value={subcatName}
                  onChange={(e) => setSubcatName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-300 hover:border-gray-400 rounded-xl text-gray-900 font-semibold placeholder:text-gray-400 placeholder:font-normal focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowAddSubcatModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold shadow-md hover:shadow-emerald-950/20 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Subcategory</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: EDIT CATEGORY                                    */}
      {/* ======================================================== */}
      {showEditCatModal && editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-5 bg-black/60 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
          <div className="relative bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-200 my-auto">
            {/* Top Green Accent Ribbon */}
            <div className="h-2 w-full bg-gradient-to-r from-[#174B35] via-emerald-500 to-[#174B35]" />

            <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[#174B35] shadow-xs">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-gray-900 tracking-tight">Edit Category</h3>
                  <p className="text-xs text-gray-500 font-medium">
                    Update taxonomy and subcategories for &quot;{editingCategory.name}&quot;
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEditCatModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-900 flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 text-xs max-h-[78vh] overflow-y-auto">
              <div>
                <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">Category Name</label>
                <input
                  type="text"
                  required
                  value={editingCategory.name}
                  onChange={(e) =>
                    setEditingCategory((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-300 hover:border-gray-400 rounded-xl text-gray-900 font-semibold focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs"
                />
              </div>

              {/* Category Image (Seller only - shown on Buyer Side Display) */}
              {activeRole === "seller" && (
                <div>
                  <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                    Category Image (Buyer Side Display)
                  </label>
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-200">
                    <div className="w-14 h-14 rounded-xl bg-white border border-gray-200 flex items-center justify-center overflow-hidden shrink-0">
                      {editingCategory.imageUrl ? (
                        <img src={editingCategory.imageUrl} alt={editingCategory.name} className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-gray-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#174B35] text-white text-[11px] font-bold cursor-pointer hover:bg-[#103A29]">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingCatImg ? "Uploading..." : "Upload Image"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingCatImg}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleUploadCategoryImage(file, (url) =>
                                  setEditingCategory((prev) => ({ ...prev, imageUrl: url }))
                                );
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>
                        {editingCategory.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setEditingCategory((prev) => ({ ...prev, imageUrl: "" }))}
                            className="px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder="Or paste image URL..."
                        value={editingCategory.imageUrl || ""}
                        onChange={(e) =>
                          setEditingCategory((prev) => ({ ...prev, imageUrl: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-gray-200 rounded-lg text-gray-800"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase mb-1.5">
                  Subcategories (comma separated)
                </label>
                <textarea
                  rows={4}
                  value={editingCategory.subcategoriesStr}
                  onChange={(e) =>
                    setEditingCategory((prev) => ({ ...prev, subcategoriesStr: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-300 hover:border-gray-400 rounded-xl text-gray-900 font-medium focus:bg-white focus:outline-none focus:border-[#174B35] focus:ring-4 focus:ring-emerald-600/10 transition-all shadow-2xs leading-relaxed"
                />
              </div>

              {activeRole === "buyer" && (
                <div className="space-y-3">
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingCategory.requiresBusinessName)}
                      onChange={(e) =>
                        setEditingCategory((prev) => ({
                          ...prev,
                          requiresBusinessName: e.target.checked,
                        }))
                      }
                      className="mt-0.5 w-4 h-4 accent-[#174B35] rounded cursor-pointer"
                    />
                    <div>
                      <span className="block text-xs font-bold text-[#174B35]">
                        Collect Business / Organization / Shop Name
                      </span>
                      <span className="block text-[11px] text-gray-500 mt-0.5">
                        Turn ON for B2B buyers (Traders, Retailers, Companies). Turn OFF for personal household buyers.
                      </span>
                    </div>
                  </label>
                  <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/80">
                    <label className="block text-xs font-bold text-[#174B35] mb-1">
                      Max Quantity Limit (kg)
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="e.g. 40 (leave blank for Unlimited)"
                      value={editingCategory.maxKg ?? ""}
                      onChange={(e) =>
                        setEditingCategory((prev) => ({
                          ...prev,
                          maxKg: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-[#174B35]"
                    />
                    <span className="block text-[11px] text-gray-500 mt-1">
                      Products above this kg still show to buyers, but chatting above this limit asks for confirmation.
                    </span>
                  </div>
                </div>
              )}

              <DocumentRequirementsSelector
                role={activeRole}
                docs={editingCategory.requiredDocuments || []}
                setDocs={(updater) =>
                  setEditingCategory((prev) => ({
                    ...prev,
                    requiredDocuments:
                      typeof updater === "function"
                        ? updater(prev.requiredDocuments || [])
                        : updater,
                  }))
                }
              />

              <OnboardingSchemaBuilder
                role={activeRole}
                fields={editingCategory.onboardingFields || []}
                setFields={(updater) =>
                  setEditingCategory((prev) => ({
                    ...prev,
                    onboardingFields:
                      typeof updater === "function"
                        ? updater(prev.onboardingFields || [])
                        : updater,
                  }))
                }
              />

              {/* Dynamic Add-Product Form Fields Builder (Seller Product Listings only) */}
              {activeRole === "seller" && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-bold text-gray-800 tracking-wide uppercase">
                      Add-Product Dynamic Fields
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingCategory((prev) => ({
                          ...prev,
                          formFields: [
                            ...(prev.formFields || []),
                            { label: "", type: "text", required: false, optionsStr: "" },
                          ],
                        }))
                      }
                      className="text-[11px] font-bold text-[#174B35] hover:underline cursor-pointer"
                    >
                      + Add Field
                    </button>
                  </div>

                  {(editingCategory.formFields || []).length === 0 ? (
                    <div className="p-3 rounded-xl bg-gray-50 border border-dashed border-gray-200 text-[11px] text-gray-500 italic">
                      No Add-Product dynamic fields configured for this category yet. Click &quot;+ Add Field&quot; above to add fields.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {(editingCategory.formFields || []).map((field, idx) => (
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
                                setEditingCategory((prev) => ({
                                  ...prev,
                                  formFields: (prev.formFields || []).map((f, i) =>
                                    i === idx ? { ...f, label: val } : f
                                  ),
                                }));
                              }}
                              className="col-span-5 px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                            />
                            <select
                              value={field.type}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditingCategory((prev) => ({
                                  ...prev,
                                  formFields: (prev.formFields || []).map((f, i) =>
                                    i === idx ? { ...f, type: val } : f
                                  ),
                                }));
                              }}
                              className="col-span-4 px-2 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                            >
                              <option value="text">Text</option>
                              <option value="number">Number</option>
                              <option value="select">Dropdown</option>
                              <option value="textarea">Textarea</option>
                              <option value="date">Date</option>
                            </select>
                            <label className="col-span-2 flex items-center gap-1 text-[11px] font-semibold text-gray-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(field.required)}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setEditingCategory((prev) => ({
                                    ...prev,
                                    formFields: (prev.formFields || []).map((f, i) =>
                                      i === idx ? { ...f, required: checked } : f
                                    ),
                                  }));
                                }}
                              />
                              Req
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingCategory((prev) => ({
                                  ...prev,
                                  formFields: (prev.formFields || []).filter((_, i) => i !== idx),
                                }))
                              }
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
                                setEditingCategory((prev) => ({
                                  ...prev,
                                  formFields: (prev.formFields || []).map((f, i) =>
                                    i === idx ? { ...f, optionsStr: val } : f
                                  ),
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {editCatError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {editCatError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={savingEditCat}
                  onClick={() => setShowEditCatModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditCat}
                  className="px-5 py-2.5 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold shadow-md hover:shadow-emerald-950/20 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  <span>{savingEditCat ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CENTERED DELETE CONFIRMATION                       */}
      {/* ======================================================== */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative bg-white rounded-3xl max-w-md w-full shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 via-red-500 to-rose-600" />
            <div className="p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-black text-gray-900">
                  Delete Category?
                </h3>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Are you sure you want to permanently delete{" "}
                  <strong className="text-gray-900">&quot;{deleteTarget.name}&quot;</strong>{" "}
                  from the database? This action cannot be undone.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={deletingCat}
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingCat}
                  onClick={handleConfirmDelete}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingCat ? "Deleting..." : "Delete Permanently"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Configuration Modals (Grades, Statuses, Attributes) */}
      {gradeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <h4 className="text-sm font-bold text-gray-900">Configure Quality Grades</h4>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {grades.map((g) => (
                  <span key={g} className="px-2.5 py-1 bg-gray-100 rounded-lg text-xs font-semibold">
                    {g}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="text"
                  placeholder="New Grade (e.g. Export Superior)"
                  value={newGradeInput}
                  onChange={(e) => setNewGradeInput(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newGradeInput.trim()) {
                      setGrades([...grades, newGradeInput.trim()]);
                      setNewGradeInput("");
                    }
                  }}
                  className="px-3 py-1.5 bg-[#174B35] text-white text-xs font-bold rounded-lg"
                >
                  Add
                </button>
              </div>
            </div>
            <div className="text-right">
              <button
                type="button"
                onClick={() => setGradeModal(false)}
                className="px-4 py-1.5 bg-gray-200 text-gray-800 text-xs font-bold rounded-lg"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {statusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <h4 className="text-sm font-bold text-gray-900">Configure Availability Statuses</h4>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {statuses.map((st) => (
                  <span key={st} className="px-2.5 py-1 bg-gray-100 rounded-lg text-xs font-semibold">
                    {st}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="text"
                  placeholder="New Status"
                  value={newStatusInput}
                  onChange={(e) => setNewStatusInput(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newStatusInput.trim()) {
                      setStatuses([...statuses, newStatusInput.trim()]);
                      setNewStatusInput("");
                    }
                  }}
                  className="px-3 py-1.5 bg-[#174B35] text-white text-xs font-bold rounded-lg"
                >
                  Add
                </button>
              </div>
            </div>
            <div className="text-right">
              <button
                type="button"
                onClick={() => setStatusModal(false)}
                className="px-4 py-1.5 bg-gray-200 text-gray-800 text-xs font-bold rounded-lg"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {attributeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <h4 className="text-sm font-bold text-gray-900">Custom Attributes Benchmark</h4>
            <div className="space-y-2">
              {attributes.map((a, i) => (
                <div key={i} className="p-2 rounded bg-gray-50 text-xs">
                  <div className="font-bold text-gray-800">{a.name}</div>
                  <div className="text-gray-500 text-[11px]">{a.values}</div>
                </div>
              ))}
            </div>
            <div className="text-right">
              <button
                type="button"
                onClick={() => setAttributeModal(false)}
                className="px-4 py-1.5 bg-gray-200 text-gray-800 text-xs font-bold rounded-lg"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
