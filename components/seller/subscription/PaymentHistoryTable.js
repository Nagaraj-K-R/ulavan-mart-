"use client";

import React from "react";
import { Download, FileText, Calendar } from "lucide-react";
import StatusBadge from "../ui/StatusBadge";

export default function PaymentHistoryTable({
  history = [],
  onRetryPayment,
  onDownloadReceipt,
}) {
  return (
    <div
      id="payment-history"
      className="bg-white border border-[#D6E8CA] rounded-2xl shadow-[0_8px_24px_rgba(17,71,44,0.06)] overflow-hidden min-w-0"
    >
      <div className="p-4 sm:p-5 pb-3.5 border-b border-[#EEF5EA] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="w-1 h-5 rounded-full bg-[#68B82B] mt-0.5 shrink-0" />
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#0B3C26]">
              Payment History
            </h2>
            <p className="text-[11px] text-[#586B5E] mt-0.5">
              Your recent payments and transactions.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4FAF0] border border-[#D6E8CA] text-xs text-[#11472C] font-bold">
          <FileText className="w-3.5 h-3.5 text-[#586B5E]" />
          Invoices &amp; Receipts
        </span>
      </div>

      {history.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-[#54754B]">
          No payment records found yet.
        </div>
      ) : (
        <>
          {/* Mobile Cards View (< 640px) */}
          <div className="block sm:hidden divide-y divide-[#EDF3DF]">
            {history.map((item) => (
              <div key={`m-${item.id}`} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-[#0B3C26] text-sm">
                      {item.amount}
                    </div>
                    <div className="text-[11px] text-[#54754B]">
                      {item.date} · {item.paymentType}
                    </div>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={item.status} />
                  </div>
                </div>

                <div className="bg-[#F5F7EC] border border-[#DDE7CE] rounded-xl p-2.5 space-y-1 text-[11px]">
                  <div className="text-[#3C5840]">{item.subscriptionDetails}</div>
                  <div className="font-mono text-[#54754B] break-all">
                    TXN: {item.transactionId}
                  </div>
                </div>

                <div className="pt-0.5 flex justify-end">
                  {item.status === "Failed" ? (
                    <button
                      type="button"
                      onClick={() => onRetryPayment && onRetryPayment()}
                      className="text-xs font-bold text-[#2D8A3E] hover:underline cursor-pointer"
                    >
                      Retry payment
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onDownloadReceipt && onDownloadReceipt(item)}
                      className="text-xs font-bold text-[#2D8A3E] hover:underline cursor-pointer"
                    >
                      Download receipt
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop & Tablet Table (>= 640px) */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F2F7E6] border-b border-[#DDE7CE] text-[11px] font-bold text-[#4E6D45] uppercase tracking-wider">
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Amount</th>
                  <th className="px-4 py-3.5">Payment Type</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Transaction ID</th>
                  <th className="px-4 py-3.5">Subscription Details</th>
                  <th className="px-4 py-3.5 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF3DF]">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F4FAF0]/60 transition-colors">
                    <td className="px-4 py-3.5 whitespace-nowrap text-[#0B3C26] font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#586B5E]" />
                        {item.date}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-extrabold text-[#0B3C26]">
                      {item.amount}
                    </td>
                    <td className="px-4 py-3.5 text-[#3C5840]">
                      {item.paymentType}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#54754B]">
                      {item.transactionId}
                    </td>
                    <td className="px-4 py-3.5 text-[#3C5840]">
                      {item.subscriptionDetails}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      {item.status === "Failed" ? (
                        <button
                          type="button"
                          onClick={() => onRetryPayment && onRetryPayment()}
                          className="text-xs font-bold text-[#2D8A3E] hover:underline cursor-pointer"
                        >
                          Retry payment
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onDownloadReceipt && onDownloadReceipt(item)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#1B5E3A] hover:text-[#11472C] hover:underline cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
