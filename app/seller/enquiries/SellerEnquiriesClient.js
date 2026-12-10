"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { Search } from "lucide-react";
import EnquiryList from "@/components/seller/enquiries/EnquiryList";
import EnquiryDetail from "@/components/seller/enquiries/EnquiryDetail";
import {
  getSellerEnquiries,
  respondToEnquiry,
  grantBuyerReviewAccess,
  hasReviewAccessFromEnquiry,
} from "@/services/enquiryApi";

function mapDbEnquiryToSellerUi(row) {
  const rawStatus = String(row.status || "SENT").toUpperCase();
  const status = rawStatus === "RESPONDED" ? "Replied" : "New";
  const created = row.updatedAt || row.createdAt;
  const dateLabel = created
    ? new Date(created).toLocaleDateString("en-IN", { dateStyle: "medium" })
    : "Recent";
  const timeLabel = created
    ? new Date(created).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    : "Recent";

  return {
    id: row.id,
    buyerName: row.buyerName || "Buyer",
    buyerType: row.buyerType || "Buyer",
    buyerLocation: row.buyerLocation || row.deliveryLocation || "India",
    buyerEmail: row.buyerEmail || "",
    buyerMobile: row.buyerMobile || "",
    productId: row.productId || "",
    productName: row.productTitle || "Product Enquiry",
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
  const [filterTab, setFilterTab] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [replyText, setReplyText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isUpdatingReviewAccess, setIsUpdatingReviewAccess] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState("");

  const loadEnquiries = useCallback(async () => {
    const res = await getSellerEnquiries().catch(() => null);
    if (res?.success && Array.isArray(res.data)) {
      const mapped = res.data.map(mapDbEnquiryToSellerUi);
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
      setFeedbackNotice("Response sent and saved to database.");
      await loadEnquiries();
      setTimeout(() => setFeedbackNotice(""), 3500);
    } else {
      setFeedbackNotice(res?.error || "Failed to send response.");
      setTimeout(() => setFeedbackNotice(""), 4000);
    }
  };

  const handleSaveDraft = () => {
    if (!replyText.trim()) return;
    setFeedbackNotice("Draft ready. Click Send response when ready to deliver.");
    setTimeout(() => setFeedbackNotice(""), 3000);
  };

  const handleToggleReviewAccess = async (grant) => {
    if (!selectedEnquiry || isUpdatingReviewAccess) return;
    setIsUpdatingReviewAccess(true);
    const res = await grantBuyerReviewAccess(selectedEnquiry.id, grant);
    setIsUpdatingReviewAccess(false);
    if (res?.success) {
      setFeedbackNotice(
        grant
          ? "Product marked as delivered. Buyer can now write a review and upload photos!"
          : "Buyer review access paused."
      );
      await loadEnquiries();
      setTimeout(() => setFeedbackNotice(""), 4000);
    } else {
      setFeedbackNotice(res?.error || "Could not update review access.");
      setTimeout(() => setFeedbackNotice(""), 4000);
    }
  };

  const newCount = enquiries.filter((e) => e.status === "New").length;
  const repliedCount = enquiries.filter((e) => e.status === "Replied").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B3C26]">
          Buyer enquiries
        </h1>
        <p className="text-xs sm:text-sm text-[#4E6D45] mt-1 font-medium">
          Enquiries and interest from buyers on your products
        </p>
      </div>

      {/* Tabs & Search Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Filter Pills */}
        <div className="flex flex-wrap p-1 bg-[#EDF3DF] border border-[#DDE7CE] rounded-xl gap-1 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setFilterTab("ALL")}
            className={`flex-1 sm:flex-initial text-center px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${filterTab === "ALL"
              ? "bg-[#C5F340] text-[#0B3C26] shadow-2xs"
              : "text-[#4E6D45] hover:text-[#0B3C26]"
              }`}
          >
            All ({enquiries.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab("NEW")}
            className={`flex-1 sm:flex-initial text-center px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${filterTab === "NEW"
              ? "bg-[#C5F340] text-[#0B3C26] shadow-2xs"
              : "text-[#4E6D45] hover:text-[#0B3C26]"
              }`}
          >
            New ({newCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab("REPLIED")}
            className={`flex-1 sm:flex-initial text-center px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${filterTab === "REPLIED"
              ? "bg-[#C5F340] text-[#0B3C26] shadow-2xs"
              : "text-[#4E6D45] hover:text-[#0B3C26]"
              }`}
          >
            Replied ({repliedCount})
          </button>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <input
            type="text"
            placeholder="Search by Buyer or product"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-3 pr-8 py-2 bg-white border border-[#DDE7CE] rounded-xl text-xs text-[#0B3C26] placeholder:text-[#7A877E] focus:outline-none focus:border-[#2D8A3E] shadow-2xs"
          />
          <Search className="w-4 h-4 text-[#54754B] absolute right-2.5 top-2.5 pointer-events-none" />
        </div>
      </div>

      {/* Split Master-Detail Layout */}
      {isLoading ? (
        <div className="bg-white border border-[#DDE7CE] rounded-2xl p-8 text-center text-xs text-[#54754B]">
          Loading buyer enquiries from database...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          <div className="lg:col-span-5 min-w-0">
            <EnquiryList
              enquiries={filteredList}
              selectedId={selectedEnquiry?.id || ""}
              onSelectEnquiry={setSelectedId}
            />
          </div>

          <div className="lg:col-span-7 min-w-0">
            <EnquiryDetail
              enquiry={selectedEnquiry}
              replyText={replyText}
              onReplyChange={setReplyText}
              feedbackNotice={feedbackNotice}
              onSaveDraft={handleSaveDraft}
              onSendResponse={handleSendResponse}
              onToggleReviewAccess={handleToggleReviewAccess}
              isUpdatingReviewAccess={isUpdatingReviewAccess}
            />
          </div>
        </div>
      )}

      {/* Explanatory Footnote */}
      <p className="text-xs text-[#6B7280] leading-relaxed">
        Communicate directly with interested buyers, answer enquiries, and share
        custom bulk pricing quotes.
      </p>
    </div>
  );
}
