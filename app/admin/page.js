"use client";

import React, { useState, useEffect, Suspense } from "react";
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
import { getSellerCategories, getBuyerCategories } from "@/services/categoryStorage";
import { getAdminBuyers, getAdminSellers, getAdminPayments, getAdminProducts } from "@/services/adminApi";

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

import DashboardTab from "@/components/admin/tabs/DashboardTab";
import SellersTab from "@/components/admin/tabs/SellersTab";
import BuyersTab from "@/components/admin/tabs/BuyersTab";
import ProductsTab from "@/components/admin/tabs/ProductsTab";
import CategoriesTab from "@/components/admin/tabs/CategoriesTab";
import SubscriptionsTab from "@/components/admin/tabs/SubscriptionsTab";
import PaymentsTab from "@/components/admin/tabs/PaymentsTab";
import HeroBannersTab from "@/components/admin/tabs/HeroBannersTab";
import AuditLogTab from "@/components/admin/tabs/AuditLogTab";
import SettingsTab from "@/components/admin/tabs/SettingsTab";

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
  const [autoBotEnabled, setAutoBotEnabled] = useState(false);
  const [isLoadedFromStorage, setIsLoadedFromStorage] = useState(false);

  // Restore existing records from localStorage safely on client mount (filter out old dummy data)
  useEffect(() => {
    if (typeof window !== "undefined") {
      Promise.resolve().then(() => {
        setCategories([...getSellerCategories(), ...getBuyerCategories()]);
        try {
          const storedProducts = localStorage.getItem("ulavan_admin_products");
          if (storedProducts) {
            const parsed = JSON.parse(storedProducts);
            if (Array.isArray(parsed) && parsed.length > 0) {
              const cleaned = parsed.filter(
                (p) =>
                  String(p?.status || "").toLowerCase() !== "draft" &&
                  !["PRD-1001", "PRD-1002", "PRD-1003", "PRD-1004"].includes(p?.id) &&
                  p?.seller !== "Kongu Natural Organic Farmers Collective" &&
                  p?.seller !== "Cauvery Delta Direct Paddy Cultivators"
              );
              setProducts(cleaned);
            }
          }
          const storedSellers = localStorage.getItem("ulavan_admin_sellers");
          if (storedSellers) {
            const parsed = JSON.parse(storedSellers);
            if (Array.isArray(parsed) && parsed.length > 0) {
              const cleaned = parsed.filter(
                (s) =>
                  !["SEL-001", "SEL-002", "SEL-003", "SEL-004"].includes(s?.id) &&
                  s?.businessName !== "Kongu Natural Organic Farmers Collective"
              );
              setSellers(cleaned);
            }
          }
          const storedBuyers = localStorage.getItem("ulavan_admin_buyers");
          if (storedBuyers) {
            const parsed = JSON.parse(storedBuyers);
            if (Array.isArray(parsed) && parsed.length > 0) {
              const cleaned = parsed.filter(
                (b) =>
                  !["BUY-001", "BUY-002", "BUY-003"].includes(b?.id) &&
                  b?.name !== "Koyambedu Wholesale Agro Traders Association"
              );
              setBuyers(cleaned);
            }
          }
          const storedLogs = localStorage.getItem("ulavan_admin_audit_logs");
          if (storedLogs) {
            const parsed = JSON.parse(storedLogs);
            if (Array.isArray(parsed)) setAuditLogs(parsed);
          }
          const storedTxns = localStorage.getItem("ulavan_admin_transactions");
          if (storedTxns) {
            const parsed = JSON.parse(storedTxns);
            if (Array.isArray(parsed)) setTransactions(parsed);
          }
        } catch (err) {
          console.error("Error reading admin records from localStorage:", err);
        } finally {
          setIsLoadedFromStorage(true);
        }
      });
    }
  }, []);

  // Fetch live buyers, sellers, products, and payments strictly from backend DB tables joined with users
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!["dashboard", "buyers", "sellers", "products", "payments", "reports"].includes(activeTab)) return;

    (async () => {
      try {
        const [buyersRes, sellersRes, paymentsRes, productsRes, settingsRes] = await Promise.all([
          getAdminBuyers(),
          getAdminSellers(),
          getAdminPayments(),
          getAdminProducts(),
          fetch("/api/v1/admin/settings", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
        ]);
        if (settingsRes?.success && settingsRes?.settings) {
          setAutoBotEnabled(Boolean(settingsRes.settings.autoApprovalBotEnabled));
        }

        if (buyersRes?.success && Array.isArray(buyersRes.data)) {
          setBuyers(buyersRes.data);
          try {
            localStorage.setItem("ulavan_admin_buyers", JSON.stringify(buyersRes.data));
          } catch (e) {}
        }

        if (sellersRes?.success && Array.isArray(sellersRes.data)) {
          setSellers(sellersRes.data);
          try {
            localStorage.setItem("ulavan_admin_sellers", JSON.stringify(sellersRes.data));
          } catch (e) {}
        }

        if (paymentsRes?.success && Array.isArray(paymentsRes.data)) {
          setTransactions(paymentsRes.data);
          try {
            localStorage.setItem("ulavan_admin_transactions", JSON.stringify(paymentsRes.data));
          } catch (e) {}
        }

        const rawProds =
          productsRes?.raw?.products ||
          productsRes?.data?.products ||
          (Array.isArray(productsRes?.data) ? productsRes.data : null);
        if (productsRes?.success && Array.isArray(rawProds)) {
          const mappedProds = rawProds
            .filter((p) => String(p?.status || "").toUpperCase() !== "DRAFT")
            .map(mapDbProductToAdminUi);
          setProducts(mappedProds);
          try {
            localStorage.setItem("ulavan_admin_products", JSON.stringify(mappedProds));
          } catch (e) {}
        }
      } catch (err) {
        console.error("Failed to load live buyers/sellers/products/payments from backend:", err);
      }
    })();
  }, [activeTab]);

  // Sync to localStorage whenever products, sellers, buyers, transactions, or logs change
  useEffect(() => {
    if (!isLoadedFromStorage || typeof window === "undefined") return;
    try {
      localStorage.setItem("ulavan_admin_products", JSON.stringify(products));
    } catch (e) {}
  }, [products, isLoadedFromStorage]);

  useEffect(() => {
    if (!isLoadedFromStorage || typeof window === "undefined") return;
    try {
      localStorage.setItem("ulavan_admin_sellers", JSON.stringify(sellers));
    } catch (e) {}
  }, [sellers, isLoadedFromStorage]);

  useEffect(() => {
    if (!isLoadedFromStorage || typeof window === "undefined") return;
    try {
      localStorage.setItem("ulavan_admin_buyers", JSON.stringify(buyers));
    } catch (e) {}
  }, [buyers, isLoadedFromStorage]);

  useEffect(() => {
    if (!isLoadedFromStorage || typeof window === "undefined") return;
    try {
      localStorage.setItem("ulavan_admin_audit_logs", JSON.stringify(auditLogs));
    } catch (e) {}
  }, [auditLogs, isLoadedFromStorage]);

  useEffect(() => {
    if (!isLoadedFromStorage || typeof window === "undefined") return;
    try {
      localStorage.setItem("ulavan_admin_transactions", JSON.stringify(transactions));
    } catch (e) {}
  }, [transactions, isLoadedFromStorage]);

  const showToast = (msg) => {
    setToastMessage(msg);
  };

  // Central audit logging function invoked by child tab components
  const logAdminAction = (action, details) => {
    const newEntry = {
      id: `LOG-${Date.now().toString().slice(-4)}`,
      date: new Date().toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      admin: "SuperAdmin (S. Senthil)",
      action,
      details,
    };
    setAuditLogs((prev) => [newEntry, ...prev]);
  };

  // Dynamically computed metrics based on live state
  const stats = calculateAdminStats(sellers, buyers, products, categories, transactions);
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

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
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
    const token =
      sessionStorage.getItem("ulavan_admin_token") ||
      localStorage.getItem("ulavan_admin_token") ||
      "";
    const adminUser =
      sessionStorage.getItem("ulavan_admin_user") ||
      localStorage.getItem("ulavan_admin_user") ||
      "";
    if (!token && !adminUser) {
      router.replace("/admin/login");
      return;
    }
    Promise.resolve().then(() => setAdminAuthorized(true));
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
