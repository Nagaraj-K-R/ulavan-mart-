"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  MessageSquare,
  Search,
  RefreshCw,
  ArrowLeft,
  ArrowRight,
  Clock,
  Ban,
  Package,
  User,
} from "lucide-react";
import { getAdminEnquiries } from "@/services/adminApi";

function getMsgDateKey(rawDt) {
  if (!rawDt) return "unknown";
  const d = new Date(rawDt);
  if (Number.isNaN(d.getTime())) return "unknown";
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}

function fmtDateDivider(rawDt) {
  if (!rawDt) return "Recent";
  const d = new Date(rawDt);
  if (Number.isNaN(d.getTime())) return "Recent";
  const dateLabel = d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const now = new Date();
  const todayKey = getMsgDateKey(now);
  const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const msgKey = getMsgDateKey(d);
  if (msgKey === todayKey) return `Today · ${dateLabel}`;
  if (msgKey === getMsgDateKey(yest)) return `Yesterday · ${dateLabel}`;
  return dateLabel;
}

function fmtDateTime(rawDt) {
  if (!rawDt) return "—";
  const d = new Date(rawDt);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtTime(rawDt) {
  if (!rawDt) return "";
  const d = new Date(rawDt);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export default function EnquiriesTab({ onNotify }) {
  const [threads, setThreads] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedId, setSelectedId] = useState("");
  const [mobileView, setMobileView] = useState("list"); // "list" | "chat"

  const loadThreads = useCallback(async (manual = false) => {
    if (manual) setIsRefreshing(true);
    try {
      const res = await getAdminEnquiries();
      if (res?.success && Array.isArray(res.data)) {
        setThreads(res.data);
        setSelectedId((prev) =>
          prev && res.data.some((t) => t.id === prev)
            ? prev
            : res.data[0]?.id || ""
        );
        if (manual) onNotify?.("Chat logs refreshed from database.");
      } else if (manual) {
        onNotify?.(res?.error || "Failed to load enquiries.");
      }
    } catch {
      if (manual) onNotify?.("Failed to load enquiries.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [onNotify]);

  useEffect(() => {
    let active = true;
    getAdminEnquiries()
      .then((res) => {
        if (!active) return;
        if (res?.success && Array.isArray(res.data)) {
          setThreads(res.data);
          setSelectedId((prev) =>
            prev && res.data.some((t) => t.id === prev)
              ? prev
              : res.data[0]?.id || ""
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      const st = String(t.status || "SENT").toUpperCase();
      if (statusFilter !== "ALL" && st !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        t.id,
        t.productTitle,
        t.buyerName,
        t.buyerEmail,
        t.buyerId,
        t.sellerName,
        t.sellerEmail,
        t.sellerId,
        t.message,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [threads, search, statusFilter]);

  const activeThread = useMemo(() => {
    return (
      filteredThreads.find((t) => t.id === selectedId) ||
      filteredThreads[0] ||
      null
    );
  }, [filteredThreads, selectedId]);

  const totalMessages = useMemo(
    () => threads.reduce((sum, t) => sum + Number(t.messageCount || 0), 0),
    [threads]
  );

  return (
    <div className="space-y-4">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
            Total Threads
          </div>
          <div className="text-2xl font-extrabold text-[#142D1B] mt-1">
            {threads.length}
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
            Total Messages
          </div>
          <div className="text-2xl font-extrabold text-[#174B35] mt-1">
            {totalMessages}
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
            Awaiting Reply
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">
            {threads.filter((t) => String(t.status || "").toUpperCase() !== "RESPONDED").length}
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
            Responded
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            {threads.filter((t) => String(t.status || "").toUpperCase() === "RESPONDED").length}
          </div>
        </div>
      </div>

      {/* Main Split View */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
        {/* Toolbar */}
        <div className="p-3.5 sm:p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/60">
          <div className="relative w-full sm:flex-1 sm:max-w-md min-w-0">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
            {!search && !searchFocused && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-9 right-3 flex items-center overflow-hidden"
              >
                <div className="admin-marquee-track whitespace-nowrap text-xs text-gray-400">
                  <span>Search buyer, seller, email, user ID, product, or ENQ ID... &nbsp;&nbsp;&nbsp;&nbsp;</span>
                  <span>Search buyer, seller, email, user ID, product, or ENQ ID... &nbsp;&nbsp;&nbsp;&nbsp;</span>
                </div>
              </div>
            )}
            <input
              type="text"
              value={search}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search buyer, seller, email, user ID, product, or ENQ ID"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#174B35]"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap">
            {["ALL", "SENT", "SEEN", "RESPONDED"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  statusFilter === st
                    ? "bg-[#174B35] border-[#174B35] text-white"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-100"
                }`}
              >
                {st === "ALL" ? "All" : st[0] + st.slice(1).toLowerCase()}
              </button>
            ))}

            <button
              type="button"
              onClick={() => loadThreads(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-white border border-gray-200 text-[#174B35] hover:bg-emerald-50 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <style jsx>{`
          .admin-marquee-track {
            display: inline-flex;
            animation: adminSearchMarquee 14s linear infinite;
          }
          @keyframes adminSearchMarquee {
            0% {
              transform: translateX(0%);
            }
            100% {
              transform: translateX(-50%);
            }
          }
        `}</style>

        {isLoading ? (
          <div className="p-12 flex items-center justify-center">
            <div className="w-8 h-8 border-3 border-[#174B35] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredThreads.length === 0 ? (
          <div className="p-12 text-center text-gray-500 text-xs">
            <MessageSquare className="w-8 h-8 mx-auto mb-2 text-gray-300" />
            <div className="font-bold text-gray-700">No chat logs found</div>
            <p className="mt-1">Try clearing your search or status filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[480px] lg:max-h-[70vh]">
            {/* Left Thread List */}
            <div
              className={`${
                mobileView === "chat" ? "hidden lg:block" : "block"
              } lg:col-span-4 border-b lg:border-b-0 lg:border-r border-gray-100 overflow-y-auto divide-y divide-gray-100 max-h-[65vh] lg:max-h-full`}
            >
              {filteredThreads.map((t) => {
                const isSelected = activeThread?.id === t.id;
                const isResp = String(t.status || "").toUpperCase() === "RESPONDED";
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(t.id);
                      setMobileView("chat");
                    }}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#F1FAEB] border-l-4 border-l-[#174B35]"
                        : "hover:bg-gray-50 border-l-4 border-l-transparent"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-gray-500 truncate">
                        {t.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                          isResp
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#142D1B] mt-1.5 min-w-0">
                      <span className="truncate">{t.buyerName}</span>
                      <ArrowRight className="w-3 h-3 text-gray-400 shrink-0" />
                      <span className="truncate text-[#174B35]">{t.sellerName}</span>
                    </div>

                    <div className="text-[11px] text-gray-600 truncate mt-0.5">
                      {t.productTitle}
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-2 text-[10.5px] text-gray-500">
                      <span className="font-semibold text-[#174B35]">
                        {t.messageCount} {t.messageCount === 1 ? "msg" : "msgs"}
                      </span>
                      <span className="truncate">{fmtDateTime(t.lastMessageAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Chronological Timeline */}
            <div
              className={`${
                mobileView === "list" ? "hidden lg:flex" : "flex"
              } lg:col-span-8 flex-col bg-[#F8FAF7] min-w-0 overflow-hidden`}
            >
              {activeThread && (
                <>
                  {/* Header */}
                  <div className="bg-white px-3.5 sm:px-4 py-3 border-b border-gray-100 space-y-2 shrink-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => setMobileView("list")}
                          className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Chats</span>
                        </button>
                        <Package className="w-4 h-4 text-[#174B35] shrink-0" />
                        <h3 className="text-sm font-extrabold text-[#142D1B] leading-snug break-words">
                          {activeThread.productTitle}
                        </h3>
                      </div>
                      <span className="font-mono text-[10.5px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                        {activeThread.id}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 text-gray-700 min-w-0">
                        <User className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="font-bold">Buyer:</span>
                        <span className="truncate">{activeThread.buyerName}</span>
                        <span className="font-mono text-[10px] text-gray-400 truncate">
                          ({activeThread.buyerId})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-gray-700 min-w-0">
                        <User className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span className="font-bold">Seller:</span>
                        <span className="truncate">{activeThread.sellerName}</span>
                        <span className="font-mono text-[10px] text-gray-400 truncate">
                          ({activeThread.sellerId})
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Started (1st msg): <strong className="text-gray-700">{fmtDateTime(activeThread.firstMessageAt)}</strong>
                      </span>
                      <span>
                        Read-only audit · Sorted oldest → newest (#1 first)
                      </span>
                    </div>
                  </div>

                  {/* Messages Timeline */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[54vh] lg:max-h-full">
                    {Array.isArray(activeThread.messages) && activeThread.messages.length > 0 ? (
                      activeThread.messages.map((m, idx) => {
                        const dateKey = getMsgDateKey(m.createdAt);
                        const prevKey =
                          idx > 0 ? getMsgDateKey(activeThread.messages[idx - 1].createdAt) : "";
                        const showDate = idx === 0 || dateKey !== prevKey;
                        const isSeller = String(m.senderRole || "").toUpperCase() === "SELLER";
                        const isDeleted = Boolean(m.isDeleted);
                        const reactionCounts = {};
                        if (
                          !isDeleted &&
                          m.reactions &&
                          typeof m.reactions === "object" &&
                          !Array.isArray(m.reactions)
                        ) {
                          Object.values(m.reactions).forEach((em) => {
                            if (em) reactionCounts[em] = (reactionCounts[em] || 0) + 1;
                          });
                        }
                        const reactionEntries = Object.entries(reactionCounts);

                        return (
                          <React.Fragment key={m.id}>
                            {showDate && (
                              <div className="flex justify-center my-1.5">
                                <span className="px-3 py-0.5 rounded-full bg-white border border-gray-200 text-[10.5px] font-bold text-gray-600 shadow-2xs">
                                  {fmtDateDivider(m.createdAt)}
                                </span>
                              </div>
                            )}
                            <div
                              className={`flex flex-col ${
                                isSeller ? "items-end" : "items-start"
                              }`}
                            >
                              <div
                                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 border shadow-2xs text-xs ${
                                  isDeleted
                                    ? "bg-gray-100 border-gray-200 text-gray-500"
                                    : isSeller
                                    ? "bg-[#E9F9E0] border-[#CFE8BE] text-[#142D1B]"
                                    : "bg-white border-gray-200 text-gray-900"
                                }`}
                              >
                                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${
                                      idx === 0
                                        ? "bg-[#174B35] text-white"
                                        : "bg-gray-100 text-gray-600"
                                    }`}
                                  >
                                    {idx === 0 ? "#1 FIRST" : `#${idx + 1}`}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold ${
                                      isSeller
                                        ? "bg-emerald-100 text-emerald-800"
                                        : "bg-blue-50 text-blue-700"
                                    }`}
                                  >
                                    {isSeller ? "SELLER" : "BUYER"}
                                  </span>
                                  <span className="font-bold text-[11px]">
                                    {m.senderName || (isSeller ? activeThread.sellerName : activeThread.buyerName)}
                                  </span>
                                  <span className="text-[10px] text-gray-500 ml-auto">
                                    {!isDeleted && m.editedAt ? (
                                      <span className="italic mr-1">Edited ·</span>
                                    ) : null}
                                    {fmtTime(m.createdAt)}
                                  </span>
                                </div>

                                {isDeleted ? (
                                  <div className="inline-flex items-center gap-1.5 italic text-gray-500">
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>[Message deleted by sender]</span>
                                  </div>
                                ) : (
                                  <div className="whitespace-pre-line leading-relaxed">
                                    {m.message}
                                  </div>
                                )}

                                {reactionEntries.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mt-1.5">
                                    {reactionEntries.map(([em, cnt]) => (
                                      <span
                                        key={em}
                                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white border border-gray-200 text-[10.5px]"
                                      >
                                        <span>{em}</span>
                                        <span className="font-bold text-[#174B35]">{cnt}</span>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </React.Fragment>
                        );
                      })
                    ) : (
                      <div className="text-center text-xs text-gray-500 py-10">
                        No messages recorded in this thread yet.
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
