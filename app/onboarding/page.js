"use client";

import { useState, useRef, useEffect, useMemo, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import MobileRegistrationHeader from "@/components/onboarding/MobileRegistrationHeader";
import Stepper from "@/components/forms/Stepper";
import FormInput from "@/components/forms/FormInput";
import FormSelect from "@/components/forms/FormSelect";
import DocumentUploader from "@/components/forms/DocumentUploader";
import {
  submitApplication,
  fetchOnboardingDraft,
  getApplicationStatus,
} from "@/services/onboardingApi";
import { fetchCurrentUserProfile, fetchLiveMembershipPlans } from "@/services/paymentApi";
import {
  useSessionUser,
  setSessionUser,
  updateSessionUser,
  getSessionUserSnapshot,
  logoutSession,
} from "@/services/sessionAuth";
import PaymentView from "@/components/onboarding/PaymentView";
import BrandLogo from "@/components/ui/BrandLogo";
import {
  getSellerCategories,
  getBuyerCategories,
  saveSellerCategories,
  saveBuyerCategories,
} from "@/services/categoryStorage";
import { fetchActiveCategories } from "@/services/categoryApi";
import {
  getSellerUnlockedCategories,
  updateSellerProfile,
} from "@/services/sellerApi";
import { INDIAN_STATES, getDistrictOptions } from "@/utils/indiaLocations";

export const BUYER_TYPES = [
  "Individual",
  "Business",
  "Manufacturer",
  "Reseller",
  "Other",
];

export const SELLER_TYPES = [
  "Farmer",
  "Agricultural Producer",
  "Organic Producer",
  "Raw-Material Provider",
  "Ingredient Producer",
  "Manufacturer",
  "Value-Added Manufacturer",
  "Other",
];

const COMMON_COMMODITIES = [
  "Fresh Vegetables", "Fruits", "Rice & Cereals", "Millets & Pulses",
  "Spices & Condiments", "Coconut & Oilseeds", "Dairy Products", "Organic Produce"
];

const COMMON_CROPS = [
  "Paddy / Rice", "Banana", "Mango", "Tomato", "Onion", "Coconut",
  "Turmeric", "Millets", "Groundnut", "Sugarcane", "Spices", "Vegetables", "Flowers"
];

let onboardingMemoryStore = {
  latestAppId: "",
  latestPaymentId: "",
  paymentReceipts: {},
  drafts: {},
};

const getPaymentReceiptMemory = (roleKey) => onboardingMemoryStore.paymentReceipts[roleKey] || null;
const setPaymentReceiptMemory = (roleKey, payload) => {
  onboardingMemoryStore.paymentReceipts[roleKey] = payload;
};
const getLatestAppIdMemory = () => onboardingMemoryStore.latestAppId;
const setLatestAppIdMemory = (id) => {
  onboardingMemoryStore.latestAppId = id || "";
};
const getLatestPaymentIdMemory = () => onboardingMemoryStore.latestPaymentId;
const setLatestPaymentIdMemory = (id) => {
  onboardingMemoryStore.latestPaymentId = id || "";
};
const getOnboardingDraftMemory = (roleKey, userId) => {
  if (!userId) return null;
  const entry = onboardingMemoryStore.drafts[`${roleKey}_${userId}`];
  return entry && entry.userId === userId ? entry : null;
};
const setOnboardingDraftMemory = (roleKey, userId, payload) => {
  if (!userId) return;
  onboardingMemoryStore.drafts[`${roleKey}_${userId}`] = payload;
};
const clearOnboardingDraftMemory = (roleKey, userId) => {
  if (!userId) return;
  delete onboardingMemoryStore.drafts[`${roleKey}_${userId}`];
};

const createInitialBuyerData = () => ({
  // Common location & identity
  aadhaarNumber: "",
  state: "",
  district: "",
  pinCode: "",
  address: "",

  // 1. Individual
  individualCommodities: [],
  individualVolume: "",
  individualFrequency: "",
  individualPayment: "",

  // 2. Business
  businessName: "",
  businessConstitution: "Proprietorship",
  businessDesignation: "",
  businessCommodities: [],
  businessVolume: "",
  businessPaymentTerms: "",

  // 3. Manufacturer
  mfgCompanyName: "",
  mfgConstitution: "Private Limited",
  mfgDesignation: "",
  mfgCategory: "",
  mfgRawMaterials: "",
  mfgVolume: "",
  mfgPaymentTerms: "",

  // 4. Food Processor
  procBusinessName: "",
  procActivity: "",
  procRawCommodities: "",
  procCapacity: "",
  procFssaiNumber: "",
  procPaymentTerms: "",

  // 5. Bakery or Food Business
  bakeryName: "",
  bakeryType: "",
  bakeryDesignation: "",
  bakeryIngredients: "",
  bakeryFrequency: "",
  bakeryFssaiNumber: "",

  // 6. Reseller
  resellerShopName: "",
  resellerType: "",
  resellerCategories: [],
  resellerDailyVolume: "",
  resellerPaymentPreference: "",

  // 7. Other
  otherOrgName: "",
  otherCategory: "",
  otherCategoryName: "",
  otherCategoryDescription: "",
  otherPurpose: "",
  otherItemsNeeded: "",

  // Admin-configured dynamic buyer compliance fields (onboarding_schema)
  onboardingDetails: {},
});

const createInitialSellerData = () => ({
  // Common location & identity
  aadhaarNumber: "",
  district: "",
  village: "",
  pinCode: "",
  farmAddress: "",

  // 1. Farmer
  farmerFarmName: "",

  // 2. Agricultural Producer (FPO / Society)
  fpoName: "",
  fpoStructure: "Farmer Producer Company (FPC)",
  fpoIsRegistered: "No",
  fpoRegNumber: "",

  // 3. Organic Producer
  organicFarmName: "",
  organicCertStatus: "Certified Organic (NPOP)",
  organicHasLicense: "No",
  organicScopeNumber: "",

  // 4. Raw-Material Provider
  rawProviderName: "",

  // 5. Ingredient Producer
  ingProducerName: "",
  ingHasFssai: "No",
  ingFssaiNumber: "",

  // 6. Manufacturer
  mfgSellerName: "",
  mfgHasFssai: "No",
  mfgFssaiNumber: "",

  // 7. Value-Added Manufacturer
  vaBrandName: "",
  vaHasFssai: "No",
  vaFssaiNumber: "",

  // 8. Other
  otherSellerName: "",
  otherCategoryName: "",
  otherCategoryDescription: "",
  otherActivity: "",

  // Admin-configured dynamic seller compliance fields (onboarding_schema)
  onboardingDetails: {},
});

/**
 * Sanitizes seller profile data before submission so only relevant
 * fields corresponding to the active classification are transmitted to backend.
 */
export const getSanitizedSellerProfile = (sellerType, sellerData) => {
  const commonLocation = {
    aadhaarNumber: String(sellerData?.aadhaarNumber || "").replace(/\D/g, "").slice(0, 12),
    district: sellerData?.district || "",
    village: sellerData?.village || "",
    pinCode: sellerData?.pinCode || "",
    farmAddress: sellerData?.farmAddress || "",
  };

  switch (sellerType) {
    case "Farmer":
      return {
        ...commonLocation,
        farmerFarmName: sellerData?.farmerFarmName?.trim() || "",
      };
    case "Agricultural Producer":
      return {
        ...commonLocation,
        fpoName: sellerData?.fpoName?.trim() || "",
        fpoStructure: sellerData?.fpoStructure || "Farmer Producer Company (FPC)",
        fpoIsRegistered: sellerData?.fpoIsRegistered || "No",
        ...(sellerData?.fpoIsRegistered === "Yes" ? { fpoRegNumber: sellerData?.fpoRegNumber?.trim() || "" } : {}),
      };
    case "Organic Producer":
      return {
        ...commonLocation,
        organicFarmName: sellerData?.organicFarmName?.trim() || "",
        organicCertStatus: sellerData?.organicCertStatus || "Certified Organic (NPOP)",
        organicHasLicense: sellerData?.organicHasLicense || "No",
        ...(sellerData?.organicHasLicense === "Yes" ? { organicScopeNumber: sellerData?.organicScopeNumber?.trim() || "" } : {}),
      };
    case "Raw-Material Provider":
      return {
        ...commonLocation,
        rawProviderName: sellerData?.rawProviderName?.trim() || "",
      };
    case "Ingredient Producer":
      return {
        ...commonLocation,
        ingProducerName: sellerData?.ingProducerName?.trim() || "",
        ingHasFssai: sellerData?.ingHasFssai || "No",
        ...(sellerData?.ingHasFssai === "Yes" ? { ingFssaiNumber: sellerData?.ingFssaiNumber?.trim() || "" } : {}),
      };
    case "Manufacturer":
      return {
        ...commonLocation,
        mfgSellerName: sellerData?.mfgSellerName?.trim() || "",
        mfgHasFssai: sellerData?.mfgHasFssai || "No",
        ...(sellerData?.mfgHasFssai === "Yes" ? { mfgFssaiNumber: sellerData?.mfgFssaiNumber?.trim() || "" } : {}),
      };
    case "Value-Added Manufacturer":
      return {
        ...commonLocation,
        vaBrandName: sellerData?.vaBrandName?.trim() || "",
        vaHasFssai: sellerData?.vaHasFssai || "No",
        ...(sellerData?.vaHasFssai === "Yes" ? { vaFssaiNumber: sellerData?.vaFssaiNumber?.trim() || "" } : {}),
      };
    case "Other":
      return {
        ...commonLocation,
        otherSellerName: sellerData?.otherSellerName?.trim() || "",
        otherCategoryName: sellerData?.otherCategoryName?.trim() || "",
        otherCategoryDescription: sellerData?.otherCategoryDescription?.trim() || "",
        otherActivity: sellerData?.otherActivity?.trim() || "",
      };
    default:
      return commonLocation;
  }
};

const createPaymentIdentifiers = (role, razorpayPaymentId) => ({
  now: new Date(),
  txId: `TXN_US_${Date.now().toString().slice(-8)}`,
  gwRef: razorpayPaymentId || `pay_rzp_${Math.random().toString(36).substring(2, 10)}`,
  invNumber: `INV-US-2026-${Math.floor(100000 + Math.random() * 900000)}`,
  applicationId: `US_${role.toUpperCase()}_${Date.now().toString().slice(-6)}`,
});

function OnboardingContent({ initialRole, initialMode = "", initialUnlockCategory = "" }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Active role & optional additional-classification unlock mode from query
  const roleParam = (searchParams.get("role") || initialRole || "buyer").toLowerCase();
  const modeParam = (searchParams.get("mode") || initialMode || "").toLowerCase();
  const unlockCategoryParam = searchParams.get("category") || initialUnlockCategory || "";
  const [role, setRole] = useState(roleParam === "seller" ? "seller" : "buyer");
  const [livePlanPrices, setLivePlanPrices] = useState({ sellerAnnual: 365, buyerAnnual: 365, buyerTopup10: 10 });

  useEffect(() => {
    fetchLiveMembershipPlans()
      .then((res) => {
        if (res?.success) {
          setLivePlanPrices({
            sellerAnnual: res.sellerAnnual || 365,
            buyerAnnual: res.buyerAnnual || 365,
            buyerTopup10: res.buyerTopup10 || 10,
          });
        }
      })
      .catch(() => {});
  }, []);
  const isUnlockMode = role === "seller" && modeParam === "unlock" && Boolean(unlockCategoryParam);

  // Stepper: Buyer 1-5; Seller 1-5 (4 = Admin Approval, 5 = Payment); Unlock 2 & 4
  const stepParam = parseInt(searchParams.get("step") || "", 10);
  const [currentStep, setCurrentStep] = useState(() => {
    if (isUnlockMode) return stepParam === 4 ? 4 : 2;
    const activeRoleKey = roleParam === "seller" ? "seller" : "buyer";
    if (getPaymentReceiptMemory(activeRoleKey)) {
      return 5;
    }
    return stepParam >= 1 && stepParam <= 5 ? stepParam : 1;
  });
  const [reviewSubStep, setReviewSubStep] = useState(1);

  // Authenticated user from session (hydration-safe)
  const userAuth = useSessionUser();
  const hydratedUserIdRef = useRef("");
  const rightPanelRef = useRef(null);

  const scrollToTop = () => {
    if (rightPanelRef.current) {
      rightPanelRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Selected sub-type (synced dynamically from PostgreSQL buyer_categories & product_categories)
  const [buyerType, setBuyerType] = useState("");
  const [sellerType, setSellerType] = useState(() => (isUnlockMode ? unlockCategoryParam : ""));
  const [selectedSellerTypes, setSelectedSellerTypes] = useState(() =>
    isUnlockMode ? [unlockCategoryParam] : []
  );
  const [showMultiRoleModal, setShowMultiRoleModal] = useState(false);
  const [paymentResult, setPaymentResult] = useState(() => {
    const activeRoleKey = roleParam === "seller" ? "seller" : "buyer";
    return getPaymentReceiptMemory(activeRoleKey);
  });

  const hasSellerRole = (type) => selectedSellerTypes.includes(type);
  const selectedCustomSellerTypes = selectedSellerTypes.filter((t) => !SELLER_TYPES.includes(t));
  const activeCustomSellerType = selectedCustomSellerTypes[0] || "";

  // Live dynamic categories loaded from PostgreSQL (Seller & Buyer)
  const [dynamicSellerCats, setDynamicSellerCats] = useState([]);
  const [dynamicBuyerCats, setDynamicBuyerCats] = useState([]);
  const [buyerCatsLoaded, setBuyerCatsLoaded] = useState(false);
  const [isSellerCatDropdownOpen, setIsSellerCatDropdownOpen] = useState(false);
  const [sellerCatSearch, setSellerCatSearch] = useState("");
  const [isBuyerCatDropdownOpen, setIsBuyerCatDropdownOpen] = useState(false);
  const [buyerCatSearch, setBuyerCatSearch] = useState("");

  useEffect(() => {
    let isMounted = true;
    const handleCategorySync = async () => {
      try {
        const [sellerRes, buyerRes] = await Promise.all([
          fetchActiveCategories("seller").catch(() => null),
          fetchActiveCategories("buyer").catch(() => null),
        ]);
        if (!isMounted) return;

        const sellerRows =
          sellerRes?.success && Array.isArray(sellerRes.data)
            ? sellerRes.data
            : getSellerCategories();
        saveSellerCategories(sellerRows);
        setDynamicSellerCats(sellerRows);

        const buyerRows =
          buyerRes?.success && Array.isArray(buyerRes.data)
            ? buyerRes.data
            : getBuyerCategories();
        saveBuyerCategories(buyerRows);
        setDynamicBuyerCats(buyerRows);
        setBuyerCatsLoaded(true);
        setBuyerType((prev) => {
          if (!prev) return "";
          const stillExists = buyerRows.some((c) => {
            if (c.isActive === false || c.status === "Inactive") return false;
            const cleanPrev = prev.trim().toLowerCase();
            return (
              String(c.name || "").trim().toLowerCase() === cleanPrev ||
              String(c.id || "").trim().toLowerCase() === cleanPrev
            );
          });
          return stillExists ? prev : "";
        });
      } catch (err) {
        console.error("Failed to fetch categories from DB:", err);
        if (isMounted) {
          setDynamicSellerCats(getSellerCategories());
          setDynamicBuyerCats(getBuyerCategories());
          setBuyerCatsLoaded(true);
        }
      }
    };

    let lastCatSyncAt = 0;
    let catSyncInFlight = false;
    const triggerCategorySync = (force = false) => {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      if (catSyncInFlight) return;
      const now = Date.now();
      if (!force && now - lastCatSyncAt < 10000) return;
      if (force && now - lastCatSyncAt < 1000) return;
      lastCatSyncAt = now;
      catSyncInFlight = true;
      Promise.resolve(handleCategorySync()).finally(() => {
        catSyncInFlight = false;
      });
    };
    const onCatEvent = () => triggerCategorySync(true);
    const onFocusOrVisible = () => triggerCategorySync(false);
    triggerCategorySync(true);
    window.addEventListener("ulavan_categories_updated", onCatEvent);
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      isMounted = false;
      window.removeEventListener("ulavan_categories_updated", onCatEvent);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, []);

  const dbActiveBuyerCats = dynamicBuyerCats.filter(
    (c) => c.isActive !== false && c.status !== "Inactive"
  );
  const baseBuyerOptions = [];
  const seenBuyerValues = new Set();
  for (const c of dbActiveBuyerCats) {
    const val = c.name || "";
    const normVal = String(val).trim().toLowerCase();
    if (!normVal || seenBuyerValues.has(normVal)) continue;
    seenBuyerValues.add(normVal);
    baseBuyerOptions.push({
      id: c.id || val,
      value: val,
      label: c.name,
      description: c.description || "",
    });
  }
  const finalBuyerOptions = baseBuyerOptions.some(
    (o) => String(o.value || "").trim().toLowerCase() === "other" || String(o.label || "").trim().toLowerCase() === "other"
  )
    ? baseBuyerOptions
    : [
      ...baseBuyerOptions,
      {
        id: "OTHER",
        value: "Other",
        label: "Other",
        description: "Request a custom buyer classification (Reviewed by Admin)",
      },
    ];
  const activeBuyerOption =
    finalBuyerOptions.find(
      (o) => String(o.value || "").trim().toLowerCase() === String(buyerType || "").trim().toLowerCase()
    ) || null;
  const activeBuyerCategoryLabel = activeBuyerOption?.label || "";

  // Seller onboarding uses unified PostgreSQL category names + explicit "Other" option for custom requests
  const baseDynamicSellerNames = dynamicSellerCats
    .filter((c) => c.isActive !== false && c.status !== "Inactive")
    .map((c) => c.name);
  const finalSellerTypes = baseDynamicSellerNames.some(
    (name) => String(name || "").trim().toLowerCase() === "other"
  )
    ? baseDynamicSellerNames
    : [...baseDynamicSellerNames, "Other"];

  // Already purchased classifications when adding another classification from Seller Portal
  const existingPurchasedRoles = isUnlockMode
    ? getSellerUnlockedCategories(userAuth, dynamicSellerCats)
    : [];

  const selectedSellerCategoryObj = dynamicSellerCats.find(
    (c) => c.id === activeCustomSellerType || c.name === activeCustomSellerType
  );

  // Dynamic Buyer Form State - initialized clean
  const [buyerData, setBuyerData] = useState(createInitialBuyerData);

  // Dynamic Seller Form State - initialized clean
  const [sellerData, setSellerData] = useState(createInitialSellerData);
  const [sellerLocationEdits, setSellerLocationEdits] = useState({});

  const getSellerLocationField = (field) => {
    if (Object.prototype.hasOwnProperty.call(sellerLocationEdits, field)) {
      return sellerLocationEdits[field];
    }
    if (isUnlockMode && userAuth?.sellerData?.[field]) {
      return userAuth.sellerData[field];
    }
    return sellerData[field] || "";
  };

  const resolvedSellerData = {
    ...sellerData,
    district: getSellerLocationField("district"),
    village: getSellerLocationField("village"),
    pinCode: getSellerLocationField("pinCode"),
    farmAddress: getSellerLocationField("farmAddress"),
  };

  const handleSellerLocationChange = (field, value) => {
    setSellerLocationEdits((prev) => ({ ...prev, [field]: value }));
    setSellerData((p) => ({ ...p, [field]: value }));
  };

  // Uploaded Documents
  const [uploadedDocs, setUploadedDocs] = useState({});
  const [previewDoc, setPreviewDoc] = useState(null);

  // Feedback & State
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [isHydratingDraft, setIsHydratingDraft] = useState(!isUnlockMode);
  const [redirectNotice, setRedirectNotice] = useState("");
  const [backendPayableAmount, setBackendPayableAmount] = useState(null);
  const [sellerApprovalInfo, setSellerApprovalInfo] = useState({
    onboarded: false,
    approved: false,
    paid: false,
    status: "PENDING_REVIEW",
    comments: "",
    applicationId: "",
    submittedAt: "",
    categoryRequest: null,
    resolvedCategoryMapping: null,
    connectedCategories: [],
    refreshing: false,
  });
  const [buyerApprovalInfo, setBuyerApprovalInfo] = useState({
    onboarded: false,
    approved: false,
    paid: false,
    status: "PENDING_REVIEW",
    comments: "",
    applicationId: "",
    submittedAt: "",
    categoryRequest: null,
    resolvedCategoryMapping: null,
    connectedCategories: [],
    refreshing: false,
  });

  const normalizedBuyerTypeKey = String(buyerType || "").trim().toLowerCase();
  const selectedBuyerCategoryObj =
    dynamicBuyerCats.find(
      (c) =>
        String(c.name || "").trim().toLowerCase() === normalizedBuyerTypeKey ||
        String(c.id || "").trim().toLowerCase() === normalizedBuyerTypeKey
    ) ||
    buyerApprovalInfo?.connectedCategories?.[0] ||
    null;
  const showBuyerBusinessNameField = Boolean(
    activeBuyerOption && selectedBuyerCategoryObj?.requiresBusinessName !== false
  );

  const [aadhaarTouched, setAadhaarTouched] = useState(false);
  const isValidAadhaar = (val) => /^\d{12}$/.test(String(val || "").trim());
  const showFormError = (msg) => {
    setFormError(msg);
    scrollToTop();
  };

  // Automatic reset when role switches or query changes
  const prevRoleRef = useRef(role);
  useEffect(() => {
    const nextRole = roleParam === "seller" ? "seller" : "buyer";
    if (prevRoleRef.current !== nextRole) {
      prevRoleRef.current = nextRole;
      setRole(nextRole);
      const maxStep = 5;
      setCurrentStep(stepParam >= 1 && stepParam <= maxStep ? stepParam : 1);
      setUploadedDocs({});
      setPreviewDoc(null);
      setFormError("");
      setTermsAgreed(false);
      setBuyerData(createInitialBuyerData());
      setSellerData(createInitialSellerData());
    }
  }, [roleParam, stepParam]);

  // Hydrate previously saved onboarding data from backend (/api/user/me, /api/v1/onboarding/draft) & local draft
  // so returning users whose payment failed or who logged back in see all their entered data
  useEffect(() => {
    if (isUnlockMode) return;

    let active = true;
    const hydrateOnboarding = async () => {
      if (active) setIsHydratingDraft(true);
      try {
        const sessionObj = getSessionUserSnapshot() || {};

        const [userRes, draftRes] = await Promise.all([
          fetchCurrentUserProfile().catch(() => null),
          fetchOnboardingDraft(role).catch(() => null),
        ]);

        if (!active) return;

        const backendUser = userRes?.success && userRes.user ? userRes.user : {};
        const backendDraft = draftRes?.success && draftRes.data ? draftRes.data : {};

        if (backendUser?.id) {
          if (hydratedUserIdRef.current && hydratedUserIdRef.current !== backendUser.id) {
            onboardingMemoryStore = {
              latestAppId: "",
              latestPaymentId: "",
              paymentReceipts: {},
              drafts: {},
            };
            setBuyerType("");
            setSellerType("");
            setSelectedSellerTypes([]);
            setUploadedDocs({});
            setBuyerData(createInitialBuyerData());
            setSellerData(createInitialSellerData());
          }
          hydratedUserIdRef.current = backendUser.id;
          setSessionUser({ ...backendUser });
        }

        const freshSessionObj = backendUser?.id ? backendUser : sessionObj;
        const hasSavedBuyerReceipt = Boolean(getPaymentReceiptMemory("buyer"));
        const isPaidBuyer = Boolean(
          (userRes?.success && userRes.user ? userRes.user.buyerPaid : false) ||
          freshSessionObj?.buyerPaid ||
          hasSavedBuyerReceipt
        );
        if (role === "buyer" && isPaidBuyer && modeParam !== "edit") {
          setSessionUser({
            ...freshSessionObj,
            ...(backendUser || {}),
            buyerPaid: true,
            buyerOnboarded: true,
          });
          const savedBuyerReceipt = getPaymentReceiptMemory("buyer");
          if (savedBuyerReceipt) {
            setPaymentResult(savedBuyerReceipt);
          } else {
            const pRec = sessionObj?.buyerPayment || sessionObj?.payment || {};
            setPaymentResult({
              transactionId: pRec.transactionId || getLatestPaymentIdMemory() || "PAID",
              gatewayReference: pRec.gatewayReference || "",
              invoiceNumber: pRec.invoiceNumber || getLatestPaymentIdMemory() || "",
              paymentStatus: "SUCCESS",
              paymentDate: pRec.paymentDate
                ? new Date(pRec.paymentDate).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
                : "Completed",
              planStartDate: pRec.planStartDate || "",
              planEndDate: pRec.planEndDate || "",
              renewalDueDate: pRec.renewalDueDate || "",
              role: `Buyer (${sessionObj?.subType || "Buyer"})`,
              planName: "Buyer Access Plan (10 Verified Sellers)",
              baseAmount: pRec.baseAmount ?? pRec.amount ?? livePlanPrices.buyerAnnual,
              addonAmount: pRec.addonAmount ?? 0,
              totalAmount: pRec.totalAmount ?? pRec.amount ?? livePlanPrices.buyerAnnual,
              paymentMethod: pRec.paymentMethod || "Razorpay Gateway",
              applicationId: backendDraft?.applicationId || "",
            });
          }
          if (typeof window !== "undefined") {
            window.history.replaceState(null, "", "/onboarding?role=buyer&step=5");
          }
          setCurrentStep(5);
        }

        const isApprovedBuyer =
          userRes?.success && userRes.user
            ? Boolean(userRes.user.buyerApproved)
            : Boolean(sessionObj?.buyerApproved);
        const isOnboardedBuyer =
          userRes?.success && userRes.user
            ? Boolean(userRes.user.buyerOnboarded)
            : Boolean(sessionObj?.buyerOnboarded);
        let hydratedBuyerDetailsRequired = false;
        let hydratedSellerDetailsRequired = false;

        if (role === "buyer" && !isUnlockMode && !isPaidBuyer) {
          const buyerAppId = backendDraft?.applicationId || getLatestAppIdMemory() || "";
          const appStatusRes =
            isOnboardedBuyer && buyerAppId
              ? await getApplicationStatus(buyerAppId).catch(() => null)
              : null;
          const appStatusData = appStatusRes?.data || appStatusRes?.application || null;

          const resolvedBuyerType =
            appStatusData?.buyerType ||
            userRes?.user?.buyerType ||
            backendDraft?.buyerType ||
            "";
          if (resolvedBuyerType && resolvedBuyerType !== "Other") {
            setBuyerType(resolvedBuyerType);
          }
          if (
            Array.isArray(appStatusData?.connectedCategories) &&
            appStatusData.connectedCategories.length > 0
          ) {
            try {
              const freshBuyerCatsRes = await fetchActiveCategories("buyer");
              const freshBuyerCats = Array.isArray(freshBuyerCatsRes?.data)
                ? freshBuyerCatsRes.data
                : [];
              if (freshBuyerCats.length > 0) {
                saveBuyerCategories(freshBuyerCats);
                setDynamicBuyerCats(freshBuyerCats);
              }
            } catch {
              // ignore
            }
          }
          const rawCatReq = appStatusData?.categoryRequest || backendDraft?.categoryRequest || null;
          const syncedCatReq =
            rawCatReq &&
            String(rawCatReq.status || "").toUpperCase() === "PENDING" &&
            resolvedBuyerType &&
            resolvedBuyerType !== "Other" &&
            isApprovedBuyer
              ? { ...rawCatReq, status: "APPROVED_NEW", resolvedCategoryName: resolvedBuyerType }
              : rawCatReq;

          const hydratedBuyerStatusStr =
            appStatusData?.buyerStatus ||
            userRes?.user?.buyerStatus ||
            sessionObj?.buyerStatus ||
            "Pending Review";

          setBuyerApprovalInfo({
            onboarded: isOnboardedBuyer,
            approved: isApprovedBuyer,
            paid: false,
            status: hydratedBuyerStatusStr,
            comments: appStatusData?.adminComments || "",
            applicationId: appStatusData?.applicationId || buyerAppId || "",
            submittedAt: appStatusData?.submissionDate || "",
            categoryRequest: syncedCatReq,
            resolvedCategoryMapping:
              appStatusData?.resolvedCategoryMapping ||
              backendDraft?.resolvedCategoryMapping ||
              userRes?.user?.buyerResolvedCategoryMapping ||
              null,
            connectedCategories: appStatusData?.connectedCategories || [],
            refreshing: false,
          });

          const isHydratedBuyerDetailsRequired =
            String(hydratedBuyerStatusStr || "").trim().toLowerCase() === "details required";
          hydratedBuyerDetailsRequired = isHydratedBuyerDetailsRequired;

          if (isHydratedBuyerDetailsRequired) {
            const nextDetailsStep = stepParam === 3 && modeParam === "edit" ? 3 : 2;
            setCurrentStep(nextDetailsStep);
            if (
              typeof window !== "undefined" &&
              (stepParam !== nextDetailsStep || modeParam !== "edit")
            ) {
              window.history.replaceState(
                null,
                "",
                `/onboarding?role=buyer&step=${nextDetailsStep}&mode=edit`
              );
            }
          } else if (modeParam !== "edit") {
            if (isApprovedBuyer) {
              setCurrentStep(stepParam === 4 ? 4 : 5);
            } else if (isOnboardedBuyer) {
              setSessionUser({
                ...sessionObj,
                ...(backendUser || {}),
                buyerOnboarded: true,
                buyerPaid: false,
              });
              if (buyerAppId) {
                setLatestAppIdMemory(buyerAppId);
              }
              setCurrentStep(4);
            } else if (stepParam >= 4) {
              setCurrentStep(1);
            }
          }
        }

        const hasSavedSellerReceipt = Boolean(getPaymentReceiptMemory("seller"));
        const isPaidSeller =
          userRes?.success && userRes.user
            ? Boolean(userRes.user.sellerPaid)
            : Boolean(sessionObj?.sellerPaid || hasSavedSellerReceipt);
        const isApprovedSeller =
          userRes?.success && userRes.user
            ? Boolean(userRes.user.sellerApproved)
            : Boolean(sessionObj?.sellerApproved || hasSavedSellerReceipt);
        const isOnboardedSeller =
          userRes?.success && userRes.user
            ? Boolean(userRes.user.sellerOnboarded)
            : Boolean(sessionObj?.sellerOnboarded || hasSavedSellerReceipt);
        const rawSellerStatus = String(
          userRes?.user?.sellerStatus || sessionObj?.sellerStatus || ""
        )
          .trim()
          .toLowerCase();
        const isRejectedSeller =
          rawSellerStatus === "rejected" || rawSellerStatus === "suspended";

        if (role === "seller" && !isUnlockMode && isPaidSeller && modeParam !== "edit") {
          const sellerAppId = backendDraft?.applicationId || "";
          setSellerApprovalInfo({
            onboarded: true,
            approved: isApprovedSeller,
            paid: true,
            status: userRes?.user?.sellerStatus || (isApprovedSeller ? "Approved" : "Pending Review"),
            comments: "",
            applicationId: sellerAppId,
            submittedAt: "",
            resolvedCategoryMapping: backendDraft?.resolvedCategoryMapping || null,
            refreshing: false,
          });
          setSessionUser({
            ...sessionObj,
            ...(backendUser || {}),
            sellerPaid: true,
            sellerOnboarded: true,
          });
          if (sellerAppId) {
            setLatestAppIdMemory(sellerAppId);
          }
          // Stay on the same onboarding payment receipt page after refresh (no auto-redirect)
          const savedSellerReceipt = getPaymentReceiptMemory("seller");
          if (savedSellerReceipt) {
            setPaymentResult(savedSellerReceipt);
          } else {
            const pRec = sessionObj?.sellerPayment || sessionObj?.payment || {};
            setPaymentResult({
              transactionId: pRec.transactionId || getLatestPaymentIdMemory() || "PAID",
              gatewayReference: pRec.gatewayReference || "",
              invoiceNumber: pRec.invoiceNumber || getLatestPaymentIdMemory() || "",
              paymentStatus: "SUCCESS",
              paymentDate: pRec.paymentDate
                ? new Date(pRec.paymentDate).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
                : "Completed",
              planStartDate: pRec.planStartDate || "",
              planEndDate: pRec.planEndDate || "",
              renewalDueDate: pRec.renewalDueDate || "",
              role: `Seller (${sessionObj?.subType || "Seller"})`,
              planName: "Seller Monthly Plan",
              baseAmount: pRec.baseAmount ?? pRec.amount ?? livePlanPrices.sellerAnnual,
              addonAmount: pRec.addonAmount ?? 0,
              totalAmount: pRec.totalAmount ?? pRec.amount ?? livePlanPrices.sellerAnnual,
              paymentMethod: pRec.paymentMethod || "Razorpay Gateway",
              applicationId: sellerAppId,
            });
          }
          setCurrentStep(5);
          if (typeof window !== "undefined") {
            window.history.replaceState(null, "", "/onboarding?role=seller&step=5");
          }
        }

        if (role === "seller" && !isUnlockMode && !isPaidSeller) {
          const sellerAppId = backendDraft?.applicationId || getLatestAppIdMemory() || "";
          const appStatusRes =
            isOnboardedSeller && sellerAppId
              ? await getApplicationStatus(sellerAppId).catch(() => null)
              : null;
          const appStatusData = appStatusRes?.data || appStatusRes?.application || null;

          setSellerApprovalInfo({
            onboarded: isOnboardedSeller,
            approved: isApprovedSeller,
            paid: false,
            status:
              appStatusData?.sellerStatus ||
              userRes?.user?.sellerStatus ||
              sessionObj?.sellerStatus ||
              "Pending Review",
            comments: appStatusData?.adminComments || "",
            applicationId: appStatusData?.applicationId || sellerAppId || "",
            submittedAt: appStatusData?.submissionDate || "",
            categoryRequest: appStatusData?.categoryRequest || backendDraft?.categoryRequest || null,
            resolvedCategoryMapping:
              appStatusData?.resolvedCategoryMapping || backendDraft?.resolvedCategoryMapping || null,
            connectedCategories:
              appStatusData?.connectedCategories ||
              backendDraft?.sellerData?.connectedCategories ||
              [],
            refreshing: false,
          });

          const hydratedSellerStatus = String(
            appStatusData?.sellerStatus ||
              userRes?.user?.sellerStatus ||
              sessionObj?.sellerStatus ||
              ""
          )
            .trim()
            .toLowerCase();
          const isHydratedDetailsRequired = hydratedSellerStatus === "details required";
          hydratedSellerDetailsRequired = isHydratedDetailsRequired;

          if (
            Array.isArray(appStatusData?.connectedCategories) &&
            appStatusData.connectedCategories.length > 0
          ) {
            const syncedNames = appStatusData.connectedCategories.map((c) => c.name).filter(Boolean);
            if (syncedNames.length > 0) {
              setSelectedSellerTypes(syncedNames);
              setSellerType(syncedNames[0]);
            }
            try {
              const freshCats = await fetchActiveCategories("seller");
              if (Array.isArray(freshCats) && freshCats.length > 0) {
                setDynamicSellerCats(freshCats);
              }
            } catch {
              // ignore
            }
          }

          if (isHydratedDetailsRequired) {
            const nextDetailsStep = stepParam === 3 && modeParam === "edit" ? 3 : 2;
            setCurrentStep(nextDetailsStep);
            if (
              typeof window !== "undefined" &&
              (stepParam !== nextDetailsStep || modeParam !== "edit")
            ) {
              window.history.replaceState(
                null,
                "",
                `/onboarding?role=seller&step=${nextDetailsStep}&mode=edit`
              );
            }
          } else if (modeParam !== "edit") {
            if (isApprovedSeller) {
              setCurrentStep(stepParam === 4 ? 4 : 5);
            } else if (isOnboardedSeller) {
              setSessionUser({
                ...sessionObj,
                ...(backendUser || {}),
                sellerOnboarded: true,
                sellerPaid: false,
              });
              if (sellerAppId) {
                setLatestAppIdMemory(sellerAppId);
              }
              setCurrentStep(4);
              if (typeof window !== "undefined" && stepParam !== 4) {
                window.history.replaceState(null, "", "/onboarding?role=seller&step=4");
              }
            } else if (stepParam >= 4) {
              setCurrentStep(1);
            }
          }
        }

        const activeUserId =
          backendUser?.id ||
          backendUser?.userId ||
          sessionObj?.id ||
          sessionObj?.userId ||
          "";

        const draftObj = getOnboardingDraftMemory(role, activeUserId);

        if (typeof backendDraft?.payableAmount === "number" && backendDraft.payableAmount > 0) {
          setBackendPayableAmount(backendDraft.payableAmount);
        } else {
          setBackendPayableAmount(null);
        }

        if (backendDraft?.applicationId) {
          setLatestAppIdMemory(backendDraft.applicationId);
        }

        const pickNonEmpty = (obj) => {
          if (!obj || typeof obj !== "object") return {};
          return Object.fromEntries(
            Object.entries(obj).filter(
              ([, v]) => v !== undefined && v !== null && v !== ""
            )
          );
        };

        if (role === "seller") {
          const mergedSellerData = {
            ...createInitialSellerData(),
            ...pickNonEmpty(sessionObj?.sellerData),
            ...pickNonEmpty(backendUser?.sellerData),
            ...pickNonEmpty(backendDraft?.sellerData),
            ...pickNonEmpty(draftObj?.sellerData),
          };
          if (!mergedSellerData.otherSellerName && mergedSellerData.businessName) {
            mergedSellerData.otherSellerName = mergedSellerData.businessName;
          }

          const rawTypes =
            draftObj?.selectedSellerTypes?.length > 0
              ? draftObj.selectedSellerTypes
              : backendDraft?.selectedSellerTypes?.length > 0
                ? backendDraft.selectedSellerTypes
                : backendDraft?.sellerData?.sellerTypes ||
                backendUser?.sellerData?.sellerTypes ||
                backendUser?.sellerTypes ||
                sessionObj?.sellerData?.sellerTypes ||
                (mergedSellerData.sellerType ? [mergedSellerData.sellerType] : []) ||
                (backendUser?.subType
                  ? String(backendUser.subType)
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                  : []);

          const cleanTypes = Array.isArray(rawTypes) ? rawTypes.filter(Boolean) : [];
          if (cleanTypes.length > 0) {
            setSelectedSellerTypes(cleanTypes);
            setSellerType(cleanTypes[0]);
          }
          setSellerData(mergedSellerData);

          if (!isUnlockMode) {
            const sellerAadhaarOk = isValidAadhaar(mergedSellerData.aadhaarNumber);
            if (!hydratedSellerDetailsRequired && !isPaidSeller && !isApprovedSeller && !isOnboardedSeller && stepParam >= 2 && !sellerAadhaarOk) {
              setCurrentStep(1);
              setFormError("Please enter a valid 12-digit Aadhaar Number.");
              if (typeof window !== "undefined") {
                window.history.replaceState(null, "", "/onboarding?role=seller&step=1");
              }
            }
          }

          const savedDocs = {
            ...(sessionObj?.documents || {}),
            ...(backendUser?.sellerData?.documents || {}),
            ...(backendUser?.documents || {}),
            ...(backendDraft?.documents || {}),
            ...(draftObj?.uploadedDocs || {}),
          };
          if (Object.keys(savedDocs).length > 0) {
            setUploadedDocs(savedDocs);
          }
        } else {
          const mergedBuyerData = {
            ...createInitialBuyerData(),
            ...pickNonEmpty(sessionObj?.buyerData),
            ...pickNonEmpty(backendUser?.buyerData),
            ...pickNonEmpty(backendDraft?.buyerData),
            ...pickNonEmpty(draftObj?.buyerData),
          };
          const savedBuyerType =
            draftObj?.buyerType ||
            backendDraft?.buyerType ||
            mergedBuyerData.buyerType ||
            backendUser?.buyerData?.buyerType ||
            "";
          if (savedBuyerType) {
            setBuyerType(savedBuyerType);
          }
          setBuyerData(mergedBuyerData);

          const buyerAadhaarOk = isValidAadhaar(mergedBuyerData.aadhaarNumber);
          if (!hydratedBuyerDetailsRequired && !isPaidBuyer && !isApprovedBuyer && !isOnboardedBuyer && stepParam >= 2 && !buyerAadhaarOk) {
            setCurrentStep(1);
            setFormError("Please enter a valid 12-digit Aadhaar Number.");
            if (typeof window !== "undefined") {
              window.history.replaceState(null, "", "/onboarding?role=buyer&step=1");
            }
          }

          const savedDocs = {
            ...(sessionObj?.documents || {}),
            ...(backendUser?.buyerData?.documents || {}),
            ...(backendUser?.documents || {}),
            ...(backendDraft?.documents || {}),
            ...(draftObj?.uploadedDocs || {}),
          };
          if (Object.keys(savedDocs).length > 0) {
            setUploadedDocs(savedDocs);
          }
        }
      } catch {
        // ignore hydration errors
      } finally {
        if (active) {
          setIsHydratingDraft(false);
        }
      }
    };

    hydrateOnboarding();
    return () => {
      active = false;
    };
  }, [role, isUnlockMode, modeParam, stepParam, router]);

  const handleBuyerTypeChange = (type) => {
    if (type !== buyerType) {
      const targetCat = dynamicBuyerCats.find((c) => {
        const key = String(type || "").trim().toLowerCase();
        return (
          String(c.name || "").trim().toLowerCase() === key ||
          String(c.id || "").trim().toLowerCase() === key
        );
      });
      setBuyerType(type);
      if (targetCat?.requiresBusinessName === false) {
        setBuyerData((prev) => ({ ...prev, businessName: "" }));
      }
      setUploadedDocs({});
      setFormError("");
    }
    setIsBuyerCatDropdownOpen(false);
    setBuyerCatSearch("");
  };

  const handleSellerTypeToggle = (type) => {
    if (isUnlockMode && existingPurchasedRoles.includes(type)) {
      setFormError(`"${type}" is already active on your account. Select a new classification to unlock.`);
      return;
    }
    const isOtherOption = String(type || "").trim().toLowerCase() === "other";
    const isOtherSelected = selectedSellerTypes.some(
      (t) => String(t || "").trim().toLowerCase() === "other"
    );

    if (isOtherSelected && !isOtherOption) {
      setFormError('"Other" cannot be combined with listed categories. Uncheck "Other" first to choose other categories.');
      return;
    }

    const isAlreadySelected = selectedSellerTypes.includes(type);
    let nextSelected;
    if (isOtherOption) {
      nextSelected = isAlreadySelected ? [] : [type];
    } else {
      nextSelected = isAlreadySelected
        ? selectedSellerTypes.filter((t) => t !== type)
        : [...selectedSellerTypes, type];
    }

    const nextHasOther = nextSelected.some(
      (t) => String(t || "").trim().toLowerCase() === "other"
    );
    setSelectedSellerTypes(nextSelected);
    setSellerType(nextSelected[0] || "");
    setShowMultiRoleModal(nextSelected.length > 0 && !nextHasOther);
    setUploadedDocs({});
    setFormError("");
  };

  const handleSellerTypeChange = (type) => {
    handleSellerTypeToggle(type);
  };

  const parseDocEntry = (entry) => {
    if (entry && typeof entry === "object") {
      const type = String(entry.type || entry.documentType || entry.code || "")
        .trim()
        .toUpperCase();
      return type ? { type, required: Boolean(entry.required) } : null;
    }
    const type = String(entry || "").trim().toUpperCase();
    return type ? { type, required: true } : null;
  };

  const normSellerApprovalStatus = String(sellerApprovalInfo.status || "").trim().toLowerCase();
  const normBuyerApprovalStatus = String(buyerApprovalInfo.status || "").trim().toLowerCase();
  const otherStage2Phase = String(
    sellerApprovalInfo.resolvedCategoryMapping?.stage || ""
  )
    .trim()
    .toUpperCase();
  const buyerOtherStage2Phase = String(
    buyerApprovalInfo.resolvedCategoryMapping?.stage || ""
  )
    .trim()
    .toUpperCase();
  const isOtherStage2Flow = Boolean(
    !isUnlockMode &&
      ((role === "seller" &&
        (normSellerApprovalStatus === "details required" ||
          otherStage2Phase === "AWAITING_SELLER_DETAILS" ||
          otherStage2Phase === "STAGE_2_SUBMITTED" ||
          otherStage2Phase === "FINAL_APPROVED")) ||
        (role === "buyer" &&
          (normBuyerApprovalStatus === "details required" ||
            buyerOtherStage2Phase === "AWAITING_BUYER_DETAILS" ||
            buyerOtherStage2Phase === "STAGE_2_SUBMITTED" ||
            buyerOtherStage2Phase === "FINAL_APPROVED")))
  );

  // Collect document rules (docType -> isRequired) from selected PostgreSQL categories
  const activeDocRulesMap = useMemo(() => {
    const map = new Map();
    const addEntry = (raw) => {
      const parsed = parseDocEntry(raw);
      if (!parsed) return;
      if (!map.has(parsed.type) || parsed.required) {
        map.set(parsed.type, parsed.required);
      }
    };

    if (role === "buyer") {
      if (Array.isArray(selectedBuyerCategoryObj?.requiredDocuments)) {
        selectedBuyerCategoryObj.requiredDocuments.forEach((raw) => {
          addEntry(raw);
        });
      }
      const isOnlyOtherBuyer = normalizedBuyerTypeKey === "other";
      const hasExplicitBuyerDocs =
        Array.isArray(selectedBuyerCategoryObj?.requiredDocuments) &&
        selectedBuyerCategoryObj.requiredDocuments.length > 0;
      if (!isOnlyOtherBuyer && !isOtherStage2Flow && !hasExplicitBuyerDocs) {
        // Fallback: Aadhaar / Identity Proof upload is mandatory when no explicit documents are configured on normal Buyer categories
        map.set("ID_PROOF", true);
      }
      return map;
    }

    const selectedSet = new Set(selectedSellerTypes.map((s) => String(s).toLowerCase()));
    const sellerCatSources = [
      ...(Array.isArray(sellerApprovalInfo.connectedCategories)
        ? sellerApprovalInfo.connectedCategories
        : []),
      ...dynamicSellerCats,
    ];
    for (const cat of sellerCatSources) {
      const matches =
        selectedSet.has(String(cat.name || "").toLowerCase()) ||
        selectedSet.has(String(cat.id || "").toLowerCase());
      if (matches && Array.isArray(cat.requiredDocuments)) {
        cat.requiredDocuments.forEach(addEntry);
      }
    }
    // Initial "Other" classification requests do NOT require any documents until Admin configures the category & requirements
    const isOnlyOtherSeller =
      selectedSellerTypes.length > 0 &&
      selectedSellerTypes.every((t) => String(t || "").trim().toLowerCase() === "other");
    if (!isOnlyOtherSeller && !isOtherStage2Flow) {
      map.set("ID_PROOF", true);
    }
    return map;
  }, [
    role,
    normalizedBuyerTypeKey,
    isOtherStage2Flow,
    selectedBuyerCategoryObj,
    dynamicSellerCats,
    sellerApprovalInfo.connectedCategories,
    selectedSellerTypes,
  ]);

  const needLandProof = activeDocRulesMap.has("LAND_PROOF");
  const needFpoCert = activeDocRulesMap.has("FPO_CERTIFICATE");
  const needOrganicCert = activeDocRulesMap.has("ORGANIC_CERTIFICATE");
  const needIdProof = activeDocRulesMap.has("ID_PROOF");
  const needBankPassbook = false;
  const needFssaiCert = activeDocRulesMap.has("FSSAI_LICENSE");
  const needGstCert = activeDocRulesMap.has("GST_CERTIFICATE");

  const isSellerDetailsRequiredEarly =
    (role === "seller" && normSellerApprovalStatus === "details required") ||
    (role === "buyer" && normBuyerApprovalStatus === "details required");

  const hasRequiredDocuments = activeDocRulesMap.size > 0 || (role === "seller" && needBankPassbook);
  const effectiveCurrentStep =
    !isUnlockMode && isSellerDetailsRequiredEarly && currentStep === 4
      ? 2
      : currentStep === 2 && !isUnlockMode && !hasRequiredDocuments && !isOtherStage2Flow
        ? 3
        : currentStep;

  // Any custom document types configured by Admin beyond the built-in ones
  const customRequiredDocs = useMemo(() => {
    const builtIn = new Set([
      "LAND_PROOF",
      "FPO_CERTIFICATE",
      "ORGANIC_CERTIFICATE",
      "ID_PROOF",
      "BANK_PASSBOOK",
      "FSSAI_LICENSE",
      "GST_CERTIFICATE",
    ]);
    return Array.from(activeDocRulesMap.keys()).filter((doc) => !builtIn.has(doc));
  }, [activeDocRulesMap]);

  // Dynamic compliance questions configured by Admin for the active Buyer classification
  const dynamicBuyerOnboardingFields = useMemo(() => {
    return Array.isArray(selectedBuyerCategoryObj?.onboardingSchema)
      ? selectedBuyerCategoryObj.onboardingSchema
      : [];
  }, [selectedBuyerCategoryObj]);

  // Deduplicated compliance questions from all selected PostgreSQL categories (Seller)
  const dynamicOnboardingFields = useMemo(() => {
    const selectedSet = new Set(selectedSellerTypes.map((s) => String(s).toLowerCase()));
    const sellerCatSources = [
      ...(Array.isArray(sellerApprovalInfo.connectedCategories)
        ? sellerApprovalInfo.connectedCategories
        : []),
      ...dynamicSellerCats,
    ];
    const seenKeys = new Set();
    const fields = [];
    for (const cat of sellerCatSources) {
      const matches =
        selectedSet.has(String(cat.name || "").toLowerCase()) ||
        selectedSet.has(String(cat.id || "").toLowerCase());
      if (matches && Array.isArray(cat.onboardingSchema)) {
        for (const f of cat.onboardingSchema) {
          if (f?.key && !seenKeys.has(f.key)) {
            seenKeys.add(f.key);
            fields.push(f);
          }
        }
      }
    }
    return fields;
  }, [dynamicSellerCats, sellerApprovalInfo.connectedCategories, selectedSellerTypes]);

  // Stage 4: Razorpay Payment States
  const [addonBlocks] = useState(0);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [isRazorpayModalOpen, setIsRazorpayModalOpen] = useState(false);

  const buyerSteps = [
    {
      id: 1,
      title: "Profile Details",
      subtitle: `${buyerType} Form`,
    },
    {
      id: 2,
      title: "Document Upload",
      subtitle: "Identity & Verification",
    },
    {
      id: 3,
      title: "Review & Submit",
      subtitle: "Final Confirmation",
    },
    {
      id: 4,
      title: "Admin Approval",
      subtitle: "Verification Review",
    },
    {
      id: 5,
      title: "Payment",
      subtitle: `₹${role === "seller" ? livePlanPrices.sellerAnnual : livePlanPrices.buyerAnnual} Membership`,
    },
  ];

  const sellerSteps = [
    {
      id: 1,
      title: "Profile Details",
      subtitle:
        selectedSellerTypes.length > 1
          ? `${selectedSellerTypes.length} Roles Selected`
          : selectedSellerTypes.length === 1
            ? `${selectedSellerTypes[0]} Form`
            : "Choose Seller Type",
    },
    {
      id: 2,
      title: "Document Upload",
      subtitle: "Identity & Verification",
    },
    {
      id: 3,
      title: "Review & Submit",
      subtitle: "Final Confirmation",
    },
    {
      id: 4,
      title: "Admin Approval",
      subtitle: "Verification Review",
    },
    {
      id: 5,
      title: "Payment",
      subtitle: `₹${(Math.max(1, selectedSellerTypes.length) * 365).toLocaleString("en-IN")} Membership`,
    },
  ];

  const rawRoleSteps = role === "seller" ? sellerSteps : buyerSteps;
  const activeSteps = isUnlockMode
    ? [
      {
        id: 2,
        title: "Document Upload",
        subtitle: "Identity & Verification",
      },
      {
        id: 4,
        title: "Payment",
        subtitle: `₹${(Math.max(1, selectedSellerTypes.length) * 365).toLocaleString("en-IN")} Fee`,
      },
    ]
    : isOtherStage2Flow || hasRequiredDocuments
      ? rawRoleSteps
      : rawRoleSteps.filter((st) => st.id !== 2);

  // Step 1 Validation
  const handleNextFromStep1 = () => {
    setFormError("");
    if (role === "buyer") {
      if (!buyerType || !activeBuyerOption) {
        setFormError("Please select an active Buyer Classification.");
        return;
      }
      if (showBuyerBusinessNameField && !buyerData.businessName?.trim()) {
        setFormError("Please enter your Business / Organization / Shop Name.");
        return;
      }
      if (String(buyerType || "").trim().toLowerCase() === "other") {
        if (!buyerData.otherCategoryName?.trim()) {
          setFormError("Please enter your Proposed Buyer Classification Name for 'Other'.");
          return;
        }
        if (!buyerData.otherCategoryDescription?.trim()) {
          setFormError("Please describe your buying / sourcing activity for Admin verification.");
          return;
        }
      }
      if (!buyerData.state) {
        showFormError("Please select your state.");
        return;
      }
      if (!buyerData.address?.trim()) {
        showFormError("Please enter your street address.");
        return;
      }
      if (!buyerData.district?.trim()) {
        showFormError("Please enter your operating district.");
        return;
      }
      if (!/^\d{6}$/.test(String(buyerData.pinCode || "").trim())) {
        showFormError("Please enter a valid 6-digit PIN Code.");
        return;
      }
      if (!isValidAadhaar(buyerData.aadhaarNumber)) {
        setAadhaarTouched(true);
        showFormError("Please enter a valid 12-digit Aadhaar Number.");
        return;
      }
      if (normalizedBuyerTypeKey !== "other") {
        const dynErr = validateDynamicComplianceFields(dynamicBuyerOnboardingFields, buyerData);
        if (dynErr) {
          showFormError(dynErr);
          return;
        }
      }
    } else {
      if (selectedSellerTypes.length === 0) {
        setFormError("Please select at least one Seller Classification.");
        return;
      }
      if (!resolvedSellerData.state) {
        showFormError("Please select your state.");
        return;
      }
      if (!resolvedSellerData.farmAddress?.trim()) {
        showFormError("Please enter your street address.");
        return;
      }
      if (!resolvedSellerData.district?.trim()) {
        showFormError("Please enter your farm/operating district.");
        return;
      }
      if (!/^\d{6}$/.test(String(resolvedSellerData.pinCode || "").trim())) {
        showFormError("Please enter a valid 6-digit PIN Code.");
        return;
      }
      if (!isValidAadhaar(resolvedSellerData.aadhaarNumber)) {
        setAadhaarTouched(true);
        showFormError("Please enter a valid 12-digit Aadhaar Number.");
        return;
      }
      if (hasSellerRole("Farmer") && !sellerData.farmerFarmName?.trim()) {
        setFormError("Please enter your Farm Name.");
        return;
      }
      if (hasSellerRole("Agricultural Producer") && !sellerData.fpoName.trim()) {
        setFormError("Please enter your Producer Organization / FPO Name.");
        return;
      }
      if (hasSellerRole("Organic Producer") && !sellerData.organicFarmName?.trim()) {
        setFormError("Please enter your Organic Farm / Brand Name.");
        return;
      }
      if (hasSellerRole("Raw-Material Provider") && !sellerData.rawProviderName?.trim()) {
        setFormError("Please enter your Business / Enterprise Name.");
        return;
      }
      if (hasSellerRole("Ingredient Producer") && !sellerData.ingProducerName?.trim()) {
        setFormError("Please enter your Enterprise Name.");
        return;
      }
      if (hasSellerRole("Ingredient Producer") && sellerData.ingHasFssai === "Yes" && !sellerData.ingFssaiNumber?.trim()) {
        setFormError("Please enter your 14-digit FSSAI Food License Number.");
        return;
      }
      if (hasSellerRole("Manufacturer") && !sellerData.mfgSellerName?.trim()) {
        setFormError("Please enter your Company Name.");
        return;
      }
      if (hasSellerRole("Manufacturer") && sellerData.mfgHasFssai === "Yes" && !sellerData.mfgFssaiNumber?.trim()) {
        setFormError("Please enter your 14-digit FSSAI Food License Number.");
        return;
      }
      if (hasSellerRole("Value-Added Manufacturer") && !sellerData.vaBrandName?.trim()) {
        setFormError("Please enter your Brand / Enterprise Name.");
        return;
      }
      if (hasSellerRole("Value-Added Manufacturer") && sellerData.vaHasFssai === "Yes" && !sellerData.vaFssaiNumber?.trim()) {
        setFormError("Please enter your 14-digit FSSAI Food License Number.");
        return;
      }
      if (hasSellerRole("Other") && !sellerData.otherSellerName?.trim()) {
        setFormError("Please enter your Business / Farm / Enterprise Name.");
        return;
      }
      if (hasSellerRole("Other") && !sellerData.otherCategoryName?.trim()) {
        setFormError("Please enter your Proposed Classification Name for 'Other'.");
        return;
      }
      if (hasSellerRole("Other") && !sellerData.otherCategoryDescription?.trim()) {
        setFormError("Please describe your products or agricultural activity for Admin verification.");
        return;
      }
      if (selectedCustomSellerTypes.length > 0 && !sellerData.otherSellerName?.trim() && !sellerData.farmerFarmName?.trim()) {
        setFormError(`Please enter your Enterprise or Farm Name for ${selectedCustomSellerTypes[0]}.`);
        return;
      }
      for (const field of dynamicOnboardingFields) {
        const val = sellerData.onboardingDetails?.[field.key];
        const isGstinFollowUp =
          String(field.followUpKey || "").toLowerCase().includes("gst") ||
          String(field.followUpLabel || "").toLowerCase().includes("gst");
        if (field?.required && (!val || (typeof val === "string" && !val.trim()))) {
          setFormError(`Please fill in required field: ${field.label}.`);
          return;
        }
        if (field.type === "yesno" && val === "Yes" && field.followUpKey) {
          const fVal = String(sellerData.onboardingDetails?.[field.followUpKey] || "").trim();
          if (isGstinFollowUp && !/^[A-Z0-9]{15}$/i.test(fVal)) {
            setFormError("Please enter a valid 15-character GSTIN.");
            return;
          }
          if (field?.required && !fVal) {
            setFormError(`Please provide ${field.followUpLabel || "the follow-up detail"}.`);
            return;
          }
        }
      }
    }

    if (hasRequiredDocuments) {
      setCurrentStep(2);
    } else {
      setCurrentStep(3);
      setReviewSubStep(1);
    }
    scrollToTop();
  };

  // Step 2 Validation (Stage 2 enforces only Admin-configured documents & compliance fields;
  // normal Step 2 also checks Step 1 Aadhaar in case Step 2 was accessed directly)
  const handleNextFromStep2 = () => {
    setFormError("");

    if (!isUnlockMode && !isOtherStage2Flow) {
      const activeAadhaar =
        role === "buyer" ? buyerData.aadhaarNumber : resolvedSellerData.aadhaarNumber;
      if (!isValidAadhaar(activeAadhaar)) {
        setAadhaarTouched(true);
        showFormError("Please enter a valid 12-digit Aadhaar Number before continuing to Review & Submit.");
        return;
      }
    }

    if (role === "buyer" && isOtherStage2Flow && dynamicBuyerOnboardingFields.length > 0) {
      const dynErr = validateDynamicComplianceFields(dynamicBuyerOnboardingFields, buyerData);
      if (dynErr) {
        showFormError(dynErr);
        return;
      }
    }

    if (role === "seller" && isOtherStage2Flow && dynamicOnboardingFields.length > 0) {
      for (const field of dynamicOnboardingFields) {
        const val = sellerData.onboardingDetails?.[field.key];
        const isGstinFollowUp =
          String(field.followUpKey || "").toLowerCase().includes("gst") ||
          String(field.followUpLabel || "").toLowerCase().includes("gst");
        if (field?.required && (!val || (typeof val === "string" && !val.trim()))) {
          setFormError(`Please fill in required field: ${field.label}.`);
          return;
        }
        if (field.type === "yesno" && val === "Yes" && field.followUpKey) {
          const fVal = String(sellerData.onboardingDetails?.[field.followUpKey] || "").trim();
          if (isGstinFollowUp && !/^[A-Z0-9]{15}$/i.test(fVal)) {
            setFormError("Please enter a valid 15-character GSTIN.");
            return;
          }
          if (field?.required && !fVal) {
            setFormError(`Please provide ${field.followUpLabel || "the follow-up detail"}.`);
            return;
          }
        }
      }
    }

    const requiredErrorMessages = {
      LAND_PROOF: "Please upload your Patta / Chitta document to continue.",
      FPO_CERTIFICATE: "Please upload your FPO / Cooperative Registration Certificate to continue.",
      ORGANIC_CERTIFICATE: "Please upload your NPOP Organic Certificate document to continue.",
      ID_PROOF:
        role === "seller" && hasSellerRole("Other")
          ? "Please upload your PAN Card / Government Identity Proof to continue."
          : "Please upload your Government Identity Proof to continue.",
      BANK_PASSBOOK: "Bank Account Proof / Passbook is required for direct farm-gate settlement.",
      GST_CERTIFICATE: "Please upload your GST Registration Certificate to continue.",
      FSSAI_LICENSE: "Please upload your FSSAI Food Safety License Certificate to continue.",
    };

    for (const [docType, isReq] of activeDocRulesMap.entries()) {
      if (isReq && !uploadedDocs[docType]) {
        setFormError(
          requiredErrorMessages[docType] ||
          `Please upload ${docType.replace(/_/g, " ")} to continue.`
        );
        return;
      }
    }

    if (role === "seller" && needBankPassbook && !uploadedDocs["BANK_PASSBOOK"]) {
      setFormError(requiredErrorMessages.BANK_PASSBOOK);
      return;
    }

    if (role === "buyer") {
      setCurrentStep(3);
      setReviewSubStep(1);
      scrollToTop();
      return;
    }

    if (isUnlockMode) {
      setCurrentStep(4);
      scrollToTop();
      return;
    }

    setCurrentStep(3);
    setReviewSubStep(1);
    scrollToTop();
  };

  const buildBuyerProfilePayload = () => {
    const fallbackUserName = userAuth?.name?.trim() || "";
    return {
      ...buyerData,
      userName: fallbackUserName,
      businessName: showBuyerBusinessNameField
        ? buyerData.businessName?.trim() || fallbackUserName
        : fallbackUserName,
      buyerType,
      ...(selectedBuyerCategoryObj?.id ? { buyerCategoryId: selectedBuyerCategoryObj.id } : {}),
    };
  };

  // Stage 3 -> Stage 4 Transition (Persist onboarding draft & backend application before payment)
  const handleProceedToPayment = async () => {
    if (!termsAgreed) {
      setFormError("Please agree to the declaration by checking the box to proceed.");
      return;
    }
    setFormError("");
    setIsSubmitting(true);

    try {
      const resolvedSellerTypes =
        selectedSellerTypes.length > 0 ? selectedSellerTypes : [sellerType || "Farmer"];
      const sellerTypesLabel = resolvedSellerTypes.join(", ");

      // 1. Save in-memory draft & session user scoped strictly to the authenticated userId
      {
        const existingUser = getSessionUserSnapshot() || userAuth || {};
        const activeUserId = existingUser?.id || existingUser?.userId || userAuth?.id || "";
        const draftPayload =
          role === "seller"
            ? {
              userId: activeUserId,
              selectedSellerTypes: resolvedSellerTypes,
              sellerData: resolvedSellerData,
              uploadedDocs,
            }
            : {
              userId: activeUserId,
              buyerType,
              buyerData,
              uploadedDocs,
            };
        setOnboardingDraftMemory(role, activeUserId, draftPayload);
        updateSessionUser({
          ...existingUser,
          ...(role === "seller"
            ? {
              sellerData: {
                ...(existingUser.sellerData || {}),
                ...resolvedSellerData,
                sellerType: resolvedSellerTypes[0],
                sellerTypes: resolvedSellerTypes,
              },
            }
            : {
              buyerData: {
                ...(existingUser.buyerData || {}),
                ...buyerData,
                buyerType,
              },
            }),
          documents: uploadedDocs,
        });
      }

      const buyerProfileWithCategory = buildBuyerProfilePayload();

      // 2. Persist to backend BEFORE opening payment gateway (Buyer) OR submit directly for Admin verification (Seller)
      if (!isUnlockMode) {
        const { applicationId: submitAppId, now: submitNow } = createPaymentIdentifiers(role);
        const submitPayload = {
          applicationId: submitAppId,
          role: role.toUpperCase(),
          subType: role === "buyer" ? buyerType : sellerTypesLabel,
          account: userAuth,
          selectedSellerTypes: role === "seller" ? resolvedSellerTypes : [sellerType],
          profile: role === "buyer" ? buyerProfileWithCategory : resolvedSellerData,
          documents: hasRequiredDocuments ? uploadedDocs : {},
          status: "PENDING_REVIEW",
          submittedAt: submitNow.toISOString(),
        };

        const appSubmitRes = await submitApplication(submitPayload);
        if (!appSubmitRes?.success) {
          throw new Error(
            appSubmitRes?.error ||
              appSubmitRes?.raw?.message ||
              `Failed to submit ${role} onboarding. Please check your connection and try again.`
          );
        }

        const returnedData = appSubmitRes.data || {};
        const returnedRaw = appSubmitRes.raw || {};

        if (role === "buyer") {
          const finalAppId =
            returnedData.applicationId ||
            returnedRaw.applicationId ||
            submitAppId;
          const returnedOverallStatus = String(
            returnedData.overallStatus || ""
          ).toUpperCase();
          const isAutoApproved = returnedOverallStatus === "APPROVED";
          const isOtherBuyer = String(buyerType || "").trim().toLowerCase() === "other";

          const existingUser = getSessionUserSnapshot() || userAuth || {};
          updateSessionUser({
            ...existingUser,
            role: "Buyer",
            activeRole: "buyer",
            subType: buyerType,
            buyerOnboarded: true,
            buyerApproved: isAutoApproved,
            buyerPaid: false,
            buyerStatus: isAutoApproved ? "APPROVED" : "PENDING_REVIEW",
          });
          setLatestAppIdMemory(finalAppId);
          const activeUserId = existingUser?.id || existingUser?.userId || "";
          clearOnboardingDraftMemory("buyer", activeUserId);

          setBuyerApprovalInfo((prev) => ({
            onboarded: true,
            approved: isAutoApproved,
            paid: false,
            status: isAutoApproved ? "Approved" : "Pending Review",
            comments: isAutoApproved
              ? "Auto-approved by Unattended Bot. Complete payment to activate your Buyer Portal."
              : isOtherBuyer
                ? `Custom buyer classification "${buyerData.otherCategoryName?.trim() || "Other"}" submitted. Waiting for Admin review before payment.`
                : prev.resolvedCategoryMapping
                  ? "Category compliance details and documents submitted. Waiting for final Admin approval before payment."
                  : "Application submitted. Waiting for Admin verification before payment request.",
            applicationId: finalAppId,
            submittedAt: submitNow.toISOString(),
            categoryRequest: isOtherBuyer
              ? {
                requestedName: buyerData.otherCategoryName?.trim() || "Other",
                description: buyerData.otherCategoryDescription?.trim() || "",
                status: isAutoApproved ? "APPROVED" : "PENDING",
              }
              : prev.categoryRequest,
            resolvedCategoryMapping: prev.resolvedCategoryMapping
              ? {
                  ...prev.resolvedCategoryMapping,
                  stage: isAutoApproved ? "FINAL_APPROVED" : "STAGE_2_SUBMITTED",
                }
              : null,
            connectedCategories: prev.connectedCategories || [],
            refreshing: false,
          }));
          setIsSubmitting(false);
          const nextStep = isAutoApproved ? 5 : 4;
          setCurrentStep(nextStep);
          scrollToTop();
          router.replace(`/onboarding?role=buyer&step=${nextStep}`);
          return;
        }

        if (role === "seller") {
          const finalAppId =
            returnedData.applicationId ||
            returnedRaw.applicationId ||
            submitAppId;
          const returnedOverallStatus = String(
            returnedData.overallStatus || ""
          ).toUpperCase();
          const isAutoApproved = returnedOverallStatus === "APPROVED";

          const existingUser = getSessionUserSnapshot() || userAuth || {};
          updateSessionUser({
            ...existingUser,
            role: "Seller",
            activeRole: "seller",
            subType: sellerTypesLabel,
            sellerOnboarded: true,
            sellerApproved: isAutoApproved,
            sellerPaid: false,
            sellerStatus: isAutoApproved ? "APPROVED" : "PENDING_REVIEW",
          });
          setLatestAppIdMemory(finalAppId);
          const activeUserId = existingUser?.id || existingUser?.userId || "";
          clearOnboardingDraftMemory("seller", activeUserId);

          setSellerApprovalInfo((prev) => ({
            onboarded: true,
            approved: isAutoApproved,
            paid: false,
            status: isAutoApproved ? "Approved" : "Pending Review",
            comments: isAutoApproved
              ? "Auto-approved by Unattended Bot. Complete payment to activate your Seller Dashboard."
              : hasSellerRole("Other")
                ? `Custom classification "${sellerData.otherCategoryName?.trim() || "Other"}" submitted. Waiting for Admin review before payment.`
                : prev.categoryRequest
                  ? "Category compliance details and documents submitted. Waiting for final Admin approval before payment."
                  : "Application submitted. Waiting for Admin verification before payment request.",
            applicationId: finalAppId,
            submittedAt: submitNow.toISOString(),
            categoryRequest: hasSellerRole("Other")
              ? {
                requestedName: sellerData.otherCategoryName?.trim() || "Other",
                description: sellerData.otherCategoryDescription?.trim() || "",
                status: isAutoApproved ? "APPROVED" : "PENDING",
              }
              : prev.categoryRequest,
            resolvedCategoryMapping: prev.resolvedCategoryMapping
              ? {
                  ...prev.resolvedCategoryMapping,
                  stage: isAutoApproved ? "FINAL_APPROVED" : "STAGE_2_SUBMITTED",
                }
              : null,
            connectedCategories: prev.connectedCategories || [],
            refreshing: false,
          }));
          setIsSubmitting(false);
          const nextStep = isAutoApproved ? 5 : 4;
          setCurrentStep(nextStep);
          scrollToTop();
          router.replace(`/onboarding?role=seller&step=${nextStep}`);
          return;
        }
      }
    } catch (err) {
      console.warn("Pre-payment onboarding save note:", err);
      if (!isUnlockMode) {
        setFormError(err?.message || `Failed to submit ${role} onboarding. Please try again.`);
        setIsSubmitting(false);
        return;
      }
    } finally {
      setIsSubmitting(false);
    }

    setCurrentStep(4);
    scrollToTop();
  };

  // Helper to dynamically load Razorpay Checkout script
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (typeof window === "undefined") return resolve(false);
      if (window.Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Stage 4: Initiate Razorpay Checkout
  const handleInitiateRazorpay = async () => {
    setFormError("");
    setIsProcessingPayment(true);

    const baseAmount = role === "seller" ? Math.max(1, selectedSellerTypes.length) * livePlanPrices.sellerAnnual : livePlanPrices.buyerAnnual;
    const addonAmount = role === "buyer" ? addonBlocks * livePlanPrices.buyerTopup10 : 0;
    const totalAmount = baseAmount + addonAmount;

    const razorpayKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const isLoaded = await loadRazorpayScript();

    if (isLoaded && razorpayKey && typeof window !== "undefined" && window.Razorpay) {
      try {
        const options = {
          key: razorpayKey,
          amount: totalAmount * 100, // paise
          currency: "INR",
          name: "Ulavan Santhai",
          description: role === "buyer" ? `Buyer Access Plan (${10 + addonBlocks * 10} Sellers)` : "Seller Monthly Membership",
          image: "/images/ulavan-santhai-emblem@2x.png",
          prefill: {
            name: userAuth?.name || "Verified Trader",
            email: userAuth?.email || "trader@ulavansanthai.in",
            contact: userAuth?.mobile || "9876543210",
          },
          theme: {
            color: "#174B35",
          },
          handler: function (response) {
            handleFinalizePayment(response.razorpay_payment_id || `pay_rzp_${Date.now()}`);
          },
          modal: {
            ondismiss: function () {
              setIsProcessingPayment(false);
            },
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
        return;
      } catch (err) {
        console.warn("Razorpay live checkout error, opening preview simulation:", err);
      }
    }

    // In development or when no live key is configured:
    // Open the interactive Razorpay payment modal
    setIsProcessingPayment(false);
    setIsRazorpayModalOpen(true);
  };

  // Finalize payment upon Razorpay success
  const handleFinalizePayment = async (razorpayPaymentId) => {
    setIsProcessingPayment(true);
    setIsRazorpayModalOpen(false);

    const baseAmount = role === "seller" ? Math.max(1, selectedSellerTypes.length) * livePlanPrices.sellerAnnual : livePlanPrices.buyerAnnual;
    const addonAmount = role === "buyer" ? addonBlocks * livePlanPrices.buyerTopup10 : 0;
    const totalAmount = baseAmount + addonAmount;
    const buyerViewLimit = role === "buyer" ? 10 + addonBlocks * 10 : null;

    const { now, txId, gwRef, invNumber, applicationId } = createPaymentIdentifiers(role, razorpayPaymentId);
    const startDate = now.toISOString();
    const endDate = new Date(now);
    if (role === "seller") {
      endDate.setDate(endDate.getDate() + 30); // 30 days monthly validity
    } else {
      endDate.setFullYear(endDate.getFullYear() + 1); // 1-year buyer access validity
    }
    const renewalDueDate = endDate.toISOString();

    const resolvedSellerTypes = selectedSellerTypes.length > 0 ? selectedSellerTypes : [sellerType || "Farmer"];
    const mergedSellerTypes = isUnlockMode
      ? Array.from(new Set([...existingPurchasedRoles, ...resolvedSellerTypes]))
      : resolvedSellerTypes;
    const sellerTypesLabel = resolvedSellerTypes.join(", ");
    const mergedSellerTypesLabel = mergedSellerTypes.join(", ");

    // 1. Submit Application Data (Seller already passed Admin verification before reaching Payment Step 4)
    const fullPayload = {
      applicationId,
      role: role.toUpperCase(),
      subType: role === "buyer" ? buyerType : mergedSellerTypesLabel,
      account: userAuth,
      selectedSellerTypes: role === "seller" ? resolvedSellerTypes : [sellerType],
      profile: role === "buyer" ? buildBuyerProfilePayload() : resolvedSellerData,
      documents: uploadedDocs,
      status: "active",
      submittedAt: startDate,
    };

    try {
      await submitApplication(fullPayload);

      // 2. Update session user state with role-specific independent completion flags
      let nextSellerProfileData = null;
      {
        const existing = getSessionUserSnapshot() || userAuth || {};

        const isBuyer = role === "buyer";
        const paymentRecord = {
          transactionId: txId,
          gatewayReference: gwRef,
          invoiceNumber: invNumber,
          amount: totalAmount,
          status: "SUCCESS",
          paidAt: startDate,
          planStartDate: startDate,
          planEndDate: endDate.toISOString(),
          renewalDueDate,
          buyerViewLimit,
          buyerViewed: 0,
          buyerRemaining: buyerViewLimit,
        };

        if (!isBuyer) {
          const existingSellerData = existing.sellerData || {};
          const rawUnlockFields = resolvedSellerTypes.reduce(
            (acc, cat) => ({ ...acc, ...getSanitizedSellerProfile(cat, resolvedSellerData) }),
            {}
          );
          const nonEmptyUnlockFields = Object.fromEntries(
            Object.entries(rawUnlockFields).filter(
              ([, value]) => value !== "" && value !== undefined && value !== null
            )
          );
          nextSellerProfileData = isUnlockMode
            ? {
              ...existingSellerData,
              ...nonEmptyUnlockFields,
              district: resolvedSellerData.district || existingSellerData.district || "",
              village: resolvedSellerData.village || existingSellerData.village || "",
              pinCode: resolvedSellerData.pinCode || existingSellerData.pinCode || "",
              farmAddress: resolvedSellerData.farmAddress || existingSellerData.farmAddress || "",
              sellerType: existingPurchasedRoles[0] || mergedSellerTypes[0],
              sellerTypes: mergedSellerTypes,
              unlockedCategories: mergedSellerTypes,
            }
            : {
              ...resolvedSellerData,
              sellerType: mergedSellerTypes[0],
              sellerTypes: mergedSellerTypes,
              unlockedCategories: mergedSellerTypes,
            };
        }

        const updatedUser = {
          ...existing,
          role: role.charAt(0).toUpperCase() + role.slice(1),
          activeRole: role,
          subType: isBuyer ? buyerType : mergedSellerTypesLabel,
          status: "active",
          isPaid: true,
          // Role-specific completion flags
          buyerPaid: isBuyer ? true : Boolean(existing.buyerPaid),
          buyerOnboarded: isBuyer ? true : Boolean(existing.buyerOnboarded),
          buyerData: isBuyer ? { ...buyerData, buyerType } : existing.buyerData,
          buyerPayment: isBuyer ? paymentRecord : existing.buyerPayment,

          sellerPaid: !isBuyer ? true : Boolean(existing.sellerPaid),
          sellerOnboarded: !isBuyer ? true : Boolean(existing.sellerOnboarded),
          sellerStatus: !isBuyer ? (existing.sellerStatus || "Approved") : existing.sellerStatus,
          sellerApproved: !isBuyer ? true : existing.sellerApproved,
          sellerData: !isBuyer ? nextSellerProfileData : existing.sellerData,
          sellerPayment: !isBuyer ? paymentRecord : existing.sellerPayment,

          payment: paymentRecord,
        };

        setSessionUser(updatedUser);
        setLatestAppIdMemory(applicationId);
        setLatestPaymentIdMemory(invNumber);
        const paidUserId = updatedUser?.id || updatedUser?.userId || "";
        clearOnboardingDraftMemory(role, paidUserId);
      }

      if (role === "seller" && isUnlockMode && nextSellerProfileData) {
        await updateSellerProfile(nextSellerProfileData).catch(() => { });
      }

      // 4. Update local state & persist Payment Receipt confirmation across refreshes
      const receiptPayload = {
        transactionId: txId,
        gatewayReference: gwRef,
        invoiceNumber: invNumber,
        paymentStatus: "SUCCESS",
        paymentDate: now.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
        planStartDate: now.toLocaleDateString("en-IN", { dateStyle: "medium" }),
        planEndDate: endDate.toLocaleDateString("en-IN", { dateStyle: "medium" }),
        renewalDueDate: endDate.toLocaleDateString("en-IN", { dateStyle: "medium" }),
        role: role === "buyer" ? `Buyer (${buyerType})` : `Seller (${sellerTypesLabel})`,
        planName:
          role === "buyer"
            ? "Buyer Access Plan (10 Verified Sellers)"
            : isUnlockMode
              ? `Additional Classification (${sellerTypesLabel})`
              : `Seller Monthly Plan (${resolvedSellerTypes.length} Role${resolvedSellerTypes.length > 1 ? "s" : ""})`,
        baseAmount,
        addonAmount,
        totalAmount,
        paymentMethod: "Razorpay Gateway",
        buyerViewLimit,
        buyerViewed: 0,
        buyerRemaining: buyerViewLimit,
        addonBlocks,
        applicationId,
      };
      setPaymentReceiptMemory(role, receiptPayload);
      if (typeof window !== "undefined" && !isUnlockMode) {
        window.history.replaceState(null, "", `/onboarding?role=${role}&step=5`);
      }
      setPaymentResult(receiptPayload);
      scrollToTop();
    } catch (err) {
      console.error("Payment submission error:", err);
      setFormError("Payment processing encountered an error. Please try again.");
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const getComplianceFieldRule = (field) => {
    if (!field || (field.type !== "text" && field.type !== "number")) return null;
    const hint = `${field.key || ""} ${field.label || ""}`.toLowerCase();
    const explicitLen = Number(field.exactLength || 0);

    if (hint.includes("gst")) {
      const len = explicitLen > 0 ? explicitLen : 15;
      return {
        length: len,
        uppercase: true,
        digitsOnly: false,
        pattern: new RegExp(`^[A-Z0-9]{${len}}$`, "i"),
        errorMsg: `Please enter a valid ${len}-character GST / GSTIN number for ${field.label}.`,
        unit: "characters",
      };
    }
    if (hint.includes("fssai")) {
      const len = explicitLen > 0 ? explicitLen : 14;
      return {
        length: len,
        uppercase: false,
        digitsOnly: true,
        pattern: new RegExp(`^\\d{${len}}$`),
        errorMsg: `Please enter a valid ${len}-digit FSSAI number for ${field.label}.`,
        unit: "digits",
      };
    }
    if (/\bpan\b/.test(hint)) {
      const len = explicitLen > 0 ? explicitLen : 10;
      return {
        length: len,
        uppercase: true,
        digitsOnly: false,
        pattern: new RegExp(`^[A-Z0-9]{${len}}$`, "i"),
        errorMsg: `Please enter a valid ${len}-character PAN for ${field.label}.`,
        unit: "characters",
      };
    }
    if (hint.includes("aadhaar")) {
      const len = explicitLen > 0 ? explicitLen : 12;
      return {
        length: len,
        uppercase: false,
        digitsOnly: true,
        pattern: new RegExp(`^\\d{${len}}$`),
        errorMsg: `Please enter a valid ${len}-digit Aadhaar number for ${field.label}.`,
        unit: "digits",
      };
    }
    if (hint.includes("ifsc")) {
      const len = explicitLen > 0 ? explicitLen : 11;
      return {
        length: len,
        uppercase: true,
        digitsOnly: false,
        pattern: new RegExp(`^[A-Z0-9]{${len}}$`, "i"),
        errorMsg: `Please enter a valid ${len}-character IFSC code for ${field.label}.`,
        unit: "characters",
      };
    }
    if (explicitLen > 0) {
      const digitsOnly = field.type === "number";
      return {
        length: explicitLen,
        uppercase: false,
        digitsOnly,
        pattern: digitsOnly
          ? new RegExp(`^\\d{${explicitLen}}$`)
          : new RegExp(`^.{${explicitLen}}$`),
        errorMsg: `Please enter ${explicitLen} ${digitsOnly ? "digits" : "characters"} for ${field.label}.`,
        unit: digitsOnly ? "digits" : "characters",
      };
    }
    return null;
  };

  const validateDynamicComplianceFields = (fields, dataObj) => {
    for (const field of fields || []) {
      const val = dataObj.onboardingDetails?.[field.key];
      const strVal = typeof val === "string" ? val.trim() : "";
      if (field?.required && (!val || (typeof val === "string" && !strVal))) {
        return `Please fill in required field: ${field.label}.`;
      }
      if (strVal) {
        const rule = getComplianceFieldRule(field);
        if (rule && !rule.pattern.test(strVal)) {
          return rule.errorMsg;
        }
      }
      if (field.type === "yesno" && val === "Yes" && field.followUpKey) {
        const fVal = String(dataObj.onboardingDetails?.[field.followUpKey] || "").trim();
        const fHint = `${field.followUpKey || ""} ${field.followUpLabel || ""}`.toLowerCase();
        if (fHint.includes("gst") && !/^[A-Z0-9]{15}$/i.test(fVal)) {
          return "Please enter a valid 15-character GSTIN.";
        }
        if (fHint.includes("fssai") && !/^\d{14}$/.test(fVal)) {
          return "Please enter a valid 14-digit FSSAI License Number.";
        }
        if (field?.required && !fVal) {
          return `Please provide ${field.followUpLabel || "the follow-up detail"}.`;
        }
      }
    }
    return null;
  };

  const renderDynamicComplianceSection = (fields, dataObj, setDataFn, prefix, heading) => {
    if (!Array.isArray(fields) || fields.length === 0) return null;
    return (
      <div className="p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-4 animate-in fade-in">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#174B35] uppercase tracking-wider">
            {heading}
          </span>
          <span className="text-[10px] font-bold text-emerald-800 bg-[#E8F0E3] px-2 py-0.5 rounded-md border border-[#729B59]/40">
            Category Requirements
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {fields.map((field) => {
            const val =
              dataObj.onboardingDetails?.[field.key] ??
              dataObj?.[field.key] ??
              (field.type === "yesno" ? "No" : "");
            const setFieldVal = (nextVal) =>
              setDataFn((p) => ({
                ...p,
                onboardingDetails: { ...(p.onboardingDetails || {}), [field.key]: nextVal },
              }));

            if (field.type === "yesno") {
              const followUpVal = field.followUpKey
                ? dataObj.onboardingDetails?.[field.followUpKey] ??
                  dataObj?.[field.followUpKey] ??
                  ""
                : "";
              return (
                <div key={field.key} className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div>
                    <label className="block text-sm font-bold text-gray-800 mb-2">
                      {field.label}
                      {field.required && <span className="text-rose-500 ml-0.5">*</span>}
                    </label>
                    <div className="flex items-center gap-6 h-11">
                      {["Yes", "No"].map((opt) => (
                        <label key={opt} className="inline-flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="radio"
                            name={`${prefix}_${field.key}`}
                            value={opt}
                            checked={val === opt}
                            onChange={() => setFieldVal(opt)}
                            className="w-4 h-4 text-[#174B35] accent-[#174B35] cursor-pointer"
                          />
                          <span className="text-sm font-semibold text-gray-800">{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {val === "Yes" && field.followUpKey && (() => {
                    const isGstinField =
                      String(field.followUpKey || "").toLowerCase().includes("gst") ||
                      String(field.followUpLabel || "").toLowerCase().includes("gst");
                    return (
                      <FormInput
                        label={field.followUpLabel || "License / Registration Number"}
                        required={isGstinField ? true : field.required}
                        maxLength={isGstinField ? 15 : undefined}
                        placeholder={`Enter ${field.followUpLabel || "number"}`}
                        value={followUpVal}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const nextVal = isGstinField
                            ? raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15)
                            : raw;
                          setDataFn((p) => ({
                            ...p,
                            onboardingDetails: {
                              ...(p.onboardingDetails || {}),
                              [field.followUpKey]: nextVal,
                            },
                          }));
                        }}
                      />
                    );
                  })()}
                </div>
              );
            }

            if (field.type === "select") {
              return (
                <FormSelect
                  key={field.key}
                  label={field.label}
                  required={field.required}
                  value={val}
                  onChange={(e) => setFieldVal(e.target.value)}
                  options={(field.options || []).map((o) => ({ value: o, label: o }))}
                />
              );
            }

            if (field.type === "textarea") {
              return (
                <div key={field.key} className="sm:col-span-2">
                  <label className="block text-sm font-bold text-gray-800 mb-1.5">
                    {field.label}
                    {field.required && <span className="text-rose-500 ml-0.5">*</span>}
                  </label>
                  <textarea
                    rows={3}
                    value={val}
                    onChange={(e) => setFieldVal(e.target.value)}
                    placeholder={`Enter ${field.label}`}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 bg-white text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#174B35]"
                  />
                </div>
              );
            }

            const fieldRule = getComplianceFieldRule(field);
            return (
              <FormInput
                key={field.key}
                type={fieldRule ? "text" : field.type || "text"}
                inputMode={fieldRule?.digitsOnly || field.type === "number" ? "numeric" : undefined}
                maxLength={fieldRule?.length}
                label={fieldRule ? `${field.label} (${fieldRule.length} ${fieldRule.unit})` : field.label}
                required={field.required}
                value={val}
                placeholder={
                  fieldRule
                    ? `Enter ${fieldRule.length}-${fieldRule.digitsOnly ? "digit" : "char"} ${field.label}`
                    : `Enter ${field.label}`
                }
                helperText={
                  fieldRule ? `${String(val || "").length}/${fieldRule.length} ${fieldRule.unit}` : undefined
                }
                onChange={(e) => {
                  let nextVal = e.target.value;
                  if (fieldRule) {
                    if (fieldRule.digitsOnly) {
                      nextVal = nextVal.replace(/\D/g, "").slice(0, fieldRule.length);
                    } else if (fieldRule.uppercase) {
                      nextVal = nextVal.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, fieldRule.length);
                    } else {
                      nextVal = nextVal.slice(0, fieldRule.length);
                    }
                  }
                  setFieldVal(nextVal);
                }}
              />
            );
          })}
        </div>
      </div>
    );
  };

  const resolvedSellerPayable = useMemo(() => {
    if (!isUnlockMode && isHydratingDraft) return null;
    if (selectedSellerTypes.length > 0 && dynamicSellerCats.length > 0) {
      let totalPaise = 0;
      let matchedAll = true;
      for (const nameOrId of selectedSellerTypes) {
        const clean = String(nameOrId || "").trim().toLowerCase();
        const cat = dynamicSellerCats.find(
          (c) =>
            String(c.name || "").trim().toLowerCase() === clean ||
            String(c.id || "").trim().toLowerCase() === clean
        );
        if (cat && Number(cat.priceInPaise) > 0) {
          totalPaise += Number(cat.priceInPaise);
        } else {
          matchedAll = false;
        }
      }
      if (matchedAll && totalPaise > 0) {
        return Math.round(totalPaise / 100);
      }
    }
    if (backendPayableAmount && backendPayableAmount > 0) {
      return backendPayableAmount;
    }
    return Math.max(1, selectedSellerTypes.length) * 365;
  }, [isUnlockMode, isHydratingDraft, selectedSellerTypes, dynamicSellerCats, backendPayableAmount]);

  if (redirectNotice) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#F5F8EC] text-[#174B35] gap-3">
        <div className="w-8 h-8 rounded-full border-3 border-[#174B35] border-t-transparent animate-spin" />
        <p className="text-sm font-bold">{redirectNotice}</p>
      </div>
    );
  }

  const handleRefreshSellerApproval = async () => {
    setSellerApprovalInfo((prev) => ({ ...prev, refreshing: true }));
    try {
      const appIdHint = sellerApprovalInfo.applicationId || getLatestAppIdMemory() || "";
      const [userRes, appRes] = await Promise.all([
        fetchCurrentUserProfile().catch(() => null),
        appIdHint ? getApplicationStatus(appIdHint).catch(() => null) : Promise.resolve(null),
      ]);
      const u = userRes?.success && userRes.user ? userRes.user : null;
      const appData = appRes?.data || appRes?.application || null;

      if (u) {
        updateSessionUser(u);
      }

      const nextApproved = Boolean(u?.sellerApproved || appData?.sellerApproved);
      const nextPaid = Boolean(u?.sellerPaid || appData?.sellerPaid);
      const nextStatus =
        appData?.sellerStatus || u?.sellerStatus || sellerApprovalInfo.status || "Pending Review";

      // Also sync resolved category names if Admin mapped or approved a new category for "Other"
      if (Array.isArray(appData?.connectedCategories) && appData.connectedCategories.length > 0) {
        const syncedNames = appData.connectedCategories.map((c) => c.name).filter(Boolean);
        if (syncedNames.length > 0) {
          setSelectedSellerTypes(syncedNames);
          setSellerType(syncedNames[0]);
        }
        try {
          const freshCats = await fetchActiveCategories("seller");
          if (Array.isArray(freshCats) && freshCats.length > 0) {
            setDynamicSellerCats(freshCats);
          }
        } catch {
          // ignore
        }
      }

      setSellerApprovalInfo((prev) => ({
        ...prev,
        onboarded: Boolean(u?.sellerOnboarded ?? prev.onboarded),
        approved: nextApproved,
        paid: nextPaid,
        status: nextStatus,
        comments: appData?.adminComments || prev.comments,
        applicationId: appData?.applicationId || prev.applicationId,
        submittedAt: appData?.submissionDate || prev.submittedAt,
        categoryRequest: appData?.categoryRequest ?? prev.categoryRequest,
        resolvedCategoryMapping:
          appData?.resolvedCategoryMapping ?? prev.resolvedCategoryMapping ?? null,
        connectedCategories: Array.isArray(appData?.connectedCategories)
          ? appData.connectedCategories
          : prev.connectedCategories || [],
        refreshing: false,
      }));

      // Jump directly to Document Upload + Admin Questions (never show intermediate review or go back to Step 1 Profile)
      if (String(nextStatus || "").trim().toLowerCase() === "details required") {
        setFormError("");
        setCurrentStep(2);
        scrollToTop();
        router.replace("/onboarding?role=seller&step=2&mode=edit");
        return;
      }

      if (nextApproved && !nextPaid) {
        setFormError("");
        setCurrentStep(5);
        scrollToTop();
        router.replace("/onboarding?role=seller&step=5");
      }

      // Keep user on the current onboarding page when already paid (no auto-redirect)
    } catch {
      setSellerApprovalInfo((prev) => ({ ...prev, refreshing: false }));
    }
  };

  const activeApprovalInfo = role === "seller" ? sellerApprovalInfo : buyerApprovalInfo;

  const handleRefreshApproval = async () => {
    if (role === "buyer") {
      setBuyerApprovalInfo((prev) => ({ ...prev, refreshing: true }));
      try {
        const appIdHint = buyerApprovalInfo.applicationId || getLatestAppIdMemory() || "";
        const [userRes, appRes] = await Promise.all([
          fetchCurrentUserProfile().catch(() => null),
          appIdHint ? getApplicationStatus(appIdHint).catch(() => null) : Promise.resolve(null),
        ]);
        const u = userRes?.success && userRes.user ? userRes.user : null;
        const appData = appRes?.data || appRes?.application || null;

        if (u) {
          updateSessionUser(u);
        }

        const nextApproved = Boolean(u?.buyerApproved || appData?.buyerApproved);
        const nextPaid = Boolean(u?.buyerPaid || appData?.buyerPaid);
        const nextStatus =
          appData?.buyerStatus || u?.buyerStatus || buyerApprovalInfo.status || "Pending Review";
        const refreshedBuyerType = appData?.buyerType || u?.buyerType || "";
        if (refreshedBuyerType && refreshedBuyerType !== "Other") {
          setBuyerType(refreshedBuyerType);
        }
        if (
          Array.isArray(appData?.connectedCategories) &&
          appData.connectedCategories.length > 0
        ) {
          try {
            const freshBuyerCats = await fetchActiveCategories("buyer");
            if (Array.isArray(freshBuyerCats) && freshBuyerCats.length > 0) {
              setDynamicBuyerCats(freshBuyerCats);
            }
          } catch {
            // ignore
          }
        }

        setBuyerApprovalInfo((prev) => {
          const nextCatReq = appData?.categoryRequest ?? prev.categoryRequest;
          const syncedCatReq =
            nextCatReq &&
            String(nextCatReq.status || "").toUpperCase() === "PENDING" &&
            refreshedBuyerType &&
            refreshedBuyerType !== "Other" &&
            nextApproved
              ? { ...nextCatReq, status: "APPROVED_NEW", resolvedCategoryName: refreshedBuyerType }
              : nextCatReq;
          return {
            ...prev,
            onboarded: Boolean(u?.buyerOnboarded ?? prev.onboarded),
            approved: nextApproved,
            paid: nextPaid,
            status: nextStatus,
            comments: appData?.adminComments || prev.comments,
            applicationId: appData?.applicationId || prev.applicationId,
            submittedAt: appData?.submissionDate || prev.submittedAt,
            categoryRequest: syncedCatReq,
            resolvedCategoryMapping:
              appData?.resolvedCategoryMapping ?? prev.resolvedCategoryMapping ?? null,
            connectedCategories: Array.isArray(appData?.connectedCategories)
              ? appData.connectedCategories
              : prev.connectedCategories || [],
            refreshing: false,
          };
        });

        // Jump directly to Document Upload + Admin Questions for 2-step Buyer "Other"
        if (String(nextStatus || "").trim().toLowerCase() === "details required") {
          setFormError("");
          setCurrentStep(2);
          scrollToTop();
          router.replace("/onboarding?role=buyer&step=2&mode=edit");
          return;
        }

        if (nextApproved && !nextPaid) {
          setFormError("");
          setCurrentStep(5);
          scrollToTop();
          router.replace("/onboarding?role=buyer&step=5");
        }

        // Keep user on the current onboarding page when already paid (no auto-redirect)
      } catch {
        setBuyerApprovalInfo((prev) => ({ ...prev, refreshing: false }));
      }
      return;
    }

    await handleRefreshSellerApproval();
  };

  const normApprovalStatus = String(activeApprovalInfo.status || "").trim().toLowerCase();
  const customCatReqStatus = String(activeApprovalInfo.categoryRequest?.status || "").trim().toUpperCase();
  const isCustomCatPending =
    customCatReqStatus === "PENDING" && !isOtherStage2Flow && !activeApprovalInfo.approved;
  const isCustomCatRejected = customCatReqStatus === "REJECTED";
  const isSellerDetailsRequired =
    (role === "seller" || role === "buyer") && normApprovalStatus === "details required";
  const isSellerStep4Approved = Boolean(
    (activeApprovalInfo.approved || normApprovalStatus === "approved" || normApprovalStatus === "verified") &&
    !isCustomCatPending &&
    !isCustomCatRejected &&
    !isSellerDetailsRequired
  );
  const isSellerStep4Declined =
    normApprovalStatus === "rejected" || normApprovalStatus === "suspended" || isCustomCatRejected;

  const isPaymentStep =
    !isUnlockMode &&
    ((role === "seller" && !sellerApprovalInfo.paid && !isSellerStep4Approved) ||
      (role === "buyer" && !buyerApprovalInfo.paid && !isSellerStep4Approved))
      ? false
      : isUnlockMode
        ? currentStep === 4
        : currentStep === 5;

  if (isPaymentStep) {
    const resolvedPayableAmount =
      !isUnlockMode && isHydratingDraft
        ? null
        : role === "seller"
          ? resolvedSellerPayable
          : (backendPayableAmount || 365);

    const resolvedCatNameOrId =
      activeApprovalInfo?.categoryRequest?.resolvedCategoryName ||
      activeApprovalInfo?.categoryRequest?.resolvedCategoryId ||
      "";
    const effectivePaymentRoles =
      role === "seller" && resolvedCatNameOrId
        ? Array.from(
            new Set(
              (selectedSellerTypes.length > 0 ? selectedSellerTypes : ["Other"]).map((r) =>
                String(r || "").trim().toLowerCase() === "other" ? resolvedCatNameOrId : r
              )
            )
          )
        : role === "buyer"
          ? [
              resolvedCatNameOrId ||
                (buyerType === "Other" ? buyerData?.otherCategoryName?.trim() : "") ||
                buyerType ||
                "Buyer",
            ].filter(Boolean)
          : selectedSellerTypes;

    return (
      <PaymentView
        role={role}
        selectedRoles={effectivePaymentRoles}
        payableAmount={resolvedPayableAmount}
        isLoadingAmount={!isUnlockMode && isHydratingDraft}
        isUnlockMode={isUnlockMode}
        existingRoles={existingPurchasedRoles}
        onRoleChange={(nextRole) => {
          if (isUnlockMode) return;
          setRole(nextRole);
          setCurrentStep(1);
          setUploadedDocs({});
          setPreviewDoc(null);
          setFormError("");
          setTermsAgreed(false);
          setSelectedSellerTypes([]);
          setSellerType("");
          setBuyerData(createInitialBuyerData());
          setSellerData(createInitialSellerData());
          router.replace(`/onboarding?role=${nextRole}&step=1`);
        }}
        userAuth={userAuth}
        onBack={() => {
          if (!isUnlockMode) {
            setCurrentStep(4);
            scrollToTop();
            return;
          }
          setCurrentStep(isUnlockMode ? 2 : 3);
          scrollToTop();
        }}
        onStepClick={(s) => {
          if (role === "seller" && !isUnlockMode) {
            if (s === 4) {
              setCurrentStep(4);
              scrollToTop();
            } else if (s === 5 && sellerApprovalInfo.approved) {
              setCurrentStep(5);
              scrollToTop();
            }
            return;
          }
          setCurrentStep(isUnlockMode ? (s === 4 ? 4 : 2) : s);
          if (!isUnlockMode && s === 3) setReviewSubStep(1);
          scrollToTop();
        }}
        onFinalizePayment={handleFinalizePayment}
        paymentResult={paymentResult}
        isProcessingExternal={isProcessingPayment}
        backgroundImage="/images/onboarding-step-5.png"
      />
    );
  }

  const stepVisualConfigs = {
    1: {
      src: "/images/onboarding-step-1.png",
      scale: "scale-[1.10]",
      alt: "Step 1: Sprouting Seed",
    },
    2: {
      src: "/images/onboarding-step-2.png",
      scale: "scale-[1.12]",
      alt: "Step 2: Growing Seedling",
    },
    3: {
      src: "/images/onboarding-step-3.png",
      scale: "scale-[1.15]",
      alt: "Step 3: Thriving Plant",
    },
    4: {
      src: "/images/onboarding-step-4.png",
      scale: "scale-[1.16]",
      alt: "Step 4: Admin Verification",
    },
    5: {
      src: "/images/onboarding-step-5.png",
      scale: "scale-[1.18]",
      alt: "Step 5: Flourishing Tree",
    },
  };
  const activeBackground = stepVisualConfigs[effectiveCurrentStep]?.src || "/images/onboarding-step-1.png";

  const handleLogout = async () => {
    await logoutSession();
    if (typeof window !== "undefined") {
      window.location.replace("/login");
      return;
    }
    router.push("/login");
  };

  const handleStepClick = (s) => {
    if (isUnlockMode) {
      if (s === 4) {
        handleNextFromStep2();
        return;
      }
      setCurrentStep(2);
      scrollToTop();
      return;
    }

    if (isOtherStage2Flow) {
      if (s === 5 && activeApprovalInfo.approved) {
        setCurrentStep(5);
        scrollToTop();
        return;
      }
      if (s === 4 && activeApprovalInfo.onboarded && !isSellerDetailsRequired) {
        setCurrentStep(4);
        scrollToTop();
        return;
      }
      if (s === 3 && effectiveCurrentStep === 2) {
        handleNextFromStep2();
        return;
      }
      if (s === 2 && isSellerDetailsRequired) {
        setCurrentStep(2);
        scrollToTop();
        return;
      }
      // Step 1 (Profile Details) is locked during Stage 2 so the seller never goes backwards
      return;
    }

    const normStatus = String(activeApprovalInfo.status || "").trim().toLowerCase();
    const isDeclined = normStatus === "rejected" || normStatus === "suspended";

    if (s === 5) {
      if (activeApprovalInfo.approved) {
        setCurrentStep(5);
        scrollToTop();
      }
      return;
    }
    if (s === 4) {
      if (activeApprovalInfo.onboarded) {
        setCurrentStep(4);
        scrollToTop();
      }
      return;
    }
    if (activeApprovalInfo.onboarded && !isDeclined && modeParam !== "edit") {
      return;
    }

    // Enforce mandatory validation before advancing forward via stepper clicks
    if (s > currentStep) {
      if (currentStep === 1) {
        if (s === 2 || (!hasRequiredDocuments && s === 3)) {
          handleNextFromStep1();
        } else {
          showFormError(
            hasRequiredDocuments
              ? "Please complete Step 1 (Profile Details) and Step 2 (Document Upload) first."
              : "Please complete Step 1 (Profile Details) first."
          );
        }
        return;
      }
      if (currentStep === 2 && s === 3) {
        handleNextFromStep2();
        return;
      }
      return;
    }

    setCurrentStep(s);
    if (s === 3) setReviewSubStep(1);
    scrollToTop();
  };

  return (
    <div
      className="relative min-h-screen lg:h-screen w-full flex flex-col lg:flex-row font-sans selection:bg-[#174B35] selection:text-white bg-[#F5F8EC] lg:overflow-hidden"
    >
      <MobileRegistrationHeader
        currentStep={effectiveCurrentStep}
        role={role}
        isUnlockMode={isUnlockMode}
        hasDocuments={isOtherStage2Flow || hasRequiredDocuments}
        onStepClick={handleStepClick}
        onLogout={handleLogout}
      />
      {/* Panoramic landscape footer strip in sequence without any clipping */}
      <div
        className="hidden lg:block fixed bottom-0 left-0 right-0 h-[30px] pointer-events-none z-20 bg-repeat-x bg-bottom"
        style={{
          backgroundImage: "url('/images/onboarding-landscape-strip.png')",
          backgroundSize: "auto 30px",
        }}
        aria-hidden="true"
      />

      {/* ======================================================== */}
      {/* LEFT PANEL: Brand, Stepper & Plant Visual on Nature BG  */}
      {/* ======================================================== */}
      <div className="w-full lg:w-[500px] xl:w-[560px] 2xl:w-[600px] shrink-0 lg:h-full hidden lg:flex flex-col justify-between p-6 sm:p-7 xl:p-9 pb-8 lg:pb-12 z-10 lg:overflow-hidden select-none">
        {/* Top Brand & Welcome */}
        <div>
          <BrandLogo width={160} priority />
          <h1 className="text-2xl sm:text-3xl font-black text-[#174B35] tracking-tight mt-6 sm:mt-8 leading-tight">
            {isUnlockMode ? "Add Classification" : "Create your account!"}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 font-medium mt-1.5">
            {isUnlockMode
              ? `Upload verification documents & pay ₹${livePlanPrices.sellerAnnual} to unlock this category`
              : "Manage crops, soil, and yields in one place"}
          </p>
        </div>

        {/* Stepper + Plant Growth Image Side-by-Side (NO vertical line between them) */}
        <div className="flex items-center justify-between gap-4 my-auto py-6 relative">
          {/* Vertical Stepper with single line titles only */}
          <div className="shrink-0 z-20 pr-2">
            <Stepper
              currentStep={
                isUnlockMode
                  ? effectiveCurrentStep === 4
                    ? 2
                    : 1
                  : !hasRequiredDocuments && !isOtherStage2Flow && effectiveCurrentStep >= 3
                    ? effectiveCurrentStep - 1
                    : effectiveCurrentStep
              }
              steps={activeSteps}
              orientation="vertical"
              onStepClick={(s) =>
                handleStepClick(
                  isUnlockMode
                    ? s === 1
                      ? 2
                      : 4
                    : !hasRequiredDocuments && !isOtherStage2Flow && s >= 2
                      ? s + 1
                      : s
                )
              }
            />
          </div>

          {/* Step Plant Growth Visual Aligned to Stepper with Dynamic Stepwise Scale - Pushed Right */}
          <div className="relative w-[210px] sm:w-[240px] xl:w-[270px] 2xl:w-[300px] h-[230px] sm:h-[260px] xl:h-[290px] 2xl:h-[320px] shrink-0 flex items-end justify-center pointer-events-none translate-x-3 sm:translate-x-6 xl:translate-x-8">
            <div
              key={effectiveCurrentStep}
              className={`relative w-full h-full transition-all duration-700 ease-out transform origin-bottom animate-in fade-in duration-300 ${stepVisualConfigs[effectiveCurrentStep]?.scale || "scale-100"
                }`}
            >
              <Image
                src={activeBackground}
                alt={stepVisualConfigs[effectiveCurrentStep]?.alt || "Growth Stage Visual"}
                fill
                sizes="(max-width: 640px) 210px, (max-width: 1280px) 240px, 300px"
                className="object-contain object-bottom"
                priority
              />
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* RIGHT PANEL: Form Controls on Shared Nature BG         */}
      {/* ======================================================== */}
      <div ref={rightPanelRef} className="flex-1 w-full lg:h-full lg:overflow-y-auto pt-4 sm:pt-6 lg:pt-8 pb-8 lg:pb-36 px-3.5 sm:px-10 xl:px-16 flex flex-col lg:justify-between relative bg-transparent scroll-smooth">
        {/* Top Floating Actions: Home, Logout & User Avatar */}
        <div className="hidden lg:flex items-center justify-end gap-2.5 pb-6">
          {isUnlockMode && (
            <Link
              href="/seller/products/add"
              className="px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-xl text-[#174B35] bg-white/90 hover:bg-white border border-gray-200/90 transition-all duration-200 cursor-pointer flex items-center gap-1.5 shadow-2xs backdrop-blur-xs"
            >
              <svg className="w-3.5 h-3.5 text-[#174B35]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="m10 5-7 7 7 7M3 12h18" />
              </svg>
              <span>Back to Add Product</span>
            </Link>
          )}
          <Link
            href="/"
            className="px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-xl text-[#174B35] bg-white/90 hover:bg-white border border-gray-200/90 transition-all duration-200 cursor-pointer flex items-center gap-1.5 shadow-2xs backdrop-blur-xs"
          >
            <svg className="w-3.5 h-3.5 text-[#174B35]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span>Home</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-xl text-[#174B35] bg-white/90 hover:bg-white border border-gray-200/90 transition-all duration-200 cursor-pointer flex items-center gap-1.5 shadow-2xs backdrop-blur-xs"
          >
            <svg className="w-3.5 h-3.5 text-[#174B35]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span>Logout</span>
          </button>
        </div>

        {/* Form fits directly onto the natural cream background with leaf and tractor elements */}
        <main className="w-full max-w-2xl mx-auto space-y-6 lg:my-auto [&_label]:text-gray-800 [&_label]:font-bold [&_.text-red-500]:text-red-600">
          {isUnlockMode && (
            <div className="p-4 rounded-2xl bg-emerald-50/90 border border-emerald-300/90 flex items-start gap-3 shadow-2xs animate-in fade-in">
              <div className="w-8 h-8 rounded-full bg-[#174B35] text-white flex items-center justify-center shrink-0 mt-0.5 text-xs font-extrabold">
                ₹
              </div>
              <div className="space-y-1 min-w-0">
                <p className="text-xs sm:text-sm font-bold text-[#174B35]">
                  {existingPurchasedRoles.length > 0
                    ? `You have already purchased: ${existingPurchasedRoles.join(", ")}.`
                    : "You already have an active seller classification plan."}
                </p>
                <p className="text-xs sm:text-[13px] text-gray-700 leading-relaxed">
                  You are adding{" "}
                  <strong className="text-[#174B35] font-bold">
                    {selectedSellerTypes.length > 0 ? selectedSellerTypes.join(", ") : unlockCategoryParam}
                  </strong>{" "}
                  to list products under another classification. Upload its required documents below and complete the{" "}
                  <strong className="text-[#174B35] font-bold">
                    ₹{(Math.max(1, selectedSellerTypes.length) * 365).toLocaleString("en-IN")}
                  </strong>{" "}
                  classification fee in the Payment step.
                </p>
              </div>
            </div>
          )}

          {/* Error notification */}
          {formError && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-3 animate-in fade-in">
              <svg className="w-5 h-5 text-red-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-xs sm:text-sm font-semibold text-red-800">{formError}</p>
            </div>
          )}

          {/* ======================================================== */}
          {/* STEP 1: DYNAMIC PROFILE DETAILS BY TYPE                 */}
          {/* ======================================================== */}
          {currentStep === 1 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Header with User Icon Badge matching reference image */}
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#174B35] text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  <svg className="w-4 h-4 sm:w-5 sm:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl sm:text-3xl font-extrabold text-[#174B35] tracking-tight leading-snug">
                    {role === "buyer"
                      ? "Buyer profile"
                      : isUnlockMode
                        ? "Add seller classification"
                        : "Seller profile"}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-gray-600 mt-1">
                    {isUnlockMode
                      ? "Confirm your new classification details before uploading its verification documents."
                      : "Choose your type, then enter your details."}
                  </p>
                </div>
              </div>

              {/* ======================================================== */}
              {/* ROLE: BUYER - 7 DYNAMIC BUYER TYPES                     */}
              {/* ======================================================== */}
              {role === "buyer" && (
                <div className="space-y-6">
                  {/* Dynamic Searchable Buyer Classification Dropdown (scales cleanly for any number of Admin categories) */}
                  <div className="relative">
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                      <label htmlFor="buyer-classification" className="block text-sm font-bold text-gray-800">
                        Buyer Classification <span className="text-red-500">*</span>
                      </label>
                      <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full shrink-0">
                        {finalBuyerOptions.length} types available
                      </span>
                    </div>

                    {/* Dropdown Trigger */}
                    <button
                      id="buyer-classification"
                      type="button"
                      onClick={() => setIsBuyerCatDropdownOpen((prev) => !prev)}
                      className="w-full min-h-[46px] px-4 py-2.5 bg-white border border-gray-300 hover:border-[#174B35] rounded-xl flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                    >
                      <span className={`text-sm truncate ${activeBuyerOption ? "text-gray-900 font-semibold" : "text-gray-400"}`}>
                        {activeBuyerOption
                          ? activeBuyerCategoryLabel
                          : buyerCatsLoaded && finalBuyerOptions.length === 0
                            ? "No buyer classifications available"
                            : "Select your buyer classification..."}
                      </span>
                      <span className="text-xs text-gray-500 font-bold shrink-0">
                        {isBuyerCatDropdownOpen ? "▲" : "▼"}
                      </span>
                    </button>

                    {/* Active Classification Pill & Subtitle */}
                    {activeBuyerOption && (
                      <div className="flex flex-wrap items-center gap-2 mt-2.5">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#174B35] text-white">
                          <span>✓</span>
                          <span>{activeBuyerCategoryLabel}</span>
                        </span>
                        {activeBuyerOption.description && (
                          <span className="text-xs text-gray-500 font-medium">
                            {activeBuyerOption.description}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Dropdown Menu */}
                    {isBuyerCatDropdownOpen && (
                      <div className="mt-2 bg-white border border-gray-200 rounded-2xl shadow-lg p-3 space-y-2 z-30 relative">
                        <input
                          type="text"
                          value={buyerCatSearch}
                          onChange={(e) => setBuyerCatSearch(e.target.value)}
                          placeholder="Search buyer classifications..."
                          className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-[#174B35]"
                        />
                        <div className="max-h-56 overflow-y-auto divide-y divide-gray-100">
                          {finalBuyerOptions
                            .filter(
                              (opt) =>
                                opt.label.toLowerCase().includes(buyerCatSearch.trim().toLowerCase()) ||
                                opt.value.toLowerCase().includes(buyerCatSearch.trim().toLowerCase())
                            )
                            .map((opt, idx) => {
                              const isSelected = buyerType === opt.value;
                              return (
                                <button
                                  key={`${opt.id || opt.value}-${idx}`}
                                  type="button"
                                  onClick={() => handleBuyerTypeChange(opt.value)}
                                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer ${isSelected
                                      ? "bg-emerald-50/90 text-[#174B35]"
                                      : "hover:bg-emerald-50/50 text-gray-800"
                                    }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${isSelected
                                          ? "border-[#174B35] bg-[#174B35]"
                                          : "border-gray-300 bg-white"
                                        }`}
                                    >
                                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                                    </span>
                                    <div className="min-w-0">
                                      <span className="font-semibold block truncate">{opt.label}</span>
                                      {opt.description && (
                                        <span className="text-[11px] text-gray-500 block truncate">
                                          {opt.description}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  {isSelected && (
                                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#174B35]/10 text-[#174B35] shrink-0">
                                      Selected
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          {finalBuyerOptions.filter(
                            (opt) =>
                              opt.label.toLowerCase().includes(buyerCatSearch.trim().toLowerCase()) ||
                              opt.value.toLowerCase().includes(buyerCatSearch.trim().toLowerCase())
                          ).length === 0 && (
                              <div className="py-4 text-center text-xs text-gray-400">
                                {buyerCatsLoaded && finalBuyerOptions.length === 0
                                  ? "No active buyer classifications found in database. Please add one in Admin Portal."
                                  : <>No buyer classification found matching &quot;{buyerCatSearch}&quot;</>}
                              </div>
                            )}
                        </div>
                        <div className="pt-2 border-t border-gray-100 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setIsBuyerCatDropdownOpen(false)}
                            className="px-4 py-1.5 rounded-xl bg-[#174B35] text-white text-xs font-bold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Static Business / Organization Name (Admin-controlled per buyer_categories.requires_business_name) */}
                  {showBuyerBusinessNameField && (
                    <FormInput
                      label="Business / Organization / Shop Name"
                      required
                      placeholder={`e.g. Kongu ${activeBuyerCategoryLabel} / Sri Murugan Traders`}
                      value={buyerData.businessName}
                      onChange={(e) => setBuyerData((p) => ({ ...p, businessName: e.target.value }))}
                    />
                  )}

                  {/* Custom Buyer Classification Request ("Other") */}
                  {String(buyerType || "").trim().toLowerCase() === "other" && (
                    <div className="p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-4 animate-in fade-in">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold text-[#174B35] uppercase tracking-wider">
                          Custom Buyer Classification Request
                        </span>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                          Reviewed by Admin before Payment
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed">
                        Tell us your exact buying or sourcing classification. Admin will verify your request and either map it to an existing category or add it to the marketplace list before payment opens.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormInput
                          label="Proposed Classification Name"
                          required
                          placeholder="e.g. Export House / Institutional Caterer"
                          value={buyerData.otherCategoryName}
                          onChange={(e) =>
                            setBuyerData((p) => ({
                              ...p,
                              otherCategoryName: e.target.value,
                              otherCategory: e.target.value,
                            }))
                          }
                        />
                        <FormInput
                          label="Sourcing / Activity Description"
                          required
                          placeholder="e.g. Bulk procurement of millets and spices for export"
                          value={buyerData.otherCategoryDescription}
                          onChange={(e) =>
                            setBuyerData((p) => ({
                              ...p,
                              otherCategoryDescription: e.target.value,
                              otherPurpose: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* Admin-Configured Green Box Questions (from buyer_categories.onboarding_schema; deferred to Stage 2 for "Other") */}
                  {normalizedBuyerTypeKey !== "other" &&
                    !isOtherStage2Flow &&
                    renderDynamicComplianceSection(
                      dynamicBuyerOnboardingFields,
                      buyerData,
                      setBuyerData,
                      "buyer_onb",
                      `${activeBuyerCategoryLabel} Details`
                    )}

                  {/* Common Location Details for Buyer */}
                  <div className="pt-4 border-t border-gray-200/80 space-y-4">
                    <h3 className="text-sm font-bold text-[#174B35]">Identity &amp; Location</h3>
                    <FormInput
                      label="Aadhaar Number (12 Digits)"
                      required
                      inputMode="numeric"
                      maxLength={12}
                      placeholder="Enter 12-digit Aadhaar number"
                      value={buyerData.aadhaarNumber || ""}
                      helperText={`${String(buyerData.aadhaarNumber || "").length}/12 digits`}
                      error={
                        (aadhaarTouched || /aadhaar/i.test(formError)) &&
                        !isValidAadhaar(buyerData.aadhaarNumber)
                          ? "Please enter a valid 12-digit Aadhaar number."
                          : undefined
                      }
                      onBlur={() => setAadhaarTouched(true)}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "").slice(0, 12);
                        setBuyerData((p) => ({
                          ...p,
                          aadhaarNumber: digits,
                        }));
                        if (/aadhaar/i.test(formError) && isValidAadhaar(digits)) {
                          setFormError("");
                        }
                      }}
                    />
                    <FormInput
                      label="Street Address"
                      required
                      placeholder="e.g. Shop No. 12, Main Bazaar Road, Near Bus Stand"
                      value={buyerData.address}
                      onChange={(e) => setBuyerData((p) => ({ ...p, address: e.target.value }))}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <FormSelect
                        label="State"
                        required
                        placeholder="Select State"
                        value={buyerData.state || ""}
                        onChange={(e) => {
                          const nextState = e.target.value;
                          const nextOpts = getDistrictOptions(nextState);
                          setBuyerData((p) => ({
                            ...p,
                            state: nextState,
                            district: nextOpts.includes(p.district) ? p.district : "",
                          }));
                        }}
                        options={INDIAN_STATES}
                      />
                      <FormSelect
                        label="District"
                        required
                        placeholder={buyerData.state ? "Select District" : "Select State first"}
                        disabled={!buyerData.state}
                        value={buyerData.district || ""}
                        onChange={(e) => setBuyerData((p) => ({ ...p, district: e.target.value }))}
                        options={getDistrictOptions(buyerData.state, buyerData.district)}
                      />
                      <FormInput
                        label="PIN Code"
                        required
                        placeholder="e.g. 642001"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={buyerData.pinCode}
                        onChange={(e) => {
                          const digitsOnly = String(e.target.value || "").replace(/\D/g, "").slice(0, 6);
                          setBuyerData((p) => ({ ...p, pinCode: digitsOnly }));
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* ======================================================== */}
              {/* ROLE: SELLER - 8 DYNAMIC SELLER TYPES                   */}
              {/* ======================================================== */}
              {role === "seller" && (
                <div className="space-y-6">
                  {/* 1. Static Business / Farm Identity (First field) */}
                  <FormInput
                    label="Business / Farm / Enterprise Name"
                    required
                    placeholder="e.g. Kongu Organic Farms / Salem Agro Ltd"
                    value={sellerData.otherSellerName}
                    onChange={(e) => setSellerData((p) => ({ ...p, otherSellerName: e.target.value }))}
                  />

                  {/* 2. Seller Classification Multi-Select Dropdown (scales cleanly for any number of Admin categories) */}
                  <div className="relative">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <label htmlFor="seller-classification" className="block text-sm font-bold text-gray-800">
                          Seller Classification / Categories <span className="text-red-500">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowMultiRoleModal(true)}
                          className="text-xs text-gray-500 hover:text-[#174B35] flex items-center gap-1 transition-colors cursor-pointer"
                          title="Click to view multi-category pricing"
                        >
                          <span className="w-3.5 h-3.5 rounded-full border border-gray-400 text-[10px] flex items-center justify-center font-bold text-gray-500 leading-none">i</span>
                          <span>You can select multiple categories</span>
                        </button>
                      </div>
                      <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full shrink-0">
                        {selectedSellerTypes.length} selected
                      </span>
                    </div>

                    {/* Dropdown Trigger */}
                    <button
                      id="seller-classification"
                      type="button"
                      onClick={() => setIsSellerCatDropdownOpen((prev) => !prev)}
                      className="w-full min-h-[46px] px-4 py-2.5 bg-white border border-gray-300 hover:border-[#174B35] rounded-xl flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                    >
                      <span className={`text-sm ${selectedSellerTypes.length > 0 ? "text-gray-900 font-semibold" : "text-gray-400"}`}>
                        {selectedSellerTypes.length > 0
                          ? `${selectedSellerTypes.length} ${selectedSellerTypes.length === 1 ? "category" : "categories"} selected`
                          : "Select categories you want to sell in..."}
                      </span>
                      <span className="text-xs text-gray-500 font-bold">
                        {isSellerCatDropdownOpen ? "▲" : "▼"}
                      </span>
                    </button>

                    {/* Selected Category Chips */}
                    {selectedSellerTypes.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2.5">
                        {selectedSellerTypes.map((type) => {
                          const isAlreadyPurchased = isUnlockMode && existingPurchasedRoles.includes(type);
                          return (
                            <span
                              key={type}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#174B35] text-white"
                            >
                              <span>{type}</span>
                              {!isAlreadyPurchased && (
                                <button
                                  type="button"
                                  onClick={() => handleSellerTypeToggle(type)}
                                  className="hover:text-emerald-200 font-extrabold cursor-pointer"
                                  aria-label={`Remove ${type}`}
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Dropdown Menu */}
                    {isSellerCatDropdownOpen && (
                      <div className="mt-2 bg-white border border-gray-200 rounded-2xl shadow-lg p-3 space-y-2 z-30 relative">
                        <input
                          type="text"
                          value={sellerCatSearch}
                          onChange={(e) => setSellerCatSearch(e.target.value)}
                          placeholder="Search categories..."
                          className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-[#174B35]"
                        />
                        <div className="max-h-56 overflow-y-auto divide-y divide-gray-100">
                          {hasSellerRole("Other") && (
                            <div className="px-3 py-2 mb-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                              &ldquo;Other&rdquo; is selected — uncheck &ldquo;Other&rdquo; to select other classifications.
                            </div>
                          )}
                          {finalSellerTypes
                            .filter((t) => t.toLowerCase().includes(sellerCatSearch.trim().toLowerCase()))
                            .map((type) => {
                              const isAlreadyPurchased = isUnlockMode && existingPurchasedRoles.includes(type);
                              const isOtherOption = String(type || "").trim().toLowerCase() === "other";
                              const isLockedByOther = hasSellerRole("Other") && !isOtherOption;
                              const isSelected = selectedSellerTypes.includes(type);
                              const isRowDisabled = isAlreadyPurchased || isLockedByOther;
                              return (
                                <label
                                  key={type}
                                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-colors ${
                                    isAlreadyPurchased
                                      ? "opacity-75 cursor-default bg-emerald-50/50"
                                      : isLockedByOther
                                        ? "opacity-45 cursor-not-allowed bg-gray-50/70"
                                        : "hover:bg-emerald-50/60 cursor-pointer"
                                  }`}
                                >
                                  <div className="flex items-center gap-3 flex-1 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      disabled={isRowDisabled}
                                      onChange={() => {
                                        if (!isRowDisabled) handleSellerTypeToggle(type);
                                      }}
                                      style={{ width: 16, height: 16, minWidth: 16, flexShrink: 0, margin: 0 }}
                                      className={`w-4 h-4 shrink-0 accent-[#174B35] rounded ${
                                        isRowDisabled ? "cursor-not-allowed" : "cursor-pointer"
                                      }`}
                                    />
                                    <span className="font-semibold text-gray-800 text-left flex-1 leading-snug">{type}</span>
                                  </div>
                                  {isAlreadyPurchased && (
                                    <span className="shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#174B35]/10 text-[#174B35]">
                                      Active
                                    </span>
                                  )}
                                </label>
                              );
                            })}
                        </div>
                        <div className="pt-2 border-t border-gray-100 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setIsSellerCatDropdownOpen(false)}
                            className="px-4 py-1.5 rounded-xl bg-[#174B35] text-white text-xs font-bold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sub-form 1: Farmer */}
                  {hasSellerRole("Farmer") && (
                    <div className="p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-4 animate-in fade-in">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#174B35] uppercase tracking-wider">
                        <span>Direct Farmer &amp; Cultivator Form</span>
                      </div>

                      <FormInput
                        label="Farm Name"
                        required
                        placeholder="e.g. Sri Murugan Thottam"
                        value={sellerData.farmerFarmName}
                        onChange={(e) => setSellerData((p) => ({ ...p, farmerFarmName: e.target.value }))}
                      />
                    </div>
                  )}

                  {/* Sub-form 2: Agricultural Producer (FPO / Society) */}
                  {hasSellerRole("Agricultural Producer") && (
                    <div className="p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-4 animate-in fade-in">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#174B35] uppercase tracking-wider">
                        <span>FPO &amp; Agricultural Cooperative Form</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormInput
                          label="FPO / Society Legal Name"
                          required
                          placeholder="e.g. Kongu Uzhavar Producer Co Ltd"
                          value={sellerData.fpoName}
                          onChange={(e) => setSellerData((p) => ({ ...p, fpoName: e.target.value }))}
                        />
                        <FormSelect
                          label="Organization Structure"
                          value={sellerData.fpoStructure}
                          onChange={(e) => setSellerData((p) => ({ ...p, fpoStructure: e.target.value }))}
                          options={["Farmer Producer Company (FPC)", "Registered Cooperative Society", "Joint Liability Group (JLG)", "Self Help Group (SHG)"]}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                        <div>
                          <label className="block text-sm font-bold text-gray-800 mb-2">
                            Do you have Registration Number?
                          </label>
                          <div className="flex items-center gap-6 h-11">
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="radio"
                                name="fpoIsRegistered"
                                value="Yes"
                                checked={sellerData.fpoIsRegistered === "Yes"}
                                onChange={() => setSellerData((p) => ({ ...p, fpoIsRegistered: "Yes" }))}
                                className="w-4 h-4 text-[#174B35] focus:ring-[#174B35] accent-[#174B35] cursor-pointer"
                              />
                              <span className="text-sm font-semibold text-gray-800">Yes</span>
                            </label>
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="radio"
                                name="fpoIsRegistered"
                                value="No"
                                checked={sellerData.fpoIsRegistered === "No"}
                                onChange={() => setSellerData((p) => ({ ...p, fpoIsRegistered: "No", fpoRegNumber: "" }))}
                                className="w-4 h-4 text-[#174B35] focus:ring-[#174B35] accent-[#174B35] cursor-pointer"
                              />
                              <span className="text-sm font-semibold text-gray-800">No</span>
                            </label>
                          </div>
                        </div>

                        {sellerData.fpoIsRegistered === "Yes" && (
                          <FormInput
                            label="Registration No (CIN / Society Reg)"
                            required
                            placeholder="e.g. U01409TZ2021PTC028491"
                            value={sellerData.fpoRegNumber}
                            onChange={(e) => setSellerData((p) => ({ ...p, fpoRegNumber: e.target.value.toUpperCase() }))}
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Sub-form 3: Organic Producer */}
                  {hasSellerRole("Organic Producer") && (
                    <div className="p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-4 animate-in fade-in">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#174B35] uppercase tracking-wider">
                        <span>Organic Certified Producer Form</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormInput
                          label="Organic Farm / Brand Name"
                          required
                          placeholder="e.g. Pristine Nature Organic Farm"
                          value={sellerData.organicFarmName}
                          onChange={(e) => setSellerData((p) => ({ ...p, organicFarmName: e.target.value }))}
                        />
                        <FormSelect
                          label="Certification Status"
                          value={sellerData.organicCertStatus}
                          onChange={(e) => setSellerData((p) => ({ ...p, organicCertStatus: e.target.value }))}
                          options={["Certified Organic (NPOP)", "In-Conversion (C1 / C2)", "PGS-India Green / Organic", "Natural Farming (Uncertified)"]}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                        <div>
                          <label className="block text-sm font-bold text-gray-800 mb-2">
                            Do you have License Number?
                          </label>
                          <div className="flex items-center gap-6 h-11">
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="radio"
                                name="organicHasLicense"
                                value="Yes"
                                checked={sellerData.organicHasLicense === "Yes"}
                                onChange={() => setSellerData((p) => ({ ...p, organicHasLicense: "Yes" }))}
                                className="w-4 h-4 text-[#174B35] focus:ring-[#174B35] accent-[#174B35] cursor-pointer"
                              />
                              <span className="text-sm font-semibold text-gray-800">Yes</span>
                            </label>
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="radio"
                                name="organicHasLicense"
                                value="No"
                                checked={sellerData.organicHasLicense === "No"}
                                onChange={() => setSellerData((p) => ({ ...p, organicHasLicense: "No", organicScopeNumber: "" }))}
                                className="w-4 h-4 text-[#174B35] focus:ring-[#174B35] accent-[#174B35] cursor-pointer"
                              />
                              <span className="text-sm font-semibold text-gray-800">No</span>
                            </label>
                          </div>
                        </div>

                        {sellerData.organicHasLicense === "Yes" && (
                          <FormInput
                            label="Certificate Scope / License No"
                            placeholder="e.g. NPOP/NAB/0017/ORG-2024"
                            value={sellerData.organicScopeNumber}
                            onChange={(e) => setSellerData((p) => ({ ...p, organicScopeNumber: e.target.value.toUpperCase() }))}
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Sub-form 4: Raw-Material Provider */}
                  {hasSellerRole("Raw-Material Provider") && (
                    <div className="p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-4 animate-in fade-in">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#174B35] uppercase tracking-wider">
                        <span>Bulk Raw-Material Provider Form</span>
                      </div>

                      <FormInput
                        label="Business / Provider Name"
                        required
                        placeholder="e.g. Cauvery Raw Agri Commodities"
                        value={sellerData.rawProviderName}
                        onChange={(e) => setSellerData((p) => ({ ...p, rawProviderName: e.target.value }))}
                      />
                    </div>
                  )}

                  {/* Sub-form 5: Ingredient Producer */}
                  {hasSellerRole("Ingredient Producer") && (
                    <div className="p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-4 animate-in fade-in">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#174B35] uppercase tracking-wider">
                        <span>Agri-Ingredient Producer Form</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                        <FormInput
                          label="Enterprise Name"
                          required
                          placeholder="e.g. Kongu Traditional Chekku Oils"
                          value={sellerData.ingProducerName}
                          onChange={(e) => setSellerData((p) => ({ ...p, ingProducerName: e.target.value }))}
                        />

                        <div>
                          <label className="block text-sm font-bold text-gray-800 mb-2">
                            Do you have FSSAI Food License?
                          </label>
                          <div className="flex items-center gap-6 h-11">
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="radio"
                                name="ingHasFssai"
                                value="Yes"
                                checked={sellerData.ingHasFssai === "Yes"}
                                onChange={() => setSellerData((p) => ({ ...p, ingHasFssai: "Yes" }))}
                                className="w-4 h-4 text-[#174B35] focus:ring-[#174B35] accent-[#174B35] cursor-pointer"
                              />
                              <span className="text-sm font-semibold text-gray-800">Yes</span>
                            </label>
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="radio"
                                name="ingHasFssai"
                                value="No"
                                checked={sellerData.ingHasFssai === "No"}
                                onChange={() => setSellerData((p) => ({ ...p, ingHasFssai: "No", ingFssaiNumber: "" }))}
                                className="w-4 h-4 text-[#174B35] focus:ring-[#174B35] accent-[#174B35] cursor-pointer"
                              />
                              <span className="text-sm font-semibold text-gray-800">No</span>
                            </label>
                          </div>
                        </div>
                      </div>

                      {sellerData.ingHasFssai === "Yes" && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormInput
                            label="FSSAI Food License (14 Digits)"
                            required
                            maxLength={14}
                            placeholder="e.g. 10020042000789"
                            value={sellerData.ingFssaiNumber}
                            onChange={(e) => setSellerData((p) => ({ ...p, ingFssaiNumber: e.target.value }))}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Sub-form 6: Manufacturer */}
                  {hasSellerRole("Manufacturer") && (
                    <div className="p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-4 animate-in fade-in">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#174B35] uppercase tracking-wider">
                        <span>Industrial Agro-Manufacturer Form</span>
                      </div>

                      <FormInput
                        label="Company Name"
                        required
                        placeholder="e.g. Salem Agro Refineries Ltd"
                        value={sellerData.mfgSellerName}
                        onChange={(e) => setSellerData((p) => ({ ...p, mfgSellerName: e.target.value }))}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                        <div>
                          <label className="block text-sm font-bold text-gray-800 mb-2">
                            Do you have FSSAI Food License?
                          </label>
                          <div className="flex items-center gap-6 h-11">
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="radio"
                                name="mfgHasFssai"
                                value="Yes"
                                checked={sellerData.mfgHasFssai === "Yes"}
                                onChange={() => setSellerData((p) => ({ ...p, mfgHasFssai: "Yes" }))}
                                className="w-4 h-4 text-[#174B35] focus:ring-[#174B35] accent-[#174B35] cursor-pointer"
                              />
                              <span className="text-sm font-semibold text-gray-800">Yes</span>
                            </label>
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="radio"
                                name="mfgHasFssai"
                                value="No"
                                checked={sellerData.mfgHasFssai === "No"}
                                onChange={() => setSellerData((p) => ({ ...p, mfgHasFssai: "No", mfgFssaiNumber: "" }))}
                                className="w-4 h-4 text-[#174B35] focus:ring-[#174B35] accent-[#174B35] cursor-pointer"
                              />
                              <span className="text-sm font-semibold text-gray-800">No</span>
                            </label>
                          </div>
                        </div>

                        {sellerData.mfgHasFssai === "Yes" && (
                          <FormInput
                            label="FSSAI Food License (14 Digits)"
                            required
                            maxLength={14}
                            placeholder="e.g. 10020042000789"
                            value={sellerData.mfgFssaiNumber}
                            onChange={(e) => setSellerData((p) => ({ ...p, mfgFssaiNumber: e.target.value }))}
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Sub-form 7: Value-Added Manufacturer */}
                  {hasSellerRole("Value-Added Manufacturer") && (
                    <div className="p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-4 animate-in fade-in">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#174B35] uppercase tracking-wider">
                        <span>Value-Added Food Products Form</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                        <FormInput
                          label="Brand / Enterprise Name"
                          required
                          placeholder="e.g. Madurai Traditional Pickles & Snacks"
                          value={sellerData.vaBrandName}
                          onChange={(e) => setSellerData((p) => ({ ...p, vaBrandName: e.target.value }))}
                        />

                        <div>
                          <label className="block text-sm font-bold text-gray-800 mb-2">
                            Do you have FSSAI Food License?
                          </label>
                          <div className="flex items-center gap-6 h-11">
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="radio"
                                name="vaHasFssai"
                                value="Yes"
                                checked={sellerData.vaHasFssai === "Yes"}
                                onChange={() => setSellerData((p) => ({ ...p, vaHasFssai: "Yes" }))}
                                className="w-4 h-4 text-[#174B35] focus:ring-[#174B35] accent-[#174B35] cursor-pointer"
                              />
                              <span className="text-sm font-semibold text-gray-800">Yes</span>
                            </label>
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="radio"
                                name="vaHasFssai"
                                value="No"
                                checked={sellerData.vaHasFssai === "No"}
                                onChange={() => setSellerData((p) => ({ ...p, vaHasFssai: "No", vaFssaiNumber: "" }))}
                                className="w-4 h-4 text-[#174B35] focus:ring-[#174B35] accent-[#174B35] cursor-pointer"
                              />
                              <span className="text-sm font-semibold text-gray-800">No</span>
                            </label>
                          </div>
                        </div>
                      </div>

                      {sellerData.vaHasFssai === "Yes" && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormInput
                            label="FSSAI License (14 Digits)"
                            required
                            maxLength={14}
                            placeholder="e.g. 10020042000999"
                            value={sellerData.vaFssaiNumber}
                            onChange={(e) => setSellerData((p) => ({ ...p, vaFssaiNumber: e.target.value }))}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Sub-form 8: Other (Custom Classification Request) */}
                  {hasSellerRole("Other") && (
                    <div className="p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-4 animate-in fade-in">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold text-[#174B35] uppercase tracking-wider">
                          Custom Seller Classification Request
                        </span>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                          Reviewed by Admin before Payment
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed">
                        Tell us your exact agricultural or trade classification. Admin will verify your request and either map it to an existing category or add it to the marketplace list before payment opens.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormInput
                          label="Proposed Classification Name"
                          required
                          placeholder="e.g. Apiculture / Cold-Pressed Oil Producer"
                          value={sellerData.otherCategoryName}
                          onChange={(e) => setSellerData((p) => ({ ...p, otherCategoryName: e.target.value }))}
                        />
                        <FormInput
                          label="Products / Activity Description"
                          required
                          placeholder="e.g. Raw honey, beeswax, forest honey from own apiaries"
                          value={sellerData.otherCategoryDescription}
                          onChange={(e) =>
                            setSellerData((p) => ({
                              ...p,
                              otherCategoryDescription: e.target.value,
                              otherActivity: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* Dynamic Category Compliance Questions (Admin-controlled via onboarding_schema) */}
                  {renderDynamicComplianceSection(
                    dynamicOnboardingFields,
                    sellerData,
                    setSellerData,
                    "onb",
                    "Compliance & License Details"
                  )}

                  {/* Common Location & Identity Details for Seller */}
                  <div className="pt-4 border-t border-gray-200/80 space-y-4">
                    <h3 className="text-sm font-bold text-[#174B35]">Identity &amp; Location</h3>
                    <FormInput
                      label="Aadhaar Number (12 Digits)"
                      required
                      inputMode="numeric"
                      maxLength={12}
                      placeholder="Enter 12-digit Aadhaar number"
                      value={resolvedSellerData.aadhaarNumber || ""}
                      helperText={`${String(resolvedSellerData.aadhaarNumber || "").length}/12 digits`}
                      error={
                        (aadhaarTouched || /aadhaar/i.test(formError)) &&
                        !isValidAadhaar(resolvedSellerData.aadhaarNumber)
                          ? "Please enter a valid 12-digit Aadhaar number."
                          : undefined
                      }
                      onBlur={() => setAadhaarTouched(true)}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "").slice(0, 12);
                        handleSellerLocationChange("aadhaarNumber", digits);
                        if (/aadhaar/i.test(formError) && isValidAadhaar(digits)) {
                          setFormError("");
                        }
                      }}
                    />
                    <FormInput
                      label="Street Address"
                      required
                      placeholder="e.g. Survey No. 42/B, Thottam Road, Post Box 12"
                      value={resolvedSellerData.farmAddress}
                      onChange={(e) => handleSellerLocationChange("farmAddress", e.target.value)}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <FormSelect
                        label="State"
                        required
                        placeholder="Select State"
                        value={resolvedSellerData.state || ""}
                        onChange={(e) => {
                          const nextState = e.target.value;
                          const nextOpts = getDistrictOptions(nextState);
                          handleSellerLocationChange("state", nextState);
                          if (!nextOpts.includes(resolvedSellerData.district)) {
                            handleSellerLocationChange("district", "");
                          }
                        }}
                        options={INDIAN_STATES}
                      />
                      <FormSelect
                        label="District"
                        required
                        placeholder={resolvedSellerData.state ? "Select District" : "Select State first"}
                        disabled={!resolvedSellerData.state}
                        value={resolvedSellerData.district || ""}
                        onChange={(e) => handleSellerLocationChange("district", e.target.value)}
                        options={getDistrictOptions(resolvedSellerData.state, resolvedSellerData.district)}
                      />
                      <FormInput
                        label="PIN Code"
                        required
                        placeholder="e.g. 642001"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={resolvedSellerData.pinCode}
                        onChange={(e) => {
                          const digitsOnly = String(e.target.value || "").replace(/\D/g, "").slice(0, 6);
                          handleSellerLocationChange("pinCode", digitsOnly);
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Action Bar */}
              <div className="flex flex-col items-center gap-2 border-t border-gray-200/80 pt-4 sm:flex-row-reverse sm:justify-between sm:gap-4 sm:pt-6">
                <button
                  type="button"
                  onClick={handleNextFromStep1}
                  className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#174B35] px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#103A29] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#174B35] sm:w-auto sm:px-6"
                >
                  <span className="sm:hidden">
                    {hasRequiredDocuments ? "Continue to documents" : "Continue to review"}
                  </span>
                  <span className="hidden sm:inline">
                    {hasRequiredDocuments ? "Continue to Document Upload" : "Continue to Review & Submit"}
                  </span>
                  <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>
                <Link
                  href={isUnlockMode ? "/seller/products/add" : "/get-started"}
                  className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-[#174B35] transition-colors hover:bg-[#e8efdf] focus-visible:outline-2 focus-visible:outline-[#174B35]"
                >
                  <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m10 5-7 7 7 7M3 12h18" />
                  </svg>
                  {isUnlockMode ? "Back to Add Product" : "Change Role"}
                </Link>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* STEP 2: DYNAMIC DOCUMENT VERIFICATION                    */}
          {/* ======================================================== */}
          {effectiveCurrentStep === 2 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Header with Document Badge */}
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#174B35] text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  <svg className="w-4 h-4 sm:w-5 sm:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl sm:text-3xl font-extrabold text-[#174B35] tracking-tight leading-snug">
                    {activeDocRulesMap.size === 0 &&
                    isOtherStage2Flow &&
                    ((role === "buyer" && dynamicBuyerOnboardingFields.length > 0) ||
                      (role === "seller" && dynamicOnboardingFields.length > 0))
                      ? "Category Details & Verification"
                      : activeDocRulesMap.size === 0
                        ? "Verification Documents (Not Required)"
                        : Array.from(activeDocRulesMap.values()).some(Boolean)
                          ? "Required Verification Documents"
                          : "Verification Documents (Optional)"}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-gray-600 mt-1">
                    {activeDocRulesMap.size === 0 &&
                    isOtherStage2Flow &&
                    ((role === "buyer" && dynamicBuyerOnboardingFields.length > 0) ||
                      (role === "seller" && dynamicOnboardingFields.length > 0))
                      ? `Complete the Admin-requested compliance details for ${
                          role === "buyer"
                            ? activeBuyerCategoryLabel || buyerType
                            : selectedSellerTypes.join(", ")
                        }.`
                      : activeDocRulesMap.size === 0
                        ? `No verification documents are required for ${
                            role === "buyer"
                              ? activeBuyerCategoryLabel || buyerType
                              : selectedSellerTypes.join(", ")
                          }. You can review and continue.`
                        : role === "buyer"
                          ? <>Upload verification proofs configured for your selected classification (<strong className="text-gray-900 font-bold">{activeBuyerCategoryLabel || buyerType}</strong>). Allowed formats: PDF, JPG, PNG up to 5MB.</>
                          : <>Upload verification proofs required for your selected classification (<strong className="text-gray-900 font-bold">{selectedSellerTypes.join(", ")}</strong>). Allowed formats: PDF, JPG, PNG up to 5MB.</>}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {role === "seller" &&
                  isOtherStage2Flow &&
                  dynamicOnboardingFields.length > 0 &&
                  renderDynamicComplianceSection(
                    dynamicOnboardingFields,
                    sellerData,
                    setSellerData,
                    "onb",
                    "Admin Requested Compliance Details"
                  )}

                {role === "buyer" &&
                  isOtherStage2Flow &&
                  dynamicBuyerOnboardingFields.length > 0 &&
                  renderDynamicComplianceSection(
                    dynamicBuyerOnboardingFields,
                    buyerData,
                    setBuyerData,
                    "buyer_onb",
                    "Admin Requested Compliance Details"
                  )}

                {activeDocRulesMap.size === 0 &&
                  !(
                    isOtherStage2Flow &&
                    ((role === "seller" && dynamicOnboardingFields.length > 0) ||
                      (role === "buyer" && dynamicBuyerOnboardingFields.length > 0))
                  ) && (
                  <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#174B35] text-white flex items-center justify-center shrink-0">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#174B35]">No Verification Documents Required</h4>
                      <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">
                        {role === "buyer"
                          ? <>Admin has not configured document uploads for <strong>{activeBuyerCategoryLabel || buyerType}</strong>.</>
                          : <>No document uploads are required for <strong>{selectedSellerTypes.join(", ")}</strong>.</>}{" "}
                        Click <strong>Continue to Review &amp; Submit</strong> below to proceed.
                      </p>
                    </div>
                  </div>
                )}

                {/* Government Identity Proof (Admin-configured ID_PROOF) */}
                {needIdProof && (
                  <DocumentUploader
                    documentType="ID_PROOF"
                    title={
                      role === "seller" && hasSellerRole("Other")
                        ? "PAN Card / Government Identity Proof"
                        : "Identity Proof (Aadhaar Card / Voter ID / PAN)"
                    }
                    description={
                      role === "seller" && hasSellerRole("Other")
                        ? "Upload valid Business or Proprietor PAN Card proof."
                        : "Government identity proof of the account owner or registered business."
                    }
                    required={Boolean(activeDocRulesMap.get("ID_PROOF"))}
                    uploadedDoc={uploadedDocs["ID_PROOF"]}
                    onUploadSuccess={(doc) => setUploadedDocs((prev) => ({ ...prev, ID_PROOF: doc }))}
                    onRemove={() =>
                      setUploadedDocs((prev) => {
                        const next = { ...prev };
                        delete next.ID_PROOF;
                        return next;
                      })
                    }
                  />
                )}

                {/* Seller: Bank Account Proof for custom admin categories */}
                {needBankPassbook && (
                  <DocumentUploader
                    documentType="BANK_PASSBOOK"
                    title="Bank Account Passbook / Cancelled Cheque"
                    description="Required for direct farm-gate payments from buyers with 0% platform commission."
                    required
                    uploadedDoc={uploadedDocs["BANK_PASSBOOK"]}
                    onUploadSuccess={(doc) => setUploadedDocs((prev) => ({ ...prev, BANK_PASSBOOK: doc }))}
                    onRemove={() =>
                      setUploadedDocs((prev) => {
                        const next = { ...prev };
                        delete next.BANK_PASSBOOK;
                        return next;
                      })
                    }
                  />
                )}

                {/* Farmer: Land Records (Patta / Chitta) */}
                {needLandProof && (
                  <DocumentUploader
                    documentType="LAND_PROOF"
                    title="Patta / Chitta Document"
                    description="Upload your official Patta / Chitta document for farm cultivation verification."
                    required={Boolean(activeDocRulesMap.get("LAND_PROOF"))}
                    uploadedDoc={uploadedDocs["LAND_PROOF"]}
                    onUploadSuccess={(doc) => setUploadedDocs((prev) => ({ ...prev, LAND_PROOF: doc }))}
                    onRemove={() =>
                      setUploadedDocs((prev) => {
                        const next = { ...prev };
                        delete next.LAND_PROOF;
                        return next;
                      })
                    }
                  />
                )}

                {/* Organic Producer: Organic Certificate (NPOP) */}
                {needOrganicCert && (
                  <DocumentUploader
                    documentType="ORGANIC_CERTIFICATE"
                    title="Organic Certification Document (NPOP / PGS-India)"
                    description="Upload valid NPOP scope certificate from accredited organic certification agency."
                    required={Boolean(activeDocRulesMap.get("ORGANIC_CERTIFICATE"))}
                    uploadedDoc={uploadedDocs["ORGANIC_CERTIFICATE"]}
                    onUploadSuccess={(doc) => setUploadedDocs((prev) => ({ ...prev, ORGANIC_CERTIFICATE: doc }))}
                    onRemove={() =>
                      setUploadedDocs((prev) => {
                        const next = { ...prev };
                        delete next.ORGANIC_CERTIFICATE;
                        return next;
                      })
                    }
                  />
                )}

                {/* Agricultural Producer: FPO / Society Reg */}
                {needFpoCert && (
                  <DocumentUploader
                    documentType="FPO_CERTIFICATE"
                    title="FPO / Cooperative Registration Certificate"
                    description="Certificate of Incorporation or Society Registration proof."
                    required={Boolean(activeDocRulesMap.get("FPO_CERTIFICATE"))}
                    uploadedDoc={uploadedDocs["FPO_CERTIFICATE"]}
                    onUploadSuccess={(doc) => setUploadedDocs((prev) => ({ ...prev, FPO_CERTIFICATE: doc }))}
                    onRemove={() =>
                      setUploadedDocs((prev) => {
                        const next = { ...prev };
                        delete next.FPO_CERTIFICATE;
                        return next;
                      })
                    }
                  />
                )}

                {/* FSSAI Certificate */}
                {needFssaiCert && (
                  <DocumentUploader
                    documentType="FSSAI_LICENSE"
                    title="FSSAI Food Safety License Certificate"
                    description="Mandatory state or central FSSAI registration certificate for food products."
                    required={Boolean(activeDocRulesMap.get("FSSAI_LICENSE"))}
                    uploadedDoc={uploadedDocs["FSSAI_LICENSE"]}
                    onUploadSuccess={(doc) => setUploadedDocs((prev) => ({ ...prev, FSSAI_LICENSE: doc }))}
                    onRemove={() =>
                      setUploadedDocs((prev) => {
                        const next = { ...prev };
                        delete next.FSSAI_LICENSE;
                        return next;
                      })
                    }
                  />
                )}

                {/* GST Certificate */}
                {needGstCert && (
                  <DocumentUploader
                    documentType="GST_CERTIFICATE"
                    title="GST Registration Certificate (Form REG-06)"
                    description="Upload valid GST registration certificate for your business."
                    required={Boolean(activeDocRulesMap.get("GST_CERTIFICATE"))}
                    uploadedDoc={uploadedDocs["GST_CERTIFICATE"]}
                    onUploadSuccess={(doc) => setUploadedDocs((prev) => ({ ...prev, GST_CERTIFICATE: doc }))}
                    onRemove={() =>
                      setUploadedDocs((prev) => {
                        const next = { ...prev };
                        delete next.GST_CERTIFICATE;
                        return next;
                      })
                    }
                  />
                )}

                {/* Dynamic Custom Documents configured by Admin */}
                {customRequiredDocs.map((docType) => {
                  const readableTitle = docType
                    .replace(/_/g, " ")
                    .toLowerCase()
                    .replace(/\b\w/g, (ch) => ch.toUpperCase());
                  return (
                    <DocumentUploader
                      key={docType}
                      documentType={docType}
                      title={readableTitle}
                      description={`Upload valid ${readableTitle} ${role === "buyer" ? "for verification." : "required for your selected category."}`}
                      required={Boolean(activeDocRulesMap.get(docType))}
                      uploadedDoc={uploadedDocs[docType]}
                      onUploadSuccess={(doc) =>
                        setUploadedDocs((prev) => ({ ...prev, [docType]: doc }))
                      }
                      onRemove={() =>
                        setUploadedDocs((prev) => {
                          const next = { ...prev };
                          delete next[docType];
                          return next;
                        })
                      }
                    />
                  );
                })}
              </div>

              {/* Action Bar */}
              <div className="flex flex-col items-center gap-2 border-t border-gray-200/80 pt-4 sm:flex-row-reverse sm:justify-between sm:gap-4 sm:pt-6">
                <button
                  type="button"
                  onClick={handleNextFromStep2}
                  className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#174B35] px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#103A29] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#174B35] sm:w-auto sm:px-6"
                >
                  <span className="sm:hidden">{isUnlockMode ? "Continue to payment" : "Continue to review"}</span>
                  <span className="hidden sm:inline">{isUnlockMode ? "Continue to Payment" : "Continue to Review & Submit"}</span>
                  <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>
                {isUnlockMode ? (
                  <Link
                    href="/seller/products/add"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-[#174B35] transition-colors hover:bg-[#e8efdf] focus-visible:outline-2 focus-visible:outline-[#174B35] sm:border sm:border-gray-200 sm:bg-white"
                  >
                    <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m10 5-7 7 7 7M3 12h18" />
                    </svg>
                    <span>Back to Add Product</span>
                  </Link>
                ) : isOtherStage2Flow ? null : (
                  <button
                    type="button"
                    onClick={() => handleStepClick(1)}
                    className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-[#174B35] transition-colors hover:bg-[#e8efdf] focus-visible:outline-2 focus-visible:outline-[#174B35]"
                  >
                    <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m10 5-7 7 7 7M3 12h18" />
                    </svg>
                    <span className="sm:hidden">Back to profile</span>
                    <span className="hidden sm:inline">Back to Profile Details</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* STEP 3: REVIEW & SUBMIT                                  */}
          {/* ======================================================== */}
          {effectiveCurrentStep === 3 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Header with Profile Icon Badge */}
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#174B35] text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  <svg className="w-4 h-4 sm:w-5 sm:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl sm:text-3xl font-extrabold text-[#174B35] tracking-tight leading-snug">
                    Review &amp; Finalize Registration
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-gray-600 mt-1">
                    Verify your tailored profile details before activating direct trade on Ulavan Santhai.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {/* Account Credentials Card (Buyer only) */}
                {role !== "seller" && (
                  <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-white border border-gray-200/80 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                      <span className="text-sm sm:text-base font-bold text-gray-900">
                        Account credentials
                      </span>
                      <span className="text-xs text-gray-400 font-medium">
                        From registration
                      </span>
                    </div>

                    {/* Avatar & User Name */}
                    <div suppressHydrationWarning className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-full bg-[#174B35] text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                        {userAuth?.name
                          ? userAuth.name
                            .split(" ")
                            .filter(Boolean)
                            .map((w) => w[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase()
                          : "US"}
                      </div>
                      <div>
                        <h4 className="text-base font-bold text-gray-900 leading-tight">
                          {userAuth?.name || "Registered Member"}
                        </h4>
                        <p className="text-xs text-gray-400 mt-0.5 font-normal">
                          Full Name / Username
                        </p>
                      </div>
                    </div>

                    {/* Email & Mobile Sub-cards */}
                    <div suppressHydrationWarning className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {/* Email */}
                      <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs text-gray-400 block font-normal">Email Address</span>
                          <span className="text-xs sm:text-sm font-semibold text-gray-900 truncate block">
                            {userAuth?.email || "—"}
                          </span>
                        </div>
                      </div>

                      {/* Mobile Number */}
                      <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs text-gray-400 block font-normal">Mobile Number</span>
                          <span className="text-xs sm:text-sm font-semibold text-gray-900 truncate block">
                            {userAuth?.mobile ? `+91 ${userAuth.mobile}` : "—"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Classification Card */}
                <div className="p-5 sm:p-6 rounded-3xl bg-white border border-gray-200/80 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                    <span className="text-sm sm:text-base font-bold text-gray-900">
                      {role === "buyer" ? "Buyer classification" : "Seller classification"}
                    </span>
                  </div>

                  {role === "buyer" ? (
                    <div className="grid grid-cols-1 gap-3 pt-1">
                      {/* Buyer Classification */}
                      <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs text-gray-400 block font-normal">Buyer Classification</span>
                          <span className="text-xs sm:text-sm font-semibold text-gray-900 block">
                            {activeBuyerCategoryLabel || "—"}
                          </span>
                        </div>
                      </div>
                      {(buyerType === "Other" || Boolean(buyerData.otherCategoryName?.trim())) && (
                        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                              Proposed Custom Classification
                            </span>
                            <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                              Pending Admin Audit
                            </span>
                          </div>
                          <p className="text-sm font-bold text-gray-900">
                            {buyerData.otherCategoryName || "—"}
                          </p>
                          {buyerData.otherCategoryDescription && (
                            <p className="text-xs text-gray-600 leading-relaxed">
                              {buyerData.otherCategoryDescription}
                            </p>
                          )}
                        </div>
                      )}
                      {showBuyerBusinessNameField && (
                        <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs">
                          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
                            </svg>
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-xs text-gray-400 block font-normal">Business / Organization / Shop Name</span>
                            <span className="text-xs sm:text-sm font-semibold text-gray-900 truncate block">
                              {buyerData.businessName || "—"}
                            </span>
                          </div>
                        </div>
                      )}
                      {!showBuyerBusinessNameField && dynamicBuyerOnboardingFields.length === 0 && (
                        <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs">
                          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-xs text-gray-400 block font-normal">Account Category</span>
                            <span className="text-xs sm:text-sm font-semibold text-gray-900 truncate block">
                              {activeBuyerCategoryLabel}
                            </span>
                          </div>
                        </div>
                      )}
                      {dynamicBuyerOnboardingFields.map((field) => {
                        const ans = buyerData.onboardingDetails?.[field.key] ?? (field.type === "yesno" ? "No" : "—");
                        const followUpVal = field.followUpKey ? buyerData.onboardingDetails?.[field.followUpKey] : "";
                        return (
                          <div
                            key={field.key}
                            className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs"
                          >
                            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="text-xs text-gray-400 block font-normal">{field.label}</span>
                              <span className="text-xs sm:text-sm font-semibold text-gray-900 truncate block">
                                {ans}
                                {ans === "Yes" && followUpVal ? ` (${followUpVal})` : ""}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                      {/* Operating District Card */}
                      <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs text-gray-400 block font-normal">Operating District &amp; State</span>
                          <span className="text-xs sm:text-sm font-semibold text-gray-900 truncate block">
                            {[buyerData.district, buyerData.state].filter(Boolean).join(", ") || "—"}
                          </span>
                        </div>
                      </div>

                      {buyerData.address && (
                        <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs">
                          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                            </svg>
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-xs text-gray-400 block font-normal">Street Address</span>
                            <span className="text-xs sm:text-sm font-semibold text-gray-900 truncate block">
                              {buyerData.address}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 pt-1">
                      {/* Seller Classification */}
                      <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs text-gray-400 block font-normal">Seller Classification</span>
                          <span className="text-xs sm:text-sm font-semibold text-gray-900 block">
                            {selectedSellerTypes.join(", ") || "—"}
                          </span>
                        </div>
                      </div>
                      {/* Business / Farm / Enterprise Name */}
                      <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs text-gray-400 block font-normal">Business / Farm / Enterprise Name</span>
                          <span className="text-xs sm:text-sm font-semibold text-gray-900 truncate block">
                            {sellerData.otherSellerName || sellerData.businessName || sellerData.farmerFarmName || "—"}
                          </span>
                        </div>
                      </div>

                      {hasSellerRole("Other") && (
                        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 sm:col-span-2 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                              Proposed Custom Classification
                            </span>
                            <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                              Pending Admin Audit
                            </span>
                          </div>
                          <p className="text-sm font-bold text-gray-900">
                            {sellerData.otherCategoryName || "—"}
                          </p>
                          {sellerData.otherCategoryDescription && (
                            <p className="text-xs text-gray-600 leading-relaxed">
                              {sellerData.otherCategoryDescription}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Dynamic Compliance & License Details */}
                      {dynamicOnboardingFields.map((field) => {
                        const ans =
                          sellerData.onboardingDetails?.[field.key] ??
                          sellerData?.[field.key] ??
                          (field.type === "yesno" ? "No" : "—");
                        const followUpVal = field.followUpKey
                          ? sellerData.onboardingDetails?.[field.followUpKey] ??
                            sellerData?.[field.followUpKey] ??
                            ""
                          : "";
                        return (
                          <div
                            key={field.key}
                            className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs"
                          >
                            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="text-xs text-gray-400 block font-normal">{field.label}</span>
                              <span className="text-xs sm:text-sm font-semibold text-gray-900 truncate block">
                                {ans}
                                {ans === "Yes" && followUpVal ? ` (${followUpVal})` : ""}
                              </span>
                            </div>
                          </div>
                        );
                      })}

                      {/* Full Location Details */}
                      <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80 flex items-center gap-3 shadow-2xs">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs text-gray-400 block font-normal">Farm / Unit Location</span>
                          <span className="text-xs sm:text-sm font-semibold text-gray-900 block">
                            {[
                              resolvedSellerData.farmAddress,
                              resolvedSellerData.district,
                              resolvedSellerData.state,
                              resolvedSellerData.pinCode ? `PIN: ${resolvedSellerData.pinCode}` : "",
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Uploaded Documents Card (only shown when category requires documents) */}
                {hasRequiredDocuments && (
                  <div className="p-5 sm:p-6 rounded-3xl bg-white border border-gray-200/80 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                      <span className="text-sm sm:text-base font-bold text-gray-900">
                        Verification documents uploaded
                      </span>
                      <span className="text-xs text-gray-400 font-medium">
                        {Object.keys(uploadedDocs).length} file{Object.keys(uploadedDocs).length === 1 ? "" : "s"}
                      </span>
                    </div>

                    <div className="space-y-2.5 pt-1">
                      {Object.entries(uploadedDocs).map(([key, doc]) => (
                        <div
                          key={key}
                          className="bg-[#EDF7EE] border border-[#CDE5D0] rounded-2xl p-3 sm:p-3.5 flex items-center justify-between"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-white border border-emerald-100 flex items-center justify-center text-[#174B35] shadow-2xs shrink-0">
                              <svg className="w-5 h-5 text-[#174B35]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-xs sm:text-sm text-gray-900 truncate">
                                {doc.fileName || key}
                              </p>
                              <p className="text-[11px] text-[#174B35] font-medium mt-0.5">
                                Uploaded
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 ml-3">
                            <div className="w-6 h-6 rounded-full bg-[#174B35] text-white flex items-center justify-center shrink-0 shadow-xs" title="Document verified">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                              </svg>
                            </div>
                          </div>
                        </div>
                      ))}
                      {Object.keys(uploadedDocs).length === 0 && (
                        <p className="text-xs text-gray-400 italic py-2">
                          No verification documents attached
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Declaration Checkbox */}
              <div className="pt-2">
                <label
                  className={`flex items-start sm:items-center gap-3 p-4 rounded-2xl bg-white border transition-colors cursor-pointer select-none ${!termsAgreed && formError
                    ? "border-red-400 bg-red-50/30 ring-2 ring-red-200"
                    : "border-gray-200/80 hover:border-emerald-300"
                    } shadow-2xs`}
                >
                  <input
                    type="checkbox"
                    checked={termsAgreed}
                    onChange={(e) => {
                      setTermsAgreed(e.target.checked);
                      if (formError) setFormError("");
                    }}
                    className="mt-0.5 sm:mt-0 h-4 w-4 text-[#174B35] focus:ring-[#174B35] border-gray-300 rounded cursor-pointer accent-[#174B35] shrink-0"
                  />
                  <span className="text-xs sm:text-sm text-gray-900 font-medium leading-normal">
                    I certify that the information entered above is genuine and accurate. I agree to trade on Ulavan Santhai following direct agricultural trade practices with 0% middleman margin.
                  </span>
                </label>
                {!termsAgreed && formError && (
                  <p className="text-xs font-semibold text-red-600 mt-1.5 ml-1 animate-in fade-in">
                    ⚠ {formError}
                  </p>
                )}
              </div>

              {/* Action Bar */}
              <div className="flex flex-col items-center gap-2 border-t border-gray-200/80 pt-4 sm:flex-row-reverse sm:justify-between sm:gap-4 sm:pt-6">
                <button
                  type="button"
                  onClick={handleProceedToPayment}
                  disabled={isSubmitting}
                  className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#174B35] px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#103A29] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#174B35] sm:w-auto sm:px-6 disabled:opacity-60"
                >
                  <span>
                    {isSubmitting
                      ? "Submitting..."
                      : isOtherStage2Flow
                        ? "Submit Details for Final Approval"
                        : "Submit for Verification"}
                  </span>
                  <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isOtherStage2Flow) {
                      setCurrentStep(2);
                      scrollToTop();
                      return;
                    }
                    handleStepClick(hasRequiredDocuments ? 2 : 1);
                  }}
                  className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-[#174B35] transition-colors hover:bg-[#e8efdf] focus-visible:outline-2 focus-visible:outline-[#174B35] cursor-pointer"
                >
                  <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m10 5-7 7 7 7M3 12h18" />
                  </svg>
                  <span>
                    {hasRequiredDocuments || isOtherStage2Flow ? "Back to Documents" : "Back to Profile Details"}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* STEP 4: ADMIN APPROVAL (VERIFICATION-FIRST FLOW)         */}
          {/* ======================================================== */}
          {effectiveCurrentStep === 4 && !isUnlockMode && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Stage Header matching Steps 1-3 */}
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#174B35] text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  {isSellerStep4Approved ? (
                    <svg className="w-4 h-4 sm:w-5 sm:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : isSellerStep4Declined ? (
                    <svg className="w-4 h-4 sm:w-5 sm:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 sm:w-5 sm:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl sm:text-3xl font-extrabold text-[#174B35] tracking-tight leading-snug">
                    {isSellerStep4Approved
                      ? "Admin Approval Complete!"
                      : isSellerStep4Declined
                        ? "Verification Declined"
                        : "Admin Approval"}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-gray-600 mt-1">
                    {isSellerStep4Approved
                      ? `Your profile and documents have been verified. Complete final payment (Stage 5) to activate your ${role === "seller" ? "Seller Dashboard" : "Buyer Portal"}.`
                      : isSellerStep4Declined
                        ? "Your submission was not approved by Admin. No payment was collected — edit and resubmit your details below."
                        : "Your onboarding details are under Admin verification. Once approved, Stage 5 Payment will unlock."}
                  </p>
                </div>
              </div>

              {/* Status Banner Card */}
              <div
                className={`rounded-2xl sm:rounded-3xl p-4 sm:p-5 border shadow-2xs space-y-4 ${isSellerStep4Approved
                    ? "bg-[#EDF7EE] border-[#CBE5D0]"
                    : isSellerStep4Declined
                      ? "bg-red-50 border-red-200"
                      : "bg-white border-gray-200/80"
                  }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Verification Decision
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${isSellerStep4Approved
                        ? "bg-[#174B35] text-white"
                        : isSellerStep4Declined
                          ? "bg-red-600 text-white"
                          : "bg-amber-100 text-amber-800 border border-amber-200"
                      }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>
                      {isSellerStep4Approved
                        ? "Approved · Payment Requested"
                        : isSellerStep4Declined
                          ? activeApprovalInfo.status
                          : "Pending Admin Review"}
                    </span>
                  </span>
                </div>

                {/* Summary Fields Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-white/90 border border-gray-200/80">
                    <span className="text-[11px] font-medium text-gray-400 block">Business / Enterprise</span>
                    <span className="font-bold text-gray-900 mt-0.5 block">
                      {role === "seller"
                        ? (sellerData.businessName || userAuth?.name || "Registered Cultivator")
                        : (buyerData.businessName || buyerData.otherOrgName || userAuth?.name || "Registered Buyer")}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white/90 border border-gray-200/80">
                    <span className="text-[11px] font-medium text-gray-400 block">Selected Classification(s)</span>
                    <span className="font-bold text-[#174B35] mt-0.5 block">
                      {role === "seller"
                        ? (selectedSellerTypes.length > 0 ? selectedSellerTypes : [sellerType || "Seller"]).join(", ")
                        : (buyerType || "Buyer")}
                    </span>
                  </div>
                </div>

                {activeApprovalInfo.categoryRequest && (
                  <div className="p-3.5 rounded-2xl bg-white/90 border border-emerald-200/80 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Custom Classification Request
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${activeApprovalInfo.categoryRequest.status === "REJECTED"
                            ? "bg-red-100 text-red-700"
                            : activeApprovalInfo.categoryRequest.status === "PENDING"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-[#174B35]"
                          }`}
                      >
                        {activeApprovalInfo.categoryRequest.status === "MAPPED_EXISTING"
                          ? `Mapped to ${activeApprovalInfo.categoryRequest.resolvedCategoryName || "Existing Category"}`
                          : activeApprovalInfo.categoryRequest.status === "APPROVED_NEW"
                            ? `Added New Category: ${activeApprovalInfo.categoryRequest.resolvedCategoryName || ""}`
                            : activeApprovalInfo.categoryRequest.status === "REJECTED"
                              ? "Declined"
                              : "Awaiting Admin Classification Review"}
                      </span>
                    </div>
                    <p className="font-semibold text-gray-900">
                      Requested: {activeApprovalInfo.categoryRequest.requestedName}
                    </p>
                    {activeApprovalInfo.categoryRequest.description && (
                      <p className="text-gray-600">{activeApprovalInfo.categoryRequest.description}</p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-white/90 border border-gray-200/80">
                    <span className="text-[11px] font-medium text-gray-400 block">Application Reference</span>
                    <span className="font-mono font-bold text-gray-800 mt-0.5 block">
                      {activeApprovalInfo.applicationId || "Submitted"}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white/90 border border-gray-200/80">
                    <span className="text-[11px] font-medium text-gray-400 block">Membership Fee (Stage 5)</span>
                    <span className="font-bold text-gray-900 mt-0.5 block">
                      ₹{role === "seller" ? (resolvedSellerPayable || Math.max(1, selectedSellerTypes.length) * 365) : (backendPayableAmount || 365)}{" "}
                      <span className="text-gray-500 font-medium">
                        {isSellerStep4Approved ? "(Ready to Pay)" : "(After Approval)"}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Admin Remarks Box */}
                <div className="p-3.5 rounded-2xl bg-white/90 border border-gray-200/80 text-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
                    Admin Verification Remarks
                  </span>
                  <p className="text-gray-700 leading-relaxed">
                    {activeApprovalInfo.comments ||
                      (isSellerStep4Approved
                        ? `Admin verified your profile and documents. Click Proceed to Payment below to activate your ${role === "seller" ? "Seller" : "Buyer"} account.`
                        : isSellerStep4Declined
                          ? "Please check your submitted details and documents, update any missing fields, and resubmit."
                          : "Our verification officer is reviewing your onboarding details and certificates. Click Refresh Status to check updates.")}
                  </p>
                </div>
              </div>

              {/* Action Bar matching Steps 1-3 */}
              <div className="flex flex-col items-center gap-2 border-t border-gray-200/80 pt-4 sm:flex-row-reverse sm:justify-between sm:gap-4 sm:pt-6">
                {isSellerStep4Approved ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep(5);
                      if (typeof window !== "undefined") {
                        window.history.replaceState(null, "", `/onboarding?role=${role}&step=5`);
                      }
                      scrollToTop();
                    }}
                    className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#174B35] px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#103A29] sm:w-auto sm:px-6"
                  >
                    <span>Proceed to Payment (Stage 5)</span>
                    <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </button>
                ) : isSellerStep4Declined ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep(1);
                      scrollToTop();
                      router.replace(`/onboarding?role=${role}&step=1&mode=edit`);
                    }}
                    className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#174B35] px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#103A29] sm:w-auto sm:px-6"
                  >
                    <span>Edit &amp; Resubmit Application</span>
                    <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={activeApprovalInfo.refreshing}
                    onClick={handleRefreshApproval}
                    className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#174B35] px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#103A29] disabled:opacity-60 sm:w-auto sm:px-6"
                  >
                    <svg
                      aria-hidden="true"
                      className={`size-4 shrink-0 ${activeApprovalInfo.refreshing ? "animate-spin" : ""}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span>
                      {activeApprovalInfo.refreshing ? "Checking Status..." : "Refresh Approval Status"}
                    </span>
                  </button>
                )}

                <Link
                  href="/get-started"
                  className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-[#174B35] transition-colors hover:bg-[#e8efdf]"
                >
                  <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m10 5-7 7 7 7M3 12h18" />
                  </svg>
                  <span>Back to Role Switcher</span>
                </Link>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* Document Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-gray-100 flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#174B35] flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm sm:text-base font-bold text-gray-900 truncate">
                    {previewDoc.fileName || "Document Preview"}
                  </h4>
                  <p className="text-xs text-gray-500 font-medium">
                    Verification Document
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {previewDoc.url && (
                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 text-xs font-bold text-[#174B35] bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>Open in Tab</span>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="w-8 h-8 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 flex items-center justify-center transition-colors cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body / Preview */}
            <div className="flex-1 overflow-auto py-4 flex items-center justify-center bg-gray-50/70 rounded-2xl mt-4 min-h-[250px]">
              {previewDoc.url ? (
                previewDoc.fileName?.toLowerCase().endsWith(".pdf") ? (
                  <iframe
                    src={previewDoc.url}
                    title={previewDoc.fileName}
                    className="w-full h-[55vh] rounded-xl border border-gray-200"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewDoc.url}
                    alt={previewDoc.fileName || "Document Preview"}
                    className="max-h-[55vh] max-w-full object-contain rounded-xl shadow-xs"
                  />
                )
              ) : (
                <div className="text-center p-6 space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-[#174B35] flex items-center justify-center mx-auto">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <p className="text-sm font-bold text-gray-800">{previewDoc.fileName}</p>
                  <p className="text-xs text-gray-500">File uploaded and verified successfully</p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-5 py-2 rounded-xl bg-[#174B35] text-white text-xs font-bold hover:bg-[#103A29] transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MULTIPLE ROLES SUPPORTED MODAL (SELLER CLASSIFICATION)  */}
      {/* ======================================================== */}
      {showMultiRoleModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setShowMultiRoleModal(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl relative text-center animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* ₹ Rupee Icon Circle */}
            <div className="w-14 h-14 rounded-full bg-[#EAF5EC] flex items-center justify-center mx-auto mb-4 text-[#174B35]">
              <span className="text-2xl font-black leading-none">₹</span>
            </div>

            {/* Title */}
            <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight mb-2">
              Multiple Roles Supported
            </h3>

            {/* Subtitle */}
            <p className="text-xs sm:text-sm text-gray-500 font-medium leading-relaxed max-w-xs mx-auto mb-5">
              You can select one or more Seller Classifications that match your business.
            </p>

            {/* Dynamic Calculation Box */}
            <div className="bg-[#EDF7EE] border border-[#D3E8D6] rounded-2xl p-4 sm:p-5 mb-6 text-center">
              <div className="text-sm sm:text-base font-extrabold text-gray-900">
                ₹{livePlanPrices.sellerAnnual} per role / year
              </div>
              <div className="text-xs sm:text-sm text-gray-600 font-medium mt-1">
                {selectedSellerTypes.length} {selectedSellerTypes.length === 1 ? "role" : "roles"} selected • Total: ₹{(selectedSellerTypes.length * livePlanPrices.sellerAnnual).toLocaleString("en-IN")} / year
              </div>
            </div>

            {/* Got it, Continue Button */}
            <button
              type="button"
              onClick={() => setShowMultiRoleModal(false)}
              className="w-full py-3.5 px-6 rounded-xl bg-[#174B35] hover:bg-[#113B29] text-white font-bold text-sm sm:text-base shadow-md hover:shadow-lg transition-all cursor-pointer"
            >
              Got it, Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function OnboardingContentWrapper() {
  const searchParams = useSearchParams();
  const roleParam = (searchParams.get("role") || "buyer").toLowerCase();
  const modeParam = (searchParams.get("mode") || "").toLowerCase();
  const categoryParam = searchParams.get("category") || "";

  return (
    <OnboardingContent
      key={`${roleParam}-${modeParam}-${categoryParam}`}
      initialRole={roleParam}
      initialMode={modeParam}
      initialUnlockCategory={categoryParam}
    />
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F5EB] flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-[#174B35] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <OnboardingContentWrapper />
    </Suspense>
  );
}
