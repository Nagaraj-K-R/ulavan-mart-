"use client";

import React from "react";
import { Menu, Bell } from "lucide-react";

export default function AdminHeader({
  activeTitle = "Dashboard",
  onMenuToggle,
  pendingCount = 4,
}) {
  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-20 px-4 sm:px-6 py-3 shadow-2xs">
      <div className="flex items-center justify-between gap-4 max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onMenuToggle}
            className="lg:hidden p-2 rounded-xl text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label="Open sidebar menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-extrabold text-gray-900 tracking-tight flex items-center flex-wrap gap-1.5 sm:gap-2">
              <span className="truncate">{activeTitle}</span>
              {pendingCount > 0 && activeTitle === "Dashboard" && (
                <span className="text-[10px] sm:text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-full animate-pulse whitespace-nowrap">
                  {pendingCount} Pending Reviews
                </span>
              )}
            </h1>
            <p className="text-xs text-gray-500 hidden sm:block">
              Ulavan Santhai Direct Agricultural Trade &bull; Central Control
            </p>
          </div>
        </div>

        {/* Right Header Badges */}
        <div className="flex items-center gap-2.5 sm:gap-4">
          {/* Quick Notification alert */}
          <div className="relative">
            <button
              type="button"
              className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-colors cursor-pointer border border-gray-200 shadow-2xs"
              title="Verification Alerts"
            >
              <Bell className="w-4 h-4" />
            </button>
            {pendingCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#F97316] text-white font-bold text-[10px] flex items-center justify-center shadow-xs">
                {pendingCount}
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
