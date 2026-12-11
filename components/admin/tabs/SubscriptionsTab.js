"use client";

import React, { useState } from "react";
import { CreditCard, Check, Edit2, X } from "lucide-react";

export default function SubscriptionsTab({ onNotify }) {
  const [plans, setPlans] = useState([
    {
      id: "plan-seller-annual",
      name: "Direct Cultivator Annual Plan",
      target: "Farmers, Collectives & FPOs",
      price: "₹365",
      period: "per year (₹1/day)",
      badge: "Most Popular",
      status: "Active",
      features: [
        "Direct farm-gate listing without commission",
        "Unlimited agricultural harvest lots",
        "Direct buyer inquiries & WhatsApp alerts",
        "Free land document & organic verification desk",
        "Access to daily mandi price trends",
      ],
    },
    {
      id: "plan-buyer-mandi",
      name: "Wholesale Mandi Buyer Access",
      target: "Agri Traders, Processors & Exporters",
      price: "₹365",
      period: "per year",
      badge: "Verified Sourcing",
      status: "Active",
      features: [
        "Direct farmer contact unmasking (10 cultivators included)",
        "Top-up quota: +10 sellers for ₹365",
        "Physical inspection certification check",
        "Real-time harvest lot notifications",
        "Zero brokerage guarantee on direct trade",
      ],
    },
  ]);

  const [editingPlan, setEditingPlan] = useState(null);
  const [editError, setEditError] = useState("");

  const handleOpenEdit = (plan) => {
    setEditError("");
    setEditingPlan({
      ...plan,
      featuresText: (plan.features || []).join("\n"),
    });
  };

  const handleSavePlan = (e) => {
    e.preventDefault();
    if (!editingPlan) return;
    if (!editingPlan.name?.trim()) {
      setEditError("Plan name cannot be empty.");
      return;
    }
    if (!editingPlan.price?.trim()) {
      setEditError("Price cannot be empty.");
      return;
    }

    const updatedFeatures = String(editingPlan.featuresText || "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const nextPlan = {
      id: editingPlan.id,
      name: editingPlan.name.trim(),
      target: editingPlan.target?.trim() || "",
      price: editingPlan.price.trim(),
      period: editingPlan.period?.trim() || "",
      badge: editingPlan.badge?.trim() || "Plan",
      status: editingPlan.status || "Active",
      features: updatedFeatures,
    };

    setPlans((prev) => prev.map((p) => (p.id === nextPlan.id ? nextPlan : p)));
    setEditingPlan(null);
    if (onNotify) onNotify(`Updated pricing for "${nextPlan.name}".`);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Plans Grid (3 Columns) */}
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

              <div className="p-3.5 rounded-xl bg-gray-50/80 border border-gray-100 flex items-baseline gap-2">
                <span className="text-2xl font-black text-[#1B5E3A]">{plan.price}</span>
                <span className="text-xs text-gray-500 font-medium">{plan.period}</span>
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
                  value={editingPlan.name}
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
                  value={editingPlan.target}
                  onChange={(e) => setEditingPlan({ ...editingPlan, target: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                    Price
                  </label>
                  <input
                    type="text"
                    value={editingPlan.price}
                    onChange={(e) => setEditingPlan({ ...editingPlan, price: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-bold bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                    Billing Period
                  </label>
                  <input
                    type="text"
                    value={editingPlan.period}
                    onChange={(e) => setEditingPlan({ ...editingPlan, period: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                    Badge Label
                  </label>
                  <input
                    type="text"
                    value={editingPlan.badge}
                    onChange={(e) => setEditingPlan({ ...editingPlan, badge: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    value={editingPlan.status}
                    onChange={(e) => setEditingPlan({ ...editingPlan, status: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35] cursor-pointer"
                  >
                    <option value="Active">Active</option>
                    <option value="Paused">Paused</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                  Included Entitlements (one per line)
                </label>
                <textarea
                  rows={4}
                  value={editingPlan.featuresText}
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
                  className="px-4 py-2 rounded-xl bg-[#2B8A56] hover:bg-[#237347] text-white text-xs font-semibold cursor-pointer shadow-2xs"
                >
                  Save Pricing
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
