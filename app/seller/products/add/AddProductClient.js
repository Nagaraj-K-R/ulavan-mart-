"use client";

import React, { useState, useEffect, useMemo, useRef, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Phone,
  ShieldCheck,
} from "lucide-react";
import BasicInfoSection from "@/components/seller/products/add/BasicInfoSection";
import {
  fetchActiveCategories,
  fetchSellerUnlockedCategories,
} from "@/services/categoryApi";
import ProductImagesSection from "@/components/seller/products/add/ProductImagesSection";
import CertificationsSection from "@/components/seller/products/add/CertificationsSection";
import SellerSelect from "@/components/seller/ui/SellerSelect";
import {
  createSellerProduct,
  updateSellerProduct,
  getSellerProductById,
} from "@/services/productApi";
import { useSessionUser } from "@/services/sessionAuth";
import {
  getSellerProfile,
  getSellerUnlockedCategories,
} from "@/services/sellerApi";
import { fetchCurrentUserProfile, fetchLiveMembershipPlans } from "@/services/paymentApi";
import { getSellerCategories, saveSellerCategories } from "@/services/categoryStorage";

const sanitizeWordsOnly = (value) => String(value ?? "").replace(/[0-9]/g, "");

let inMemoryAddProductDraft = null;

const sanitizeDecimalInput = (value) => {
  const cleaned = String(value ?? "").replace(/[^0-9.]/g, "");
  const dotIndex = cleaned.indexOf(".");
  if (dotIndex === -1) return cleaned;
  return `${cleaned.slice(0, dotIndex + 1)}${cleaned.slice(dotIndex + 1).replace(/\./g, "")}`;
};

const WIZARD_STEPS = [
  { id: 1, title: "Product information" },
  { id: 2, title: "Listing & category fields" },
  { id: 3, title: "Certifications" },
  { id: 4, title: "Review & submit" },
];

const AVAILABILITY_OPTIONS = [
  { value: "", label: "Select availability" },
  { value: "Available", label: "Available" },
  { value: "Limited availability", label: "Limited availability" },
  { value: "Temporarily unavailable", label: "Temporarily unavailable" },
  { value: "Out of stock", label: "Out of stock" },
  { value: "Discontinued", label: "Discontinued" },
];

const MOQ_UNIT_OPTIONS = [
  "gram (g)",
  "kg",
  "quintal",
  "tonne",
  "ml",
  "litre",
  "gallon",
  "piece",
  "dozen",
  "pack",
  "box",
  "crate",
  "bunch",
  "bundle",
  "sack",
  "bag (10kg)",
  "bag (25kg)",
  "bag (50kg)",
  "bottle",
  "jar",
  "pouch",
  "tin / can",
  "drum",
];

// Exact category -> fields mapping matching the HTML specification
const CATEGORY_FIELDS_MAP = {
  "Agricultural Products": ["variety", "qualityGrade", "size"],
  "Organic Products": [
    "variety",
    "qualityGrade",
    "size",
    "processingDetails",
    "processingLocation",
    "manufacturingDetails",
    "manufacturingLocation",
  ],
  "Agricultural Raw Materials": [
    "variety",
    "qualityGrade",
    "size",
    "processingDetails",
    "processingLocation",
  ],
  "Agriculture-Derived Ingredients": [
    "qualityGrade",
    "processingDetails",
    "processingLocation",
    "manufacturingDetails",
    "manufacturingLocation",
  ],
  "Value-Added Products": [
    "processingDetails",
    "processingLocation",
    "manufacturingDetails",
    "manufacturingLocation",
  ],
};

function specsArrayToText(specs) {
  if (!Array.isArray(specs) || specs.length === 0) return "";
  return specs
    .filter((s) => s?.name?.trim() || s?.value?.trim())
    .map((s) =>
      s.name && s.name.trim().toLowerCase() !== "specifications"
        ? `${s.name}: ${s.value || ""}`
        : s.value || ""
    )
    .filter(Boolean)
    .join("\n");
}

function AddProductFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const unlockedParam = searchParams.get("unlocked") || "";
  const isEditing = Boolean(editId);
  const sessionUser = useSessionUser();

  const [currentStep, setCurrentStep] = useState(1);
  const [sellerPlanPrice, setSellerPlanPrice] = useState(365);

  useEffect(() => {
    fetchLiveMembershipPlans()
      .then((res) => {
        if (res?.success && res.sellerAnnual) setSellerPlanPrice(res.sellerAnnual);
      })
      .catch(() => {});
  }, []);

  // Step 1: Product Information & Images
  const [productName, setProductName] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [hasClearedCategory, setHasClearedCategory] = useState(false);
  const [productSubcategory, setProductSubcategory] = useState("");
  const [dbCategories, setDbCategories] = useState([]);
  const [unlockedCategoryIds, setUnlockedCategoryIds] = useState([]);
  const [isPlanExpired, setIsPlanExpired] = useState(false);
  const [dynamicValues, setDynamicValues] = useState({});
  const [sellerCategories, setSellerCategories] = useState(getSellerCategories);
  const [liveProfileUser, setLiveProfileUser] = useState(null);
  const activeUserObj = liveProfileUser || sessionUser;
  const isPhoneVerified = Boolean(activeUserObj?.phoneVerified);
  const [pendingUnlockCategory, setPendingUnlockCategory] = useState(null);
  const [productDescription, setProductDescription] = useState("");
  const [images, setImages] = useState([]);

  // Step 2: Common Listing Details & Category-Specific Fields
  const [productType, setProductType] = useState("");
  const [price, setPrice] = useState("");
  const [placeOfOrigin, setPlaceOfOrigin] = useState("");
  const [productionLocation, setProductionLocation] = useState("");
  const [moqQty, setMoqQty] = useState("");
  const [moqUnit, setMoqUnit] = useState("kg");
  const [availability, setAvailability] = useState("");
  const [specificationsText, setSpecificationsText] = useState("");
  const [packagingDetails, setPackagingDetails] = useState("");

  const [variety, setVariety] = useState("");
  const [qualityGrade, setQualityGrade] = useState("");
  const [size, setSize] = useState("");
  const [processingDetails, setProcessingDetails] = useState("");
  const [processingLocation, setProcessingLocation] = useState("");
  const [manufacturingDetails, setManufacturingDetails] = useState("");
  const [manufacturingLocation, setManufacturingLocation] = useState("");

  // Step 3: Certifications
  const [certifications, setCertifications] = useState([
    {
      id: "c1",
      name: "",
      number: "",
      authority: "",
      validFrom: "",
      validUntil: "",
      documentUploaded: false,
    },
  ]);

  const [stepError, setStepError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const submitLockRef = useRef(false);
  const isNavigatingToUnlockRef = useRef(false);

  const resetAddProductForm = () => {
    setCurrentStep(1);
    setProductName("");
    setProductCategory("");
    setHasClearedCategory(false);
    setProductSubcategory("");
    setDynamicValues({});
    setProductDescription("");
    setImages([]);
    setProductType("");
    setPrice("");
    setPlaceOfOrigin("");
    setProductionLocation("");
    setMoqQty("");
    setMoqUnit("kg");
    setAvailability("");
    setSpecificationsText("");
    setPackagingDetails("");
    setVariety("");
    setQualityGrade("");
    setSize("");
    setProcessingDetails("");
    setProcessingLocation("");
    setManufacturingDetails("");
    setManufacturingLocation("");
    setCertifications([
      {
        id: "c1",
        name: "",
        number: "",
        authority: "",
        validFrom: "",
        validUntil: "",
        documentUploaded: false,
      },
    ]);
    setStepError("");
    setStatusMessage("");
    setIsSubmitting(false);
    setHasSubmitted(false);
    submitLockRef.current = false;
    inMemoryAddProductDraft = null;
  };

  // Keep subcategories & live seller profile synced with PostgreSQL
  useEffect(() => {
    let isMounted = true;
    let lastSyncAt = Date.now();
    const syncCategoriesFromDb = async () => {
      const catsRes = await fetchActiveCategories().catch(() => null);
      if (isMounted && catsRes?.success && Array.isArray(catsRes.data)) {
        saveSellerCategories(catsRes.data);
        setDbCategories(catsRes.data);
        setSellerCategories(catsRes.data);
      }
    };
    const triggerSync = (force = false) => {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      const now = Date.now();
      if (!force && now - lastSyncAt < 10000) return;
      lastSyncAt = now;
      syncCategoriesFromDb();
    };
    const onCatEvent = () => triggerSync(true);
    const onFocusOrVis = () => triggerSync(false);
    window.addEventListener("ulavan_categories_updated", onCatEvent);
    window.addEventListener("focus", onFocusOrVis);
    document.addEventListener("visibilitychange", onFocusOrVis);

    Promise.all([
      fetchActiveCategories().catch(() => null),
      fetchSellerUnlockedCategories().catch(() => null),
      getSellerProfile().catch(() => null),
      fetchCurrentUserProfile().catch(() => null),
    ]).then(([catsRes, unlockedRes, sellerRes, userRes]) => {
      if (!isMounted) return;
      if (catsRes?.success && Array.isArray(catsRes.data)) {
        saveSellerCategories(catsRes.data);
        setDbCategories(catsRes.data);
        setSellerCategories(catsRes.data);
      }
      const sellerObj =
        sellerRes?.success && sellerRes.data
          ? sellerRes.data.seller || sellerRes.data.profile || sellerRes.data.user || sellerRes.data
          : null;
      const userObj = userRes?.success && userRes.user ? userRes.user : null;

      const ids = unlockedRes?.success
        ? Array.isArray(unlockedRes.raw?.categoryIds)
          ? [...unlockedRes.raw.categoryIds]
          : Array.isArray(unlockedRes.data)
          ? unlockedRes.data.map((c) => c.categoryId).filter(Boolean)
          : []
        : [];
      const subs =
        unlockedRes?.success && Array.isArray(unlockedRes.raw?.subscriptions)
          ? unlockedRes.raw.subscriptions
          : [];

      const sellerActive =
        String(sellerObj?.status || "").toUpperCase() === "ACTIVE" ||
        String(sellerObj?.sellerStatus || "").toUpperCase() === "ACTIVE" ||
        String(userObj?.sellerStatus || "").toUpperCase() === "ACTIVE" ||
        Boolean(userObj?.sellerPaid || sellerObj?.paid) ||
        subs.some((s) => !s.isExpired && Number(s.daysRemaining ?? 1) > 0);

      if (sellerActive) {
        let catDetails = sellerObj?.categoryDetails || userObj?.sellerData?.categoryDetails || {};
        if (typeof catDetails === "string") {
          try {
            catDetails = JSON.parse(catDetails);
          } catch {
            catDetails = {};
          }
        }
        const resolvedId = catDetails?.resolvedCategoryMapping?.resolvedCategoryId;
        const resolvedName = catDetails?.resolvedCategoryMapping?.resolvedCategoryName;
        if (resolvedId && !ids.includes(resolvedId)) ids.push(resolvedId);
        if (resolvedName && !ids.includes(resolvedName)) ids.push(resolvedName);

        const rawTypes = [
          ...(Array.isArray(sellerObj?.sellerType)
            ? sellerObj.sellerType
            : typeof sellerObj?.sellerType === "string"
            ? [sellerObj.sellerType]
            : []),
          ...(Array.isArray(sellerObj?.sellerTypes) ? sellerObj.sellerTypes : []),
          ...(Array.isArray(userObj?.sellerData?.sellerType) ? userObj.sellerData.sellerType : []),
          ...(Array.isArray(userObj?.sellerData?.sellerTypes) ? userObj.sellerData.sellerTypes : []),
        ];
        rawTypes.forEach((v) => {
          if (v && String(v).toLowerCase() !== "other" && !ids.includes(v)) ids.push(v);
        });
      }

      setUnlockedCategoryIds(ids);
      if (subs.length > 0 && subs.every((s) => s.isExpired || Number(s.daysRemaining ?? 0) <= 0)) {
        setIsPlanExpired(true);
      } else {
        setIsPlanExpired(false);
      }

      if (sellerObj || userObj) {
        const authoritativePhoneVerified =
          userObj && userObj.phoneVerified !== undefined
            ? Boolean(userObj.phoneVerified)
            : sellerObj && sellerObj.phoneVerified !== undefined
              ? Boolean(sellerObj.phoneVerified)
              : false;
        setLiveProfileUser({
          ...(userObj || {}),
          ...(sellerObj || {}),
          phoneVerified: authoritativePhoneVerified,
          sellerData: {
            ...(userObj?.sellerData || {}),
            ...(sellerObj?.sellerData || {}),
            phoneVerified: authoritativePhoneVerified,
          },
        });
      }
    });

    return () => {
      isMounted = false;
      window.removeEventListener("ulavan_categories_updated", onCatEvent);
      window.removeEventListener("focus", onFocusOrVis);
      document.removeEventListener("visibilitychange", onFocusOrVis);
    };
  }, []);

  const unlockedCategories = useMemo(() => {
    const idSet = new Set(unlockedCategoryIds.map((v) => String(v || "").toLowerCase()));
    return dbCategories
      .filter(
        (cat) =>
          idSet.has(String(cat.id || "").toLowerCase()) ||
          idSet.has(String(cat.name || "").toLowerCase())
      )
      .map((cat) => cat.name);
  }, [dbCategories, unlockedCategoryIds]);

  const mappedUnlockedParam = useMemo(() => {
    if (!unlockedParam) return "";
    const match = dbCategories.find(
      (c) => c.name === unlockedParam || c.id === unlockedParam
    );
    return match ? match.name : "";
  }, [unlockedParam, dbCategories]);

  const effectiveProductCategory =
    productCategory ||
    (!isEditing && !hasClearedCategory
      ? mappedUnlockedParam && unlockedCategories.includes(mappedUnlockedParam)
        ? mappedUnlockedParam
        : unlockedCategories.length === 1
        ? unlockedCategories[0]
        : ""
      : "");

  const selectedCategoryObj = useMemo(
    () =>
      dbCategories.find(
        (c) => c.name === effectiveProductCategory || c.id === effectiveProductCategory
      ) || null,
    [dbCategories, effectiveProductCategory]
  );

  const pendingUnlockPriceRupees = useMemo(() => {
    if (!pendingUnlockCategory) return 365;
    const cat = dbCategories.find(
      (c) => c.name === pendingUnlockCategory || c.id === pendingUnlockCategory
    );
    if (cat?.priceInPaise) return Math.round(Number(cat.priceInPaise) / 100);
    return cat?.priceRupees || 365;
  }, [dbCategories, pendingUnlockCategory]);

  const dynamicFormSchema = useMemo(
    () => (Array.isArray(selectedCategoryObj?.formSchema) ? selectedCategoryObj.formSchema : []),
    [selectedCategoryObj]
  );

  const categorySpecificFields = useMemo(
    () => dynamicFormSchema.map((f) => f.key),
    [dynamicFormSchema]
  );

  const isOrganicCategory = effectiveProductCategory === "Organic Products";

  const handleProceedToUnlockSubscription = () => {
    if (!pendingUnlockCategory) return;
    isNavigatingToUnlockRef.current = true;
    inMemoryAddProductDraft = {
      productName,
      productSubcategory,
      productType,
      variety,
      qualityGrade,
      size,
      productDescription,
      placeOfOrigin,
      productionLocation,
      processingLocation,
      manufacturingLocation,
      moqQty,
      moqUnit,
      availability,
      processingDetails,
      manufacturingDetails,
      packagingDetails,
      specificationsText,
    };
    const target = encodeURIComponent(pendingUnlockCategory);
    setPendingUnlockCategory(null);
    router.push(`/seller/subscription?unlock=${target}`);
  };

  // Ensure form starts fresh when returning without saving draft (unless unlocking category or editing)
  useEffect(() => {
    if (!editId && !unlockedParam) {
      inMemoryAddProductDraft = null;
    }
    return () => {
      if (!isNavigatingToUnlockRef.current) {
        resetAddProductForm();
      }
    };
  }, [editId, unlockedParam]);

  // Restore draft fields if returning from category unlock on Subscription page
  useEffect(() => {
    if (editId || !unlockedParam) return;
    let isMounted = true;
    Promise.resolve().then(() => {
      if (!isMounted) return;
      const draft = inMemoryAddProductDraft;
      if (!draft) return;
      inMemoryAddProductDraft = null;
      if (draft.productName) setProductName(draft.productName);
        if (draft.productSubcategory) setProductSubcategory(draft.productSubcategory);
        if (draft.productType) setProductType(draft.productType);
        if (draft.variety) setVariety(draft.variety);
        if (draft.qualityGrade && draft.qualityGrade !== "Select grade") {
          setQualityGrade(draft.qualityGrade);
        }
        if (draft.size) setSize(draft.size);
        if (draft.productDescription) setProductDescription(draft.productDescription);
        if (draft.placeOfOrigin) setPlaceOfOrigin(draft.placeOfOrigin);
        if (draft.productionLocation) setProductionLocation(draft.productionLocation);
        if (draft.processingLocation) setProcessingLocation(draft.processingLocation);
        if (draft.manufacturingLocation) setManufacturingLocation(draft.manufacturingLocation);
        if (draft.moqQty) setMoqQty(draft.moqQty);
        if (draft.moqUnit) setMoqUnit(draft.moqUnit);
        if (draft.availability) setAvailability(draft.availability);
        if (draft.processingDetails) setProcessingDetails(draft.processingDetails);
        if (draft.manufacturingDetails) setManufacturingDetails(draft.manufacturingDetails);
        if (draft.packagingDetails) setPackagingDetails(draft.packagingDetails);
        if (draft.specificationsText) {
          setSpecificationsText(draft.specificationsText);
        }
    });
    return () => {
      isMounted = false;
    };
  }, [editId, unlockedParam]);

  // Load existing product if editing
  useEffect(() => {
    if (!editId) return;
    getSellerProductById(editId).then((res) => {
      if (res.success && res.data?.product) {
        const p = res.data.product;
        setProductName(p.name || "");
        setProductCategory(p.category || "");
        if (p.dynamicFields && typeof p.dynamicFields === "object") {
          setDynamicValues(p.dynamicFields);
        } else if (p.processing?.dynamicFields && typeof p.processing.dynamicFields === "object") {
          setDynamicValues(p.processing.dynamicFields);
        }
        setProductSubcategory(p.subcategory || p.productSubcategory || "");
        setProductType(p.productType || "");
        setVariety(p.variety || "");
        setQualityGrade(
          p.qualityGrade && p.qualityGrade !== "Select grade" ? p.qualityGrade : ""
        );
        setSize(p.size || "");
        setProductDescription(p.description || "");
        if (Array.isArray(p.images)) setImages(p.images);
        if (p.originLocation) {
          setPlaceOfOrigin(p.originLocation.placeOfOrigin || "");
          setProductionLocation(p.originLocation.productionLocation || "");
          setProcessingLocation(p.originLocation.processingLocation || "");
          setManufacturingLocation(p.originLocation.manufacturingLocation || "");
        }
        if (p.moq) {
          setMoqQty(p.moq.quantity ? String(p.moq.quantity) : "");
          setMoqUnit(p.moq.unit || "kg");
          setAvailability(p.moq.availability || "");
          const rawP =
            p.moq.priceAmount ??
            p.price ??
            (typeof p.moq.price === "string" ? p.moq.price.replace(/[^\d.]/g, "") : "");
          if (rawP !== "" && rawP !== null && rawP !== undefined) setPrice(String(rawP));
        } else if (p.price !== undefined && p.price !== null && p.price !== "") {
          setPrice(String(p.price));
        }
        if (p.processing || p.packaging) {
          setProcessingDetails(p.processing?.processingDetails || p.processing?.details || "");
          setManufacturingDetails(p.processing?.manufacturingDetails || p.manufacturing?.details || "");
          setPackagingDetails(
            p.processing?.packagingDetails || p.packaging?.details || p.packaging?.type || ""
          );
        }
        if (Array.isArray(p.specifications) && p.specifications.length > 0) {
          setSpecificationsText(specsArrayToText(p.specifications));
        } else if (typeof p.specifications === "string" && p.specifications.trim()) {
          setSpecificationsText(p.specifications);
        }
        if (Array.isArray(p.certifications) && p.certifications.length > 0) {
          setCertifications(
            p.certifications.map((c, idx) => {
              const docUrl = c.documentUrl || c.url || null;
              const derivedName = docUrl
                ? decodeURIComponent(String(docUrl).split("/").pop().split("?")[0])
                : "";
              return {
                id: c.id || `c_${Date.now()}_${idx}`,
                name: c.name || c.certificationName || "",
                number: c.number || c.certificationNumber || "",
                authority: c.authority || c.issuingAuthority || "",
                validFrom: c.validFrom ? String(c.validFrom).slice(0, 10) : "",
                validUntil: c.validUntil ? String(c.validUntil).slice(0, 10) : "",
                documentUrl: docUrl,
                documentName: c.documentName || derivedName,
                documentUploaded: Boolean(c.documentUploaded || docUrl || c.documentName),
              };
            })
          );
        }
      }
    });
  }, [editId]);

  // Dynamic Certifications Handlers
  const handleAddCertification = () => {
    setCertifications((prev) => [
      ...prev,
      {
        id: `c_${Date.now()}`,
        name: "",
        number: "",
        authority: "",
        validFrom: "",
        validUntil: "",
        documentUploaded: false,
      },
    ]);
  };

  const handleRemoveCertification = (id) => {
    setCertifications((prev) => prev.filter((c) => c.id !== id));
  };

  const handleUpdateCertification = (id, field, val) => {
    setCertifications((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: val } : c))
    );
  };

  // Image handlers (supports multiple images + primary image selection)
  const handleAddImages = (newImgs) => {
    setImages((prev) => {
      const combined = [...prev, ...newImgs];
      if (!combined.some((img) => img.isPrimary) && combined.length > 0) {
        combined[0].isPrimary = true;
      }
      return combined;
    });
    setStepError("");
  };

  const handleReplaceImage = (id, newImg) => {
    setImages((prev) =>
      prev.map((img) => (img.id === id ? { ...newImg, isPrimary: img.isPrimary } : img))
    );
  };

  const handleSetPrimaryImage = (id) => {
    setImages((prev) =>
      prev.map((img) => ({ ...img, isPrimary: img.id === id }))
    );
  };

  const handleDeleteImage = (id) => {
    setImages((prev) => {
      const remaining = prev.filter((img) => img.id !== id);
      if (remaining.length > 0 && !remaining.some((img) => img.isPrimary)) {
        remaining[0].isPrimary = true;
      }
      return remaining;
    });
  };

  const validateStep1 = () => {
    if (!effectiveProductCategory) {
      setStepError("Please select a product category.");
      return false;
    }
    if (!unlockedCategories.includes(effectiveProductCategory)) {
      setPendingUnlockCategory(effectiveProductCategory);
      setStepError(
        `Please pay ₹${sellerPlanPrice} to unlock "${effectiveProductCategory}" before continuing.`
      );
      return false;
    }
    if (!productName.trim()) {
      setStepError("Product name is required.");
      return false;
    }
    if (!productDescription.trim()) {
      setStepError("Product description is required.");
      return false;
    }
    if (images.length === 0) {
      setStepError("Please upload at least one product image.");
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (!productType.trim()) {
      setStepError("Product type is required.");
      return false;
    }
    if (/[0-9]/.test(productType)) {
      setStepError("Product type must contain words only (no numbers).");
      return false;
    }
    if (placeOfOrigin.trim() && /[0-9]/.test(placeOfOrigin)) {
      setStepError("Place of origin must contain words only (no numbers).");
      return false;
    }
    if (productionLocation.trim() && /[0-9]/.test(productionLocation)) {
      setStepError("Production location must contain words only (no numbers).");
      return false;
    }
    const numPrice = Number(price);
    if (!price || Number.isNaN(numPrice) || numPrice <= 0) {
      setStepError("Please enter a valid Price (₹).");
      return false;
    }
    const numMoq = Number(moqQty);
    if (!moqQty || Number.isNaN(numMoq) || numMoq <= 0) {
      setStepError("Please enter a valid Minimum order quantity (MOQ).");
      return false;
    }
    if (!moqUnit) {
      setStepError("Please select a unit for Minimum order quantity.");
      return false;
    }
    if (!availability) {
      setStepError("Please select product Availability.");
      return false;
    }
    return true;
  };

  const goToStep = (nextStep) => {
    setStepError("");
    setStatusMessage("");
    setCurrentStep(nextStep);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleCancel = () => {
    resetAddProductForm();
    router.push("/seller/products");
  };

  const handleNext = () => {
    if (currentStep === 1 && !validateStep1()) return;
    if (currentStep === 2 && !validateStep2()) return;
    if (currentStep < 4) {
      goToStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      goToStep(currentStep - 1);
    }
  };

  const handleSubmit = async (type) => {
    if (submitLockRef.current || isSubmitting || hasSubmitted) return;

    setStepError("");
    const isDraft = type === "draft";

    if (!isDraft) {
      if (!isPhoneVerified) {
        setStepError("Please verify your mobile number in Profile before submitting a product.");
        return;
      }
      if (!validateStep1()) {
        setCurrentStep(1);
        return;
      }
      if (!validateStep2()) {
        setCurrentStep(2);
        return;
      }
    } else if (!productName.trim()) {
      setStepError("Please enter a product name before saving a draft.");
      setCurrentStep(1);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setStatusMessage(
      isDraft
        ? "Saving product as draft..."
        : "Uploading assets and submitting for Admin review..."
    );

    let submittedOk = false;
    try {
      const specificationsPayload = specificationsText.trim()
        ? [{ id: "s1", name: "Specifications", value: specificationsText.trim() }]
        : [];

      const formData = {
        productName,
        categoryId: selectedCategoryObj?.id || "",
        productCategory: effectiveProductCategory,
        productSubcategory,
        productType,
        variety,
        qualityGrade,
        size: dynamicValues?.size || "",
        dynamicFields: dynamicValues,
        productDescription,
        images,
        placeOfOrigin,
        productionLocation,
        price,
        moqQty,
        moqUnit,
        moqVariesBy: "Not specified",
        availability: availability || "Available",
        packagingDetails,
        specifications: specificationsPayload,
        otherAttributes: [],
        certifications,
      };

      const res =
        isEditing && editId
          ? await updateSellerProduct(editId, formData)
          : await createSellerProduct(formData, isDraft);

      if (res.success) {
        submittedOk = true;
        setHasSubmitted(true);
        setStatusMessage(
          isDraft
            ? "Product saved as draft successfully!"
            : "Product submitted for Admin review successfully!"
        );
        setTimeout(() => {
          resetAddProductForm();
          router.push("/seller/products");
        }, 900);
      } else {
        setStatusMessage(`Error: ${res.error || res.message || "Failed to save product"}`);
      }
    } catch (err) {
      console.error("Save product error:", err);
      setStatusMessage(`Error: ${err.message}`);
    } finally {
      if (!submittedOk) {
        submitLockRef.current = false;
        setIsSubmitting(false);
      }
    }
  };

  const nextStepTitle = WIZARD_STEPS[currentStep]?.title || "";

  const filledCertifications = certifications.filter(
    (c) => c.name || c.number || c.authority || c.documentUploaded || c.documentName
  );

  if (isPlanExpired && !isEditing) {
    return (
      <div className="max-w-xl mx-auto mt-10 bg-white rounded-3xl border border-amber-200 p-8 text-center shadow-sm space-y-4">
        <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-700 mx-auto flex items-center justify-center text-2xl font-bold">
          !
        </div>
        <h2 className="text-xl font-extrabold text-[#0B3C26]">
          Your 365-Day Seller Plan Has Expired
        </h2>
        <p className="text-sm text-[#4E6D45] leading-relaxed">
          Your annual Seller subscription validity (365 days) has ended. Renew your plan in Billing &amp; Plans to add new products.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href="/seller/products"
            className="px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50"
          >
            Back to My Products
          </Link>
          <Link
            href="/seller/subscription"
            className="px-5 py-2.5 rounded-xl bg-[#14532D] hover:bg-[#0B3C26] text-white text-xs font-extrabold"
          >
            Renew Plan →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      {/* Clean White Stepper Header (compact height) */}
      <div className="bg-white border border-[#D6E8CA] rounded-2xl px-4 sm:px-5 py-2.5 sm:py-3 shadow-[0_6px_20px_rgba(17,71,44,0.05)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0B3C26]">
              {isEditing ? "Edit Product" : "Add Product"}
            </h1>
            <span className="text-[#C8D8BE]">·</span>
            <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[#586B5E]">
              <Link href="/seller/products" className="hover:text-[#11472C] transition-colors">
                My Products
              </Link>
              <span>/</span>
              <span className="text-[#11472C]">
                {isEditing ? "Edit" : "New"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-[11.5px] font-semibold text-[#586B5E]">
              Step <strong className="text-[#0B3C26]">{currentStep}</strong> of {WIZARD_STEPS.length}
            </span>
            <button
              type="button"
              disabled={isSubmitting || hasSubmitted}
              onClick={() => handleSubmit("draft")}
              className="px-3 py-1 bg-[#F4FAF0] hover:bg-[#E6F4DE] text-[#11472C] border border-[#C8E3B8] text-[11.5px] font-bold rounded-full transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            >
              Save as draft
            </button>
          </div>
        </div>

        {/* Compact Numbered Horizontal Stepper (4-col grid on mobile, flex on sm+) */}
        <div className="grid grid-cols-4 gap-1 sm:flex sm:items-start sm:justify-between sm:gap-2">
          {WIZARD_STEPS.map((s, idx) => {
            const isActive = s.id === currentStep;
            const isDone = s.id < currentStep;
            const shortTitles = {
              1: "Product Info",
              2: effectiveProductCategory || "Listing Details",
              3: "Certifications",
              4: "Review & Submit",
            };
            const stepLabel = shortTitles[s.id] || s.title;

            return (
              <React.Fragment key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (s.id < currentStep) goToStep(s.id);
                  }}
                  disabled={s.id > currentStep}
                  className={`flex flex-col items-center text-center gap-1 w-full sm:w-auto sm:min-w-[105px] min-w-0 ${
                    s.id < currentStep ? "cursor-pointer" : "cursor-default"
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold transition-all shrink-0 ${
                      isActive
                        ? "bg-[#11472C] text-white shadow-[0_3px_10px_rgba(17,71,44,0.25)] ring-[3px] ring-[#D4F54A]/70"
                        : isDone
                        ? "bg-[#68B82B] text-white shadow-[0_2px_6px_rgba(104,184,43,0.28)]"
                        : "bg-white border-2 border-[#C8D8BE] text-[#586B5E]"
                    }`}
                  >
                    {isDone ? "✓" : s.id}
                  </span>
                  <span
                    className={`text-[10px] sm:text-[11px] tracking-tight leading-tight px-0.5 break-words ${
                      isActive
                        ? "font-extrabold text-[#0B3C26]"
                        : isDone
                        ? "font-bold text-[#1B5E3A]"
                        : "font-semibold text-[#6B7D71]"
                    }`}
                  >
                    {stepLabel}
                  </span>
                </button>

                {idx < WIZARD_STEPS.length - 1 && (
                  <div className="hidden sm:block flex-1 pt-[13px] px-1">
                    <div
                      className={`h-[2.5px] w-full rounded-full transition-all duration-300 ${
                        s.id < currentStep
                          ? "bg-gradient-to-r from-[#11472C] to-[#68B82B]"
                          : "bg-[#E2EBE0]"
                      }`}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Mandatory Phone Verification Banner */}
      {!isPhoneVerified && (
        <div className="bg-gradient-to-r from-[#FFFBEB] via-white to-[#F4FCEB] border border-[#F59E0B]/40 rounded-2xl p-3.5 sm:p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#11472C] text-[#D4F54A] flex items-center justify-center shrink-0 mt-0.5">
              <Phone className="w-4 h-4" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs sm:text-[13px] font-extrabold text-[#0B3C26] flex items-center gap-1.5 flex-wrap">
                <span>Verify your phone number to confirm your seller profile</span>
                <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400E] text-[10px] font-extrabold">
                  Mandatory
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#4B5E52] leading-snug">
                You signed up using your email. Verify your mobile number so buyers trust your store as a genuine seller.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <Link
              href="/seller/profile?verifyPhone=1"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#11472C] hover:bg-[#0B311E] text-white text-xs font-bold transition-colors shadow-2xs"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4F54A]" />
              <span>Verify Profile</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#D4F54A]" />
            </Link>
          </div>
        </div>
      )}

      {/* Inline Validation / Status Alerts */}
      {stepError && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl">
          {stepError}
        </div>
      )}

      {statusMessage && (
        <div
          className={`p-3 text-xs font-semibold rounded-xl border ${
            statusMessage.startsWith("Error:")
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-[#ECF9C4] border-[#C5E37A] text-[#0B3C26]"
          }`}
        >
          {statusMessage}
        </div>
      )}

      {/* Main Step Content */}
      <div className="space-y-3.5 min-w-0">
        {/* STEP 1: Unified Product Information & Multiple Images Card */}
        {currentStep === 1 && (
          <div className="bg-white border border-[#DDE7CE] rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4 min-w-0">
            <BasicInfoSection
              productName={productName}
              onProductNameChange={(v) => {
                setProductName(v);
                setStepError("");
              }}
              productCategory={effectiveProductCategory}
              onProductCategoryChange={(val) => {
                setProductCategory(val);
                setHasClearedCategory(!val);
                setStepError("");
              }}
              productSubcategory={productSubcategory}
              onProductSubcategoryChange={setProductSubcategory}
              dbCategories={dbCategories}
              unlockedCategories={unlockedCategories}
              onLockedCategoryClick={(categoryName) => {
                if (categoryName === "__OTHER__") {
                  isNavigatingToUnlockRef.current = true;
                  router.push("/seller/subscription?unlock=__OTHER__");
                  return;
                }
                setPendingUnlockCategory(categoryName);
              }}
              productDescription={productDescription}
              onProductDescriptionChange={(v) => {
                setProductDescription(v);
                setStepError("");
              }}
            />

            <ProductImagesSection
              images={images}
              onAddImages={handleAddImages}
              onReplaceImage={handleReplaceImage}
              onSetPrimary={handleSetPrimaryImage}
              onDeleteImage={handleDeleteImage}
            />
          </div>
        )}

        {/* STEP 2: Listing Details (Common) + Category-Specific Fields */}
        {currentStep === 2 && (
          <div className="space-y-3.5 min-w-0">
            {/* Listing Details (Common Fields from HTML) */}
            <div className="bg-white border border-[#DDE7CE] rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E7EEDB]">
                <div>
                  <h2 className="text-sm font-extrabold text-[#0B3C26]">
                    Listing details
                  </h2>
                  <p className="text-[11px] text-[#54754B]">
                    Common supply, origin, order quantity and packaging details.
                  </p>
                </div>
                <span className="text-[10px] font-bold text-[#4E6D45] bg-[#F5F7EC] border border-[#DDE7CE] px-2.5 py-0.5 rounded-full">
                  Common fields
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-[#3C5840] mb-1">
                    Product type <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Flour, spice, grain"
                    value={productType}
                    onChange={(e) => {
                      setProductType(sanitizeWordsOnly(e.target.value));
                      setStepError("");
                    }}
                    className="w-full min-w-0 px-3 py-2 bg-[#F8FAF3] focus:bg-white border border-[#D2DFC0] rounded-xl text-xs text-[#0B3C26] focus:outline-none focus:border-[#2D8A3E] transition-colors"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-[#3C5840] mb-1">
                    Price (₹ per {moqUnit || "unit"}) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#174B35]">₹</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      placeholder="e.g. 120"
                      value={price}
                      onChange={(e) => {
                        setPrice(sanitizeDecimalInput(e.target.value));
                        setStepError("");
                      }}
                      className="w-full min-w-0 pl-7 pr-3 py-2 bg-[#F8FAF3] focus:bg-white border border-[#D2DFC0] rounded-xl text-xs font-semibold text-[#0B3C26] focus:outline-none focus:border-[#2D8A3E] transition-colors"
                    />
                  </div>
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-[#3C5840] mb-1">
                    Place of origin
                  </label>
                  <input
                    type="text"
                    placeholder="District or region"
                    value={placeOfOrigin}
                    onChange={(e) => {
                      setPlaceOfOrigin(sanitizeWordsOnly(e.target.value));
                      setStepError("");
                    }}
                    className="w-full min-w-0 px-3 py-2 bg-[#F8FAF3] focus:bg-white border border-[#D2DFC0] rounded-xl text-xs text-[#0B3C26] focus:outline-none focus:border-[#2D8A3E] transition-colors"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-[#3C5840] mb-1">
                    Production location
                  </label>
                  <input
                    type="text"
                    placeholder="Farm or production unit"
                    value={productionLocation}
                    onChange={(e) => {
                      setProductionLocation(sanitizeWordsOnly(e.target.value));
                      setStepError("");
                    }}
                    className="w-full min-w-0 px-3 py-2 bg-[#F8FAF3] focus:bg-white border border-[#D2DFC0] rounded-xl text-xs text-[#0B3C26] focus:outline-none focus:border-[#2D8A3E] transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-[#3C5840] mb-1">
                    Minimum order quantity (include unit) <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2 min-w-0">
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      placeholder="e.g. 25"
                      value={moqQty}
                      onChange={(e) => {
                        setMoqQty(sanitizeDecimalInput(e.target.value));
                        setStepError("");
                      }}
                      className="flex-1 min-w-0 px-3 py-2 bg-[#F8FAF3] focus:bg-white border border-[#D2DFC0] rounded-xl text-xs text-[#0B3C26] focus:outline-none focus:border-[#2D8A3E] transition-colors"
                    />
                    <div className="w-32 shrink-0">
                      <SellerSelect
                        value={moqUnit}
                        onChange={(val) => {
                          setMoqUnit(val);
                          setStepError("");
                        }}
                        options={MOQ_UNIT_OPTIONS}
                        ariaLabel="MOQ unit"
                      />
                    </div>
                  </div>
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-[#3C5840] mb-1">
                    Availability <span className="text-red-500">*</span>
                  </label>
                  <SellerSelect
                    value={availability}
                    onChange={(val) => {
                      setAvailability(val);
                      setStepError("");
                    }}
                    options={AVAILABILITY_OPTIONS}
                    ariaLabel="Availability"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#3C5840] mb-1">
                    Specifications
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Moisture, purity, shelf life, mesh size..."
                    value={specificationsText}
                    onChange={(e) => setSpecificationsText(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F8FAF3] focus:bg-white border border-[#D2DFC0] rounded-xl text-xs text-[#0B3C26] focus:outline-none focus:border-[#2D8A3E] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#3C5840] mb-1">
                    Packaging details
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. 25 kg PP bags, vacuum pouches"
                    value={packagingDetails}
                    onChange={(e) => setPackagingDetails(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F8FAF3] focus:bg-white border border-[#D2DFC0] rounded-xl text-xs text-[#0B3C26] focus:outline-none focus:border-[#2D8A3E] transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Category-Specific Fields (only shown when Admin configured fields for this category) */}
            {dynamicFormSchema.length > 0 && (
            <div className="bg-white border border-[#DDE7CE] rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E7EEDB]">
                <div>
                  <h2 className="text-sm font-extrabold text-[#0B3C26]">
                    {effectiveProductCategory}
                  </h2>
                  <p className="text-[11px] text-[#54754B]">
                    Fields required specifically for {effectiveProductCategory}.
                  </p>
                </div>
                <span className="text-[10px] font-bold bg-[#ECF9C4] border border-[#C5E37A] text-[#0B3C26] px-2.5 py-0.5 rounded-full">
                  {dynamicFormSchema.length} fields
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {dynamicFormSchema.map((field) => {
                    const val = dynamicValues[field.key] ?? "";
                    const handleFieldChange = (newVal) =>
                      setDynamicValues((prev) => ({ ...prev, [field.key]: newVal }));

                    return (
                      <div
                        key={field.key}
                        className={field.type === "textarea" ? "sm:col-span-2 min-w-0" : "min-w-0"}
                      >
                        <label className="block text-[11px] font-bold text-[#3C5840] mb-1">
                          {field.label}
                          {field.required && <span className="text-[#C53030] ml-0.5">*</span>}
                        </label>

                        {field.type === "select" ? (
                          <SellerSelect
                            value={val}
                            onChange={handleFieldChange}
                            options={[
                              { value: "", label: `Select ${field.label}` },
                              ...(Array.isArray(field.options)
                                ? field.options.map((opt) => ({ value: opt, label: opt }))
                                : []),
                            ]}
                            placeholder={`Select ${field.label}`}
                          />
                        ) : field.type === "textarea" ? (
                          <textarea
                            rows={3}
                            value={val}
                            onChange={(e) => handleFieldChange(e.target.value)}
                            placeholder={`Enter ${field.label.toLowerCase()}`}
                            className="w-full min-w-0 px-3 py-2 bg-[#F8FAF3] focus:bg-white border border-[#D2DFC0] rounded-xl text-xs text-[#0B3C26] focus:outline-none focus:border-[#2D8A3E] transition-colors"
                          />
                        ) : (
                          <input
                            type={field.type || "text"}
                            value={val}
                            onChange={(e) => handleFieldChange(e.target.value)}
                            placeholder={`Enter ${field.label.toLowerCase()}`}
                            className="w-full min-w-0 px-3 py-2 bg-[#F8FAF3] focus:bg-white border border-[#D2DFC0] rounded-xl text-xs text-[#0B3C26] focus:outline-none focus:border-[#2D8A3E] transition-colors"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
            </div>
            )}
          </div>
        )}

        {/* STEP 3: Certifications */}
        {currentStep === 3 && (
          <CertificationsSection
            certifications={certifications}
            onAddCertification={handleAddCertification}
            onRemoveCertification={handleRemoveCertification}
            onUpdateCertification={handleUpdateCertification}
            isRecommended={isOrganicCategory}
          />
        )}

        {/* STEP 4: Review & Submit */}
        {currentStep === 4 && (
          <div className="bg-white border border-[#DDE7CE] rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3.5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E7EEDB]">
              <div>
                <h2 className="text-sm font-extrabold text-[#0B3C26]">
                  Review your product listing
                </h2>
                <p className="text-[11px] text-[#54754B]">
                  Verify all details below before submitting for Admin review.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#2D8A3E] bg-[#ECF9C4] border border-[#C5E37A] px-2.5 py-0.5 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Ready to submit
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Product Information Summary */}
              <div className="bg-[#F5F7EC] border border-[#DDE7CE] rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-[#0B3C26]">
                    Product information
                  </h3>
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="text-[11px] font-bold text-[#2D8A3E] hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  <div>
                    <span className="text-[#54754B]">Category: </span>
                    <strong className="text-[#0B3C26]">{effectiveProductCategory || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[#54754B]">Subcategory: </span>
                    <strong className="text-[#0B3C26]">{productSubcategory || "—"}</strong>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[#54754B]">Product name: </span>
                    <strong className="text-[#0B3C26]">{productName || "—"}</strong>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[#54754B]">Description: </span>
                    <span className="text-[#0B3C26]">{productDescription || "—"}</span>
                  </div>
                </div>
              </div>

              {/* Images Summary */}
              <div className="bg-[#F5F7EC] border border-[#DDE7CE] rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-[#0B3C26]">
                    Product images ({images.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="text-[11px] font-bold text-[#2D8A3E] hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
                {images.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {images.map((img) => (
                      <div
                        key={img.id}
                        className={`relative w-20 h-16 rounded-lg overflow-hidden border ${
                          img.isPrimary ? "border-[#2D8A3E] ring-2 ring-[#C5F340]" : "border-[#DDE7CE]"
                        }`}
                      >
                        {img.url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={img.url}
                            alt={img.name || "Product"}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[#ECF9C4]">
                            <ImageIcon className="w-4 h-4 text-[#2D8A3E]" />
                          </div>
                        )}
                        {img.isPrimary && (
                          <span className="absolute bottom-0.5 left-0.5 right-0.5 text-center bg-[#0B3C26]/85 text-[#C5F340] text-[9px] font-bold rounded py-0.2">
                            Primary
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#54754B]">No images uploaded.</p>
                )}
              </div>

              {/* Listing & Category Attributes Summary */}
              <div className="bg-[#F5F7EC] border border-[#DDE7CE] rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-[#0B3C26]">
                    Listing &amp; {effectiveProductCategory || "category"} details
                  </h3>
                  <button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="text-[11px] font-bold text-[#2D8A3E] hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  <div>
                    <span className="text-[#54754B]">Product type: </span>
                    <strong className="text-[#0B3C26]">{productType || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[#54754B]">Availability: </span>
                    <strong className="text-[#0B3C26]">{availability || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[#54754B]">MOQ: </span>
                    <strong className="text-[#0B3C26]">
                      {moqQty ? `${moqQty} ${moqUnit}` : "—"}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#54754B]">Place of origin: </span>
                    <strong className="text-[#0B3C26]">{placeOfOrigin || "—"}</strong>
                  </div>
                  {productionLocation && (
                    <div>
                      <span className="text-[#54754B]">Production location: </span>
                      <strong className="text-[#0B3C26]">{productionLocation}</strong>
                    </div>
                  )}
                  {dynamicFormSchema.map((field) => {
                    const val = dynamicValues[field.key];
                    if (!val) return null;
                    return (
                      <div key={field.key}>
                        <span className="text-[#54754B]">{field.label}: </span>
                        <strong className="text-[#0B3C26]">{String(val)}</strong>
                      </div>
                    );
                  })}
                  {specificationsText && (
                    <div className="sm:col-span-2">
                      <span className="text-[#54754B]">Specifications: </span>
                      <span className="text-[#0B3C26]">{specificationsText}</span>
                    </div>
                  )}
                  {packagingDetails && (
                    <div className="sm:col-span-2">
                      <span className="text-[#54754B]">Packaging details: </span>
                      <span className="text-[#0B3C26]">{packagingDetails}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Certifications Summary */}
              <div className="bg-[#F5F7EC] border border-[#DDE7CE] rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-[#0B3C26]">
                    Certifications ({filledCertifications.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => goToStep(3)}
                    className="text-[11px] font-bold text-[#2D8A3E] hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
                {filledCertifications.length > 0 ? (
                  <div className="space-y-1.5">
                    {filledCertifications.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs bg-white border border-[#DDE7CE] rounded-lg px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-[#2D8A3E]" />
                          <strong className="text-[#0B3C26]">
                            {c.name || "Certificate"}
                          </strong>
                          {c.number && (
                            <span className="text-[#54754B]">#{c.number}</span>
                          )}
                        </div>
                        {c.documentName && (
                          <span className="text-[11px] text-[#2D8A3E] font-semibold">
                            {c.documentName}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#54754B]">
                    No certifications added (optional).
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Onboarding-style Bottom Navigation Bar */}
        <div className="bg-white border border-[#DDE7CE] rounded-2xl p-3.5 sm:px-4 sm:py-3 shadow-2xs flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
            {currentStep === 1 ? (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 bg-white hover:bg-[#F5F7EC] text-[#0B3C26] border border-[#DDE7CE] text-xs font-bold rounded-xl transition-colors text-center cursor-pointer"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 bg-white hover:bg-[#F5F7EC] text-[#0B3C26] border border-[#DDE7CE] text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}

            <button
              type="button"
              disabled={isSubmitting || hasSubmitted}
              onClick={() => handleSubmit("draft")}
              className="px-4 py-2.5 sm:py-2 bg-white hover:bg-[#F5F7EC] text-[#0B3C26] border border-[#DDE7CE] text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50 text-center sm:hidden"
            >
              Save as draft
            </button>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
            <button
              type="button"
              disabled={isSubmitting || hasSubmitted}
              onClick={() => handleSubmit("draft")}
              className="hidden sm:inline-flex px-4 py-2 bg-white hover:bg-[#F5F7EC] text-[#0B3C26] border border-[#DDE7CE] text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              Save as draft
            </button>

            {currentStep < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 bg-[#174B35] hover:bg-[#0B3C26] text-white text-xs font-extrabold rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                <span className="truncate">Next: {nextStepTitle}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting || hasSubmitted}
                onClick={() => handleSubmit("review")}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 bg-[#C5F340] hover:bg-[#d3fc59] text-[#0B3C26] text-xs font-extrabold rounded-xl transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                <span>
                  {isSubmitting
                    ? "Submitting..."
                    : isEditing
                    ? "Save & submit changes"
                    : "Submit for review"}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Unlock Additional Category / Classification Redirect Modal */}
      {pendingUnlockCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setPendingUnlockCategory(null)}
        >
          <div
            className="bg-white border border-[#DDE7CE] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl relative text-center animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 rounded-full bg-[#ECF9C4] border border-[#C5E37A] flex items-center justify-center mx-auto mb-4 text-[#0B3C26]">
              <span className="text-2xl font-black leading-none">₹</span>
            </div>

            <h3 className="text-xl sm:text-2xl font-extrabold text-[#0B3C26] tracking-tight mb-2">
              Unlock Classification
            </h3>

            <p className="text-xs sm:text-sm text-[#4E6D45] font-medium leading-relaxed max-w-sm mx-auto mb-4">
              {unlockedCategories.length > 0 ? (
                <>
                  You have already unlocked{" "}
                  <strong className="text-[#0B3C26]">
                    {unlockedCategories.join(", ")}
                  </strong>
                  . To add products under{" "}
                  <strong className="text-[#0B3C26]">{pendingUnlockCategory}</strong>,
                  continue to Subscription &amp; Payments to upload the required documents before paying ₹{pendingUnlockPriceRupees}.
                </>
              ) : (
                <>
                  To add products under{" "}
                  <strong className="text-[#0B3C26]">{pendingUnlockCategory}</strong>,
                  continue to Subscription &amp; Payments to upload verification documents and pay ₹{pendingUnlockPriceRupees}.
                </>
              )}
            </p>

            <div className="bg-[#F2FAE0] border border-[#C5E37A] rounded-2xl p-4 sm:p-5 mb-5 text-center space-y-1.5">
              {unlockedCategories.length > 0 && (
                <div className="text-[11px] font-semibold text-[#2D8A3E]">
                  Already Active: {unlockedCategories.join(", ")}
                </div>
              )}
              <div className="text-sm sm:text-base font-extrabold text-[#0B3C26]">
                {pendingUnlockCategory} • ₹{pendingUnlockPriceRupees}
              </div>
              <div className="text-[11px] text-[#4E6D45] font-medium">
                Subscription &rarr; Upload Docs &rarr; Admin Approve &rarr; Pay ₹{pendingUnlockPriceRupees}
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleProceedToUnlockSubscription}
                className="w-full py-3.5 px-6 rounded-xl bg-[#C5F340] hover:bg-[#d3fc59] text-[#0B3C26] font-extrabold text-sm sm:text-base shadow-sm transition-all cursor-pointer"
              >
                Go to Subscription &amp; Upload Docs &rarr;
              </button>
              <button
                type="button"
                onClick={() => setPendingUnlockCategory(null)}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-[#4E6D45] hover:bg-[#F5F7EC] transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AddProductPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-[#54754B]">
          Loading product editor...
        </div>
      }
    >
      <AddProductFormContent />
    </Suspense>
  );
}
