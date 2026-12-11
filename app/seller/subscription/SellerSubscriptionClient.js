"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LockOpen, ArrowRight, CheckCircle2, Receipt, FileCheck2 } from "lucide-react";
import RenewPlanCard from "@/components/seller/subscription/RenewPlanCard";
import UnlockCategoryFlow, {
  getUnlockDocRequirements,
} from "@/components/seller/subscription/UnlockCategoryFlow";
import { useSessionUser } from "@/services/sessionAuth";
import {
  fetchActiveCategories,
  fetchSellerUnlockedCategories,
} from "@/services/categoryApi";
import { getSellerProfile, updateSellerProfile } from "@/services/sellerApi";
import { submitApplication } from "@/services/onboardingApi";
import {
  createRazorpayOrder,
  verifyRazorpayPayment,
  recordRazorpayFailure,
  reconcileRazorpayPayments,
  fetchCurrentUserProfile,
  fetchLiveMembershipPlans,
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
  const [liveProfileUser, setLiveProfileUser] = useState(null);

  const loadSubscriptionData = useCallback(async () => {
    const [catRes, unlockedRes, sellerRes, userRes] = await Promise.all([
      fetchActiveCategories().catch(() => null),
      fetchSellerUnlockedCategories().catch(() => null),
      getSellerProfile().catch(() => null),
      fetchCurrentUserProfile().catch(() => null),
    ]);

    const cats = Array.isArray(catRes?.data)
      ? catRes.data
      : Array.isArray(catRes?.data?.categories)
      ? catRes.data.categories
      : [];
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
    return () => {
      isMounted = false;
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
        cat.code?.trim().toLowerCase() === target ||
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

  const areDocsUploaded = useMemo(() => {
    if (!activeUnlockCategoryObj) return false;
    return docRequirements
      .filter((d) => d.required)
      .every((d) => Boolean(uploadedDocs[d.docType]));
  }, [activeUnlockCategoryObj, docRequirements, uploadedDocs]);

  const complianceChecklist = useMemo(() => {
    if (!activeUnlockCategoryObj) return [];
    const schema = Array.isArray(activeUnlockCategoryObj.onboardingSchema)
      ? activeUnlockCategoryObj.onboardingSchema
      : [];
    return schema
      .filter((f) => f.required)
      .map((f) => {
        let completed = false;
        let label = f.label || f.key;
        if (f.type === "yesno") {
          const val = onboardingDetails?.[f.key] ?? "No";
          if (val === "Yes" && f.followUpKey) {
            completed = Boolean(String(onboardingDetails?.[f.followUpKey] ?? "").trim());
            if (!completed) {
              label = f.followUpLabel || f.label || f.key;
            }
          } else {
            completed = true;
          }
        } else {
          completed = Boolean(String(onboardingDetails?.[f.key] ?? "").trim());
        }
        return {
          key: f.key,
          label,
          completed,
        };
      });
  }, [activeUnlockCategoryObj, onboardingDetails]);

  const missingComplianceLabels = useMemo(
    () => complianceChecklist.filter((c) => !c.completed).map((c) => c.label),
    [complianceChecklist]
  );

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
    if (typeof window !== "undefined") {
      try {
        const stored =
          sessionStorage.getItem("ulavan_user") ||
          sessionStorage.getItem("ulavan_registered_user") ||
          localStorage.getItem("ulavan_registered_user");
        if (stored) {
          const existing = JSON.parse(stored);
          const prevNames = Array.isArray(existing.sellerData?.sellerTypes)
            ? existing.sellerData.sellerTypes
            : [];
          const mergedNames = Array.from(new Set([...prevNames, categoryObj.name]));
          const updatedUser = {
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
          sessionStorage.setItem("ulavan_user", JSON.stringify(updatedUser));
          sessionStorage.setItem("ulavan_registered_user", JSON.stringify(updatedUser));
          localStorage.setItem("ulavan_registered_user", JSON.stringify(updatedUser));
        }
        window.dispatchEvent(new Event("ulavan_session_updated"));
        window.dispatchEvent(new Event("ulavan_categories_updated"));
      } catch {
        // ignore local session cache errors
      }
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
    setPaymentNotice("Saving verification details & initializing Razorpay checkout...");

    try {
      const now = new Date();
      const applicationId = `US_UNLOCK_${Date.now().toString().slice(-6)}`;

      await submitApplication({
        applicationId,
        role: "SELLER",
        subType: activeUnlockCategoryObj.name,
        account: mergedUser,
        selectedCategories: [activeUnlockCategoryObj.id],
        selectedSellerTypes: [activeUnlockCategoryObj.name],
        profile: {
          ...(mergedUser?.sellerData || {}),
          ...onboardingDetails,
        },
        documents: uploadedDocs,
        status: "pending_payment",
        submittedAt: now.toISOString(),
      }).catch(() => {});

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
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B3C26]">
            Subscription · Unlock categories
          </h1>
          <p className="text-xs text-[#4E6D45] mt-0.5">
            {activeUnlockCategory
              ? `Complete verification details and pay ${planPriceLabel} to unlock ${activeUnlockCategory}`
              : "Choose a locked category to claim and unlock it for your Seller storefront"}
          </p>
        </div>

        <Link
          href="/seller/billing"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-[#F5F7EC] text-[#0B3C26] border border-[#DDE7CE] text-xs font-bold shadow-2xs transition-colors shrink-0"
        >
          <Receipt className="w-3.5 h-3.5 text-[#2D8A3E]" />
          <span>Billing &amp; Active Plans</span>
        </Link>
      </div>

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

      {/* Selected Category Unlock Workspace */}
      {!isLoadingCategories && (activeUnlockCategory || requestedAlreadyUnlocked) && (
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
              uploadedDocs={uploadedDocs}
              onUploadSuccess={(docType, doc) => {
                setPaymentError("");
                setUploadedDocs((prev) => ({ ...prev, [docType]: doc }));
              }}
              onRemoveDoc={(docType) =>
                setUploadedDocs((prev) => {
                  const next = { ...prev };
                  delete next[docType];
                  return next;
                })
              }
              onboardingDetails={onboardingDetails}
              onOnboardingDetailChange={handleOnboardingDetailChange}
              showComplianceErrors={showComplianceErrors}
              docRequirements={docRequirements}
              areDocsUploaded={areDocsUploaded}
              missingComplianceLabels={missingComplianceLabels}
              areRequiredDocsReady={areRequiredDocsReady}
              unlockResult={activeUnlockResult}
            />
          </div>

          {activeUnlockCategory && (
            <div className="lg:col-span-5 min-w-0">
              <RenewPlanCard
                planPrice={planPriceLabel}
                unlockCategory={activeUnlockCategory}
                docRequirements={docRequirements}
                uploadedDocs={uploadedDocs}
                areDocsUploaded={areDocsUploaded}
                complianceChecklist={complianceChecklist}
                missingComplianceLabels={missingComplianceLabels}
                areRequiredDocsReady={areRequiredDocsReady}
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

      {/* Clean Browse Mode: Available New Categories to Claim */}
      {!isLoadingCategories && !activeUnlockCategory && !requestedAlreadyUnlocked && (
        <div className="space-y-5">
          {/* Compact Already Claimed Strip */}
          {unlockedCategories.length > 0 && (
            <div className="bg-white border border-[#DDE7CE] rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="text-xs font-extrabold text-[#0B3C26] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#2D8A3E]" />
                  <span>Already Active on Your Account ({unlockedCategories.length})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {unlockedCategories.map((catName) => (
                    <span
                      key={catName}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#ECF9C4] border border-[#C5E37A] text-[11px] font-bold text-[#0B3C26]"
                    >
                      ✓ {catName}
                    </span>
                  ))}
                </div>
              </div>
              <Link
                href="/seller/billing"
                className="text-xs font-bold text-[#2D8A3E] hover:underline shrink-0"
              >
                Manage expiry &amp; billing &rarr;
              </Link>
            </div>
          )}

          {/* Available Locked Categories Grid */}
          <div className="bg-white border border-[#DDE7CE] rounded-2xl p-4 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7EEDB]">
              <div>
                <h2 className="text-sm font-extrabold text-[#0B3C26]">
                  Available Categories to Claim
                </h2>
                <p className="text-[11px] text-[#54754B] mt-0.5">
                  Select a category to view its verification requirements and unlock access
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ECF9C4] border border-[#C5E37A] text-[10px] font-bold text-[#0B3C26]">
                {lockedCategoryCards.length} available
              </span>
            </div>

            {lockedCategoryCards.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#F2FAE0] border border-[#C5E37A] text-center space-y-3">
                <CheckCircle2 className="w-7 h-7 text-[#2D8A3E] mx-auto" />
                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-[#0B3C26]">
                    All active categories are unlocked!
                  </p>
                  <p className="text-[11px] text-[#4E6D45]">
                    You can list products across every active category or review your plans in Billing.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <Link
                    href="/seller/products/add"
                    className="px-4 py-2 rounded-xl bg-[#C5F340] hover:bg-[#d3fc59] text-[#0B3C26] text-xs font-extrabold transition-colors"
                  >
                    Add Product &rarr;
                  </Link>
                  <Link
                    href="/seller/billing"
                    className="px-4 py-2 rounded-xl bg-white hover:bg-[#F5F7EC] border border-[#DDE7CE] text-[#0B3C26] text-xs font-bold transition-colors"
                  >
                    View Billing
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {lockedCategoryCards.map((cat) => {
                  const priceRupees = cat.priceInPaise
                    ? Math.round(Number(cat.priceInPaise) / 100)
                    : sellerPlanPrice;
                  const docsCount = Array.isArray(cat.requiredDocuments)
                    ? cat.requiredDocuments.length
                    : 0;
                  const isExpired = expiredCategoryNameSet.has(cat.name);

                  return (
                    <div
                      key={cat.id}
                      className="p-4 rounded-2xl bg-[#F5F7EC] border border-[#DDE7CE] hover:border-[#8DC63F] transition-colors flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-extrabold text-[#0B3C26] leading-snug">
                            {cat.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-[#ECF9C4] border border-[#C5E37A] text-[11px] font-extrabold text-[#0B3C26] shrink-0">
                            ₹{priceRupees}
                          </span>
                        </div>

                        {isExpired && (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">
                            Expired · Renewal available
                          </span>
                        )}

                        <p className="text-[11px] text-[#4E6D45] line-clamp-2">
                          {cat.description ||
                            "Unlock this category for 1 year to publish listings under it."}
                        </p>

                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#54754B]">
                          <FileCheck2 className="w-3.5 h-3.5 text-[#2D8A3E] shrink-0" />
                          <span>
                            {docsCount === 0
                              ? "No extra documents required"
                              : `${docsCount} verification doc${docsCount === 1 ? "" : "s"} required`}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectUnlockCategory(cat.name)}
                        className="w-full py-2 px-3 rounded-xl bg-[#C5F340] hover:bg-[#d3fc59] text-[#0B3C26] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                      >
                        <LockOpen className="w-3.5 h-3.5" />
                        <span>{isExpired ? "Renew Category" : "Claim & Unlock"}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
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
