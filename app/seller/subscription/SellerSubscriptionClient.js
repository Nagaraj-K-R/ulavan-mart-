"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  LockOpen,
  ArrowRight,
  CheckCircle2,
  Receipt,
  FileCheck2,
  Search,
  LayoutGrid,
  Sprout,
  Calendar,
  ChevronRight,
  Tag,
  Wallet,
} from "lucide-react";
import RenewPlanCard from "@/components/seller/subscription/RenewPlanCard";
import UnlockCategoryFlow, {
  getUnlockDocRequirements,
  resolveComplianceFieldRule,
} from "@/components/seller/subscription/UnlockCategoryFlow";
import OtherCategoryRequestCard, {
  SellerUnlockRequestsStrip,
} from "@/components/seller/subscription/OtherCategoryRequestCard";
import { useSessionUser, updateSessionUser } from "@/services/sessionAuth";
import {
  fetchActiveCategories,
  fetchSellerUnlockedCategories,
} from "@/services/categoryApi";
import { saveSellerCategories } from "@/services/categoryStorage";
import {
  getSellerProfile,
  updateSellerProfile,
  fetchSellerCategoryUnlockRequests,
  createSellerCategoryUnlockRequest,
  submitSellerCategoryUnlockDetails,
} from "@/services/sellerApi";
import {
  createRazorpayOrder,
  verifyRazorpayPayment,
  recordRazorpayFailure,
  reconcileRazorpayPayments,
  fetchCurrentUserProfile,
  fetchLiveMembershipPlans,
  fetchPaymentHistory,
  filterPaymentsByRole,
} from "@/services/paymentApi";
import { loadRazorpayScript } from "@/utils/loadRazorpay";

function SellerSubscriptionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const unlockParam = searchParams.get("unlock") || "";

  const sessionUser = useSessionUser();
  const [dbCategories, setDbCategories] = useState([]);
  const [sellerPlanPrice, setSellerPlanPrice] = useState(365);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);

  useEffect(() => {
    fetchLiveMembershipPlans()
      .then((res) => {
        if (res?.success && res.sellerAnnual) setSellerPlanPrice(res.sellerAnnual);
      })
      .catch(() => {});
  }, []);
  const [unlockedCategoryIds, setUnlockedCategoryIds] = useState([]);
  const [categorySubscriptions, setCategorySubscriptions] = useState([]);
  const [paymentCount, setPaymentCount] = useState(0);
  const [liveProfileUser, setLiveProfileUser] = useState(null);
  const [catSearch, setCatSearch] = useState("");
  const [previewCategoryName, setPreviewCategoryName] = useState("");
  const [unlockRequests, setUnlockRequests] = useState([]);
  const [isSubmittingOther, setIsSubmittingOther] = useState(false);
  const [otherError, setOtherError] = useState("");
  const [otherSuccess, setOtherSuccess] = useState("");
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);

  const loadSubscriptionData = useCallback(async () => {
    const [catRes, unlockedRes, sellerRes, userRes, histRes, reqRes] = await Promise.all([
      fetchActiveCategories().catch(() => null),
      fetchSellerUnlockedCategories().catch(() => null),
      getSellerProfile().catch(() => null),
      fetchCurrentUserProfile().catch(() => null),
      fetchPaymentHistory().catch(() => null),
      fetchSellerCategoryUnlockRequests().catch(() => null),
    ]);

    if (Array.isArray(reqRes?.data)) {
      setUnlockRequests(reqRes.data);
    }

    const cats = Array.isArray(catRes?.data)
      ? catRes.data
      : Array.isArray(catRes?.data?.categories)
      ? catRes.data.categories
      : [];
    saveSellerCategories(cats);
    setDbCategories(cats);

    const unlockedIds =
      unlockedRes?.raw?.categoryIds ||
      (Array.isArray(unlockedRes?.data)
        ? unlockedRes.data.map((item) => item.categoryId).filter(Boolean)
        : []);
    setUnlockedCategoryIds(unlockedIds);

    const subs = Array.isArray(unlockedRes?.raw?.subscriptions)
      ? unlockedRes.raw.subscriptions
      : [];
    setCategorySubscriptions(subs);

    const histRows = filterPaymentsByRole(
      Array.isArray(histRes?.data) ? histRes.data : [],
      "SELLER"
    );
    setPaymentCount(histRows.length);

    const sellerObj =
      sellerRes?.success && sellerRes.data
        ? sellerRes.data.seller ||
          sellerRes.data.profile ||
          sellerRes.data.user ||
          sellerRes.data
        : null;
    const userObj = userRes?.success && userRes.user ? userRes.user : null;

    if (sellerObj || userObj) {
      setLiveProfileUser({
        ...(userObj || {}),
        ...(sellerObj || {}),
        sellerData: {
          ...(userObj?.sellerData || {}),
          ...(sellerObj?.sellerData || {}),
        },
      });
    }
    setIsLoadingCategories(false);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      if (!isMounted) return;
      await loadSubscriptionData();
    };
    init();
    let lastSyncAt = Date.now();
    const triggerSync = (force = false) => {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      const now = Date.now();
      if (!force && now - lastSyncAt < 10000) return;
      lastSyncAt = now;
      init();
    };
    const onCatEvent = () => triggerSync(true);
    const onFocusOrVis = () => triggerSync(false);
    window.addEventListener("focus", onFocusOrVis);
    window.addEventListener("ulavan_categories_updated", onCatEvent);
    document.addEventListener("visibilitychange", onFocusOrVis);
    return () => {
      isMounted = false;
      window.removeEventListener("focus", onFocusOrVis);
      window.removeEventListener("ulavan_categories_updated", onCatEvent);
      document.removeEventListener("visibilitychange", onFocusOrVis);
    };
  }, [loadSubscriptionData]);

  const mergedUser = useMemo(() => {
    if (!liveProfileUser) return sessionUser;
    return {
      ...liveProfileUser,
      ...sessionUser,
      subType: sessionUser?.subType || liveProfileUser.subType || "",
      sellerType: sessionUser?.sellerType || liveProfileUser.sellerType || "",
      sellerTypes:
        sessionUser?.sellerTypes?.length > 0
          ? sessionUser.sellerTypes
          : liveProfileUser.sellerTypes || null,
      sellerData: {
        ...(liveProfileUser.sellerData || {}),
        ...(sessionUser?.sellerData || {}),
      },
    };
  }, [sessionUser, liveProfileUser]);

  const unlockedIdSet = useMemo(
    () => new Set(unlockedCategoryIds),
    [unlockedCategoryIds]
  );

  const expiredCategoryNameSet = useMemo(
    () =>
      new Set(
        categorySubscriptions
          .filter((s) => s.isExpired && s.name)
          .map((s) => s.name)
      ),
    [categorySubscriptions]
  );

  const unlockedCategories = useMemo(
    () =>
      dbCategories
        .filter((cat) => unlockedIdSet.has(cat.id))
        .map((cat) => cat.name),
    [dbCategories, unlockedIdSet]
  );

  const lockedCategoryCards = useMemo(
    () => dbCategories.filter((cat) => !unlockedIdSet.has(cat.id)),
    [dbCategories, unlockedIdSet]
  );

  const lockedCategoryOptions = useMemo(
    () =>
      lockedCategoryCards.map((cat) => ({
        value: cat.name,
        label: cat.name,
      })),
    [lockedCategoryCards]
  );

  const normalizedUnlockParam = useMemo(() => {
    if (!unlockParam || dbCategories.length === 0) return "";
    const target = unlockParam.trim().toLowerCase();
    const matched = dbCategories.find(
      (cat) =>
        cat.name?.trim().toLowerCase() === target ||
        cat.id?.trim().toLowerCase() === target
    );
    return matched ? matched.name : "";
  }, [unlockParam, dbCategories]);

  // Scope manual selection & unlock result to current URL param so stale state never overrides ?unlock=
  const [manualSelection, setManualSelection] = useState(null);
  const [uploadedDocs, setUploadedDocs] = useState({});
  const [onboardingDetails, setOnboardingDetails] = useState({});
  const [showComplianceErrors, setShowComplianceErrors] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [unlockResult, setUnlockResult] = useState(null);

  const effectiveManualCategory =
    manualSelection && manualSelection.forParam === unlockParam
      ? manualSelection.value
      : null;

  const activeUnlockResult =
    unlockResult && unlockResult.forParam === unlockParam ? unlockResult : null;

  const activeUnlockCategory = useMemo(() => {
    if (activeUnlockResult) return activeUnlockResult.category;
    if (effectiveManualCategory === "__NONE__") return "";
    if (effectiveManualCategory) return effectiveManualCategory;
    if (normalizedUnlockParam && !unlockedCategories.includes(normalizedUnlockParam)) {
      return normalizedUnlockParam;
    }
    return "";
  }, [
    effectiveManualCategory,
    normalizedUnlockParam,
    unlockedCategories,
    activeUnlockResult,
  ]);

  const requestedAlreadyUnlocked =
    !activeUnlockResult &&
    !effectiveManualCategory &&
    Boolean(normalizedUnlockParam) &&
    unlockedCategories.includes(normalizedUnlockParam)
      ? normalizedUnlockParam
      : "";

  const activeUnlockCategoryObj = useMemo(() => {
    if (!activeUnlockCategory) return null;
    return (
      dbCategories.find((cat) => cat.name === activeUnlockCategory) || null
    );
  }, [dbCategories, activeUnlockCategory]);

  const activeUnlockRequest = useMemo(() => {
    if (!activeUnlockCategoryObj && !activeUnlockCategory) return null;
    const catId = activeUnlockCategoryObj?.id || "";
    const catNameLower = String(activeUnlockCategoryObj?.name || activeUnlockCategory || "").trim().toLowerCase();
    return (
      unlockRequests.find((r) => {
        const targetId = r.resolvedCategoryId || r.businessContext?.targetCategoryId || "";
        const targetName = String(r.resolvedCategoryName || r.businessContext?.targetCategoryName || r.requestedName || "").trim().toLowerCase();
        if (catId && targetId === catId) return true;
        return Boolean(catNameLower && targetName === catNameLower);
      }) || null
    );
  }, [unlockRequests, activeUnlockCategoryObj, activeUnlockCategory]);

  const activeUnlockStage = String(activeUnlockRequest?.businessContext?.stage || "NONE").toUpperCase();
  const isOtherMode = unlockParam === "__OTHER__" || effectiveManualCategory === "__OTHER__";

  const savedCtxDocs =
    activeUnlockRequest?.businessContext?.uploadedDocs &&
    typeof activeUnlockRequest.businessContext.uploadedDocs === "object"
      ? activeUnlockRequest.businessContext.uploadedDocs
      : {};
  const savedCtxDetails =
    activeUnlockRequest?.businessContext?.complianceDetails &&
    typeof activeUnlockRequest.businessContext.complianceDetails === "object"
      ? activeUnlockRequest.businessContext.complianceDetails
      : {};

  const effectiveUploadedDocs = Object.fromEntries(
    Object.entries({ ...savedCtxDocs, ...uploadedDocs }).filter(([, v]) => Boolean(v))
  );
  const effectiveOnboardingDetails = { ...savedCtxDetails, ...onboardingDetails };

  const handleSubmitOtherCategory = async ({ categoryName, description }) => {
    setIsSubmittingOther(true);
    setOtherError("");
    setOtherSuccess("");
    try {
      const res = await createSellerCategoryUnlockRequest({
        isOther: true,
        categoryName,
        description,
      });
      if (!res?.success) {
        setOtherError(res?.error || res?.message || "Failed to send request to Admin.");
        return false;
      }
      await loadSubscriptionData();
      setOtherSuccess(
        res.message || `Request for "${categoryName}" saved in database and sent to Admin!`
      );
      return true;
    } catch (err) {
      setOtherError(err?.message || "Network error submitting request.");
      return false;
    } finally {
      setIsSubmittingOther(false);
    }
  };

  const handleSubmitForAdminApproval = async () => {
    if (!activeUnlockCategoryObj) return;
    if (!areDocsUploaded) {
      setPaymentError("Please upload all required verification documents first.");
      return;
    }
    if (missingComplianceLabels.length > 0) {
      setShowComplianceErrors(true);
      setPaymentError(`Please complete required field(s): ${missingComplianceLabels.join(", ")}`);
      return;
    }
    setShowComplianceErrors(false);
    setPaymentError("");
    setPaymentNotice("");
    setIsSubmittingApproval(true);
    try {
      const res =
        activeUnlockRequest && activeUnlockRequest.id
          ? await submitSellerCategoryUnlockDetails(activeUnlockRequest.id, {
              complianceDetails: effectiveOnboardingDetails,
              uploadedDocs: effectiveUploadedDocs,
            })
          : await createSellerCategoryUnlockRequest({
              isOther: false,
              categoryId: activeUnlockCategoryObj.id,
              categoryName: activeUnlockCategoryObj.name,
              complianceDetails: effectiveOnboardingDetails,
              uploadedDocs: effectiveUploadedDocs,
            });
      if (!res?.success) {
        setPaymentError(res?.error || res?.message || "Failed to submit for Admin approval.");
        return;
      }
      await loadSubscriptionData();
      setPaymentNotice(
        res.message || "Submitted! Waiting for Admin approval to enable payment."
      );
    } catch (err) {
      setPaymentError(err?.message || "Failed to submit details for approval.");
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  const activeCategoryPriceRupees = useMemo(() => {
    if (activeUnlockCategoryObj?.priceInPaise) {
      return Math.round(Number(activeUnlockCategoryObj.priceInPaise) / 100);
    }
    return sellerPlanPrice;
  }, [activeUnlockCategoryObj, sellerPlanPrice]);

  const planPriceLabel = `₹${activeCategoryPriceRupees}`;

  const docRequirements = useMemo(
    () => getUnlockDocRequirements(activeUnlockCategoryObj),
    [activeUnlockCategoryObj]
  );

  const areDocsUploaded = activeUnlockCategoryObj
    ? docRequirements
        .filter((d) => d.required)
        .every((d) => Boolean(effectiveUploadedDocs[d.docType]))
    : false;

  const complianceSchema = Array.isArray(activeUnlockCategoryObj?.onboardingSchema)
    ? activeUnlockCategoryObj.onboardingSchema
    : [];
  const complianceChecklist = complianceSchema
    .map((f) => {
      let completed = true;
      let label = f.label || f.key;
      if (f.type === "yesno") {
        const val = effectiveOnboardingDetails?.[f.key] ?? "No";
        if (val === "Yes" && f.followUpKey) {
          const clean = String(effectiveOnboardingDetails?.[f.followUpKey] ?? "").trim();
          const rule = resolveComplianceFieldRule(f, true);
          if (f.required && !clean) {
            completed = false;
            label = f.followUpLabel || f.label || f.key;
          } else if (clean && rule.exactLength && clean.length !== rule.exactLength) {
            completed = false;
            label = `${f.followUpLabel || f.label || f.key} (${rule.exactLength} ${rule.mode === "digits" ? "digits" : "chars"})`;
          }
        }
      } else {
        const clean = String(effectiveOnboardingDetails?.[f.key] ?? "").trim();
        const rule = resolveComplianceFieldRule(f, false);
        if (f.required && !clean) {
          completed = false;
        } else if (clean && f.type !== "date" && f.type !== "select" && rule.exactLength && clean.length !== rule.exactLength) {
          completed = false;
          label = `${f.label || f.key} (${rule.exactLength} ${rule.mode === "digits" ? "digits" : "chars"})`;
        }
      }
      return {
        key: f.key,
        label,
        completed,
      };
    });

  const missingComplianceLabels = complianceChecklist
    .filter((c) => !c.completed)
    .map((c) => c.label);

  const areRequiredDocsReady =
    Boolean(activeUnlockCategoryObj) &&
    areDocsUploaded &&
    missingComplianceLabels.length === 0;

  const handleSelectUnlockCategory = (catName) => {
    setManualSelection({ forParam: catName, value: catName });
    setUploadedDocs({});
    setOnboardingDetails({});
    setShowComplianceErrors(false);
    setPaymentError("");
    setPaymentNotice("");
    setUnlockResult(null);
    router.replace(`/seller/subscription?unlock=${encodeURIComponent(catName)}`, {
      scroll: false,
    });
  };

  const handleClearUnlock = () => {
    setManualSelection({ forParam: "", value: "__NONE__" });
    setUploadedDocs({});
    setOnboardingDetails({});
    setShowComplianceErrors(false);
    setPaymentError("");
    setPaymentNotice("");
    setUnlockResult(null);
    router.replace("/seller/subscription", { scroll: false });
  };

  const handleOnboardingDetailChange = (key, value) => {
    setPaymentError("");
    setOnboardingDetails((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const syncVerifiedUnlockToSession = async (categoryObj) => {
    updateSessionUser((existing) => {
      const prevNames = Array.isArray(existing.sellerData?.sellerTypes)
        ? existing.sellerData.sellerTypes
        : [];
      const mergedNames = Array.from(new Set([...prevNames, categoryObj.name]));
      return {
        ...existing,
        isPaid: true,
        sellerPaid: true,
        sellerData: {
          ...(existing.sellerData || {}),
          sellerTypes: mergedNames,
          unlockedDocuments: {
            ...(existing.sellerData?.unlockedDocuments || {}),
            [categoryObj.name]: uploadedDocs,
          },
        },
      };
    });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("ulavan_categories_updated"));
    }

    await updateSellerProfile({
      unlockedDocuments: {
        ...(mergedUser?.sellerData?.unlockedDocuments || {}),
        [categoryObj.name]: uploadedDocs,
      },
    }).catch(() => {});
  };

  const handlePay = async () => {
    setPaymentError("");
    setPaymentNotice("");

    if (!activeUnlockCategoryObj) return;

    if (activeUnlockStage !== "APPROVED_FOR_PAYMENT") {
      setPaymentError(
        "Admin approval is required before paying. Please submit your documents & details for review first."
      );
      return;
    }

    if (!areDocsUploaded) {
      setPaymentError(
        "Please upload all required verification documents before paying."
      );
      return;
    }

    if (missingComplianceLabels.length > 0) {
      setShowComplianceErrors(true);
      setPaymentError(
        `Please complete required field(s): ${missingComplianceLabels.join(", ")}`
      );
      if (typeof document !== "undefined") {
        document
          .getElementById("unlock-compliance-section")
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    setShowComplianceErrors(false);

    setIsProcessingPayment(true);
    setPaymentNotice("Initializing secure Razorpay checkout...");

    try {
      // Do NOT call submitApplication() here — doing so overwrites an approved seller's
      // profile status to "Pending Review" and creates a duplicate PENDING_REVIEW application
      // that blocks Razorpay order creation. Unlock details are already persisted & approved
      // inside public.category_requests (flow: "CATEGORY_UNLOCK", stage: "APPROVED_FOR_PAYMENT").
      const orderRes = await createRazorpayOrder([activeUnlockCategoryObj.id]);
      const orderData = orderRes?.data || orderRes?.raw?.data || orderRes;
      const orderId = orderData?.orderId || orderData?.id;

      if (!orderRes?.success || !orderId) {
        throw new Error(
          orderRes?.error ||
            "Unable to create Razorpay payment order. Please try again."
        );
      }

      const razorpayKey =
        orderData?.keyId ||
        orderData?.key ||
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      const isLoaded = razorpayKey ? await loadRazorpayScript() : false;

      if (
        !isLoaded ||
        !razorpayKey ||
        typeof window === "undefined" ||
        !window.Razorpay
      ) {
        throw new Error(
          "Razorpay checkout could not be loaded. Check your connection and try again."
        );
      }

      const categorySnapshot = activeUnlockCategoryObj;
      const priceSnapshot = activeCategoryPriceRupees;

      let unlockHandlerInvoked = false;
      const options = {
        key: razorpayKey,
        amount: orderData?.amount || priceSnapshot * 100,
        currency: orderData?.currency || "INR",
        name: "Ulavan Santhai",
        description: `Unlock Classification (${categorySnapshot.name})`,
        image: "/images/ulavan-santhai-emblem@2x.png",
        order_id: orderId,
        retry: { enabled: true, max_count: 4 },
        prefill: {
          name: mergedUser?.name || "",
          email: mergedUser?.email || "",
          contact: mergedUser?.mobile || "",
        },
        theme: { color: "#0B3C26" },
        handler: async function (response) {
          unlockHandlerInvoked = true;
          try {
            setPaymentNotice("Verifying payment signature...");
            const verifyRes = await verifyRazorpayPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              paymentMethod: response.method || "RAZORPAY_ONLINE",
            });

            if (!verifyRes?.success) {
              throw new Error(
                verifyRes?.error ||
                  "Payment signature verification failed. Please contact support."
              );
            }

            await syncVerifiedUnlockToSession(categorySnapshot);
            await loadSubscriptionData();

            setUnlockResult({
              forParam: categorySnapshot.name,
              category: categorySnapshot.name,
              transactionId:
                response.razorpay_payment_id || verifyRes?.data?.paymentId || orderId,
              invoiceNumber:
                verifyRes?.data?.paymentId || response.razorpay_order_id || orderId,
              totalAmount: priceSnapshot,
              paymentDate: new Date().toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              }),
            });
            setPaymentNotice(
              `"${categorySnapshot.name}" unlocked! You can now add products under this category.`
            );
          } catch (verifyErr) {
            setPaymentError(
              verifyErr?.message ||
                "Payment verification failed. Please check Billing for status."
            );
            setPaymentNotice("");
          } finally {
            setIsProcessingPayment(false);
          }
        },
        modal: {
          ondismiss: async function () {
            if (!unlockHandlerInvoked) {
              const rec = await reconcileRazorpayPayments().catch(() => null);
              if (rec?.success && (rec?.data?.reconciledCount > 0 || rec?.raw?.reconciledCount > 0)) {
                await syncVerifiedUnlockToSession(categorySnapshot);
                await loadSubscriptionData();
                setUnlockResult({
                  forParam: categorySnapshot.name,
                  category: categorySnapshot.name,
                  transactionId: orderId,
                  invoiceNumber: orderId,
                  totalAmount: priceSnapshot,
                  paymentDate: new Date().toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }),
                });
                setPaymentNotice(
                  `"${categorySnapshot.name}" unlocked! You can now add products under this category.`
                );
              }
            }
            setIsProcessingPayment(false);
            if (!unlockHandlerInvoked) setPaymentNotice("");
          },
        },
      };

      const rzp = new window.Razorpay(options);
      if (typeof rzp.on === "function") {
        rzp.on("payment.failed", function (resp) {
          const failMsg =
            resp?.error?.description ||
            resp?.error?.reason ||
            "Payment failed. Please retry or try a different payment method.";
          recordRazorpayFailure({
            orderId: resp?.error?.metadata?.order_id || orderId,
            paymentId: resp?.error?.metadata?.payment_id,
            reason: failMsg,
          }).catch(() => {});
          setPaymentError(failMsg);
          setPaymentNotice("");
          setIsProcessingPayment(false);
        });
      }
      rzp.open();
    } catch (err) {
      setPaymentError(err?.message || "Payment failed. Please try again.");
      setPaymentNotice("");
      setIsProcessingPayment(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#0B3C26]">
            Subscription Dashboard
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[#4B5E52] mt-0.5">
            {activeUnlockCategory
              ? `Complete verification details and pay ${planPriceLabel} to unlock ${activeUnlockCategory}`
              : "Manage your subscription, claim categories and track your access"}
          </p>
        </div>

        <Link
          href="/seller/billing"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-[#F4FAF0] text-[#11472C] border border-[#D6E8CA] text-xs font-extrabold shadow-2xs transition-colors shrink-0"
        >
          <Receipt className="w-3.5 h-3.5 text-[#68B82B]" />
          <span>Billing &amp; Active Plans</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* 3-Card Summary Strip */}
      {(() => {
        const activeSubs = categorySubscriptions.filter((s) => !s.isExpired);
        const expiredSubs = categorySubscriptions.filter((s) => s.isExpired);
        const nearestDays =
          activeSubs.length > 0
            ? [...activeSubs].sort((a, b) => (a.daysRemaining ?? 365) - (b.daysRemaining ?? 365))[0]
                ?.daysRemaining ?? 365
            : null;

        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-[#ECF8DF] border border-[#D6E8CA] rounded-2xl p-3.5 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] flex items-center gap-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#DCF2C8] text-[#11472C] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-[#1B5E3A]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#1B5E3A]">
                  Active Categories
                </div>
                <div className="text-xl sm:text-[22px] leading-tight font-extrabold tabular-nums text-[#0B3C26] mt-0.5">
                  {isLoadingCategories ? "—" : activeSubs.length || unlockedCategories.length}
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-sky-50 border border-[#D6E8CA] rounded-2xl p-3.5 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] flex items-center gap-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#0369A1]">
                  {expiredSubs.length > 0 ? "Needs Renewal" : "Next Plan Expiry"}
                </div>
                <div className="text-lg sm:text-xl leading-tight font-extrabold tabular-nums text-[#0B3C26] truncate mt-0.5">
                  {isLoadingCategories
                    ? "—"
                    : expiredSubs.length > 0
                    ? `${expiredSubs.length} Expired`
                    : nearestDays !== null
                    ? `${nearestDays} days left`
                    : "No active plan"}
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-amber-50 border border-[#D6E8CA] rounded-2xl p-3.5 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] flex items-center gap-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#92400E]">
                  Total Payments
                </div>
                <div className="text-xl sm:text-[22px] leading-tight font-extrabold tabular-nums text-[#0B3C26] mt-0.5">
                  {isLoadingCategories ? "—" : paymentCount}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Loading Indicator when resolving URL ?unlock= param */}
      {isLoadingCategories && (
        <div className="bg-white border border-[#DDE7CE] rounded-2xl p-6 text-xs text-[#4E6D45]">
          {unlockParam ? (
            <>
              Loading requirements for{" "}
              <strong className="text-[#0B3C26]">{unlockParam}</strong>...
            </>
          ) : (
            "Loading available categories..."
          )}
        </div>
      )}

      {/* Request New Category ("Other") Flow */}
      {!isLoadingCategories && isOtherMode && (
        <div className="space-y-5">
          <OtherCategoryRequestCard
            onSubmit={handleSubmitOtherCategory}
            onBack={handleClearUnlock}
            isSubmitting={isSubmittingOther}
            error={otherError}
            successMsg={otherSuccess}
          />
          <SellerUnlockRequestsStrip
            requests={unlockRequests}
            onOpenCategory={handleSelectUnlockCategory}
          />
        </div>
      )}

      {/* Selected Category Unlock Workspace */}
      {!isLoadingCategories && !isOtherMode && (activeUnlockCategory || requestedAlreadyUnlocked) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          <div className="lg:col-span-7 min-w-0">
            <UnlockCategoryFlow
              unlockCategory={activeUnlockCategory}
              categoryObj={activeUnlockCategoryObj}
              planPrice={planPriceLabel}
              lockedCategoryOptions={lockedCategoryOptions}
              unlockedCategories={unlockedCategories}
              requestedAlreadyUnlocked={requestedAlreadyUnlocked}
              onSelectCategory={handleSelectUnlockCategory}
              onClearUnlock={handleClearUnlock}
              uploadedDocs={effectiveUploadedDocs}
              onUploadSuccess={(docType, doc) => {
                setPaymentError("");
                setUploadedDocs((prev) => ({ ...prev, [docType]: doc }));
              }}
              onRemoveDoc={(docType) =>
                setUploadedDocs((prev) => ({ ...prev, [docType]: null }))
              }
              onboardingDetails={effectiveOnboardingDetails}
              onOnboardingDetailChange={handleOnboardingDetailChange}
              showComplianceErrors={showComplianceErrors}
              docRequirements={docRequirements}
              areDocsUploaded={areDocsUploaded}
              missingComplianceLabels={missingComplianceLabels}
              areRequiredDocsReady={areRequiredDocsReady}
              unlockStage={activeUnlockStage}
              adminNotes={activeUnlockRequest?.adminNotes || ""}
              onSubmitForApproval={handleSubmitForAdminApproval}
              isSubmittingApproval={isSubmittingApproval}
              unlockResult={activeUnlockResult}
            />
          </div>

          {activeUnlockCategory && (
            <div className="lg:col-span-5 min-w-0">
              <RenewPlanCard
                planPrice={planPriceLabel}
                unlockCategory={activeUnlockCategory}
                docRequirements={docRequirements}
                uploadedDocs={effectiveUploadedDocs}
                areDocsUploaded={areDocsUploaded}
                complianceChecklist={complianceChecklist}
                missingComplianceLabels={missingComplianceLabels}
                areRequiredDocsReady={areRequiredDocsReady}
                unlockStage={activeUnlockStage}
                onPay={handlePay}
                isProcessing={isProcessingPayment}
                paymentNotice={paymentNotice}
                paymentError={paymentError}
                unlockResult={activeUnlockResult}
              />
            </div>
          )}
        </div>
      )}

      {/* Clean Browse Mode: Active Categories on Top + 2-Col Available & Plan Details */}
      {!isLoadingCategories && !isOtherMode && !activeUnlockCategory && !requestedAlreadyUnlocked && (() => {
        const filteredLocked = lockedCategoryCards.filter((cat) => {
          if (!catSearch.trim()) return true;
          const q = catSearch.trim().toLowerCase();
          return (
            String(cat.name || "").toLowerCase().includes(q) ||
            String(cat.description || "").toLowerCase().includes(q)
          );
        });
        const selectedCat =
          filteredLocked.find((c) => c.name === previewCategoryName) ||
          filteredLocked[0] ||
          lockedCategoryCards[0] ||
          null;
        const selectedPrice = selectedCat?.priceInPaise
          ? Math.round(Number(selectedCat.priceInPaise) / 100)
          : 365;
        const selectedDocsCount = Array.isArray(selectedCat?.requiredDocuments)
          ? selectedCat.requiredDocuments.length
          : 0;
        const selectedExpired = selectedCat ? expiredCategoryNameSet.has(selectedCat.name) : false;

        return (
          <div className="space-y-5">
            {/* TOP: Live DB Category Unlock & "Other" Requests Status */}
            <SellerUnlockRequestsStrip
              requests={unlockRequests}
              onOpenCategory={handleSelectUnlockCategory}
            />

            {/* "Other" Request New Classification Trigger Card */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="text-sm font-extrabold text-amber-950">
                  Don&apos;t see your category? Request &ldquo;Other&rdquo;
                </div>
                <p className="text-xs text-amber-900/80">
                  Ask Admin to create a new category with required documents &amp; details. After Admin approves your submission, payment unlocks.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSelectUnlockCategory("__OTHER__")}
                className="shrink-0 px-4 py-2.5 rounded-xl bg-[#11472C] hover:bg-[#0B311E] text-white text-xs font-extrabold cursor-pointer transition-colors"
              >
                + Request New Category (Other)
              </button>
            </div>

            {/* TOP: Your Active Categories */}
            {unlockedCategories.length > 0 && (
              <div className="bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-[#11472C] text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </span>
                    <span className="text-sm sm:text-[15px] font-extrabold text-[#0B3C26]">
                      Your Active Categories ({unlockedCategories.length})
                    </span>
                  </div>
                  <Link
                    href="/seller/billing"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F4FAF0] hover:bg-[#E6F4DE] border border-[#D6E8CA] text-xs font-bold text-[#11472C] transition-colors shrink-0"
                  >
                    <span>View All Plans</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {unlockedCategories.map((catName) => (
                    <Link
                      key={catName}
                      href="/seller/billing"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#FAFDF8] hover:bg-[#EBF8E1] border border-[#D6E8CA] text-xs font-bold text-[#0B3C26] transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#1B5E3A] shrink-0" />
                      <span className="text-[12.5px] font-bold text-[#0B3C26]">{catName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#DDF5C6] text-[#11472C] text-[10.5px] font-extrabold">
                        Active
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Main 2-Column Split: Available Categories (Left) + Plan Details (Right) */}
            {lockedCategoryCards.length === 0 ? (
              <div className="bg-white border border-[#D6E8CA] rounded-2xl p-8 text-center space-y-3 shadow-[0_6px_20px_rgba(17,71,44,0.05)]">
                <CheckCircle2 className="w-8 h-8 text-[#2D8A3E] mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-extrabold text-[#0B3C26]">
                    All active categories are unlocked!
                  </p>
                  <p className="text-xs text-[#586B5E]">
                    You can list products across every active category or review your plans in Billing.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <Link
                    href="/seller/products/add"
                    className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#11472C] to-[#2D7A3A] text-white text-xs font-extrabold transition-all"
                  >
                    Add Product &rarr;
                  </Link>
                  <Link
                    href="/seller/billing"
                    className="px-5 py-2.5 rounded-full bg-white hover:bg-[#F4FAF0] border border-[#D6E8CA] text-[#11472C] text-xs font-bold transition-colors"
                  >
                    View Billing
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left: Available Categories List */}
                <div className="lg:col-span-7 bg-white border border-[#D6E8CA] rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_rgba(17,71,44,0.05)] space-y-4 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-[#E6F4DE] text-[#1B5E3A] flex items-center justify-center shrink-0">
                        <LayoutGrid className="w-4 h-4" />
                      </span>
                      <div>
                        <h2 className="text-[15px] sm:text-base font-extrabold text-[#0B3C26]">
                          Available Categories
                        </h2>
                        <p className="text-xs font-medium text-[#586B5E]">
                          Choose a category to unlock
                        </p>
                      </div>
                    </div>

                    <div className="relative w-full sm:w-56">
                      <Search className="w-3.5 h-3.5 text-[#586B5E] absolute left-3 top-2.5 pointer-events-none" />
                      <input
                        type="text"
                        value={catSearch}
                        onChange={(e) => setCatSearch(e.target.value)}
                        placeholder="Search categories..."
                        className="w-full pl-8 pr-3 py-2 bg-[#F4FAF0] border border-[#D6E8CA] rounded-full text-xs text-[#0B3C26] placeholder:text-[#6B7D71] focus:outline-none focus:bg-white focus:border-[#68B82B]"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {filteredLocked.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#586B5E] bg-[#F8FCF5] rounded-xl border border-[#E2EBE0]">
                        No matching categories found.
                      </div>
                    ) : (
                      filteredLocked.map((cat) => {
                        const priceRupees = cat.priceInPaise
                          ? Math.round(Number(cat.priceInPaise) / 100)
                          : 365;
                        const isSelected = selectedCat?.id === cat.id;
                        const isExpired = expiredCategoryNameSet.has(cat.name);

                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setPreviewCategoryName(cat.name)}
                            className={`w-full text-left p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all cursor-pointer ${
                              isSelected
                                ? "bg-[#F4FCEB] border-[#68B82B] shadow-[0_4px_14px_rgba(104,184,43,0.12)]"
                                : "bg-white border-[#E2EBE0] hover:border-[#B7DB9E] hover:bg-[#FAFDF8]"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? "border-[#11472C]"
                                    : "border-[#C8D8BE]"
                                }`}
                              >
                                {isSelected && (
                                  <span className="w-2.5 h-2.5 rounded-full bg-[#11472C]" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className={`text-[13.5px] sm:text-sm truncate ${
                                      isSelected ? "font-extrabold text-[#0B3C26]" : "font-bold text-[#152B1E]"
                                    }`}
                                  >
                                    {cat.name}
                                  </span>
                                  {isExpired && (
                                    <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">
                                      Expired
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11.5px] font-normal text-[#586B5E] truncate mt-0.5">
                                  {cat.description || "Unlock this category for 1 year to list products."}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="px-2.5 py-1 rounded-full bg-[#DDF5C6] border border-[#B7DB9E] text-[#11472C] text-[11.5px] font-extrabold tabular-nums">
                                ₹{priceRupees} / year
                              </span>
                              <ChevronRight className="w-4 h-4 text-[#586B5E]" />
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right: Plan Details Panel */}
                {selectedCat && (
                  <div className="lg:col-span-5 bg-white border border-[#D6E8CA] rounded-2xl p-5 shadow-[0_8px_24px_rgba(17,71,44,0.06)] space-y-5 min-w-0 lg:sticky lg:top-20">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#EEF5EA]">
                      <span className="w-12 h-12 rounded-full bg-[#E6F4DE] border border-[#B7DB9E] text-[#11472C] flex items-center justify-center shrink-0">
                        <Sprout className="w-6 h-6" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-extrabold text-[#0B3C26] truncate">
                          {selectedCat.name}
                        </h3>
                        <p className="text-xs text-[#586B5E] line-clamp-2 mt-0.5">
                          {selectedCat.description || "Verified agricultural category listing access"}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#1B5E3A]">
                        Plan Details
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-[12.5px] text-[#586B5E] font-medium">
                            <span className="w-6 h-6 rounded-lg bg-[#E6F4DE] text-[#1B5E3A] flex items-center justify-center">
                              <Calendar className="w-3.5 h-3.5" />
                            </span>
                            Validity
                          </span>
                          <span className="text-[13px] font-extrabold tabular-nums text-[#0B3C26]">1 Year</span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-[12.5px] text-[#586B5E] font-medium">
                            <span className="w-6 h-6 rounded-lg bg-[#E6F4DE] text-[#1B5E3A] flex items-center justify-center">
                              <FileCheck2 className="w-3.5 h-3.5" />
                            </span>
                            Documents Required
                          </span>
                          <span className="text-[12.5px] font-bold text-[#0B3C26] text-right">
                            {selectedDocsCount === 0
                              ? "No extra documents required"
                              : `${selectedDocsCount} doc${selectedDocsCount === 1 ? "" : "s"} required`}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-[12.5px] text-[#586B5E] font-medium">
                            <span className="w-6 h-6 rounded-lg bg-[#E6F4DE] text-[#1B5E3A] flex items-center justify-center">
                              <Tag className="w-3.5 h-3.5" />
                            </span>
                            Price
                          </span>
                          <span className="text-[13.5px] font-extrabold tabular-nums text-[#11472C]">
                            ₹{selectedPrice} / year
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#F4FAF0] border border-[#D6E8CA] rounded-xl p-3 flex items-center gap-2 text-xs text-[#1B5E3A] font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-[#68B82B] shrink-0" />
                      <span>Get access to this category and start selling today!</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectUnlockCategory(selectedCat.name)}
                      className="w-full py-3 px-5 rounded-xl bg-[#11472C] hover:bg-[#0B311E] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(17,71,44,0.22)] transition-all cursor-pointer"
                    >
                      <LockOpen className="w-4 h-4 text-[#D4F54A]" />
                      <span>{selectedExpired ? "Continue to Renew" : "Continue to Unlock"}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}

export default function SellerSubscriptionPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-[#54754B]">
          Loading subscription categories...
        </div>
      }
    >
      <SellerSubscriptionContent />
    </Suspense>
  );
}
