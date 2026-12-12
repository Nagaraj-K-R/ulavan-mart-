"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import EnquiryList from "@/components/seller/enquiries/EnquiryList";
import EnquiryDetail from "@/components/seller/enquiries/EnquiryDetail";
import {
  getSellerEnquiries,
  respondToEnquiry,
  grantBuyerReviewAccess,
  hasReviewAccessFromEnquiry,
} from "@/services/enquiryApi";
import { getSellerProducts } from "@/services/productApi";

function mapDbEnquiryToSellerUi(row, productImageMap) {
  const rawStatus = String(row.status || "SENT").toUpperCase();
  const status = rawStatus === "RESPONDED" ? "Replied" : "New";
  const created = row.updatedAt || row.createdAt;
  const dateLabel = created
    ? new Date(created).toLocaleDateString("en-IN", { dateStyle: "medium" })
    : "Recent";
  const timeLabel = created
    ? new Date(created).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    : "Recent";

  const productTitle = row.productTitle || "Product Enquiry";
  const matchedImg =
    (row.productId && productImageMap.byId.get(String(row.productId))) ||
    productImageMap.byName.get(String(productTitle).trim().toLowerCase()) ||
    row.productImage ||
    "";

  return {
    id: row.id,
    buyerName: row.buyerName || "Buyer",
    buyerType: row.buyerType || "Buyer",
    buyerLocation: row.buyerLocation || row.deliveryLocation || "India",
    buyerEmail: row.buyerEmail || "",
    buyerMobile: row.buyerMobile || "",
    productId: row.productId || "",
    productName: productTitle,
    productImage: matchedImg,
    enquiryType: row.productCategory || "Sourcing",
    message: row.message || "",
    quantityRequired: row.requestedQuantity || "—",
    intendedUse: row.deliveryLocation ? `Delivery: ${row.deliveryLocation}` : "—",
    receivedDate: dateLabel,
    timeAgo: timeLabel,
    status,
    reviewAccessGranted: hasReviewAccessFromEnquiry(row),
    messages: Array.isArray(row.messages) ? row.messages : [],
  };
}

export default function BuyerEnquiriesPage() {
  const [enquiries, setEnquiries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [filterTab, setFilterTab] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [replyText, setReplyText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isUpdatingReviewAccess, setIsUpdatingReviewAccess] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState("");

  const loadEnquiries = useCallback(async () => {
    const [enqRes, prodRes] = await Promise.allSettled([
      getSellerEnquiries(),
      getSellerProducts(),
    ]);

    const productImageMap = { byId: new Map(), byName: new Map() };
    if (
      prodRes.status === "fulfilled" &&
      prodRes.value?.success &&
      Array.isArray(prodRes.value.data)
    ) {
      for (const p of prodRes.value.data) {
        if (p.id && p.image) productImageMap.byId.set(String(p.id), p.image);
        if (p.name && p.image) {
          productImageMap.byName.set(String(p.name).trim().toLowerCase(), p.image);
        }
      }
    }

    if (
      enqRes.status === "fulfilled" &&
      enqRes.value?.success &&
      Array.isArray(enqRes.value.data)
    ) {
      const mapped = enqRes.value.data.map((row) =>
        mapDbEnquiryToSellerUi(row, productImageMap)
      );
      setEnquiries(mapped);
      setSelectedId((prev) =>
        prev && mapped.some((m) => m.id === prev) ? prev : mapped[0]?.id || ""
      );
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      if (!isMounted) return;
      await loadEnquiries();
    };
    init();
    const timer = setInterval(() => {
      if (isMounted) loadEnquiries();
    }, 5000);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [loadEnquiries]);

  const selectedEnquiry = useMemo(() => {
    return enquiries.find((e) => e.id === selectedId) || enquiries[0] || null;
  }, [enquiries, selectedId]);

  const buyerSiblingEnquiries = useMemo(() => {
    if (!selectedEnquiry) return [];
    const targetEmail = String(selectedEnquiry.buyerEmail || "").trim().toLowerCase();
    const targetMobile = String(selectedEnquiry.buyerMobile || "").trim();
    const targetName = String(selectedEnquiry.buyerName || "").trim().toLowerCase();
    return enquiries.filter((e) => {
      if (targetEmail && String(e.buyerEmail || "").trim().toLowerCase() === targetEmail) {
        return true;
      }
      if (targetMobile && String(e.buyerMobile || "").trim() === targetMobile) {
        return true;
      }
      return String(e.buyerName || "").trim().toLowerCase() === targetName;
    });
  }, [enquiries, selectedEnquiry]);

  const filteredList = useMemo(() => {
    return enquiries.filter((e) => {
      if (filterTab === "NEW" && e.status !== "New") return false;
      if (filterTab === "REPLIED" && e.status !== "Replied") return false;

      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return (
          e.buyerName.toLowerCase().includes(query) ||
          e.productName.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [enquiries, filterTab, searchQuery]);

  const handleSendResponse = async () => {
    if (!replyText.trim() || !selectedEnquiry || isSending) return;
    setIsSending(true);
    const res = await respondToEnquiry(selectedEnquiry.id, replyText.trim());
    setIsSending(false);
    if (res?.success) {
      setReplyText("");
      setFeedbackNotice("Reply sent.");
      await loadEnquiries();
      setTimeout(() => setFeedbackNotice(""), 3000);
    } else {
      setFeedbackNotice(res?.error || "Failed to send response.");
      setTimeout(() => setFeedbackNotice(""), 4000);
    }
  };

  const handleToggleReviewAccess = async (grant) => {
    if (!selectedEnquiry || isUpdatingReviewAccess) return;
    setIsUpdatingReviewAccess(true);
    const res = await grantBuyerReviewAccess(selectedEnquiry.id, grant);
    setIsUpdatingReviewAccess(false);
    if (res?.success) {
      setFeedbackNotice(
        grant
          ? "Marked as delivered. Buyer can now write a review and upload photos!"
          : "Buyer review access paused."
      );
      await loadEnquiries();
      setTimeout(() => setFeedbackNotice(""), 4000);
    } else {
      setFeedbackNotice(res?.error || "Could not update review access.");
      setTimeout(() => setFeedbackNotice(""), 4000);
    }
  };

  const counts = useMemo(
    () => ({
      all: enquiries.length,
      unread: enquiries.filter((e) => e.status === "New").length,
      replied: enquiries.filter((e) => e.status === "Replied").length,
    }),
    [enquiries]
  );

  const handleSelectEnquiry = (id) => {
    setSelectedId(id);
    setMobileShowChat(true);
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-[#D6E8CA] rounded-2xl p-12 text-center text-xs font-semibold text-[#54754B] shadow-xs">
        Loading chats...
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#D6E8CA] rounded-2xl overflow-hidden shadow-[0_8px_28px_rgba(17,71,44,0.07)] grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E2EBE0] min-h-[72vh] lg:h-[calc(100vh-130px)] lg:min-h-[520px] lg:max-h-[700px]">
      {/* Column 1: Compact WhatsApp Chats Sidebar (hidden on mobile when a chat is open) */}
      <div
        className={`lg:col-span-3 min-w-0 flex-col lg:h-full overflow-hidden ${
          mobileShowChat ? "hidden lg:flex" : "flex"
        }`}
      >
        <EnquiryList
          enquiries={filteredList}
          selectedId={selectedEnquiry?.id || ""}
          onSelectEnquiry={handleSelectEnquiry}
          filterTab={filterTab}
          onFilterTabChange={setFilterTab}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          counts={counts}
        />
      </div>

      {/* Columns 2 & 3: WhatsApp Chat (Center) + Product Image & Details (Right) */}
      <div
        className={`lg:col-span-9 min-w-0 flex-col lg:h-full overflow-hidden ${
          mobileShowChat ? "flex" : "hidden lg:flex"
        }`}
      >
        <EnquiryDetail
          enquiry={selectedEnquiry}
          buyerEnquiries={buyerSiblingEnquiries}
          onSelectEnquiry={handleSelectEnquiry}
          onMobileBack={() => setMobileShowChat(false)}
          replyText={replyText}
          onReplyChange={setReplyText}
          feedbackNotice={feedbackNotice}
          onSendResponse={handleSendResponse}
          onToggleReviewAccess={handleToggleReviewAccess}
          isUpdatingReviewAccess={isUpdatingReviewAccess}
        />
      </div>
    </div>
  );
}
