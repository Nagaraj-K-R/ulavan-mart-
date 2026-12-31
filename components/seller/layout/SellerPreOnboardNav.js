"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, ArrowRight, ShoppingBag } from "lucide-react";
import {
  logoutSession,
  getSessionUserSnapshot,
} from "@/services/sessionAuth";
import {
  fetchBuyerRegistrationFlag,
  isBuyerRegistered,
  navigateToBuyerPortal,
} from "@/utils/portalSwitch";

export default function SellerPreOnboardNav({
  verification = { isOnboarded: false, isPaymentRequested: false },
}) {
  const router = useRouter();
  const [hasBuyerAccount, setHasBuyerAccount] = useState(() =>
    isBuyerRegistered(getSessionUserSnapshot())
  );

  useEffect(() => {
    let active = true;
    fetchBuyerRegistrationFlag().then((flag) => {
      if (active) setHasBuyerAccount(flag);
    });
    return () => {
      active = false;
    };
  }, []);

  const onboardingHref = verification?.isPaymentRequested
    ? "/onboarding?role=seller&step=5"
    : verification?.isOnboarded
      ? "/onboarding?role=seller&step=4"
      : "/onboarding?role=seller&step=1";

  const ctaLabel = verification?.isPaymentRequested
    ? "Pay Plan"
    : verification?.isOnboarded
      ? "Check Status"
      : "Get Started";

  const handleLogout = async () => {
    await logoutSession();
    router.push("/login");
  };

  const handleBecomeBuyer = async () => {
    await navigateToBuyerPortal(router);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2EBE0] shadow-[0_2px_12px_rgba(17,71,44,0.06)]">
      <div className="max-w-[1600px] mx-auto px-2.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4">
        {/* Left: Ulavan Mart Logo + Seller Badge */}
        <div className="flex items-center gap-2 lg:gap-4 min-w-0">
          <Link
            href="/seller/home#top"
            className="flex items-center gap-1.5 sm:gap-2 shrink-0 group cursor-pointer"
          >
            <Image
              src="/images/ulavan-mart-animated.gif"
              alt="Ulavan Mart"
              width={719}
              height={234}
              unoptimized
              priority
              className="w-[82px] sm:w-[122px] h-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
            />
            <span className="hidden sm:inline-flex text-[10px] font-extrabold tracking-widest text-[#11472C] uppercase px-2 py-0.5 rounded-full bg-[#D4F54A] border border-[#11472C]/15 shrink-0">
              SELLER
            </span>
          </Link>

          {/* Desktop anchor links for pre-onboarding showcase */}
          <nav
            className="hidden lg:flex items-center gap-1 bg-[#F4FAF0] border border-[#D6E8CA] rounded-full p-1"
            aria-label="Seller Overview Navigation"
          >
            {[
              { label: "How it works", href: "#how-it-works" },
              { label: "Why Sell", href: "#seller-benefits" },
              { label: "Tools", href: "#seller-tools" },
              { label: "FAQs", href: "#seller-faq" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3.5 py-1.5 rounded-full text-[12.5px] font-bold text-[#2F4F39] hover:text-[#11472C] hover:bg-white/90 transition-colors whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        {/* Right: Become a Buyer + Get Started (Onboarding) + Logout */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleBecomeBuyer}
            className="inline-flex items-center justify-center gap-1 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-full bg-[#D4F54A] hover:bg-[#c8eb3c] border border-[#b8dc2f] text-[#11472C] text-[10.5px] sm:text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#11472C] shrink-0" />
            <span>{hasBuyerAccount ? "Buyer Marketplace" : "Become a Buyer"}</span>
          </button>

          <Link
            href={onboardingHref}
            className="inline-flex items-center justify-center gap-1 h-8 sm:h-9 px-2.5 sm:px-4 rounded-full bg-gradient-to-r from-[#3C931B] via-[#2D7A3A] to-[#174B35] hover:brightness-110 !text-white text-[10.5px] sm:text-xs font-extrabold whitespace-nowrap shadow-[0_3px_10px_rgba(23,75,53,0.22)] transition-all"
          >
            <span>{ctaLabel}</span>
            <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-1 h-8 sm:h-9 px-2 sm:px-3 rounded-full bg-white hover:bg-[#FEF2F2] border border-[#D6E8CA] hover:border-[#FCA5A5] text-[#174B35] hover:text-[#B91C1C] text-[10.5px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
            title="Logout"
          >
            <LogOut className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Mobile Tagline Strip matching Buyer Pre-Onboard header */}
      <div className="sm:hidden bg-[#E9F6DE] border-t border-[#D6E8CA] px-3 py-1 text-center text-[11px] font-bold text-[#11472C]">
        India&apos;s Trusted Agricultural Marketplace
      </div>
    </header>
  );
}
