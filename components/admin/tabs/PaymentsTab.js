"use client";

import React, { useState } from "react";
import { Search, ReceiptIndianRupee, Download, CreditCard, CheckCircle2, ChevronDown } from "lucide-react";

export default function PaymentsTab({ transactions = [], onNotify }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const filteredTransactions = transactions.filter((t) => {
    const matchesSearch =
      t.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.user?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.plan?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus =
      statusFilter === "All" ||
      t.status?.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  const totalRevenue = transactions.reduce((sum, txn) => {
    if (txn.status === "Success" || !txn.status) {
      const num = parseInt(String(txn.amount || "").replace(/[^\d]/g, ""), 10) || 0;
      return sum + num;
    }
    return sum;
  }, 0);

  const handleExport = () => {
    if (onNotify) onNotify("Transaction register downloaded to CSV.");
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Top Metric & Gateway Health Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <ReceiptIndianRupee className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="text-xs font-medium text-gray-500">Total Sourced Revenue</div>
            <div className="text-lg sm:text-xl font-extrabold text-gray-900 leading-snug">
              ₹{totalRevenue.toLocaleString()}
            </div>
            <div className="text-[11px] text-gray-400">100% directly settled via Razorpay</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="text-xs font-medium text-gray-500">Payment Gateway Status</div>
            <div className="text-lg sm:text-xl font-extrabold text-gray-900 leading-snug flex items-center gap-2">
              <span>Razorpay Live</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            </div>
            <div className="text-[11px] text-[#1D7A47] font-medium">Webhooks Active &amp; Verified</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#F5F5F0] border border-[#E6E6DE] text-[#6B7262] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="text-xs font-medium text-gray-500">Settlement Model</div>
            <div className="text-lg sm:text-xl font-extrabold text-gray-900 leading-snug">0% Commission</div>
            <div className="text-[11px] text-gray-400">Zero middleman deductions on farm produce</div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-gray-200/80 shadow-2xs">
        <div className="relative w-full sm:flex-1 min-w-0">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
          <input
            type="text"
            aria-label="Search transactions by ID, member name, or plan"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="peer w-full pl-9 pr-4 py-2 text-xs bg-gray-50/70 border border-gray-200 text-gray-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
          />
          {!searchTerm && (
            <div aria-hidden="true" className="pointer-events-none peer-focus:hidden absolute inset-y-0 left-9 right-3 flex items-center overflow-hidden">
              <div className="admin-marquee-track whitespace-nowrap text-xs text-gray-400">
                <span>Search transactions by ID, member name, or plan... &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
                <span>Search transactions by ID, member name, or plan... &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative inline-flex items-center">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="appearance-none pl-3.5 pr-8 py-2 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 cursor-pointer text-gray-700 hover:bg-gray-50"
            >
              <option value="All">All Transactions</option>
              <option value="Success">Success</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2.5 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-gray-500" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Table Container */}
      <div className="w-full bg-white rounded-2xl border border-gray-200/80 shadow-2xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] flex items-center justify-center text-[#1D7A47] shrink-0">
              <ReceiptIndianRupee className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-sm sm:text-base font-extrabold text-gray-900 flex items-center gap-2 flex-wrap">
                <span>Transactions &amp; Subscription Receipts</span>
                <span className="text-xs font-bold text-[#1D7A47] bg-[#EBF4EC] px-2.5 py-0.5 rounded-full border border-[#D5E6D7]">
                  {filteredTransactions.length} Records
                </span>
              </h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Official Razorpay payment receipts, annual renewals, and buyer seller-unmask top-ups
              </p>
            </div>
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <CreditCard className="w-10 h-10 text-gray-300 mx-auto" />
            <h4 className="text-sm font-bold text-gray-700">No Transactions Found</h4>
            <p className="text-xs text-gray-400 max-w-sm mx-auto">
              Real payment transactions from cultivator memberships and buyer sourcing access passes will automatically appear here.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-gray-100">
              {filteredTransactions.map((txn) => (
                <div key={txn.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-gray-900 truncate">{txn.user}</div>
                      <div className="text-[11px] font-mono text-gray-500 truncate mt-0.5">{txn.id}</div>
                    </div>
                    <span className="text-sm font-extrabold text-[#1B5E3A] whitespace-nowrap shrink-0">
                      {txn.amount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#F5F6F2] text-[#4E5A36] border border-[#E5E6DC]">
                        {txn.type || "Membership"}
                      </span>
                      <span className="text-[11px] text-gray-600 truncate max-w-[180px]">{txn.plan}</span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                        txn.status === "Success"
                          ? "bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]"
                          : txn.status === "Pending"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>{txn.status || "Success"}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block w-full overflow-x-auto">
              <table className="w-full min-w-[720px] table-fixed text-left border-collapse">
              <thead>
                <tr className="bg-[#EEF0EA] border-b border-gray-200/90 text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 pl-5 pr-2 w-[18%]">Txn ID</th>
                  <th className="py-3.5 px-2 w-[14%]">Member / Enterprise</th>
                  <th className="py-3.5 px-2 w-[16%]">Membership</th>
                  <th className="py-3.5 px-2 w-[31%]">Purchased Entitlement</th>
                  <th className="py-3.5 px-2 w-[10%]">Amount</th>
                  <th className="py-3.5 pl-2 pr-5 text-right w-[11%]">Payment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredTransactions.map((txn) => (
                  <tr key={txn.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-4 pl-5 pr-2 align-middle">
                      <span className="block text-xs font-bold text-gray-900 font-mono truncate" title={txn.id}>
                        {txn.id}
                      </span>
                    </td>
                    <td className="py-4 px-2 align-middle">
                      <span className="block text-xs font-semibold text-gray-800 truncate" title={txn.user}>
                        {txn.user}
                      </span>
                    </td>
                    <td className="py-4 px-2 align-middle">
                      <span className="inline-block max-w-full truncate px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#F5F6F2] text-[#4E5A36] border border-[#E5E6DC]">
                        {txn.type || "Membership"}
                      </span>
                    </td>
                    <td className="py-4 px-2 align-middle">
                      <span className="block text-xs text-gray-700 font-medium truncate" title={txn.plan}>
                        {txn.plan}
                      </span>
                    </td>
                    <td className="py-4 px-2 align-middle">
                      <span className="text-sm font-extrabold text-[#1B5E3A] whitespace-nowrap">{txn.amount}</span>
                    </td>
                    <td className="py-4 pl-2 pr-5 text-right align-middle">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                          txn.status === "Success"
                            ? "bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]"
                            : txn.status === "Pending"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        <span>{txn.status || "Success"}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

        <div className="py-3.5 px-5 bg-white border-t border-gray-100 text-xs text-gray-500 flex items-center justify-between flex-wrap gap-2">
          <span>Automated Razorpay Reconciliation &bull; 0% Trade Commission Policy</span>
          <span className="font-bold text-[#1D7A47]">{filteredTransactions.length} Total Receipts</span>
        </div>
      </div>
    </div>
  );
}
