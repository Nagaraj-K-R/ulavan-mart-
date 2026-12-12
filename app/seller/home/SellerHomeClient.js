"use client";

import React from "react";
import Link from "next/link";
import { LayoutDashboard, Package, Plus, Mail, Sparkles, ArrowRight } from "lucide-react";
import { useSessionUser } from "@/services/sessionAuth";
import { getDynamicSellerProfile } from "@/services/sellerApi";

export default function SellerHomeClient() {
  const sessionUser = useSessionUser();
  const profile = getDynamicSellerProfile(sessionUser);
  const sellerName = profile.businessName || "Seller";

  const quickCards = [
    {
      title: "Seller Dashboard",
      desc: "Track enquiries, category unlock status, and listing performance.",
      href: "/seller/dashboard",
      icon: LayoutDashboard,
      cardBg: "bg-gradient-to-br from-emerald-50/90 via-white to-white border-emerald-200/80 hover:border-emerald-400",
      accent: "bg-emerald-100 text-emerald-800",
      ctaColor: "text-emerald-700",
    },
    {
      title: "My Products",
      desc: "Manage your active farm listings, MOQ, pricing, and availability.",
      href: "/seller/products",
      icon: Package,
      cardBg: "bg-gradient-to-br from-lime-50/90 via-white to-white border-[#CBE6A8] hover:border-[#68B82B]",
      accent: "bg-[#E6F4DE] text-[#11472C]",
      ctaColor: "text-[#1B5E3A]",
    },
    {
      title: "Add New Product",
      desc: "Publish fresh produce or value-added agricultural goods to buyers.",
      href: "/seller/products/add",
      icon: Plus,
      cardBg: "bg-gradient-to-br from-[#F4FCEB] via-white to-white border-[#B7DB9E] hover:border-[#55A62B]",
      accent: "bg-[#D4F54A] text-[#0B311E]",
      ctaColor: "text-[#11472C]",
    },
    {
      title: "Buyer Enquiries",
      desc: "Respond directly to verified bulk buyers and grow your orders.",
      href: "/seller/enquiries",
      icon: Mail,
      cardBg: "bg-gradient-to-br from-teal-50/90 via-white to-white border-teal-200/80 hover:border-teal-400",
      accent: "bg-teal-100 text-teal-800",
      ctaColor: "text-teal-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Seller Landing Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0E3B24] via-[#14452F] to-[#1B5E3A] text-white p-6 sm:p-10 shadow-[0_14px_34px_rgba(17,71,44,0.16)] border border-[#2A6D47]">
        <div className="max-w-2xl space-y-4 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4F54A]/20 border border-[#D4F54A]/40 text-[#D4F54A] text-xs font-extrabold tracking-wide uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ulavan Santhai Seller Hub</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight">
            Welcome back, {sellerName}
          </h1>

          <p className="text-sm sm:text-base text-white/85 leading-relaxed">
            Your dedicated seller home. Showcase farm-fresh produce, connect directly with verified bulk buyers, and manage your catalogue from one place.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/seller/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D4F54A] hover:bg-[#c5ea32] text-[#0B311E] text-sm font-extrabold transition-colors shadow-sm"
            >
              <span>Go to Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/seller/products/add"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-sm font-bold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Workspace Cards */}
      <section>
        <h2 className="text-lg font-extrabold text-[#0B311E] mb-3">
          Quick Workspace Access
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className={`group rounded-2xl border p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] hover:shadow-[0_12px_28px_rgba(17,71,44,0.1)] hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-4 ${card.cardBg}`}
              >
                <div className="space-y-3">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-2xs ${card.accent}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-[#0B311E] group-hover:text-[#1B5E3A] transition-colors">
                      {card.title}
                    </h3>
                    <p className="text-xs text-[#586B5E] mt-1 leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                </div>
                <div className={`inline-flex items-center gap-1 text-xs font-extrabold ${card.ctaColor}`}>
                  <span>Open</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
