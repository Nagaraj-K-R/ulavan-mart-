"use client";

import React, { useState, useMemo, useEffect } from "react";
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B3C26]">
            Notifications
          </h1>
          <p className="text-xs sm:text-sm text-[#4E6D45] mt-1 font-medium">
            In-app notifications about your account, listings, enquiries and payments
          </p>
        </div>

        <button
          type="button"
          onClick={handleMarkAllRead}
          className="inline-flex items-center justify-center px-3.5 py-2 bg-white hover:bg-[#F5F7EC] text-[#0B3C26] border border-[#DDE7CE] text-xs font-semibold rounded-xl transition-colors shadow-2xs w-full sm:w-auto text-center cursor-pointer"
        >
          Mark all as read
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {[
          { label: "All", key: "All" },
          { label: `Unread (${unreadCount})`, key: "Unread" },
          { label: "Subscription and payments", key: "Subscription and payments" },
          { label: "Buyer enquiries", key: "Buyer enquiries" },
          { label: "Listings", key: "Listings" },
          { label: "Account", key: "Account" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${activeTab === tab.key
              ? "bg-[#C5F340] text-[#0B3C26] shadow-2xs"
              : "bg-[#EDF3DF] text-[#4E6D45] hover:text-[#0B3C26] hover:bg-[#E2ECCB]"
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Split Layout: List & Guide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        <div className="lg:col-span-8 min-w-0">
          {loading ? (
            <div className="bg-white border border-[#DDE7CE] rounded-2xl p-8 text-center text-xs text-[#4E6D45] shadow-xs">
              Loading notifications from database...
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
