"use client";

import React, { useState, useEffect } from "react";
import { CreditCard, Check, Edit2, X } from "lucide-react";
import { getAdminPlans, updateAdminPlan } from "@/services/adminApi";

export default function SubscriptionsTab({ onNotify }) {
  const [plans, setPlans] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [editingPlan, setEditingPlan] = useState(null);
  const [editError, setEditError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await getAdminPlans().catch(() => null);
      if (!cancelled && res?.success && Array.isArray(res.data)) {
        setPlans(res.data);
      }
      if (!cancelled) setIsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenEdit = (plan) => {
    setEditError("");
    setEditingPlan({
      ...plan,
      priceRupees: plan.priceRupees ?? String(plan.price || "").replace(/[^\d.]/g, ""),
      durationDays: plan.durationDays ?? 365,
      sellerSlots:
        plan.sellerSlots != null
          ? plan.sellerSlots
          : String(plan.role || "").toUpperCase() === "BUYER"
            ? 10
            : "",
      featuresText: (plan.features || []).join("\n"),
    });
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    if (!editingPlan || isSaving) return;
    if (!editingPlan.name?.trim()) {
      setEditError("Plan name cannot be empty.");
      return;
    }
    const numericRupees = Number(String(editingPlan.priceRupees || "").replace(/[^\d.]/g, ""));
    if (!Number.isFinite(numericRupees) || numericRupees < 1) {
      setEditError("Please enter a valid price in ₹ (minimum ₹1).");
      return;
    }
    const numericDays = Math.round(Number(editingPlan.durationDays || 365));
    if (!Number.isFinite(numericDays) || numericDays < 1) {
      setEditError("Duration days must be at least 1.");
      return;
    }
    const isBuyerPlan = String(editingPlan.role || "").toUpperCase() === "BUYER";
    const numericSlots = Math.round(Number(editingPlan.sellerSlots || 0));
    if (isBuyerPlan && (!Number.isFinite(numericSlots) || numericSlots < 1)) {
      setEditError("Seller count must be at least 1.");
      return;
    }

    const updatedFeatures = String(editingPlan.featuresText || "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    setIsSaving(true);
    setEditError("");
    const res = await updateAdminPlan(editingPlan.id, {
      name: editingPlan.name.trim(),
      description: editingPlan.target?.trim() || "",
      priceRupees: numericRupees,
      durationDays: numericDays,
      ...(isBuyerPlan ? { sellerSlots: numericSlots } : {}),
      isActive: editingPlan.status === "Active",
      features: updatedFeatures,
    }).catch(() => null);
    setIsSaving(false);

    if (!res?.success || !res.data) {
      setEditError(res?.error || "Failed to save plan changes to database.");
      return;
    }

    const savedPlan = res.data;
    setPlans((prev) => prev.map((p) => (p.id === savedPlan.id ? savedPlan : p)));
    setEditingPlan(null);
    if (onNotify) {
      const slotNote =
        savedPlan.sellerSlots != null ? `, ${savedPlan.sellerSlots} sellers` : "";
      onNotify(`Saved "${savedPlan.name}" (₹${savedPlan.priceRupees}${slotNote}) to Supabase.`);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-gray-200/80 p-8 text-center text-xs text-gray-500">
          Loading membership plans from database...
        </div>
      ) : (
      /* Plans Grid (3 Columns) */
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className="bg-white rounded-2xl border border-gray-200/80 shadow-2xs p-5 space-y-4 flex flex-col justify-between hover:border-[#1D7A47]/40 transition-all"
          >
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#EBF4EC] text-[#1D7A47] border border-[#D5E6D7]">
                  {plan.badge}
                </span>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                    plan.status === "Active"
                      ? "text-[#1D7A47] bg-[#E2F5EA] border-[#CBEAD7]"
                      : "text-amber-700 bg-amber-50 border-amber-200"
                  }`}
                >
                  &bull; {plan.status}
                </span>
              </div>

              <div>
                <h4 className="text-base font-extrabold text-gray-900">{plan.name}</h4>
                <p className="text-xs text-gray-500 mt-0.5">{plan.target}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-gray-50/80 border border-gray-100 flex items-baseline justify-between gap-2 flex-wrap">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-black text-[#1B5E3A]">{plan.price}</span>
                  <span className="text-xs text-gray-500 font-medium">{plan.period}</span>
                </div>
                {plan.sellerSlots != null && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]">
                    {plan.id === "BUYER_TOPUP_10"
                      ? `+${plan.sellerSlots} sellers`
                      : `${plan.sellerSlots} sellers`}
                  </span>
                )}
              </div>

              <div className="space-y-2 pt-1">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Included Entitlements
                </span>
                {plan.features.map((feat, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-gray-700 font-medium">
                    <Check className="w-3.5 h-3.5 text-[#1D7A47] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3.5 border-t border-gray-100 flex items-center justify-between gap-2">
              <span className="text-[11px] text-gray-400 font-medium">Automated Razorpay Billing</span>
              <button
                type="button"
                onClick={() => handleOpenEdit(plan)}
                className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5 text-gray-500" />
                <span>Adjust Pricing</span>
              </button>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* Adjust Pricing Modal */}
      {editingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-md w-full overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-gray-900">Adjust Plan Pricing</h4>
                  <p className="text-[11px] text-gray-500">Update membership fee and entitlements</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingPlan(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="p-5 space-y-3.5">
              {editError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {editError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                  Plan Name
                </label>
                <input
                  type="text"
                  value={editingPlan.name ?? ""}
                  onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                  Target Audience
                </label>
                <input
                  type="text"
                  value={editingPlan.target ?? ""}
                  onChange={(e) => setEditingPlan({ ...editingPlan, target: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={editingPlan.priceRupees ?? ""}
                    onChange={(e) => setEditingPlan({ ...editingPlan, priceRupees: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-bold bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                    Duration (Days)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={editingPlan.durationDays ?? ""}
                    onChange={(e) => setEditingPlan({ ...editingPlan, durationDays: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
                  />
                </div>
              </div>

              {String(editingPlan.role || "").toUpperCase() === "BUYER" && (
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                    {editingPlan.id === "BUYER_TOPUP_10"
                      ? "Extra Sellers Count (Slots Added)"
                      : "Included Sellers Count"}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={editingPlan.sellerSlots ?? ""}
                    onChange={(e) => setEditingPlan({ ...editingPlan, sellerSlots: e.target.value })}
                    placeholder="e.g. 10"
                    className="w-full px-3 py-2 text-xs font-bold bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
                  />
                  <p className="text-[10.5px] text-gray-500 mt-1">
                    Saved in database — shown live in Buyer popup &amp; credited after payment on Web and Mobile.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                    Plan ID
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={editingPlan.id}
                    className="w-full px-3 py-2 text-xs font-mono text-gray-500 bg-gray-100 border border-gray-200 rounded-xl cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    value={editingPlan.status ?? "Active"}
                    onChange={(e) => setEditingPlan({ ...editingPlan, status: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35] cursor-pointer"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                  Included Entitlements (one per line)
                </label>
                <textarea
                  rows={4}
                  value={editingPlan.featuresText ?? ""}
                  onChange={(e) => setEditingPlan({ ...editingPlan, featuresText: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35] resize-none"
                />
              </div>

              <div className="pt-2 border-t border-gray-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPlan(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl bg-[#2B8A56] hover:bg-[#237347] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shadow-2xs"
                >
                  {isSaving ? "Saving..." : "Save Pricing"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
