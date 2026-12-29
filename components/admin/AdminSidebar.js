"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  LayoutDashboard,
  Store,
  Users,
  PackageCheck,
  Layers,
  CreditCard,
  ReceiptIndianRupee,
  Image as ImageIcon,
  ShieldCheck,
  Settings,
  MessageSquare,
  LogOut,
  ExternalLink,
  X,
  ChevronRight,
} from "lucide-react";

export const ADMIN_NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "sellers", label: "Sellers", icon: Store },
  { id: "buyers", label: "Buyers", icon: Users },
  { id: "products", label: "Products", icon: PackageCheck },
  { id: "categories", label: "Categories and attributes", icon: Layers },
  { id: "subscriptions", label: "Subscriptions and pricing", icon: CreditCard },
  { id: "payments", label: "Payments", icon: ReceiptIndianRupee },
  { id: "enquiries", label: "Chat Logs / Enquiries", icon: MessageSquare },
  { id: "heroBanners", label: "Hero Banners", icon: ImageIcon },
  { id: "audit", label: "Audit log", icon: ShieldCheck },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function AdminSidebar({
  activeTab = "dashboard",
  setActiveTab,
  isMobileOpen = false,
  setIsMobileOpen,
}) {
  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    if (setIsMobileOpen) setIsMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white text-gray-800 border-r border-gray-200 select-none">
      {/* Brand Header */}
      <div className="bg-white px-4 py-3.5 border-b border-gray-100 flex items-center justify-between shrink-0">
        <Link href="/admin" className="flex items-center justify-between w-full group cursor-pointer">
          <Image
            src="/images/ulavan-mart-animated.gif"
            alt="Ulavan Mart"
            width={719}
            height={234}
            unoptimized
            priority
            className="w-[140px] h-auto object-contain transition-transform group-hover:scale-[1.02]"
          />
          <span className="text-[10px] font-extrabold tracking-widest text-[#5A6B4C] uppercase px-2.5 py-0.5 rounded-full bg-[#F3F5EE] border border-[#E2E6DA] shrink-0 ml-2">
            ADMIN
          </span>
        </Link>

        {setIsMobileOpen && (
          <button
            type="button"
            onClick={() => setIsMobileOpen(false)}
            className="lg:hidden ml-2 p-1.5 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Nav Menu */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto min-h-0">
        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-3 mb-2">
          Management Controls
        </div>

        {ADMIN_NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs sm:text-[13px] transition-all cursor-pointer text-left ${
                isActive
                  ? "bg-[#B2F73E] text-[#142D1B] font-bold shadow-xs"
                  : "text-gray-600 font-medium hover:bg-gray-100 hover:text-gray-900"
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[#142D1B]" : "text-gray-400"}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {isActive && <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#142D1B]" />}
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer with Quick Actions */}
      <div className="p-3 border-t border-gray-100 bg-white shrink-0 space-y-2">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-3 py-2 rounded-xl border border-gray-200 bg-gray-50/70 hover:bg-gray-100/80 text-xs transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="text-gray-700 font-semibold truncate">Ulavan Portal Live / View Site</span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 text-gray-400 shrink-0" />
        </Link>

        <div className="px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50/70 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#1B6B40] text-white flex items-center justify-center font-bold text-xs shrink-0">
              AD
            </div>
            <div className="text-left min-w-0">
              <div className="text-xs font-bold text-gray-900 truncate">Administrator</div>
              <div className="text-[10px] text-gray-500 truncate">Super Admin</div>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await fetch("/api/v1/admin/logout", {
                method: "POST",
                credentials: "same-origin",
              }).catch(() => null);
              window.location.href = "/admin/login";
            }}
            title="Log out of admin"
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200/70 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 shadow-md">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileOpen(false)}
          />
          <div className="relative w-72 max-w-xs h-full z-10 animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
