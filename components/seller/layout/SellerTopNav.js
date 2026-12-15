"use client";

import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearAuthCookies, syncAuthCookies } from "@/services/sessionAuth";
import {
  Home,
  LayoutDashboard,
  Package,
  Mail,
  Bell,
  LockOpen,
  CreditCard,
  User,
  Settings,
  LogOut,
  ShoppingBag,
  ChevronDown,
  Plus,
} from "lucide-react";
import { fetchCurrentUserProfile } from "@/services/paymentApi";

export default function SellerTopNav({
  sellerName = "Seller",
  sellerType = "Farmer",
  avatarInitials = "S",
  enquiryCount = 0,
  notificationCount = 0,
}) {
  const pathname = usePathname() || "/seller/dashboard";
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      sessionStorage.clear();
      localStorage.removeItem("ulavan_auth_token");
      localStorage.removeItem("ulavan_registered_user");
      localStorage.removeItem("token");
      clearAuthCookies();
    }
    setProfileOpen(false);
    router.push("/login");
  };

  const handleSwitchToBuyer = async () => {
    let isBuyerReady = false;
    try {
      const res = await fetchCurrentUserProfile();
      if (res?.success && res.user) {
        isBuyerReady = Boolean(res.user.buyerPaid);
      }
    } catch {
      // fallback to session storage
    }
    if (!isBuyerReady && typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem("ulavan_user");
        const u = raw ? JSON.parse(raw) : null;
        isBuyerReady = Boolean(u?.buyerPaid);
      } catch {
        // ignore
      }
    }
    if (isBuyerReady) {
      syncAuthCookies({ role: "buyer" });
    }
    setProfileOpen(false);
    router.push(isBuyerReady ? "/buyer" : "/onboarding?role=buyer&step=1");
  };

  const mainNav = [
    { name: "Home", href: "/seller/home", icon: Home },
    { name: "Dashboard", href: "/seller/dashboard", icon: LayoutDashboard },
    { name: "My Products", href: "/seller/products", icon: Package },
    { name: "Buyer Enquiries", href: "/seller/enquiries", icon: Mail, badge: enquiryCount },
  ];

  const profileMenuItems = [
    { name: "Subscription", href: "/seller/subscription", icon: LockOpen },
    { name: "Billing", href: "/seller/billing", icon: CreditCard },
    { name: "Profile", href: "/seller/profile", icon: User },
    { name: "Settings", href: "/seller/settings", icon: Settings },
  ];

  const isNavActive = (href) =>
    pathname === href || (href !== "/seller/home" && pathname.startsWith(`${href}/`));

  const isProfileMenuActive = profileMenuItems.some((item) => isNavActive(item.href));

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2EBE0] shadow-[0_2px_12px_rgba(17,71,44,0.05)]">
        <div className="max-w-[1600px] mx-auto px-2.5 sm:px-6 lg:px-8 h-14 sm:h-15 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Brand Logo + SELLER badge + Primary Nav Links */}
          <div className="flex items-center gap-2 lg:gap-5 min-w-0">
            <Link href="/seller/home" className="flex items-center gap-1.5 sm:gap-2 shrink-0 group cursor-pointer">
              <Image
                src="/images/ulavan-mart-animated.gif"
                alt="Ulavan Mart"
                width={719}
                height={234}
                unoptimized
                priority
                className="w-[88px] sm:w-[126px] h-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              />
              <span className="hidden xs:inline-flex text-[8.5px] sm:text-[10px] font-extrabold tracking-widest text-[#11472C] uppercase px-1.5 sm:px-2 py-0.5 rounded-full bg-[#D4F54A] border border-[#11472C]/15 shrink-0">
                SELLER
              </span>
            </Link>

            <span className="hidden md:block h-6 w-px bg-[#DDE7CE] shrink-0" aria-hidden="true" />

            <nav
              className="hidden md:flex items-center gap-1 bg-[#F4FAF0] border border-[#D6E8CA] rounded-full p-1"
              aria-label="Seller Navigation"
            >
              {mainNav.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    style={{ color: active ? "#ffffff" : "#3C5840" }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-bold transition-all whitespace-nowrap ${
                      active
                        ? "bg-[#11472C] !text-white shadow-xs"
                        : "!text-[#3C5840] hover:!text-[#11472C] hover:bg-white/80"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.name}</span>
                    {item.badge > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                          active ? "bg-[#D4F54A] text-[#0B311E]" : "bg-[#11472C] text-white"
                        }`}
                      >
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Enquiries Icon (mobile), Notification Icon, Profile Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Buyer Enquiries Icon (mobile/tablet only; shown in pill nav on md+) */}
            <Link
              href="/seller/enquiries"
              title="Buyer Enquiries"
              aria-label="Buyer Enquiries"
              className={`md:hidden relative w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all shrink-0 ${
                isNavActive("/seller/enquiries")
                  ? "bg-[#11472C] text-white ring-2 ring-[#68B82B]/40"
                  : "bg-[#D4F54A] text-[#11472C] hover:brightness-95"
              }`}
            >
              <Mail className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              {enquiryCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] sm:min-w-[18px] h-4 sm:h-[18px] px-1 rounded-full bg-[#11472C] text-white text-[9px] sm:text-[10px] font-extrabold flex items-center justify-center border-2 border-white">
                  {enquiryCount > 99 ? "99+" : enquiryCount}
                </span>
              )}
            </Link>

            {/* Notifications Icon */}
            <Link
              href="/seller/notifications"
              title="Notifications"
              aria-label="Notifications"
              className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all shrink-0 ${
                isNavActive("/seller/notifications")
                  ? "bg-[#11472C] text-white ring-2 ring-[#68B82B]/40"
                  : "bg-[#D4F54A] text-[#11472C] hover:brightness-95"
              }`}
            >
              <Bell className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              {notificationCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] sm:min-w-[18px] h-4 sm:h-[18px] px-1 rounded-full bg-[#CC0C39] text-white text-[9px] sm:text-[10px] font-extrabold flex items-center justify-center border-2 border-white">
                  {notificationCount > 99 ? "99+" : notificationCount}
                </span>
              )}
            </Link>

            {/* Profile Dropdown (Subscription, Billing, Profile, Settings) */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-expanded={profileOpen}
                aria-label="Account menu"
                className={`inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full border transition-all cursor-pointer ${
                  profileOpen || isProfileMenuActive
                    ? "bg-[#E6F4DE] border-[#68B82B] text-[#11472C]"
                    : "bg-[#F4FAF0] border-[#D6E8CA] text-[#11472C] hover:bg-[#E6F4DE]"
                }`}
              >
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#11472C] to-[#55A62B] text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                  {avatarInitials}
                </span>
                <span className="hidden lg:inline text-xs font-bold max-w-[110px] truncate">
                  {sellerName}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#3C5840] transition-transform duration-150 ${
                    profileOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-[#D6E8CA] shadow-[0_14px_34px_rgba(17,71,44,0.16)] p-2 z-50">
                  <div className="px-3 py-2.5 border-b border-[#EEF5EA] mb-1">
                    <div className="text-sm font-extrabold text-[#0B311E] truncate">
                      {sellerName}
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    {profileMenuItems.map((item) => {
                      const Icon = item.icon;
                      const active = isNavActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setProfileOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors ${
                            active
                              ? "bg-[#E6F4DE] text-[#11472C] font-bold"
                              : "text-[#152B1E] hover:bg-[#F4FAF0]"
                          }`}
                        >
                          <Icon className="w-4 h-4 text-[#1B5E3A] shrink-0" />
                          <span>{item.name}</span>
                        </Link>
                      );
                    })}
                  </div>

                  <div className="my-1.5 border-t border-[#EEF5EA]" />

                  <button
                    type="button"
                    onClick={handleSwitchToBuyer}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-bold text-[#11472C] hover:bg-[#F4FAF0] transition-colors cursor-pointer text-left"
                  >
                    <ShoppingBag className="w-4 h-4 text-[#68B82B] shrink-0" />
                    <span>Switch to Buyer Portal</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-bold text-[#CC0C39] hover:bg-[#FFF5F5] transition-colors cursor-pointer text-left"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation with Center Prominent Add Product FAB */}
      <nav
        aria-label="Mobile Seller Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#D5E8C8] shadow-[0_-6px_24px_rgba(17,71,44,0.08)] flex items-center justify-around px-1.5 py-1.5"
      >
        {[
          { name: "Home", href: "/seller/home", icon: Home },
          { name: "Dashboard", href: "/seller/dashboard", icon: LayoutDashboard },
        ].map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center gap-0.5 text-[10.5px] font-bold px-2 py-1 rounded-xl transition-colors ${
                active ? "text-[#11472C]" : "text-[#586B5E]"
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? "stroke-[2.4]" : "stroke-[1.9]"}`} />
              <span>{item.name}</span>
            </Link>
          );
        })}

        <Link
          href="/seller/products/add"
          aria-label="Add Product"
          className="flex flex-col items-center -mt-4"
        >
          <span className="w-11 h-11 rounded-full bg-gradient-to-br from-[#11472C] to-[#2D7A3A] text-[#D4F54A] border-4 border-white shadow-[0_6px_18px_rgba(17,71,44,0.3)] flex items-center justify-center">
            <Plus className="w-5 h-5 stroke-[2.8]" />
          </span>
          <span className="text-[10px] font-extrabold text-[#11472C] mt-0.5">Add</span>
        </Link>

        {[
          { name: "Products", href: "/seller/products", icon: Package },
          { name: "Enquiries", href: "/seller/enquiries", icon: Mail, badge: enquiryCount },
        ].map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center gap-0.5 text-[10.5px] font-bold px-2 py-1 rounded-xl transition-colors ${
                active ? "text-[#11472C]" : "text-[#586B5E]"
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? "stroke-[2.4]" : "stroke-[1.9]"}`} />
              <span>{item.name}</span>
              {item.badge > 0 && (
                <span className="absolute -top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#68B82B] text-white text-[9px] font-extrabold flex items-center justify-center">
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
