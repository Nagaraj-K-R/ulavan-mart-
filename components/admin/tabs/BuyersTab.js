"use client";

import React, { useState } from "react";
import { Search, Filter, Users, Eye, X, Phone, MapPin, CreditCard, Building2, AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import { updateBuyerStatus, resolveBuyerCategoryRequest } from "@/services/adminApi";

export const TAMIL_NADU_DISTRICTS = [
  "Coimbatore",
  "Thanjavur",
  "Madurai",
  "Erode",
  "Tiruppur",
  "Salem",
  "Dindigul",
  "Tiruchirappalli",
  "Tirunelveli",
  "Dharmapuri",
  "Krishnagiri",
  "Theni",
  "Virudhunagar",
  "Namakkal",
  "Karur",
  "Cuddalore",
  "Villupuram",
  "Kallakurichi",
  "Tiruvannamalai",
  "Vellore",
  "Ranipet",
  "Tirupathur",
  "Kanchipuram",
  "Chengalpattu",
  "Thiruvallur",
  "Chennai",
  "Nagapattinam",
  "Mayiladuthurai",
  "Tiruvarur",
  "Pudukkottai",
  "Sivagangai",
  "Ramanathapuram",
  "Thoothukudi",
  "Tenkasi",
  "Kanniyakumari",
  "Nilgiris",
  "Ariyalur",
  "Perambalur",
];

export default function BuyersTab({ buyers = [], setBuyers, onLogAction, onNotify }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedBuyer, setSelectedBuyer] = useState(buyers[0] || null);
  const [fullViewBuyer, setFullViewBuyer] = useState(null);

  const filteredBuyers = buyers.filter((buyer) => {
    const matchesSearch =
      buyer.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      buyer.businessName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      buyer.contactName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      buyer.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      buyer.district?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      buyer.operatingDistrict?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus =
      statusFilter === "All" ||
      buyer.status?.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  const handleApproveBuyer = async (id, name) => {
    const res = await updateBuyerStatus(id, { status: "Approved" }).catch(() => null);
    if (res?.success) {
      setBuyers((prev) => prev.map((b) => (b.id === id ? { ...b, status: "Approved" } : b)));
      if (fullViewBuyer?.id === id) setFullViewBuyer((p) => ({ ...p, status: "Approved" }));
      if (onLogAction) onLogAction("Buyer Approved", `Approved "${name || id}" for payment.`);
      if (onNotify) onNotify(`Buyer "${name || id}" approved for payment.`);
    } else if (onNotify) {
      onNotify(res?.error || "Failed to approve buyer.");
    }
  };

  const handleRejectBuyer = async (id, name) => {
    const res = await updateBuyerStatus(id, { status: "Rejected" }).catch(() => null);
    if (res?.success) {
      setBuyers((prev) => prev.map((b) => (b.id === id ? { ...b, status: "Rejected" } : b)));
      if (fullViewBuyer?.id === id) setFullViewBuyer((p) => ({ ...p, status: "Rejected" }));
      if (onLogAction) onLogAction("Buyer Rejected", `Rejected "${name || id}".`);
      if (onNotify) onNotify(`Buyer "${name || id}" rejected.`);
    } else if (onNotify) {
      onNotify(res?.error || "Failed to reject buyer.");
    }
  };

  const handleResolveBuyerOther = async (buyer, action) => {
    const reqName =
      buyer.categoryRequest?.requestedName ||
      buyer.otherCategoryRequest?.requestedName ||
      buyer.businessName ||
      "Custom Buyer Classification";
    const res = await resolveBuyerCategoryRequest(buyer.id, {
      action,
      requestId: buyer.categoryRequest?.id,
      categoryName: reqName,
      description: buyer.categoryRequest?.description || buyer.otherCategoryRequest?.description || "",
    }).catch(() => null);
    if (res?.success) {
      const nextStatus = action === "REJECT" ? "Rejected" : "Approved";
      const nextReqStatus = action === "REJECT" ? "REJECTED" : "APPROVED_NEW";
      setBuyers((prev) =>
        prev.map((b) =>
          b.id === buyer.id
            ? {
                ...b,
                status: nextStatus,
                buyerType: res.data?.category?.name || b.buyerType,
                categoryRequest: b.categoryRequest ? { ...b.categoryRequest, status: nextReqStatus } : null,
              }
            : b
        )
      );
      if (fullViewBuyer?.id === buyer.id) {
        setFullViewBuyer((p) => ({
          ...p,
          status: nextStatus,
          buyerType: res.data?.category?.name || p.buyerType,
          categoryRequest: p.categoryRequest ? { ...p.categoryRequest, status: nextReqStatus } : null,
        }));
      }
      if (onNotify) onNotify(res.message || `Buyer custom request ${nextStatus.toLowerCase()}.`);
    } else if (onNotify) {
      onNotify(res?.error || "Failed to resolve buyer classification request.");
    }
  };

  const handleToggleStatus = (id) => {
    let updatedName = "";
    let nextStatus = "";
    if (setBuyers) {
      setBuyers((prev) =>
        prev.map((b) => {
          if (b.id !== id) return b;
          nextStatus = b.status === "Active" ? "Suspended" : "Active";
          updatedName = b.name;
          return { ...b, status: nextStatus };
        })
      );
    }
    if (selectedBuyer?.id === id) {
      setSelectedBuyer((prev) => ({
        ...prev,
        status: prev.status === "Active" ? "Suspended" : "Active",
      }));
    }
    if (onLogAction) onLogAction("Buyer Status Changed", `Changed "${updatedName || id}" status to ${nextStatus}.`);
    if (onNotify) onNotify(`Buyer "${updatedName || id}" status changed to ${nextStatus}`);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search buyers by name, contact, or district..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/20 focus:border-[#174B35]"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-500" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/20 cursor-pointer text-[#174B35]"
          >
            <option value="All">All Buyers ({buyers.length})</option>
            <option value="Active">Active</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>
      </div>

      {/* Main Content: Empty State when no buyers */}
      {buyers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#E8F0E3] text-[#174B35] mx-auto flex items-center justify-center">
            <Users className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="text-base font-extrabold text-gray-900">No Buyers Registered Yet</h3>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
              Wholesale mandi buyers and commercial food processors will appear here once registered.
            </p>
          </div>
        </div>
      ) : (
        <div className="w-full">
          <div className="w-full bg-white rounded-2xl border border-gray-200/90 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-gray-200/80 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  Buyer List ({filteredBuyers.length})
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">Click any buyer row to open the complete trading profile card &amp; sourcing limits</p>
              </div>
              <span className="text-xs font-bold text-[#174B35] bg-[#E8F0E3] px-2.5 py-1 rounded-lg border border-[#729B59]/30">
                {buyers.length} {buyers.length === 1 ? "Buyer" : "Buyers"}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs ">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200/80 text-gray-600 font-bold uppercase tracking-wider text-[11px]">
                    <th className="p-3.5 pl-4">Buyer</th>
                    <th className="p-3.5">Contact</th>
                    <th className="p-3.5">Sellers Viewable</th>
                    <th className="p-3.5">Subscription / Access</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right pr-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredBuyers.map((buyer) => {
                    const isSelected = selectedBuyer?.id === buyer.id;
                    return (
                      <tr
                        key={buyer.id}
                        onClick={() => setFullViewBuyer(buyer)}
                        className="hover:bg-[#E8F0E3]/40 transition-all cursor-pointer group"
                      >
                        <td className="p-3.5 pl-5">
                          <div className="font-extrabold text-gray-900 group-hover:text-[#174B35] transition-colors">{buyer.name}</div>
                          <div className="text-[11px] text-gray-400 font-mono mt-0.5">{buyer.id || buyer.buyerType}</div>
                        </td>

                        <td className="p-3.5">
                          <div className="font-bold text-gray-900">{buyer.email || buyer.contactName}</div>
                          <div className="text-gray-500 text-[11px]">{buyer.phone}</div>
                          <div className="text-[10px] text-emerald-800 font-semibold">{buyer.district}</div>
                        </td>

                        <td className="p-3.5">
                          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#E8F0E3] text-[#174B35] border border-[#729B59]/30">
                            {buyer.sellersViewable}
                          </span>
                        </td>

                        <td className="p-3.5">
                          <div className="text-gray-900 font-semibold">{buyer.subscriptionStatus}</div>
                          <div className="text-[11px] text-gray-400">Reg: {buyer.registeredDate || buyer.registrationDate || "Active"}</div>
                        </td>

                        <td className="p-3.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              buyer.status === "Active"
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                : "bg-red-100 text-red-800 border border-red-300"
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                            <span>{buyer.status}</span>
                          </span>
                        </td>

                        {/* Minimalist Clean Icon Actions */}
                        <td className="p-3.5 text-right pr-5">
                          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                            {/* Eye: Full View Modal */}
                            <button
                              type="button"
                              title="Inspect Full Buyer Profile"
                              onClick={() => {
                                setSelectedBuyer(buyer);
                                setFullViewBuyer(buyer);
                              }}
                              className="p-1.5 rounded-xl bg-white border border-gray-200 text-gray-600 hover:text-[#174B35] hover:bg-[#E8F0E3]/60 hover:border-[#729B59]/40 transition-all shadow-2xs cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {/* Approve / Reject Quick Actions */}
                            {buyer.status !== "Approved" && buyer.status !== "Active" && (
                              <button
                                type="button"
                                title="Approve Buyer for Payment"
                                onClick={() => handleApproveBuyer(buyer.id, buyer.name)}
                                className="p-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-600 hover:text-white transition-all shadow-2xs cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {buyer.status !== "Rejected" && (
                              <button
                                type="button"
                                title="Reject Buyer"
                                onClick={() => handleRejectBuyer(buyer.id, buyer.name)}
                                className="p-1.5 rounded-xl bg-white border border-gray-200 text-gray-500 hover:text-red-700 hover:bg-red-50 hover:border-red-200 transition-all shadow-2xs cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {/* Suspend / Activate Icon */}
                            <button
                              type="button"
                              title={buyer.status === "Active" ? "Suspend Buyer Access" : "Activate Buyer Access"}
                              onClick={() => handleToggleStatus(buyer.id)}
                              className={`p-1.5 rounded-xl border transition-all shadow-2xs cursor-pointer ${
                                buyer.status === "Active"
                                  ? "bg-white text-gray-400 border-gray-200 hover:text-amber-700 hover:bg-amber-50"
                                  : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-600 hover:text-white"
                              }`}
                            >
                              <AlertCircle className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-3.5 bg-gray-50/80 border-t border-gray-100 text-[11px] text-gray-500 flex items-center justify-between px-6">
              <span>Click on any buyer row to open the complete profile card &amp; sourcing limits.</span>
              <span className="font-bold text-[#174B35]">
                {filteredBuyers.length} Buyers Registered
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 🚀 BUYER FULL VIEW CARD MODAL                            */}
      {/* ======================================================== */}
      {fullViewBuyer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-2xl max-w-2xl w-full p-6 sm:p-7 space-y-5 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E8F0E3] text-[#174B35] border border-[#729B59]/40">
                    {fullViewBuyer.buyerType}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      fullViewBuyer.status === "Active"
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : "bg-red-100 text-red-800 border border-red-200"
                    }`}
                  >
                    &bull; {fullViewBuyer.status}
                  </span>
                  <span className="text-[11px] font-mono text-gray-400">
                    {fullViewBuyer.id}
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                  {fullViewBuyer.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setFullViewBuyer(null)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Buyer Commercial Profile Banner */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#174B35] to-[#0E2F21] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
              <div className="space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-emerald-200 font-bold flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Wholesale Procurement Buyer</span>
                </div>
                <h4 className="text-base sm:text-lg font-black">{fullViewBuyer.businessName || fullViewBuyer.contactName}</h4>
                <div className="text-xs text-emerald-100/90 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-emerald-300" />
                  <span>{fullViewBuyer.phone}</span>
                  <span>&bull;</span>
                  <MapPin className="w-3 h-3 text-emerald-300" />
                  <span>{fullViewBuyer.district || fullViewBuyer.operatingDistrict}</span>
                </div>
              </div>

              <div className="sm:text-right shrink-0 bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/15">
                <div className="text-[10px] uppercase font-bold text-emerald-200 flex items-center gap-1 justify-end">
                  <CreditCard className="w-3 h-3" />
                  <span>Farmer Reveal Quota</span>
                </div>
                <div className="text-lg font-black text-white">{fullViewBuyer.sellersViewable}</div>
                <div className="text-[10px] text-emerald-200">Verified Mandi Access</div>
              </div>
            </div>

            {/* Procurement Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Operating Regions</span>
                <span className="font-bold text-gray-800 block">
                  {fullViewBuyer.operatingDistrict || fullViewBuyer.district || "Tamil Nadu"}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Target Commodities</span>
                <span className="font-bold text-[#174B35] block">
                  {fullViewBuyer.interestCommodities || "General Agricultural Produce"}
                </span>
              </div>
            </div>

            {/* Payment & Membership Details */}
            {(() => {
              const pObj = fullViewBuyer.payment || {};
              const isPaid = Boolean(fullViewBuyer.buyerPaid || fullViewBuyer.isPaid || pObj.status === "SUCCESS");
              const rawAmt = pObj.amount ?? fullViewBuyer.amount ?? "";
              const amtDisplay = rawAmt ? `₹${rawAmt}` : isPaid ? "Paid" : "Pending";
              const rawDate = pObj.paidAt || fullViewBuyer.paidAt || "";
              let dateDisplay = "—";
              if (rawDate) {
                const parsed = new Date(rawDate);
                dateDisplay = Number.isNaN(parsed.getTime())
                  ? String(rawDate)
                  : parsed.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
              }
              return (
                <div className="p-4 rounded-2xl bg-gray-50/90 border border-gray-200/80 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-[#174B35] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-[#174B35]" />
                      <span>Payment &amp; Membership Details</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        isPaid
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          : "bg-amber-100 text-amber-800 border border-amber-200"
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>{isPaid ? "Payment Verified" : "Payment Pending"}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Plan</span>
                      <span className="font-bold text-gray-900 block mt-0.5 truncate">
                        {pObj.planName || fullViewBuyer.subscriptionStatus || "Verified Buyer Plan"}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Amount Paid</span>
                      <span className="font-black text-[#174B35] block mt-0.5">{amtDisplay}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Payment Method</span>
                      <span className="font-bold text-gray-900 block mt-0.5">
                        {pObj.paymentMethod || fullViewBuyer.paymentMethod || (isPaid ? "Razorpay" : "—")}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Transaction ID</span>
                      <span className="font-mono font-bold text-gray-800 block mt-0.5 truncate">
                        {pObj.transactionId || fullViewBuyer.transactionId || "—"}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Invoice No</span>
                      <span className="font-mono font-bold text-gray-800 block mt-0.5 truncate">
                        {pObj.invoiceNumber || fullViewBuyer.invoiceNumber || "—"}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-gray-200/80">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Payment Date</span>
                      <span className="font-bold text-gray-800 block mt-0.5">{dateDisplay}</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Custom "Other" Classification Request Section */}
            {(fullViewBuyer.categoryRequest || fullViewBuyer.otherCategoryRequest || String(fullViewBuyer.buyerType || "").toLowerCase() === "other") && (
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-amber-900 uppercase tracking-wider text-[11px]">
                    Custom &quot;Other&quot; Buyer Classification Request
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white border border-amber-300 text-amber-800">
                    {fullViewBuyer.categoryRequest?.status || "PENDING"}
                  </span>
                </div>
                <div className="text-gray-800">
                  <strong>Proposed Name:</strong>{" "}
                  {fullViewBuyer.categoryRequest?.requestedName ||
                    fullViewBuyer.otherCategoryRequest?.requestedName ||
                    "—"}
                </div>
                {(fullViewBuyer.categoryRequest?.description || fullViewBuyer.otherCategoryRequest?.description) && (
                  <div className="text-gray-700">
                    <strong>Description:</strong>{" "}
                    {fullViewBuyer.categoryRequest?.description || fullViewBuyer.otherCategoryRequest?.description}
                  </div>
                )}
                {(!fullViewBuyer.categoryRequest?.status || fullViewBuyer.categoryRequest.status === "PENDING") && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleResolveBuyerOther(fullViewBuyer, "CREATE_NEW")}
                      className="px-3 py-1.5 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold cursor-pointer"
                    >
                      Approve &amp; Create New Category
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveBuyerOther(fullViewBuyer, "REJECT")}
                      className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold cursor-pointer"
                    >
                      Decline Request
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Administrative Action Bar inside the Full Card */}
            <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-2 text-xs">
              {fullViewBuyer.status !== "Approved" && fullViewBuyer.status !== "Active" && (
                <button
                  type="button"
                  onClick={() => handleApproveBuyer(fullViewBuyer.id, fullViewBuyer.name)}
                  className="px-4 py-2 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white font-bold cursor-pointer"
                >
                  Approve for Payment
                </button>
              )}
              {fullViewBuyer.status !== "Rejected" && (
                <button
                  type="button"
                  onClick={() => handleRejectBuyer(fullViewBuyer.id, fullViewBuyer.name)}
                  className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold cursor-pointer"
                >
                  Reject
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  handleToggleStatus(fullViewBuyer.id);
                  setFullViewBuyer((p) => ({
                    ...p,
                    status: p.status === "Active" ? "Suspended" : "Active",
                  }));
                }}
                className={`px-4 py-2 rounded-xl font-bold border transition-colors cursor-pointer ${
                  fullViewBuyer.status === "Active"
                    ? "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                    : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                }`}
              >
                {fullViewBuyer.status === "Active" ? "Suspend Account" : "Activate Account"}
              </button>

              <button
                type="button"
                onClick={() => setFullViewBuyer(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
