"use client";

import React, { useState, useMemo, useEffect } from "react";
import { CheckCheck } from "lucide-react";
import NotificationList from "@/components/seller/notifications/NotificationList";
import EventsCoveredCard from "@/components/seller/notifications/EventsCoveredCard";

function getAuthHeaders() {
  const headers = { "Content-Type": "application/json" };
  if (typeof window !== "undefined") {
    const token =
      sessionStorage.getItem("ulavan_auth_token") ||
      localStorage.getItem("ulavan_auth_token") ||
      sessionStorage.getItem("token") ||
      localStorage.getItem("token");
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [activeTab, setActiveTab] = useState("All");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const fetchNotifs = async () => {
      try {
        const res = await fetch("/api/v1/seller/notifications", {
          headers: getAuthHeaders(),
          cache: "no-store",
        });
        const json = await res.json().catch(() => null);
        if (!cancelled && json?.success && Array.isArray(json.data)) {
          setNotifications(json.data);
        }
      } catch {
        // ignore network error
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchNotifs();
    const timer = setInterval(fetchNotifs, 15000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (activeTab === "All") return true;
      if (activeTab === "Unread") return n.unread;
      if (activeTab === "Subscription and payments")
        return n.category === "Payments" || n.category === "Subscription";
      if (activeTab === "Buyer enquiries") return n.category === "Enquiries";
      if (activeTab === "Listings") return n.category === "Listings";
      if (activeTab === "Account") return n.category === "Account";
      return true;
    });
  }, [notifications, activeTab]);

  const handleMarkAllRead = async () => {
    const allIds = notifications.map((n) => n.id);
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    await fetch("/api/v1/seller/notifications/read", {
      method: "PATCH",
      headers: getAuthHeaders(),
      body: JSON.stringify({ ids: allIds }),
    }).catch(() => null);
  };

  const handleToggleRead = async (id) => {
    const target = notifications.find((n) => n.id === id);
    if (!target) return;
    const nextUnread = !target.unread;
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: nextUnread } : n))
    );
    await fetch("/api/v1/seller/notifications/read", {
      method: "PATCH",
      headers: getAuthHeaders(),
      body: JSON.stringify(nextUnread ? { unreadIds: [id] } : { ids: [id] }),
    }).catch(() => null);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Unified Header & Filter Toolbar */}
      <div className="bg-white/95 border border-[#D6E8CA] rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B3C26]">
              Notifications
            </h1>
            <p className="text-xs sm:text-sm text-[#586B5E] mt-0.5 font-medium">
              Stay updated on buyer enquiries, listing approvals, account status, and payments
            </p>
          </div>

          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#E6F4DE] hover:bg-[#D8EECC] text-[#11472C] border border-[#B7DB9E] text-xs font-extrabold rounded-full transition-colors shadow-2xs w-full sm:w-auto cursor-pointer shrink-0"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark all as read</span>
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#EEF5EA]">
          {[
            { label: "All", key: "All" },
            { label: `Unread (${unreadCount})`, key: "Unread" },
            { label: "Subscription & Payments", key: "Subscription and payments" },
            { label: "Buyer Enquiries", key: "Buyer enquiries" },
            { label: "Listings", key: "Listings" },
            { label: "Account", key: "Account" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                activeTab === tab.key
                  ? "bg-[#11472C] text-white shadow-xs"
                  : "bg-[#F4FAF0] text-[#3C5840] hover:text-[#11472C] hover:bg-[#E6F4DE]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Split Layout: List & Guide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        <div className="lg:col-span-8 min-w-0">
          {loading ? (
            <div className="bg-white border border-[#D6E8CA] rounded-2xl p-10 text-center text-xs font-semibold text-[#4E6D45] shadow-xs">
              Loading notifications...
            </div>
          ) : (
            <NotificationList
              notifications={filteredNotifications}
              onToggleRead={handleToggleRead}
            />
          )}
        </div>

        <div className="lg:col-span-4 min-w-0">
          <EventsCoveredCard />
        </div>
      </div>
    </div>
  );
}
