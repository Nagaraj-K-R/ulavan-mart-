"use client";

import React, { useState, useEffect, useCallback, useRef, Suspense } from "react";
import dynamic from "next/dynamic";
import { useSearchParams, useRouter } from "next/navigation";
import AdminSidebar, { ADMIN_NAV_ITEMS } from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminToast from "@/components/admin/AdminToast";
import {
  INITIAL_ADMIN_SELLERS,
  INITIAL_ADMIN_BUYERS,
  INITIAL_ADMIN_PRODUCTS,
  INITIAL_ADMIN_TRANSACTIONS,
  INITIAL_ADMIN_AUDIT_LOGS,
  calculateAdminStats,
} from "@/data/adminPortalData";
import { saveSellerCategories, saveBuyerCategories } from "@/services/categoryStorage";
import {
  getAdminBuyers,
  getAdminSellers,
  getAdminPayments,
  getAdminProducts,
  getAdminCategories,
  getAdminOverview,
  createAdminAuditLog,
} from "@/services/adminApi";
import { purgeSensitiveBrowserStorage } from "@/services/sessionAuth";

function mapDbProductToAdminUi(p) {
  const rawSt = String(p.status || "SUBMITTED").toUpperCase();
  const statusMap = {
    DRAFT: "Draft",
    SUBMITTED: "Submitted",
    UNDER_REVIEW: "Under Review",
    APPROVED: "Approved",
    PUBLISHED: "Published",
    PAUSED: "Paused",
    REJECTED: "Rejected",
    INACTIVE: "Paused",
  };
  const certs = Array.isArray(p.certifications) ? p.certifications : [];
  const certNames = certs.map((c) => c?.certificationName || c?.name).filter(Boolean);
  const moqQty = p.moq?.quantity;
  const moqUnit = p.moq?.unit || "kg";
  return {
    id: p.id,
    title: p.name || "Untitled Product",
    seller: p.sellerName || "Verified Seller",
    sellerId: p.sellerId,
    sellerEmail: p.sellerEmail || "",
    sellerMobile: p.sellerMobile || "",
    category: p.category || "Agricultural Products",
    subcategory: p.subcategory || "",
    productType: p.productType || "",
    variety: p.dynamicFields?.variety || p.productType || "Standard",
    grade: p.dynamicFields?.qualityGrade || "Standard",
    price:
      p.specifications?.price ||
      p.moq?.price ||
      (p.moq?.priceAmount ? `₹${p.moq.priceAmount} / ${p.moq?.unit || "kg"}` : "Price on Request"),
    moq: moqQty ? `${moqQty} ${moqUnit}` : "—",
    availability: p.moq?.availability || "Available",
    location: p.originLocation?.placeOfOrigin || p.sellerDistrict || "Tamil Nadu",
    district: p.sellerDistrict || "Tamil Nadu",
    description: p.description || "",
    images: Array.isArray(p.images) ? p.images : [],
    originLocation: p.originLocation || {},
    processing: p.processing || {},
    specifications: Array.isArray(p.specifications) ? p.specifications : [],
    dynamicFields: p.dynamicFields || {},
    certificationsList: certs,
    certifications: certNames.length > 0 ? certNames.join(", ") : "None submitted",
    status: statusMap[rawSt] || "Submitted",
    createdAt: p.createdAt,
  };
}

const AdminTabFallback = () => (
  <div className="bg-white rounded-2xl border border-gray-200/80 p-10 flex items-center justify-center">
    <div className="w-7 h-7 border-3 border-[#174B35] border-t-transparent rounded-full animate-spin" />
  </div>
);

const DashboardTab = dynamic(() => import("@/components/admin/tabs/DashboardTab"), { loading: AdminTabFallback });
const SellersTab = dynamic(() => import("@/components/admin/tabs/SellersTab"), { loading: AdminTabFallback });
const BuyersTab = dynamic(() => import("@/components/admin/tabs/BuyersTab"), { loading: AdminTabFallback });
const ProductsTab = dynamic(() => import("@/components/admin/tabs/ProductsTab"), { loading: AdminTabFallback });
const CategoriesTab = dynamic(() => import("@/components/admin/tabs/CategoriesTab"), { loading: AdminTabFallback });
const SubscriptionsTab = dynamic(() => import("@/components/admin/tabs/SubscriptionsTab"), { loading: AdminTabFallback });
const PaymentsTab = dynamic(() => import("@/components/admin/tabs/PaymentsTab"), { loading: AdminTabFallback });
const EnquiriesTab = dynamic(() => import("@/components/admin/tabs/EnquiriesTab"), { loading: AdminTabFallback });
const HeroBannersTab = dynamic(() => import("@/components/admin/tabs/HeroBannersTab"), { loading: AdminTabFallback });
const AuditLogTab = dynamic(() => import("@/components/admin/tabs/AuditLogTab"), { loading: AdminTabFallback });
const SettingsTab = dynamic(() => import("@/components/admin/tabs/SettingsTab"), { loading: AdminTabFallback });

function AdminPortalContent() {
  const searchParams = useSearchParams();
  const validTabIds = ADMIN_NAV_ITEMS.map((item) => item.id);
  const urlTab = searchParams.get("tab");
  const initialTab = urlTab && validTabIds.includes(urlTab) ? urlTab : "dashboard";
  const [activeTab, setActiveTab] = useState(initialTab);

  const handleTabChange = (nextTab) => {
    const resolvedTab = validTabIds.includes(nextTab) ? nextTab : "dashboard";
    setActiveTab(resolvedTab);
    if (typeof window !== "undefined") {
      const nextUrl =
        resolvedTab === "dashboard"
          ? "/admin"
          : `/admin?tab=${encodeURIComponent(resolvedTab)}`;
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.replaceState(null, "", nextUrl);
      }
    }
  };
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Dynamic In-Memory Production State
  const [sellers, setSellers] = useState(INITIAL_ADMIN_SELLERS);
  const [buyers, setBuyers] = useState(INITIAL_ADMIN_BUYERS);
  const [products, setProducts] = useState(INITIAL_ADMIN_PRODUCTS);
  const [transactions, setTransactions] = useState(INITIAL_ADMIN_TRANSACTIONS);
  const [auditLogs, setAuditLogs] = useState(INITIAL_ADMIN_AUDIT_LOGS);
  const [categories, setCategories] = useState([]);
  const [enquiriesCount, setEnquiriesCount] = useState(0);
  const [autoBotEnabled, setAutoBotEnabled] = useState(false);
  const loadedResourcesRef = useRef({
    sellers: false,
    buyers: false,
    products: false,
    payments: false,
    categories: false,
    overview: false,
    settings: false,
  });
  const lastFocusSyncRef = useRef(0);

  const loadAdminDatabaseData = useCallback(async (tab = "dashboard") => {
    if (typeof window === "undefined") return;
    try {
      const needAll = tab === "dashboard";
      const loaded = loadedResourcesRef.current;
      const wantBuyers = needAll || tab === "buyers";
      const wantSellers = needAll || tab === "sellers" || (tab === "products" && !loaded.sellers);
      const wantPayments = needAll || tab === "payments" || (tab === "sellers" && !loaded.payments);
      const wantProducts = needAll || tab === "products";
      const wantCategories = needAll || tab === "categories" || (tab === "products" && !loaded.categories);
      const wantOverview = needAll || tab === "audit";
      const wantSettings = needAll || ((tab === "sellers" || tab === "buyers" || tab === "products") && !loaded.settings);

      const [
        buyersRes,
        sellersRes,
        paymentsRes,
        productsRes,
        sellerCatsRes,
        buyerCatsRes,
        overviewRes,
        settingsRes,
      ] = await Promise.all([
        wantBuyers ? getAdminBuyers().catch(() => null) : Promise.resolve(null),
        wantSellers ? getAdminSellers().catch(() => null) : Promise.resolve(null),
        wantPayments ? getAdminPayments().catch(() => null) : Promise.resolve(null),
        wantProducts ? getAdminProducts().catch(() => null) : Promise.resolve(null),
        wantCategories ? getAdminCategories("seller").catch(() => null) : Promise.resolve(null),
        wantCategories && (needAll || tab === "categories") ? getAdminCategories("buyer").catch(() => null) : Promise.resolve(null),
        wantOverview ? getAdminOverview().catch(() => null) : Promise.resolve(null),
        wantSettings
          ? fetch("/api/v1/admin/settings", { credentials: "same-origin", cache: "no-store" })
              .then((r) => r.json())
              .catch(() => null)
          : Promise.resolve(null),
      ]);

      if (settingsRes?.success && settingsRes?.settings) {
        loaded.settings = true;
        setAutoBotEnabled(Boolean(settingsRes.settings.autoApprovalBotEnabled));
      }

      if (buyersRes?.success && Array.isArray(buyersRes.data)) {
        loaded.buyers = true;
        setBuyers(buyersRes.data);
      }

      if (sellersRes?.success && Array.isArray(sellersRes.data)) {
        loaded.sellers = true;
        setSellers(sellersRes.data);
      }

      if (paymentsRes?.success && Array.isArray(paymentsRes.data)) {
        loaded.payments = true;
        setTransactions(paymentsRes.data);
      }

      const rawProds =
        productsRes?.raw?.products ||
        productsRes?.data?.products ||
        (Array.isArray(productsRes?.data) ? productsRes.data : null);
      if (productsRes?.success && Array.isArray(rawProds)) {
        loaded.products = true;
        const mappedProds = rawProds
          .filter((p) => String(p?.status || "").toUpperCase() !== "DRAFT")
          .map(mapDbProductToAdminUi);
        setProducts(mappedProds);
      }

      const sellerCats = sellerCatsRes?.success && Array.isArray(sellerCatsRes.data)
        ? sellerCatsRes.data
        : null;
      const buyerCats = buyerCatsRes?.success && Array.isArray(buyerCatsRes.data)
        ? buyerCatsRes.data
        : null;
      if (sellerCats) saveSellerCategories(sellerCats);
      if (buyerCats) saveBuyerCategories(buyerCats);
      if (sellerCats || buyerCats) {
        loaded.categories = true;
        setCategories((prev) => {
          if (sellerCats && buyerCats) return [...sellerCats, ...buyerCats];
          if (sellerCats) {
            const existingBuyer = prev.filter((c) => String(c.id || "").startsWith("cat_buyer"));
            return [...sellerCats, ...existingBuyer];
          }
          return prev;
        });
      }

      if (overviewRes?.success) {
        loaded.overview = true;
        if (overviewRes.enquiriesCount !== undefined) {
          setEnquiriesCount(Number(overviewRes.enquiriesCount) || 0);
        }
        if (Array.isArray(overviewRes.auditLogs)) {
          setAuditLogs(overviewRes.auditLogs);
        }
      }
    } catch (err) {
      console.error("Failed to load live database data:", err);
    }
  }, []);

  // Purge any legacy browser storage keys and sync strictly with PostgreSQL on mount, tab change, and throttled focus
  useEffect(() => {
    purgeSensitiveBrowserStorage();
    const timer = setTimeout(() => {
      loadAdminDatabaseData(activeTab);
    }, 0);

    const handleThrottledRefresh = () => {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastFocusSyncRef.current < 15000) return;
      lastFocusSyncRef.current = now;
      loadAdminDatabaseData(activeTab);
    };
    window.addEventListener("focus", handleThrottledRefresh);
    document.addEventListener("visibilitychange", handleThrottledRefresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", handleThrottledRefresh);
      document.removeEventListener("visibilitychange", handleThrottledRefresh);
    };
  }, [activeTab, loadAdminDatabaseData]);

  const showToast = (msg) => {
    setToastMessage(msg);
  };

  // Central audit logging function invoked by child tab components — persists directly to PostgreSQL
  const logAdminAction = (action, details) => {
    const newEntry = {
      id: `ADM-${Date.now().toString().slice(-4)}`,
      date: new Date().toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      admin: "Administrator",
      action,
      details,
    };
    setAuditLogs((prev) => [newEntry, ...prev]);
    createAdminAuditLog({ action, details })
      .then((res) => {
        if (res?.success && res.log) {
          setAuditLogs((prev) => [res.log, ...prev.filter((l) => l.id !== newEntry.id)]);
        }
      })
      .catch(() => {});
  };

  // Dynamically computed metrics based strictly on live database state
  const stats = calculateAdminStats(sellers, buyers, products, categories, transactions, enquiriesCount);
  const currentNav = ADMIN_NAV_ITEMS.find((n) => n.id === activeTab) || ADMIN_NAV_ITEMS[0];
  const pendingCount =
    sellers.filter((s) => s.status === "Pending Review").length +
    products.filter((p) => p.status === "Under Review" || p.status === "Submitted").length;

  return (
    <div className="min-h-screen bg-[#F5F7F2] text-gray-900 font-sans selection:bg-[#174B35] selection:text-white flex">
      {/* Toast Feedback */}
      <AdminToast message={toastMessage} onClose={() => setToastMessage("")} />

      {/* Desktop & Mobile Navigation Sidebar */}
      <AdminSidebar
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
      />

      {/* Main Administrative Workplace Area */}
      <div className="lg:pl-64 flex flex-col flex-1 min-w-0 min-h-screen">
        <AdminHeader
          activeTitle={currentNav.label}
          onMenuToggle={() => setIsMobileOpen(true)}
          pendingCount={pendingCount}
        />

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto overflow-x-hidden">
          {activeTab === "dashboard" && (
            <DashboardTab
              stats={stats}
              onNavigateTab={handleTabChange}
              onNotify={showToast}
            />
          )}

          {activeTab === "sellers" && (
            <SellersTab
              sellers={sellers}
              setSellers={setSellers}
              transactions={transactions}
              autoBotEnabled={autoBotEnabled}
              onLogAction={logAdminAction}
              onNotify={showToast}
              onCategoriesChanged={(updatedCat) => {
                if (!updatedCat?.id) return;
                setCategories((prev) => {
                  const exists = prev.some((c) => c.id === updatedCat.id);
                  return exists
                    ? prev.map((c) => (c.id === updatedCat.id ? { ...c, ...updatedCat } : c))
                    : [updatedCat, ...prev];
                });
              }}
            />
          )}

          {activeTab === "buyers" && (
            <BuyersTab
              buyers={buyers}
              setBuyers={setBuyers}
              autoBotEnabled={autoBotEnabled}
              onLogAction={logAdminAction}
              onNotify={showToast}
            />
          )}

          {activeTab === "products" && (
            <ProductsTab
              products={products}
              setProducts={setProducts}
              sellers={sellers}
              autoBotEnabled={autoBotEnabled}
              onLogAction={logAdminAction}
              onNotify={showToast}
            />
          )}

          {activeTab === "categories" && (
            <CategoriesTab
              categories={categories}
              setCategories={setCategories}
              onNotify={showToast}
            />
          )}

          {activeTab === "subscriptions" && (
            <SubscriptionsTab onNotify={showToast} />
          )}

          {activeTab === "payments" && (
            <PaymentsTab
              transactions={transactions}
              setTransactions={setTransactions}
              onNotify={showToast}
            />
          )}

          {activeTab === "enquiries" && (
            <EnquiriesTab onNotify={showToast} />
          )}

          {activeTab === "heroBanners" && (
            <HeroBannersTab onNotify={showToast} />
          )}

          {activeTab === "audit" && (
            <AuditLogTab
              logs={auditLogs}
              setAuditLogs={setAuditLogs}
              onNotify={showToast}
            />
          )}

          {activeTab === "settings" && (
            <SettingsTab onNotify={showToast} onBotStatusChanged={setAutoBotEnabled} />
          )}
        </main>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const router = useRouter();
  const [adminAuthorized, setAdminAuthorized] = useState(false);

  useEffect(() => {
    let active = true;
    purgeSensitiveBrowserStorage();
    fetch("/api/v1/admin/me", { credentials: "same-origin", cache: "no-store" })
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          router.replace("/admin/login");
          return;
        }
        setAdminAuthorized(true);
      })
      .catch(() => {
        if (active) router.replace("/admin/login");
      });
    return () => {
      active = false;
    };
  }, [router]);

  if (!adminAuthorized) {
    return (
      <div className="min-h-screen bg-[#F8FAF7] flex items-center justify-center p-4">
        <div className="w-10 h-10 border-4 border-[#174B35] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAF7] flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-[#174B35] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AdminPortalContent />
    </Suspense>
  );
}
