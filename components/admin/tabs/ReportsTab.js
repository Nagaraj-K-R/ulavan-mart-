"use client";

import React from "react";
import { BarChart3, Download, TrendingUp, MapPin, Layers, Users, Calendar, Store, ReceiptIndianRupee } from "lucide-react";

export default function ReportsTab({ stats, onNotify }) {
  const handleExport = (reportType) => {
    if (onNotify) onNotify(`${reportType} exported to CSV.`);
  };

  const reportRows = [
    {
      id: "RPT-01",
      name: "Seller Onboarding & Verification Report",
      metric: stats?.totalSellers != null ? `${stats.totalSellers} Registered Sellers` : "Cultivators & FPOs",
      coverage: "38 Tamil Nadu Districts",
      format: "CSV",
      status: "Ready",
      icon: Store,
    },
    {
      id: "RPT-02",
      name: "Buyer Directory & Sourcing Quota Report",
      metric: stats?.totalBuyers != null ? `${stats.totalBuyers} Registered Buyers` : "Traders & Processors",
      coverage: "Verified Mandi Buyers",
      format: "CSV",
      status: "Ready",
      icon: Users,
    },
    {
      id: "RPT-03",
      name: "Agricultural Produce & Harvest Arrivals",
      metric: stats?.products != null ? `${stats.products} Listed Products` : "Active Produce Lots",
      coverage: "All Active Categories",
      format: "CSV",
      status: "Ready",
      icon: Layers,
    },
    {
      id: "RPT-04",
      name: "Annual Subscription & Razorpay Settlement",
      metric: stats?.payments ? `${stats.payments} Settled` : "₹365 Annual Model",
      coverage: "0% Commission Ledger",
      format: "CSV",
      status: "Ready",
      icon: ReceiptIndianRupee,
    },
  ];

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Top 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="text-xs font-medium text-gray-500">Active Trade Hubs</div>
            <div className="text-lg sm:text-xl font-extrabold text-gray-900 leading-snug">38 Districts</div>
            <div className="text-[11px] text-gray-400 truncate" title="Top production: Coimbatore, Thanjavur, Madurai, Erode">
              Top production: Coimbatore, Thanjavur, Madurai, Erode
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="text-xs font-medium text-gray-500">Direct Trade Commission</div>
            <div className="text-lg sm:text-xl font-extrabold text-[#1B5E3A] leading-snug">0% Brokerage</div>
            <div className="text-[11px] text-gray-400">100% of payment goes directly to registered cultivators</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E3EDFA] border border-[#CCDCF4] text-[#2F66B0] flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="text-xs font-medium text-gray-500">Subscription Model</div>
            <div className="text-lg sm:text-xl font-extrabold text-gray-900 leading-snug">₹365 / Year</div>
            <div className="text-[11px] text-gray-400">Nominal 1 rupee per day platform maintenance model</div>
          </div>
        </div>
      </div>

      {/* Analytics & Downloadable Reports Table Card */}
      <div className="w-full bg-white rounded-2xl border border-gray-200/80 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-extrabold text-gray-900 flex items-center gap-2 flex-wrap">
              <span>Marketplace Analytics &amp; Reports</span>
              <span className="text-xs font-bold text-[#1D7A47] bg-[#EBF4EC] px-2.5 py-0.5 rounded-full border border-[#D5E6D7]">
                {reportRows.length} Reports
              </span>
            </h3>
            <p className="text-xs text-gray-500">
              Tamil Nadu regional trade metrics, harvest arrival analytics &amp; direct agricultural throughput
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleExport("Complete Annual Agri Trade Report")}
            className="px-3.5 py-2 rounded-xl bg-[#2B8A56] hover:bg-[#237347] text-white text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download All Reports</span>
          </button>
        </div>

        <div className="w-full">
          <table className="w-full table-fixed text-left border-collapse">
            <thead>
              <tr className="bg-[#EEF0EA] border-b border-gray-200/90 text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 pl-5 pr-2 w-[36%]">Report Name</th>
                <th className="py-3.5 px-2 w-[20%]">Scope / Volume</th>
                <th className="py-3.5 px-2 w-[18%]">Coverage</th>
                <th className="py-3.5 px-2 w-[11%]">Status</th>
                <th className="py-3.5 pl-2 pr-5 text-right w-[15%]">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {reportRows.map((report) => {
                const Icon = report.icon;
                return (
                  <tr key={report.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-4 pl-5 pr-2 align-middle">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-xs sm:text-[13px] font-bold text-gray-900 truncate" title={report.name}>
                          {report.name}
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-2 align-middle">
                      <span className="text-xs font-semibold text-gray-700 truncate block">{report.metric}</span>
                    </td>

                    <td className="py-4 px-2 align-middle">
                      <span className="inline-block max-w-full truncate px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#F5F6F2] text-[#4E5A36] border border-[#E5E6DC]">
                        {report.coverage}
                      </span>
                    </td>

                    <td className="py-4 px-2 align-middle">
                      <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]">
                        {report.status}
                      </span>
                    </td>

                    <td className="py-4 pl-2 pr-5 text-right align-middle">
                      <button
                        type="button"
                        onClick={() => handleExport(report.name)}
                        className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-gray-500" />
                        <span>{report.format}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="py-3.5 px-5 bg-white border-t border-gray-100 text-xs text-gray-500 flex items-center justify-between flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-[#1D7A47]" />
            <span>Real-time marketplace metrics synchronized with central control</span>
          </span>
          <span className="font-bold text-[#1D7A47]">{reportRows.length} Exportable Reports</span>
        </div>
      </div>
    </div>
  );
}
