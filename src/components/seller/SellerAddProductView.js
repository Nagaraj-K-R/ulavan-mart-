import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  OptionPickerModal,
  SELLER_DARK_GREEN,
  SELLER_GREEN,
  SellerIcon,
} from './SellerUiKit';
import { saveSellerProduct } from '../../services/sellerPortalApi';
import {
  DEFAULT_PLATFORM_ATTRIBUTES,
  fetchPlatformAttributes,
  getCachedAttributes,
} from '../../services/categorySyncService';

const GUIDE_IMG_CLEAN = require('../../../assets/images/photographs/coconuts.jpg');
const GUIDE_IMG_PURE = require('../../../assets/images/photographs/carrot-farmer.jpg');
const GUIDE_IMG_ANGLE = require('../../../assets/images/photographs/agro-market-supplied.png');

const WIZARD_STEPS = [
  { id: 1, shortTitle: 'Product Info', title: 'Product information' },
  { id: 2, shortTitle: 'Listing Details', title: 'Listing & category fields' },
  { id: 3, shortTitle: 'Certifications', title: 'Certifications' },
  { id: 4, shortTitle: 'Review & Submit', title: 'Review & submit' },
];

const MOQ_UNITS = [
  'gram (g)',
  'kg',
  'quintal',
  'tonne',
  'ml',
  'litre',
  'gallon',
  'piece',
  'dozen',
  'pack',
  'box',
  'crate',
  'bunch',
  'bundle',
  'sack',
  'bag (10kg)',
  'bag (25kg)',
  'bag (50kg)',
  'bottle',
  'jar',
  'pouch',
  'tin / can',
  'drum',
];

const MOQ_VARIES = [
  'Not specified',
  'Packaging size',
  'Delivery location',
  'Seasonality',
];

const CERT_TYPES = [
  { value: '', label: 'Select certification' },
  { value: 'FSSAI', label: 'FSSAI Food Safety' },
  { value: 'NPOP Organic', label: 'NPOP Certified Organic' },
  { value: 'Jaivik Bharat', label: 'Jaivik Bharat' },
  { value: 'ISO 22000', label: 'ISO 22000 Food Management' },
  { value: 'Other', label: 'Other Certificate' },
];

const sanitizeWordsOnly = (value) => String(value ?? '').replace(/[0-9]/g, '');
const sanitizeDecimalInput = (value) => {
  const cleaned = String(value ?? '').replace(/[^0-9.]/g, '');
  const dotIndex = cleaned.indexOf('.');
  if (dotIndex === -1) return cleaned;
  return `${cleaned.slice(0, dotIndex + 1)}${cleaned.slice(dotIndex + 1).replace(/\./g, '')}`;
};

export default function SellerAddProductView({
  editingProduct = null,
  planPrice = 365,
  profile,
  categories = [],
  categoriesLoading = false,
  categoriesError = '',
  onRetryCategories,
  token,
  sellerId,
  onSaved,
  onCancel,
  onUnlockClassification,
  onVerifyPhone,
  onScrollToTop,
}) {
  const isEditing = Boolean(editingProduct?.id);
  const unlockedCategories =
    Array.isArray(profile?.unlockedCategories) && profile.unlockedCategories.length > 0
      ? profile.unlockedCategories
      : Array.isArray(profile?.sellerTypes) && profile.sellerTypes.length > 0
        ? profile.sellerTypes
        : profile?.sellerType
          ? [profile.sellerType]
          : [];

  const [currentStep, setCurrentStep] = useState(1);

  const [productName, setProductName] = useState(editingProduct?.name || '');
  const [productCategory, setProductCategory] = useState(
    editingProduct?.category ||
      (unlockedCategories.length === 1 ? unlockedCategories[0] : '')
  );
  const [productSubcategory, setProductSubcategory] = useState(
    editingProduct?.subcategory || ''
  );
  const [productType, setProductType] = useState(
    editingProduct?.productType || ''
  );
  const [variety, setVariety] = useState(editingProduct?.variety || '');
  const [qualityGrade, setQualityGrade] = useState(
    editingProduct?.qualityGrade || 'Select grade'
  );
  const [size, setSize] = useState(editingProduct?.size || '');
  const [productDescription, setProductDescription] = useState(
    editingProduct?.description || ''
  );

  const [images, setImages] = useState(
    Array.isArray(editingProduct?.images) ? editingProduct.images : []
  );

  const [placeOfOrigin, setPlaceOfOrigin] = useState(
    editingProduct?.originLocation?.placeOfOrigin || ''
  );
  const [productionLocation, setProductionLocation] = useState(
    editingProduct?.originLocation?.productionLocation || ''
  );
  const [processingLocation, setProcessingLocation] = useState(
    editingProduct?.originLocation?.processingLocation || ''
  );
  const [manufacturingLocation, setManufacturingLocation] = useState(
    editingProduct?.originLocation?.manufacturingLocation || ''
  );

  const [moqQty, setMoqQty] = useState(
    editingProduct?.moqData?.quantity ? String(editingProduct.moqData.quantity) : ''
  );
  const [moqUnit, setMoqUnit] = useState(editingProduct?.moqData?.unit || 'kg');
  const [priceAmount, setPriceAmount] = useState(
    editingProduct?.moqData?.priceAmount
      ? String(editingProduct.moqData.priceAmount)
      : editingProduct?.moq?.priceAmount
        ? String(editingProduct.moq.priceAmount)
        : ''
  );
  const [moqVariesBy, setMoqVariesBy] = useState(
    editingProduct?.moqData?.variesBy || 'Not specified'
  );
  const [availability, setAvailability] = useState(
    editingProduct?.moqData?.availability || editingProduct?.availability || 'Available'
  );

  const [processingDetails, setProcessingDetails] = useState(
    editingProduct?.processing?.processingDetails || ''
  );
  const [manufacturingDetails, setManufacturingDetails] = useState(
    editingProduct?.processing?.manufacturingDetails || ''
  );
  const [packagingDetails, setPackagingDetails] = useState(
    editingProduct?.processing?.packagingDetails || ''
  );
  const [dynamicValues, setDynamicValues] = useState(
    editingProduct?.dynamicFields && typeof editingProduct.dynamicFields === 'object'
      ? editingProduct.dynamicFields
      : {}
  );

  const [specifications, setSpecifications] = useState(
    Array.isArray(editingProduct?.specifications) &&
      editingProduct.specifications.length > 0
      ? editingProduct.specifications
      : [
          { id: 's1', name: '', value: '' },
          { id: 's2', name: '', value: '' },
        ]
  );
  const [otherAttributes, setOtherAttributes] = useState(
    Array.isArray(editingProduct?.otherAttributes) &&
      editingProduct.otherAttributes.length > 0
      ? editingProduct.otherAttributes
      : [{ id: 'a1', name: '', value: '' }]
  );

  const [certifications, setCertifications] = useState(
    Array.isArray(editingProduct?.certifications) &&
      editingProduct.certifications.length > 0
      ? editingProduct.certifications.map((c, idx) => ({
          id: c.id || `c-${idx}`,
          name: c.certificationName || c.name || '',
          number: c.certificationNumber || c.number || '',
          authority: c.issuingAuthority || c.authority || '',
          validFrom: c.validFrom || '',
          validUntil: c.validUntil || '',
          documentUrl: c.documentUrl || null,
          documentName: c.documentName || (c.documentUrl ? 'Attached Certificate' : ''),
          documentAsset: null,
        }))
      : [
          {
            id: 'c1',
            name: '',
            number: '',
            authority: '',
            validFrom: '',
            validUntil: '',
            documentUrl: null,
            documentName: '',
            documentAsset: null,
          },
        ]
  );

  const [pickerState, setPickerState] = useState(null);
  const [pendingUnlockCategory, setPendingUnlockCategory] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [isErrorMsg, setIsErrorMsg] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localPhoneVerified, setLocalPhoneVerified] = useState(false);

  useEffect(() => {
    let active = true;
    const emailKey = String(profile?.email || '').trim().toLowerCase();
    if (!emailKey) {
      setLocalPhoneVerified(false);
      return undefined;
    }
    AsyncStorage.getItem(`@ulavan_phone_verified_${emailKey}`)
      .then((val) => {
        if (active) setLocalPhoneVerified(val === 'true');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [profile?.email]);

  const isPhoneVerified = Boolean(
    profile?.phoneVerified ||
      profile?.mobileVerified ||
      localPhoneVerified
  );
  const [qualityGradesList, setQualityGradesList] = useState(
    DEFAULT_PLATFORM_ATTRIBUTES.qualityGrades
  );
  const [availabilityOptionsList, setAvailabilityOptionsList] = useState(
    DEFAULT_PLATFORM_ATTRIBUTES.availabilityStatuses
  );
  const [adminCustomAttributes, setAdminCustomAttributes] = useState(
    DEFAULT_PLATFORM_ATTRIBUTES.customAttributes
  );

  useEffect(() => {
    let mounted = true;
    getCachedAttributes().then((cached) => {
      if (!mounted) return;
      if (cached.qualityGrades?.length) setQualityGradesList(cached.qualityGrades);
      if (cached.availabilityStatuses?.length) setAvailabilityOptionsList(cached.availabilityStatuses);
      if (cached.customAttributes?.length) setAdminCustomAttributes(cached.customAttributes);
    });
    fetchPlatformAttributes({ token })
      .then((res) => {
        if (!mounted) return;
        if (res.qualityGrades?.length) setQualityGradesList(res.qualityGrades);
        if (res.availabilityStatuses?.length) setAvailabilityOptionsList(res.availabilityStatuses);
        if (res.customAttributes?.length) setAdminCustomAttributes(res.customAttributes);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [token]);

  const sellerLocationText = useMemo(() => {
    const parts = [
      profile?.address,
      profile?.city,
      profile?.district,
      profile?.state,
      profile?.pinCode,
    ].filter(Boolean);
    return parts.length > 0
      ? parts.join(', ')
      : 'Location captured from your Seller onboarding profile';
  }, [profile]);

  const activeCategoryItems = useMemo(
    () =>
      (Array.isArray(categories) ? categories : []).filter(
        (c) => c && String(c.status || 'Active').toLowerCase() === 'active'
      ),
    [categories]
  );

  const selectedCategoryObj = useMemo(() => {
    if (!productCategory) return null;
    const norm = productCategory.trim().toLowerCase();
    return (
      activeCategoryItems.find(
        (c) =>
          String(c.name || '').trim().toLowerCase() === norm ||
          String(c.code || '').trim().toLowerCase() === norm
      ) || null
    );
  }, [activeCategoryItems, productCategory]);

  const dynamicFormSchema = useMemo(() => {
    const raw =
      Array.isArray(selectedCategoryObj?.formSchema) &&
      selectedCategoryObj.formSchema.length > 0
        ? selectedCategoryObj.formSchema
        : Array.isArray(selectedCategoryObj?.productFields)
          ? selectedCategoryObj.productFields
          : [];
    return raw
      .filter((f) => f && String(f.label || f.name || '').trim())
      .map((f, idx) => ({
        key: String(f.key || f.id || `fld_${idx}`),
        label: String(f.label || f.name || '').trim(),
        type: String(f.type || 'text').toLowerCase(),
        required: Boolean(f.required),
        options: Array.isArray(f.options) ? f.options : [],
      }));
  }, [selectedCategoryObj]);

  const isCategoryUnlocked = (catObjOrName) => {
    const unlockedNormSet = new Set(
      unlockedCategories.map((u) => String(u || '').trim().toLowerCase()).filter(Boolean)
    );
    if (typeof catObjOrName === 'string') {
      return unlockedNormSet.has(catObjOrName.trim().toLowerCase());
    }
    const candidates = [catObjOrName?.name, catObjOrName?.code, catObjOrName?.id]
      .map((v) => String(v || '').trim().toLowerCase())
      .filter(Boolean);
    return candidates.some((c) => unlockedNormSet.has(c));
  };

  const categoryOptions = useMemo(() => {
    const result = [];
    const seen = new Set();

    for (const cat of activeCategoryItems) {
      const label = String(cat.name || cat.code || '').trim();
      const norm = label.toLowerCase();
      if (!label || seen.has(norm)) continue;
      seen.add(norm);
      result.push({
        value: label,
        label,
        locked: !isCategoryUnlocked(cat),
      });
    }

    return result;
  }, [activeCategoryItems, unlockedCategories]);

  const subcategoryOptions = useMemo(() => {
    if (!productCategory) {
      return [{ value: '', label: '-- Select active category first --' }];
    }
    const normCat = productCategory.trim().toLowerCase();
    const found = activeCategoryItems.find(
      (c) =>
        String(c.name || '').trim().toLowerCase() === normCat ||
        String(c.code || '').trim().toLowerCase() === normCat
    );
    const list = Array.isArray(found?.subcategories) ? found.subcategories : [];
    const uniqueSubs = Array.from(
      new Set(list.map((sc) => String(sc || '').trim()).filter(Boolean))
    );
    return [
      { value: '', label: '-- Select subcategory --' },
      ...uniqueSubs.map((sc) => ({ value: sc, label: sc })),
      { value: 'Other', label: 'Other / Custom' },
    ];
  }, [activeCategoryItems, productCategory]);

  const filledCertifications = useMemo(
    () =>
      certifications.filter(
        (c) => c.name || c.number || c.authority || c.documentName || c.documentUrl
      ),
    [certifications]
  );

  const goToStep = (nextStep) => {
    setIsErrorMsg(false);
    setStatusMessage('');
    setCurrentStep(nextStep);
    onScrollToTop?.();
  };

  const pickProductImages = async () => {
    try {
      const { getDocumentAsync } = require('expo-document-picker');
      const result = await getDocumentAsync({
        type: ['image/*'],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;

      const added = result.assets
        .filter((asset) => !asset.size || asset.size <= 5 * 1024 * 1024)
        .map((asset, idx) => ({
          id: `img_${Date.now()}_${idx}`,
          uri: asset.uri,
          url: asset.uri,
          file: asset.file,
          name: asset.name || `product_${Date.now()}.jpg`,
          mimeType: asset.mimeType || 'image/jpeg',
          size: asset.size ? `${(asset.size / (1024 * 1024)).toFixed(2)} MB` : '',
          isPrimary: false,
        }));

      if (added.length < result.assets.length) {
        setIsErrorMsg(true);
        setStatusMessage('Some images exceeded the 5 MB limit and were skipped.');
      } else {
        setIsErrorMsg(false);
        setStatusMessage('');
      }

      setImages((prev) => {
        const next = [...prev, ...added].slice(0, 5);
        if (next.length > 0 && !next.some((i) => i.isPrimary)) {
          next[0].isPrimary = true;
        }
        return next;
      });
    } catch (err) {
      setIsErrorMsg(true);
      setStatusMessage(err?.message || 'Could not select images.');
    }
  };

  const pickCertificateDoc = async (certId) => {
    try {
      const { getDocumentAsync } = require('expo-document-picker');
      const result = await getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const file = result.assets[0];
      if (file.size && file.size > 5 * 1024 * 1024) {
        setIsErrorMsg(true);
        setStatusMessage(`"${file.name}" exceeds the 5 MB limit.`);
        return;
      }
      setCertifications((prev) =>
        prev.map((c) =>
          c.id === certId
            ? {
                ...c,
                documentAsset: file,
                documentName: file.name || 'certificate.pdf',
                documentUrl: file.uri,
              }
            : c
        )
      );
    } catch (err) {
      setIsErrorMsg(true);
      setStatusMessage(err?.message || 'Could not select certificate document.');
    }
  };

  const checkUnlockedForCategory = () => {
    const matchedCat = activeCategoryItems.find((c) => {
      const pNorm = productCategory.trim().toLowerCase();
      return (
        String(c.name || '').trim().toLowerCase() === pNorm ||
        String(c.code || '').trim().toLowerCase() === pNorm
      );
    });
    return matchedCat ? isCategoryUnlocked(matchedCat) : isCategoryUnlocked(productCategory);
  };

  const validateStep1 = () => {
    if (!productCategory) {
      setIsErrorMsg(true);
      setStatusMessage('Please select a product category.');
      return false;
    }
    if (!checkUnlockedForCategory()) {
      setPendingUnlockCategory(productCategory);
      setIsErrorMsg(true);
      setStatusMessage(
        `Please pay ₹${Number(planPrice) || 365} to unlock "${productCategory}" before continuing.`
      );
      return false;
    }
    if (!productName.trim()) {
      setIsErrorMsg(true);
      setStatusMessage('Product name is required.');
      return false;
    }
    if (!productDescription.trim()) {
      setIsErrorMsg(true);
      setStatusMessage('Product description is required.');
      return false;
    }
    if (images.length === 0) {
      setIsErrorMsg(true);
      setStatusMessage('Please upload at least one product image.');
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (!productType.trim()) {
      setIsErrorMsg(true);
      setStatusMessage('Product type is required.');
      return false;
    }
    if (/[0-9]/.test(productType)) {
      setIsErrorMsg(true);
      setStatusMessage('Product type must contain words only (no numbers).');
      return false;
    }
    if (placeOfOrigin.trim() && /[0-9]/.test(placeOfOrigin)) {
      setIsErrorMsg(true);
      setStatusMessage('Place of origin must contain words only (no numbers).');
      return false;
    }
    if (productionLocation.trim() && /[0-9]/.test(productionLocation)) {
      setIsErrorMsg(true);
      setStatusMessage('Production location must contain words only (no numbers).');
      return false;
    }
    if (!priceAmount || Number(priceAmount) <= 0) {
      setIsErrorMsg(true);
      setStatusMessage('Please enter a valid Price (₹).');
      return false;
    }
    if (!moqQty || Number(moqQty) <= 0) {
      setIsErrorMsg(true);
      setStatusMessage('Please enter a valid Minimum order quantity (MOQ).');
      return false;
    }
    if (!moqUnit) {
      setIsErrorMsg(true);
      setStatusMessage('Please select a unit for Minimum order quantity.');
      return false;
    }
    if (!availability || !availability.trim()) {
      setIsErrorMsg(true);
      setStatusMessage('Please select product Availability.');
      return false;
    }
    for (const field of dynamicFormSchema) {
      const val = dynamicValues[field.key];
      if (field.required && (!val || (typeof val === 'string' && !val.trim()))) {
        setIsErrorMsg(true);
        setStatusMessage(`Please fill in required field: ${field.label}.`);
        return false;
      }
    }
    return true;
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

  const showFeedbackError = (msg) => {
    setIsErrorMsg(true);
    setStatusMessage(msg);
    Alert.alert('Cannot Submit Product', msg);
  };

  const handleSubmit = async (mode) => {
    const isDraft = mode === 'draft';
    if (!productCategory) {
      showFeedbackError('Please select a product category.');
      return;
    }
    if (!productName.trim()) {
      showFeedbackError('Product name is mandatory.');
      return;
    }
    if (!checkUnlockedForCategory()) {
      setPendingUnlockCategory(productCategory);
      showFeedbackError(
        `Please pay ₹${Number(planPrice) || 365} to unlock "${productCategory}" before submitting.`
      );
      return;
    }
    if (!isDraft) {
      if (!isPhoneVerified) {
        showFeedbackError('Please verify your mobile number in Profile before submitting a product.');
        onScrollToTop?.();
        return;
      }
      if (!validateStep1() || !validateStep2()) {
        onScrollToTop?.();
        return;
      }
    }

    setSubmitting(true);
    setIsErrorMsg(false);
    setStatusMessage(
      isDraft
        ? 'Saving product as draft...'
        : 'Uploading media and submitting for Admin review...'
    );

    const dynamicAttrs = dynamicFormSchema
      .filter((f) => dynamicValues[f.key] !== undefined && String(dynamicValues[f.key]).trim() !== '')
      .map((f) => ({
        id: `dyn_${f.key}`,
        name: f.label,
        value: String(dynamicValues[f.key]).trim(),
      }));

    try {
      const res = await saveSellerProduct(
        {
          categoryId: selectedCategoryObj?.id || null,
          productName,
          productCategory,
          productSubcategory,
          productType,
          variety: dynamicValues.variety || variety,
          qualityGrade: dynamicValues.qualityGrade || qualityGrade,
          size: dynamicValues.size || size,
          productDescription,
          images,
          placeOfOrigin,
          productionLocation,
          processingLocation,
          manufacturingLocation,
          sellerLocation: sellerLocationText,
          moqQty,
          moqUnit,
          priceAmount,
          moqVariesBy,
          availability,
          processingDetails,
          manufacturingDetails,
          packagingDetails,
          specifications,
          otherAttributes: [...otherAttributes, ...dynamicAttrs],
          certifications,
          dynamicFields: dynamicValues,
        },
        {
          isDraft,
          editId: isEditing ? editingProduct.id : null,
          token,
          sellerId,
        }
      );

      if (res?.success) {
        setIsErrorMsg(false);
        const okMsg = isDraft
          ? 'Product saved as draft successfully!'
          : 'Product submitted for Admin review successfully!';
        setStatusMessage(okMsg);
        Alert.alert(isDraft ? 'Draft Saved' : 'Submitted for Review', okMsg);
        setTimeout(() => {
          onSaved?.();
        }, 400);
      } else {
        showFeedbackError(res?.error || 'Failed to save product listing.');
      }
    } catch (err) {
      showFeedbackError(err?.message || 'Unexpected error while submitting product.');
    } finally {
      setSubmitting(false);
    }
  };

  const nextStepObj = WIZARD_STEPS.find((w) => w.id === currentStep + 1);
  const nextStepLabel =
    currentStep === 1 && productCategory
      ? productCategory
      : nextStepObj?.shortTitle || '';

  return (
    <View style={s.container}>
      {/* Compact Wizard Header Card matching Website AddProductClient */}
      <View style={s.wizardHeaderCard}>
        <View style={s.wizardTopRow}>
          <View style={s.titleGroup}>
            <Text style={s.pageTitle}>
              {isEditing ? 'Edit Product' : 'Add Product'}
            </Text>
            <View style={s.breadcrumbRow}>
              <TouchableOpacity onPress={onCancel}>
                <Text style={s.breadcrumbLink}>MY PRODUCTS</Text>
              </TouchableOpacity>
              <Text style={s.breadcrumbSep}>/</Text>
              <Text style={s.breadcrumbCurrent}>
                {isEditing ? 'EDIT' : 'NEW'}
              </Text>
            </View>
          </View>

          <View style={s.wizardRightRow}>
            <Text style={s.stepCounterText}>
              Step <Text style={s.stepCounterStrong}>{currentStep}</Text> of 4
            </Text>
            <TouchableOpacity
              style={s.draftPillBtn}
              disabled={submitting}
              onPress={() => handleSubmit('draft')}
              activeOpacity={0.8}
            >
              <Text style={s.draftPillText}>Save as draft</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 4-Step Horizontal Stepper Grid */}
        <View style={s.stepperGrid}>
          {WIZARD_STEPS.map((stItem) => {
            const isActive = stItem.id === currentStep;
            const isDone = stItem.id < currentStep;
            const labelText =
              stItem.id === 2 && productCategory
                ? productCategory
                : stItem.shortTitle;

            return (
              <TouchableOpacity
                key={stItem.id}
                style={s.stepItemBtn}
                disabled={stItem.id > currentStep}
                onPress={() => {
                  if (stItem.id < currentStep) goToStep(stItem.id);
                }}
                activeOpacity={0.75}
              >
                <View
                  style={[
                    s.stepCircle,
                    isActive
                      ? s.stepCircleActive
                      : isDone
                        ? s.stepCircleDone
                        : s.stepCirclePending,
                  ]}
                >
                  <Text
                    style={[
                      s.stepCircleText,
                      (isActive || isDone) && s.stepCircleTextWhite,
                    ]}
                  >
                    {isDone ? '✓' : stItem.id}
                  </Text>
                </View>
                <Text
                  style={[
                    s.stepLabel,
                    isActive
                      ? s.stepLabelActive
                      : isDone
                        ? s.stepLabelDone
                        : null,
                  ]}
                  numberOfLines={2}
                >
                  {labelText}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Mandatory Phone Verification Banner */}
      {!isPhoneVerified && (
        <View style={s.phoneVerifyBanner}>
          <View style={s.phoneVerifyTopRow}>
            <View style={s.phoneVerifyIconCircle}>
              <SellerIcon name="phone" color="#D4F54A" size={16} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <View style={s.phoneVerifyTitleRow}>
                <Text style={s.phoneVerifyTitle}>
                  Verify your phone number to confirm your seller profile
                </Text>
                <View style={s.mandatoryPill}>
                  <Text style={s.mandatoryPillText}>Mandatory</Text>
                </View>
              </View>
              <Text style={s.phoneVerifySub}>
                You signed up using your email. Verify your mobile number so buyers trust your store as a genuine seller.
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={s.verifyProfileBtn}
            onPress={() => onVerifyPhone?.()}
            activeOpacity={0.85}
          >
            <Text style={s.verifyProfileBtnText}>Verify Profile →</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Inline Validation / Status Alerts */}
      {!!statusMessage && (
        <View
          style={[
            s.noticeBox,
            isErrorMsg && { backgroundColor: '#FDECEC', borderColor: '#FAC7C7' },
          ]}
        >
          {submitting && <ActivityIndicator color={SELLER_GREEN} size="small" />}
          <Text style={[s.noticeText, isErrorMsg && { color: '#C53030' }]}>
            {statusMessage}
          </Text>
        </View>
      )}

      {(categoriesLoading && activeCategoryItems.length === 0) || categoriesError ? (
        <View
          style={[
            s.noticeBox,
            categoriesError && { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
          ]}
        >
          {categoriesLoading && <ActivityIndicator color={SELLER_GREEN} size="small" />}
          <Text
            style={[s.noticeText, categoriesError && { color: '#92400E', flex: 1 }]}
          >
            {categoriesError || 'Syncing Admin categories from server...'}
          </Text>
          {categoriesError && onRetryCategories ? (
            <TouchableOpacity
              onPress={onRetryCategories}
              style={{
                backgroundColor: SELLER_DARK_GREEN,
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 5,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' }}>
                ↻ Retry
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* ================================================================ */}
      {/* STEP 1: PRODUCT INFORMATION & PRODUCT IMAGES                     */}
      {/* ================================================================ */}
      {currentStep === 1 && (
        <View style={s.card}>
          <View style={s.stepCardHead}>
            <Text style={s.stepCardTitle}>Product information</Text>
            <Text style={s.stepCardSub}>
              Choose an unlocked category to see its product fields, or click a locked category to unlock it for ₹{Number(planPrice) || 365}.
            </Text>
            <View style={s.requiredBadgePill}>
              <Text style={s.requiredBadgeText}>* Required</Text>
            </View>
          </View>

          <View style={s.fieldBlock}>
            <Text style={s.label}>
              Product category <Text style={s.reqStar}>*</Text>
            </Text>
            <TouchableOpacity
              style={s.selectInput}
              onPress={() =>
                setPickerState({
                  type: 'category',
                  title: 'Product category',
                  options: categoryOptions,
                  selectedValue: productCategory,
                })
              }
            >
              <Text style={[s.selectText, !productCategory && { color: '#8A968F' }]}>
                {productCategory || 'Select a category'}
              </Text>
              <Text style={s.chevron}>⌄</Text>
            </TouchableOpacity>
          </View>

          <View style={s.fieldBlock}>
            <Text style={s.label}>
              Subcategory <Text style={s.appTag}>Applicable</Text>
            </Text>
            <TouchableOpacity
              style={[s.selectInput, !productCategory && { opacity: 0.65, backgroundColor: '#F3F6EE' }]}
              disabled={!productCategory}
              onPress={() =>
                setPickerState({
                  type: 'subcategory',
                  title: 'Subcategory',
                  options: subcategoryOptions,
                  selectedValue: productSubcategory,
                })
              }
            >
              <Text style={[s.selectText, !productSubcategory && { color: '#8A968F' }]}>
                {productSubcategory ||
                  (productCategory ? '-- Select subcategory --' : '-- Select active category first --')}
              </Text>
              <Text style={s.chevron}>⌄</Text>
            </TouchableOpacity>
          </View>

          <View style={s.fieldBlock}>
            <Text style={s.label}>
              Product name <Text style={s.reqStar}>*</Text>
            </Text>
            <TextInput
              style={s.input}
              placeholder="e.g. Organic Foxtail Millet"
              placeholderTextColor="#9BA59E"
              value={productName}
              onChangeText={(txt) => {
                setProductName(txt);
                setStatusMessage('');
              }}
            />
          </View>

          <View style={s.fieldBlock}>
            <Text style={s.label}>
              Product description <Text style={s.reqStar}>*</Text>
            </Text>
            <TextInput
              style={[s.input, s.textarea]}
              multiline
              numberOfLines={3}
              placeholder="Describe the product clearly and accurately. Buyers read this before approaching you."
              placeholderTextColor="#9BA59E"
              value={productDescription}
              onChangeText={(txt) => {
                setProductDescription(txt);
                setStatusMessage('');
              }}
            />
            <Text style={s.helper}>
              You are responsible for accurate, complete, current and non-misleading information.
            </Text>
          </View>

          <View style={s.dividerLine} />

          <View style={s.fieldBlock}>
            <Text style={s.label}>
              Product images <Text style={s.reqStar}>*</Text>
            </Text>
            <Text style={s.helper}>
              Upload 2–3 clear photos (max 3) and pick the primary image shown to buyers.
            </Text>

            <View style={s.imgCountPill}>
              <Text style={s.imgCountPillText}>{images.length} / 3 Images</Text>
            </View>

            {/* Visual Examples Guide Box (img2) */}
            <View style={s.imgGuideBox}>
              <Text style={s.imgGuideTitle}>
                Before uploading product images, follow these visual examples:
              </Text>

              <View style={s.imgGuideGrid}>
                {/* 1. Clean Background */}
                <View style={s.imgGuideCard}>
                  <Text style={s.imgGuideCardTitle}>1. Clean Background</Text>
                  <View style={s.imgGuidePreviewBox}>
                    <Image source={GUIDE_IMG_CLEAN} style={s.imgGuideThumb} resizeMode="cover" />
                    <View style={s.imgGuideBadge}>
                      <Text style={s.imgGuideBadgeText}>✓ Clean</Text>
                    </View>
                  </View>
                  <Text style={s.imgGuideOk}>✓ Bg removed / white</Text>
                  <Text style={s.imgGuideBad}>✕ Avoid messy bg</Text>
                </View>

                {/* 2. No Text on Image */}
                <View style={s.imgGuideCard}>
                  <Text style={s.imgGuideCardTitle}>2. No Text on Image</Text>
                  <View style={s.imgGuidePreviewBox}>
                    <Image source={GUIDE_IMG_PURE} style={s.imgGuideThumb} resizeMode="cover" />
                    <View style={s.imgGuideBadge}>
                      <Text style={s.imgGuideBadgeText}>✓ Pure</Text>
                    </View>
                  </View>
                  <Text style={s.imgGuideOk}>✓ Zero text / logos</Text>
                  <Text style={s.imgGuideBad}>✕ No phone / price text</Text>
                </View>

                {/* 3. 2-3 Clear Angles */}
                <View style={s.imgGuideCard}>
                  <Text style={s.imgGuideCardTitle}>3. 2–3 Clear Angles</Text>
                  <View style={s.imgGuideAnglesRow}>
                    <Image source={GUIDE_IMG_CLEAN} style={s.imgGuideAngleThumb} resizeMode="cover" />
                    <Image source={GUIDE_IMG_PURE} style={s.imgGuideAngleThumb} resizeMode="cover" />
                    <Image source={GUIDE_IMG_ANGLE} style={s.imgGuideAngleThumb} resizeMode="cover" />
                  </View>
                  <Text style={s.imgGuideOk}>✓ Front · Side · Pack</Text>
                  <Text style={s.imgGuideMuted}>Max 3 images allowed</Text>
                </View>

                {/* 4. Format & Size */}
                <View style={s.imgGuideCard}>
                  <Text style={s.imgGuideCardTitle}>4. Format &amp; Size</Text>
                  <View style={s.imgGuideFormatBox}>
                    <View style={s.imgGuideFormatRow}>
                      <View style={s.fmtPillOk}><Text style={s.fmtPillOkText}>PNG</Text></View>
                      <View style={s.fmtPillOk}><Text style={s.fmtPillOkText}>JPG</Text></View>
                      <View style={s.fmtPillOk}><Text style={s.fmtPillOkText}>JPEG</Text></View>
                    </View>
                    <View style={s.imgGuideFormatRow}>
                      <View style={s.fmtPillBad}><Text style={s.fmtPillBadText}>DOC</Text></View>
                      <View style={s.fmtPillBad}><Text style={s.fmtPillBadText}>PDF</Text></View>
                    </View>
                  </View>
                  <Text style={s.imgGuideOk}>✓ Max 5 MB per image</Text>
                  <Text style={s.imgGuideBad}>✕ No DOC / Word / PDF</Text>
                </View>
              </View>
            </View>

            {/* Upload Dropzone (img2) */}
            <TouchableOpacity
              style={s.dropZoneNew}
              onPress={pickProductImages}
              activeOpacity={0.85}
            >
              <View style={s.dropTopRow}>
                <View style={s.dropIconCircle}>
                  <Text style={s.dropIconArrow}>☁↑</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.dropTitleNew}>
                    Tap to select images or <Text style={s.dropBrowseLink}>browse files</Text>
                  </Text>
                  <Text style={s.dropSubNew}>
                    PNG, JPG or JPEG only · Max 5 MB per image · Max 3 images
                  </Text>
                </View>
              </View>
              <View style={s.dropAddPillBtn}>
                <Text style={s.dropAddPillText}>+ Add images</Text>
              </View>
            </TouchableOpacity>

            {images.length > 0 && (
              <View style={s.imgGrid}>
                {images.map((img) => (
                  <View
                    key={img.id}
                    style={[s.imgCard, img.isPrimary && s.imgCardPrimary]}
                  >
                    <View style={s.imgThumb}>
                      <Image
                        source={{ uri: img.url || img.uri }}
                        style={{ width: '100%', height: '100%' }}
                        resizeMode="cover"
                      />
                      {img.isPrimary && (
                        <View style={s.primaryBadge}>
                          <Text style={s.primaryBadgeText}>Primary</Text>
                        </View>
                      )}
                    </View>
                    <Text style={s.imgName} numberOfLines={1}>
                      {img.name || img.fileName || 'product.jpg'}
                    </Text>
                    <View style={s.imgActions}>
                      <TouchableOpacity
                        onPress={() =>
                          setImages((prev) =>
                            prev.map((i) => ({ ...i, isPrimary: i.id === img.id }))
                          )
                        }
                      >
                        <Text style={s.imgActionLink}>
                          {img.isPrimary ? '✓ Primary' : 'Set primary'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          setImages((prev) => {
                            const rest = prev.filter((i) => i.id !== img.id);
                            if (rest.length > 0 && !rest.some((i) => i.isPrimary)) {
                              rest[0].isPrimary = true;
                            }
                            return rest;
                          })
                        }
                      >
                        <Text style={[s.imgActionLink, { color: '#C53030' }]}>
                          Remove
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      )}

      {/* ================================================================ */}
      {/* STEP 2: LISTING DETAILS + CATEGORY SPECIFIC FIELDS               */}
      {/* ================================================================ */}
      {currentStep === 2 && (
        <View style={{ gap: 14 }}>
          <View style={s.card}>
            <View style={s.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionTitle}>Listing details</Text>
                <Text style={s.helper}>
                  Common supply, origin, order quantity and packaging details.
                </Text>
              </View>
              <View style={s.commonPill}>
                <Text style={s.commonPillText}>Common fields</Text>
              </View>
            </View>

            <View style={s.fieldBlock}>
              <Text style={s.label}>
                Product type <Text style={s.reqStar}>*</Text>
              </Text>
              <TextInput
                style={s.input}
                placeholder="e.g. Flour, spice, grain"
                placeholderTextColor="#9BA59E"
                value={productType}
                onChangeText={(txt) => {
                  setProductType(sanitizeWordsOnly(txt));
                  setStatusMessage('');
                }}
              />
            </View>

            <View style={s.fieldBlock}>
              <Text style={s.label}>
                Price (₹ per {moqUnit || 'unit'}) <Text style={s.reqStar}>*</Text>
              </Text>
              <View style={s.rupeeInputWrap}>
                <Text style={s.rupeePrefix}>₹</Text>
                <TextInput
                  style={[s.input, { flex: 1, borderWidth: 0, paddingLeft: 4 }]}
                  placeholder="e.g. 120"
                  placeholderTextColor="#9BA59E"
                  keyboardType="decimal-pad"
                  value={priceAmount}
                  onChangeText={(txt) => {
                    setPriceAmount(sanitizeDecimalInput(txt));
                    setStatusMessage('');
                  }}
                />
              </View>
              <Text style={s.helper}>Shown to buyers on product cards &amp; details.</Text>
            </View>

            <View style={s.row2Col}>
              <View style={[s.fieldBlock, { flex: 1 }]}>
                <Text style={s.label}>Place of origin</Text>
                <TextInput
                  style={s.input}
                  placeholder="District or region"
                  placeholderTextColor="#9BA59E"
                  value={placeOfOrigin}
                  onChangeText={(txt) => setPlaceOfOrigin(sanitizeWordsOnly(txt))}
                />
              </View>
              <View style={[s.fieldBlock, { flex: 1 }]}>
                <Text style={s.label}>Production location</Text>
                <TextInput
                  style={s.input}
                  placeholder="Farm or unit"
                  placeholderTextColor="#9BA59E"
                  value={productionLocation}
                  onChangeText={(txt) => setProductionLocation(sanitizeWordsOnly(txt))}
                />
              </View>
            </View>

            <View style={s.fieldBlock}>
              <Text style={s.label}>
                Minimum order quantity (MOQ) <Text style={s.reqStar}>*</Text>
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[s.input, { flex: 1 }]}
                  placeholder="e.g. 25"
                  placeholderTextColor="#9BA59E"
                  keyboardType="decimal-pad"
                  value={moqQty}
                  onChangeText={(txt) => {
                    setMoqQty(sanitizeDecimalInput(txt));
                    setStatusMessage('');
                  }}
                />
                <TouchableOpacity
                  style={[s.selectInput, { width: 126 }]}
                  onPress={() =>
                    setPickerState({
                      type: 'moqUnit',
                      title: 'MOQ unit',
                      options: MOQ_UNITS,
                      selectedValue: moqUnit,
                    })
                  }
                >
                  <Text style={s.selectText} numberOfLines={1}>
                    {moqUnit}
                  </Text>
                  <Text style={s.chevron}>⌄</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={s.fieldBlock}>
              <Text style={s.label}>
                Availability <Text style={s.reqStar}>*</Text>
              </Text>
              <TouchableOpacity
                style={s.selectInput}
                onPress={() =>
                  setPickerState({
                    type: 'availability',
                    title: 'Availability',
                    options: availabilityOptionsList,
                    selectedValue: availability,
                  })
                }
              >
                <Text style={s.selectText}>{availability}</Text>
                <Text style={s.chevron}>⌄</Text>
              </TouchableOpacity>
            </View>

            <View style={s.fieldBlock}>
              <Text style={s.label}>Packaging details</Text>
              <TextInput
                style={s.input}
                placeholder="e.g. 25 kg PP bags, vacuum pouches"
                placeholderTextColor="#9BA59E"
                value={packagingDetails}
                onChangeText={setPackagingDetails}
              />
            </View>

            <View style={s.fieldBlock}>
              <Text style={s.label}>MOQ varies by (optional)</Text>
              <TouchableOpacity
                style={s.selectInput}
                onPress={() =>
                  setPickerState({
                    type: 'moqVaries',
                    title: 'MOQ varies by',
                    options: MOQ_VARIES,
                    selectedValue: moqVariesBy,
                  })
                }
              >
                <Text style={s.selectText}>{moqVariesBy}</Text>
                <Text style={s.chevron}>⌄</Text>
              </TouchableOpacity>
            </View>

            <View style={s.fieldBlock}>
              <Text style={s.label}>Seller / business location</Text>
              <View style={s.readonlyBox}>
                <Text style={s.readonlyText}>{sellerLocationText}</Text>
              </View>
            </View>
          </View>

          {/* Category-Specific & Specifications Card */}
          <View style={s.card}>
            <View style={s.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionTitle}>
                  {productCategory || 'Category'} &amp; Quality Specs
                </Text>
                <Text style={s.helper}>
                  Grade, variety, processing details and custom specifications.
                </Text>
              </View>
              <View style={s.limeBadgePill}>
                <Text style={s.limeBadgeText}>
                  {dynamicFormSchema.length > 0 ? `${dynamicFormSchema.length} fields` : 'Details'}
                </Text>
              </View>
            </View>

            {dynamicFormSchema.length > 0 ? (
              dynamicFormSchema.map((field) => {
                const val = dynamicValues[field.key] ?? '';
                const setVal = (newVal) =>
                  setDynamicValues((prev) => ({ ...prev, [field.key]: newVal }));
                if (field.type === 'select') {
                  return (
                    <View key={field.key} style={s.fieldBlock}>
                      <Text style={s.label}>
                        {field.label}
                        {field.required && <Text style={s.reqStar}> *</Text>}
                      </Text>
                      <TouchableOpacity
                        style={s.selectInput}
                        onPress={() =>
                          setPickerState({
                            type: 'dynamic',
                            dynamicKey: field.key,
                            title: field.label,
                            options: Array.isArray(field.options) ? field.options : [],
                            selectedValue: val,
                          })
                        }
                      >
                        <Text style={[s.selectText, !val && { color: '#8A968F' }]}>
                          {val || `Select ${field.label}`}
                        </Text>
                        <Text style={s.chevron}>⌄</Text>
                      </TouchableOpacity>
                    </View>
                  );
                }
                return (
                  <View key={field.key} style={s.fieldBlock}>
                    <Text style={s.label}>
                      {field.label}
                      {field.required && <Text style={s.reqStar}> *</Text>}
                    </Text>
                    <TextInput
                      style={[s.input, field.type === 'textarea' && s.textareaSm]}
                      multiline={field.type === 'textarea'}
                      value={String(val)}
                      onChangeText={setVal}
                      placeholder={`Enter ${String(field.label || '').toLowerCase()}`}
                      placeholderTextColor="#9BA59E"
                    />
                  </View>
                );
              })
            ) : (
              <>
                <View style={s.row2Col}>
                  <View style={[s.fieldBlock, { flex: 1 }]}>
                    <Text style={s.label}>
                      Variety <Text style={s.appTag}>Applicable</Text>
                    </Text>
                    <TextInput
                      style={s.input}
                      placeholder="Cultivar / variety"
                      placeholderTextColor="#9BA59E"
                      value={variety}
                      onChangeText={setVariety}
                    />
                  </View>
                  <View style={[s.fieldBlock, { flex: 1 }]}>
                    <Text style={s.label}>
                      Size <Text style={s.appTag}>Applicable</Text>
                    </Text>
                    <TextInput
                      style={s.input}
                      placeholder="e.g. Medium"
                      placeholderTextColor="#9BA59E"
                      value={size}
                      onChangeText={setSize}
                    />
                  </View>
                </View>

                <View style={s.fieldBlock}>
                  <Text style={s.label}>
                    Quality grade <Text style={s.appTag}>Applicable</Text>
                  </Text>
                  <TouchableOpacity
                    style={s.selectInput}
                    onPress={() =>
                      setPickerState({
                        type: 'grade',
                        title: 'Quality grade',
                        options: ['Select grade', ...qualityGradesList],
                        selectedValue: qualityGrade,
                      })
                    }
                  >
                    <Text style={s.selectText}>{qualityGrade}</Text>
                    <Text style={s.chevron}>⌄</Text>
                  </TouchableOpacity>
                </View>

                <View style={s.fieldBlock}>
                  <Text style={s.label}>Processing details &amp; location</Text>
                  <TextInput
                    style={[s.input, s.textareaSm]}
                    multiline
                    placeholder="How the product was processed or cleaned"
                    placeholderTextColor="#9BA59E"
                    value={processingDetails}
                    onChangeText={setProcessingDetails}
                  />
                  <TextInput
                    style={[s.input, { marginTop: 6 }]}
                    placeholder="Processing location (if applicable)"
                    placeholderTextColor="#9BA59E"
                    value={processingLocation}
                    onChangeText={setProcessingLocation}
                  />
                </View>

                <View style={s.fieldBlock}>
                  <Text style={s.label}>Manufacturing details &amp; location</Text>
                  <TextInput
                    style={[s.input, s.textareaSm]}
                    multiline
                    placeholder="Manufacturing notes (if applicable)"
                    placeholderTextColor="#9BA59E"
                    value={manufacturingDetails}
                    onChangeText={setManufacturingDetails}
                  />
                  <TextInput
                    style={[s.input, { marginTop: 6 }]}
                    placeholder="Manufacturing location (if applicable)"
                    placeholderTextColor="#9BA59E"
                    value={manufacturingLocation}
                    onChangeText={setManufacturingLocation}
                  />
                </View>
              </>
            )}

            <View style={s.dividerLine} />

            {/* Specifications key/value pairs */}
            <View style={{ gap: 8 }}>
              <Text style={s.label}>Specifications</Text>
              {specifications.map((spec) => (
                <View key={spec.id} style={s.kvRow}>
                  <TextInput
                    style={[s.input, { flex: 1 }]}
                    placeholder="Spec name"
                    placeholderTextColor="#9BA59E"
                    value={spec.name}
                    onChangeText={(v) =>
                      setSpecifications((prev) =>
                        prev.map((x) => (x.id === spec.id ? { ...x, name: v } : x))
                      )
                    }
                  />
                  <TextInput
                    style={[s.input, { flex: 1 }]}
                    placeholder="Value"
                    placeholderTextColor="#9BA59E"
                    value={spec.value}
                    onChangeText={(v) =>
                      setSpecifications((prev) =>
                        prev.map((x) => (x.id === spec.id ? { ...x, value: v } : x))
                      )
                    }
                  />
                  <TouchableOpacity
                    onPress={() =>
                      setSpecifications((prev) => prev.filter((x) => x.id !== spec.id))
                    }
                    style={s.removeXBtn}
                  >
                    <Text style={s.removeXText}>✕</Text>
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity
                style={s.outlineAddBtn}
                onPress={() =>
                  setSpecifications((prev) => [
                    ...prev,
                    { id: `s_${Date.now()}`, name: '', value: '' },
                  ])
                }
              >
                <Text style={s.outlineAddText}>+  Add specification</Text>
              </TouchableOpacity>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={s.label}>Other attributes</Text>
              {otherAttributes.map((attr) => (
                <View key={attr.id} style={s.kvRow}>
                  <TextInput
                    style={[s.input, { flex: 1 }]}
                    placeholder="Attribute name"
                    placeholderTextColor="#9BA59E"
                    value={attr.name}
                    onChangeText={(v) =>
                      setOtherAttributes((prev) =>
                        prev.map((x) => (x.id === attr.id ? { ...x, name: v } : x))
                      )
                    }
                  />
                  <TextInput
                    style={[s.input, { flex: 1 }]}
                    placeholder="Value"
                    placeholderTextColor="#9BA59E"
                    value={attr.value}
                    onChangeText={(v) =>
                      setOtherAttributes((prev) =>
                        prev.map((x) => (x.id === attr.id ? { ...x, value: v } : x))
                      )
                    }
                  />
                  <TouchableOpacity
                    onPress={() =>
                      setOtherAttributes((prev) => prev.filter((x) => x.id !== attr.id))
                    }
                    style={s.removeXBtn}
                  >
                    <Text style={s.removeXText}>✕</Text>
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity
                style={s.outlineAddBtn}
                onPress={() =>
                  setOtherAttributes((prev) => [
                    ...prev,
                    { id: `a_${Date.now()}`, name: '', value: '' },
                  ])
                }
              >
                <Text style={s.outlineAddText}>+  Add attribute</Text>
              </TouchableOpacity>
              {adminCustomAttributes.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                  {adminCustomAttributes.map((attrName) => (
                    <TouchableOpacity
                      key={attrName}
                      style={s.attrChip}
                      onPress={() =>
                        setOtherAttributes((prev) => {
                          const already = prev.some(
                            (x) =>
                              String(x.name || '').trim().toLowerCase() ===
                              String(attrName).trim().toLowerCase()
                          );
                          if (already) return prev;
                          const emptySlot = prev.find((x) => !x.name && !x.value);
                          if (emptySlot) {
                            return prev.map((x) =>
                              x.id === emptySlot.id ? { ...x, name: attrName } : x
                            );
                          }
                          return [...prev, { id: `a_${Date.now()}`, name: attrName, value: '' }];
                        })
                      }
                    >
                      <Text style={s.attrChipText}>+ {attrName}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          </View>
        </View>
      )}

      {/* ================================================================ */}
      {/* STEP 3: CERTIFICATIONS                                           */}
      {/* ================================================================ */}
      {currentStep === 3 && (
        <View style={{ gap: 14 }}>
          <View style={s.card}>
            <View style={s.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionTitle}>Certifications</Text>
                <Text style={s.helper}>
                  {productCategory === 'Organic Products'
                    ? 'Recommended for Organic Products — add FSSAI / NPOP / ISO certificates.'
                    : 'Optional compliance documents to build buyer trust.'}
                </Text>
              </View>
              <View style={s.commonPill}>
                <Text style={s.commonPillText}>
                  {productCategory === 'Organic Products' ? 'Recommended' : 'Optional'}
                </Text>
              </View>
            </View>

            {certifications.map((cert, idx) => (
              <View key={cert.id} style={s.certBox}>
                <View style={s.rowBetween}>
                  <Text style={s.certIndexLabel}>Certificate #{idx + 1}</Text>
                  {certifications.length > 1 && (
                    <TouchableOpacity
                      onPress={() =>
                        setCertifications((prev) =>
                          prev.filter((c) => c.id !== cert.id)
                        )
                      }
                    >
                      <Text style={{ fontSize: 12, color: '#C53030', fontWeight: '700' }}>
                        Remove
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={s.selectInput}
                  onPress={() =>
                    setPickerState({
                      type: 'certName',
                      title: 'Certification name',
                      options: CERT_TYPES,
                      selectedValue: cert.name,
                      certId: cert.id,
                    })
                  }
                >
                  <Text style={[s.selectText, !cert.name && { color: '#8A968F' }]}>
                    {cert.name || 'Select certification'}
                  </Text>
                  <Text style={s.chevron}>⌄</Text>
                </TouchableOpacity>

                <TextInput
                  style={s.input}
                  placeholder="Certificate / licence number"
                  placeholderTextColor="#9BA59E"
                  value={cert.number}
                  onChangeText={(v) =>
                    setCertifications((prev) =>
                      prev.map((c) => (c.id === cert.id ? { ...c, number: v } : c))
                    )
                  }
                />

                <TextInput
                  style={s.input}
                  placeholder="Name of the issuing body"
                  placeholderTextColor="#9BA59E"
                  value={cert.authority}
                  onChangeText={(v) =>
                    setCertifications((prev) =>
                      prev.map((c) => (c.id === cert.id ? { ...c, authority: v } : c))
                    )
                  }
                />

                {cert.documentName ? (
                  <View style={s.certUploadedBar}>
                    <Text style={s.certUploadedName} numberOfLines={1}>
                      ✓ {cert.documentName}
                    </Text>
                    <TouchableOpacity onPress={() => pickCertificateDoc(cert.id)}>
                      <Text style={s.imgActionLink}>Change</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={s.outlineAddBtn}
                    onPress={() => pickCertificateDoc(cert.id)}
                  >
                    <Text style={s.outlineAddText}>📄  Upload certificate (PDF / Image)</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}

            <TouchableOpacity
              style={s.outlineAddBtn}
              onPress={() =>
                setCertifications((prev) => [
                  ...prev,
                  {
                    id: `c_${Date.now()}`,
                    name: '',
                    number: '',
                    authority: '',
                    validFrom: '',
                    validUntil: '',
                    documentUrl: null,
                    documentName: '',
                    documentAsset: null,
                  },
                ])
              }
            >
              <Text style={s.outlineAddText}>+  Add another certification</Text>
            </TouchableOpacity>
          </View>

          {/* Listing Status Lifecycle Card */}
          <View style={s.card}>
            <View style={s.sectionHead}>
              <Text style={s.sectionTitle}>Listing status</Text>
              <Text style={s.sectionTag}>Lifecycle</Text>
            </View>
            <View style={{ gap: 8 }}>
              {['Draft', 'Submitted', 'Under Review', 'Approved', 'Published'].map(
                (stName, i) => {
                  const current = isEditing
                    ? editingProduct?.listingStatus === stName
                    : i === 0;
                  return (
                    <View key={stName} style={s.lifecycleRow}>
                      <View
                        style={[
                          s.lifecycleDot,
                          current && {
                            backgroundColor: '#24583B',
                            borderColor: '#BEE3C8',
                            borderWidth: 2,
                          },
                        ]}
                      />
                      <Text
                        style={[
                          s.lifecycleText,
                          current && { fontWeight: '800', color: '#1F2922' },
                        ]}
                      >
                        {stName}
                      </Text>
                      {current && (
                        <View style={s.currentChip}>
                          <Text style={s.currentChipText}>Current</Text>
                        </View>
                      )}
                    </View>
                  );
                }
              )}
            </View>
            <View style={s.visibilityNote}>
              <Text style={s.visibilityNoteText}>
                Your listing is visible to Buyers only while your account and subscription are in good standing.
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* ================================================================ */}
      {/* STEP 4: REVIEW & SUBMIT (MATCHING WEBSITE SUMMARY BOXES)         */}
      {/* ================================================================ */}
      {currentStep === 4 && (
        <View style={s.card}>
          <View style={s.sectionHead}>
            <View style={{ flex: 1 }}>
              <Text style={s.sectionTitle}>Review your product listing</Text>
              <Text style={s.helper}>
                Verify all details below before submitting for Admin review.
              </Text>
            </View>
            <View style={s.limeBadgePill}>
              <Text style={s.limeBadgeText}>✓ Ready</Text>
            </View>
          </View>

          {/* Summary Box 1: Product Information */}
          <View style={s.reviewBox}>
            <View style={s.rowBetween}>
              <Text style={s.reviewBoxTitle}>Product information</Text>
              <TouchableOpacity onPress={() => goToStep(1)}>
                <Text style={s.reviewEditLink}>Edit</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.reviewLine}>
              <Text style={s.reviewKey}>Category: </Text>
              {productCategory || '—'}
            </Text>
            <Text style={s.reviewLine}>
              <Text style={s.reviewKey}>Subcategory: </Text>
              {productSubcategory || '—'}
            </Text>
            <Text style={s.reviewLine}>
              <Text style={s.reviewKey}>Product name: </Text>
              {productName || '—'}
            </Text>
            <Text style={s.reviewLine}>
              <Text style={s.reviewKey}>Description: </Text>
              {productDescription || '—'}
            </Text>
          </View>

          {/* Summary Box 2: Images */}
          <View style={s.reviewBox}>
            <View style={s.rowBetween}>
              <Text style={s.reviewBoxTitle}>Product images ({images.length})</Text>
              <TouchableOpacity onPress={() => goToStep(1)}>
                <Text style={s.reviewEditLink}>Edit</Text>
              </TouchableOpacity>
            </View>
            {images.length > 0 ? (
              <View style={s.reviewThumbsRow}>
                {images.map((img) => (
                  <View
                    key={img.id}
                    style={[
                      s.reviewThumbWrap,
                      img.isPrimary && s.reviewThumbPrimary,
                    ]}
                  >
                    <Image
                      source={{ uri: img.url || img.uri }}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                    {img.isPrimary && (
                      <View style={s.reviewPrimaryTag}>
                        <Text style={s.reviewPrimaryText}>Primary</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            ) : (
              <Text style={s.helper}>No images uploaded.</Text>
            )}
          </View>

          {/* Summary Box 3: Listing & Category Details */}
          <View style={s.reviewBox}>
            <View style={s.rowBetween}>
              <Text style={s.reviewBoxTitle}>
                Listing &amp; {productCategory || 'category'} details
              </Text>
              <TouchableOpacity onPress={() => goToStep(2)}>
                <Text style={s.reviewEditLink}>Edit</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.reviewLine}>
              <Text style={s.reviewKey}>Product type: </Text>
              {productType || '—'}
            </Text>
            <Text style={s.reviewLine}>
              <Text style={s.reviewKey}>Price: </Text>
              {priceAmount ? `₹${priceAmount} / ${moqUnit}` : '—'}
            </Text>
            <Text style={s.reviewLine}>
              <Text style={s.reviewKey}>MOQ: </Text>
              {moqQty ? `${moqQty} ${moqUnit}` : '—'}
            </Text>
            <Text style={s.reviewLine}>
              <Text style={s.reviewKey}>Availability: </Text>
              {availability || '—'}
            </Text>
            <Text style={s.reviewLine}>
              <Text style={s.reviewKey}>Place of origin: </Text>
              {placeOfOrigin || '—'}
            </Text>
            {!!productionLocation && (
              <Text style={s.reviewLine}>
                <Text style={s.reviewKey}>Production location: </Text>
                {productionLocation}
              </Text>
            )}
            {!!variety && (
              <Text style={s.reviewLine}>
                <Text style={s.reviewKey}>Variety: </Text>
                {variety}
              </Text>
            )}
            {qualityGrade && qualityGrade !== 'Select grade' && (
              <Text style={s.reviewLine}>
                <Text style={s.reviewKey}>Quality grade: </Text>
                {qualityGrade}
              </Text>
            )}
            {!!packagingDetails && (
              <Text style={s.reviewLine}>
                <Text style={s.reviewKey}>Packaging: </Text>
                {packagingDetails}
              </Text>
            )}
            {dynamicFormSchema.map((f) => {
              const v = dynamicValues[f.key];
              if (!v) return null;
              return (
                <Text key={f.key} style={s.reviewLine}>
                  <Text style={s.reviewKey}>{f.label}: </Text>
                  {String(v)}
                </Text>
              );
            })}
          </View>

          {/* Summary Box 4: Certifications */}
          <View style={s.reviewBox}>
            <View style={s.rowBetween}>
              <Text style={s.reviewBoxTitle}>
                Certifications ({filledCertifications.length})
              </Text>
              <TouchableOpacity onPress={() => goToStep(3)}>
                <Text style={s.reviewEditLink}>Edit</Text>
              </TouchableOpacity>
            </View>
            {filledCertifications.length > 0 ? (
              filledCertifications.map((c) => (
                <View key={c.id} style={s.reviewCertItem}>
                  <Text style={s.reviewCertName}>
                    📄 {c.name || 'Certificate'}
                    {c.number ? ` · #${c.number}` : ''}
                  </Text>
                  {!!c.documentName && (
                    <Text style={s.reviewCertDoc}>{c.documentName}</Text>
                  )}
                </View>
              ))
            ) : (
              <Text style={s.helper}>No certifications added (optional).</Text>
            )}
          </View>
        </View>
      )}

      {/* ================================================================ */}
      {/* BOTTOM STEPPER NAVIGATION BAR                                    */}
      {/* ================================================================ */}
      {!!statusMessage && (
        <View
          style={[
            s.noticeBox,
            isErrorMsg && { backgroundColor: '#FDECEC', borderColor: '#FAC7C7' },
          ]}
        >
          <Text style={[s.noticeText, isErrorMsg && { color: '#C53030' }]}>
            {statusMessage}
          </Text>
        </View>
      )}
      <View style={s.wizardFooterCard}>
        <View style={s.wizardFooterTopRow}>
          <TouchableOpacity
            style={s.secondaryBtn}
            disabled={submitting}
            onPress={currentStep === 1 ? onCancel : handleBack}
          >
            <Text style={s.secondaryBtnText}>
              {currentStep === 1 ? 'Cancel' : '← Back'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.secondaryBtn}
            disabled={submitting}
            onPress={() => handleSubmit('draft')}
          >
            <Text style={s.secondaryBtnText}>Save as draft</Text>
          </TouchableOpacity>
        </View>

        {currentStep < 4 ? (
          <TouchableOpacity
            style={s.primaryBtn}
            onPress={handleNext}
            activeOpacity={0.85}
          >
            <Text style={s.primaryBtnText} numberOfLines={1}>
              Next: {nextStepLabel} →
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={s.submitLimeBtn}
            disabled={submitting}
            onPress={() => handleSubmit('review')}
            activeOpacity={0.85}
          >
            <Text style={s.submitLimeText}>
              {submitting
                ? 'Submitting...'
                : isEditing
                  ? 'Save & submit changes'
                  : 'Submit for review'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <OptionPickerModal
        visible={!!pickerState}
        title={pickerState?.title || 'Select option'}
        options={
          pickerState?.type === 'category'
            ? categoryOptions
            : pickerState?.type === 'subcategory'
              ? subcategoryOptions
              : pickerState?.options || []
        }
        selectedValue={pickerState?.selectedValue}
        emptyMessage={
          pickerState?.type === 'category' || pickerState?.type === 'subcategory'
            ? 'No Admin categories available yet'
            : 'No options available'
        }
        loading={pickerState?.type === 'category' && categoriesLoading}
        error={pickerState?.type === 'category' ? categoriesError : ''}
        onRetry={
          pickerState?.type === 'category' || pickerState?.type === 'subcategory'
            ? onRetryCategories
            : undefined
        }
        onSelect={(item) => {
          if (!pickerState) return;
          if (pickerState.type === 'category') {
            if (item.locked) {
              setPickerState(null);
              setPendingUnlockCategory(item.value);
              return;
            }
            setProductCategory(item.value);
            setProductSubcategory('');
            setStatusMessage('');
          } else if (pickerState.type === 'subcategory') {
            setProductSubcategory(item.value);
          } else if (pickerState.type === 'grade') {
            setQualityGrade(item.value);
          } else if (pickerState.type === 'moqUnit') {
            setMoqUnit(item.value);
          } else if (pickerState.type === 'moqVaries') {
            setMoqVariesBy(item.value);
          } else if (pickerState.type === 'availability') {
            setAvailability(item.value);
          } else if (pickerState.type === 'dynamic' && pickerState.dynamicKey) {
            setDynamicValues((prev) => ({
              ...prev,
              [pickerState.dynamicKey]: item.value,
            }));
          } else if (pickerState.type === 'certName') {
            setCertifications((prev) =>
              prev.map((c) =>
                c.id === pickerState.certId ? { ...c, name: item.value } : c
              )
            );
          }
          setPickerState(null);
        }}
        onClose={() => setPickerState(null)}
      />

      {/* Unlock Additional Classification Modal */}
      <Modal
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        visible={!!pendingUnlockCategory}
        animationType="fade"
        onRequestClose={() => setPendingUnlockCategory(null)}
      >
        <View style={s.modalShade}>
          <View style={s.unlockCard}>
            <View style={s.rupeeCircle}>
              <Text style={s.rupeeGlyph}>₹</Text>
            </View>
            <Text style={s.unlockTitle}>Unlock Classification</Text>
            <Text style={s.unlockDesc}>
              You have already unlocked {unlockedCategories.join(', ') || 'your active category'}. To add products under "{pendingUnlockCategory}", continue to Subscription &amp; Payments to upload the required documents before paying ₹{Number(planPrice) || 365}.
            </Text>
            <View style={s.unlockBox}>
              <Text style={s.unlockBoxSub}>
                Already Active: {unlockedCategories.join(', ') || 'None'}
              </Text>
              <Text style={s.unlockBoxTitle}>
                {pendingUnlockCategory} • ₹{Number(planPrice) || 365}
              </Text>
              <Text style={[s.unlockBoxSub, { marginTop: 4 }]}>
                Subscription &amp; Payments → Upload Docs → Pay ₹{Number(planPrice) || 365}
              </Text>
            </View>
            <TouchableOpacity
              style={s.unlockBtn}
              onPress={() => {
                const target = pendingUnlockCategory;
                setPendingUnlockCategory(null);
                onUnlockClassification?.(target);
              }}
            >
              <Text style={s.unlockBtnText}>Go to Subscription &amp; Upload Docs →</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={s.unlockCancelBtn}
              onPress={() => setPendingUnlockCategory(null)}
            >
              <Text style={s.unlockCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { gap: 14 },
  wizardHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7CE',
    borderRadius: 18,
    padding: 14,
    gap: 12,
  },
  wizardTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleGroup: {
    gap: 2,
    flexShrink: 1,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0B3C26',
  },
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  breadcrumbLink: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#586B5E',
  },
  breadcrumbSep: { fontSize: 10.5, color: '#9BA59E' },
  breadcrumbCurrent: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#11472C',
  },
  wizardRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepCounterText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#586B5E',
  },
  stepCounterStrong: {
    fontWeight: '900',
    color: '#0B3C26',
  },
  draftPillBtn: {
    backgroundColor: '#F4FAF0',
    borderWidth: 1,
    borderColor: '#C8E3B8',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  draftPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#11472C',
  },
  stepperGrid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 4,
    paddingTop: 4,
  },
  stepItemBtn: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: '#11472C',
    borderWidth: 3,
    borderColor: '#D4F54A',
  },
  stepCircleDone: {
    backgroundColor: '#68B82B',
  },
  stepCirclePending: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#C8D8BE',
  },
  stepCircleText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#586B5E',
  },
  stepCircleTextWhite: {
    color: '#FFFFFF',
  },
  stepLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6B7D71',
    textAlign: 'center',
    lineHeight: 13,
  },
  stepLabelActive: {
    fontWeight: '800',
    color: '#0B3C26',
  },
  stepLabelDone: {
    fontWeight: '700',
    color: '#1B5E3A',
  },

  stepCardHead: {
    borderBottomWidth: 1,
    borderBottomColor: '#E7EEDB',
    paddingBottom: 12,
    gap: 6,
  },
  stepCardTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0B3C26',
  },
  stepCardSub: {
    fontSize: 12,
    color: '#54754B',
    lineHeight: 17,
  },
  requiredBadgePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FDECEC',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 2,
  },
  requiredBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#C53030',
  },

  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#ECF9C4',
    borderWidth: 1,
    borderColor: '#C5E37A',
  },
  noticeText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#0B3C26' },

  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7CE',
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E7EEDB',
  },
  sectionTitle: { fontSize: 14.5, fontWeight: '800', color: '#0B3C26' },
  sectionTag: { fontSize: 11.5, color: '#54754B', fontWeight: '700' },
  commonPill: {
    backgroundColor: '#F5F7EC',
    borderWidth: 1,
    borderColor: '#DDE7CE',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  commonPillText: { fontSize: 10.5, fontWeight: '700', color: '#4E6D45' },
  limeBadgePill: {
    backgroundColor: '#ECF9C4',
    borderWidth: 1,
    borderColor: '#C5E37A',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  limeBadgeText: { fontSize: 10.5, fontWeight: '800', color: '#0B3C26' },

  fieldBlock: { gap: 5 },
  row2Col: { flexDirection: 'row', gap: 10 },
  label: { fontSize: 12.5, fontWeight: '700', color: '#3C5840' },
  reqStar: { color: '#C53030', fontWeight: '800' },
  appTag: { fontSize: 11, color: '#2D8A3E', fontWeight: '600' },
  input: {
    backgroundColor: '#F8FAF3',
    borderWidth: 1,
    borderColor: '#D2DFC0',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 42,
    fontSize: 13,
    color: '#0B3C26',
  },
  rupeeInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAF3',
    borderWidth: 1,
    borderColor: '#D2DFC0',
    borderRadius: 12,
    paddingLeft: 12,
  },
  rupeePrefix: { fontSize: 14, fontWeight: '800', color: '#174B35' },
  textarea: { minHeight: 86, textAlignVertical: 'top', paddingTop: 10 },
  textareaSm: { minHeight: 64, textAlignVertical: 'top', paddingTop: 10 },
  selectInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAF3',
    borderWidth: 1,
    borderColor: '#D2DFC0',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  selectText: { fontSize: 13, color: '#0B3C26', flex: 1 },
  chevron: { fontSize: 15, color: '#64748B', fontWeight: '700' },
  helper: { fontSize: 11, color: '#54754B', lineHeight: 16 },
  readonlyBox: {
    backgroundColor: '#F5F7EC',
    borderWidth: 1,
    borderColor: '#DDE7CE',
    borderRadius: 12,
    padding: 11,
  },
  readonlyText: { fontSize: 12, color: '#4E6D45' },

  dropZone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#C8D8BE',
    backgroundColor: '#F8FAF3',
    borderRadius: 14,
    paddingVertical: 20,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  dropTitle: { fontSize: 13, fontWeight: '800', color: '#174B35' },
  dropSub: { fontSize: 11, color: '#54754B', textAlign: 'center' },
  imgGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  imgCard: {
    width: '48%',
    borderWidth: 1,
    borderColor: '#DDE7CE',
    backgroundColor: '#FAFCF7',
    borderRadius: 12,
    padding: 8,
    gap: 6,
  },
  imgCardPrimary: { borderColor: '#2D8A3E', backgroundColor: '#F2FAE8' },
  imgThumb: { height: 90, borderRadius: 8, overflow: 'hidden', backgroundColor: '#EAEFEA' },
  primaryBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#174B35',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  primaryBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  imgName: { fontSize: 11.5, fontWeight: '600', color: '#0B3C26' },
  imgActions: { flexDirection: 'row', justifyContent: 'space-between' },
  imgActionLink: { fontSize: 11.5, fontWeight: '700', color: '#174B35' },

  kvRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  removeXBtn: { paddingHorizontal: 8, paddingVertical: 8 },
  removeXText: { fontSize: 15, color: '#7A877E', fontWeight: '700' },
  outlineAddBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#C8D8BE',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  outlineAddText: { fontSize: 12, fontWeight: '700', color: '#174B35' },
  dividerLine: { height: 1, backgroundColor: '#E7EEDB' },
  attrChip: {
    backgroundColor: '#F1F5EC',
    borderColor: '#D2DFC0',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  attrChipText: { fontSize: 11, fontWeight: '700', color: '#174B35' },

  certBox: {
    borderWidth: 1,
    borderColor: '#DDE7CE',
    backgroundColor: '#FAFCF7',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  certIndexLabel: { fontSize: 12, fontWeight: '800', color: '#0B3C26' },
  certUploadedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#EAF5EC',
    borderWidth: 1,
    borderColor: '#BEE3C8',
    borderRadius: 10,
    padding: 10,
  },
  certUploadedName: { flex: 1, fontSize: 12, fontWeight: '700', color: '#1D7446' },

  lifecycleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lifecycleDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C2CCC4',
  },
  lifecycleText: { fontSize: 12.5, color: '#7A877E', flex: 1 },
  currentChip: {
    backgroundColor: '#EAF5EC',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  currentChipText: { fontSize: 10.5, fontWeight: '700', color: '#24583B' },
  visibilityNote: {
    backgroundColor: '#FAF2E6',
    borderWidth: 1,
    borderColor: '#F4DCBE',
    borderRadius: 12,
    padding: 12,
  },
  visibilityNoteText: { fontSize: 12, color: '#4D3A20', lineHeight: 18 },

  reviewBox: {
    backgroundColor: '#F5F7EC',
    borderWidth: 1,
    borderColor: '#DDE7CE',
    borderRadius: 14,
    padding: 12,
    gap: 5,
  },
  reviewBoxTitle: {
    flex: 1,
    flexShrink: 1,
    paddingRight: 10,
    fontSize: 13,
    fontWeight: '800',
    color: '#0B3C26',
    marginBottom: 2,
  },
  reviewEditLink: { flexShrink: 0, fontSize: 12, fontWeight: '800', color: '#2D8A3E' },
  reviewKey: { color: '#54754B', fontWeight: '600' },
  reviewLine: { fontSize: 12.5, color: '#0B3C26', lineHeight: 18 },
  reviewThumbsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  reviewThumbWrap: {
    width: 68,
    height: 58,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#DDE7CE',
  },
  reviewThumbPrimary: { borderColor: '#2D8A3E', borderWidth: 2 },
  reviewPrimaryTag: {
    position: 'absolute',
    bottom: 2,
    left: 2,
    right: 2,
    backgroundColor: 'rgba(11, 60, 38, 0.85)',
    borderRadius: 4,
    paddingVertical: 1,
  },
  reviewPrimaryText: {
    color: '#C5F340',
    fontSize: 9,
    fontWeight: '800',
    textAlign: 'center',
  },
  reviewCertItem: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7CE',
    borderRadius: 10,
    padding: 10,
    marginTop: 4,
    gap: 2,
  },
  reviewCertName: { fontSize: 12, fontWeight: '700', color: '#0B3C26' },
  reviewCertDoc: { fontSize: 11, fontWeight: '600', color: '#2D8A3E' },

  wizardFooterCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7CE',
    borderRadius: 18,
    padding: 12,
    gap: 10,
    marginBottom: 8,
  },
  wizardFooterTopRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7CE',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: '#0B3C26', fontSize: 12.5, fontWeight: '700' },
  primaryBtn: {
    backgroundColor: '#174B35',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  submitLimeBtn: {
    backgroundColor: '#C5F340',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitLimeText: { color: '#0B3C26', fontSize: 13.5, fontWeight: '900' },

  modalShade: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 22,
  },
  unlockCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  rupeeCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EAF5EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rupeeGlyph: { fontSize: 24, fontWeight: '900', color: SELLER_GREEN },
  unlockTitle: { fontSize: 18, fontWeight: '900', color: '#111827', textAlign: 'center' },
  unlockDesc: { fontSize: 13, color: '#4B5563', textAlign: 'center', lineHeight: 19 },
  unlockBox: {
    width: '100%',
    backgroundColor: '#EDF7EE',
    borderWidth: 1,
    borderColor: '#D3E8D6',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 4,
  },
  unlockBoxSub: { fontSize: 11.5, fontWeight: '600', color: SELLER_GREEN, textAlign: 'center' },
  unlockBoxTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  unlockBtn: {
    width: '100%',
    backgroundColor: SELLER_GREEN,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  unlockBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  unlockCancelBtn: { paddingVertical: 8 },
  unlockCancelText: { fontSize: 13, fontWeight: '700', color: '#6B7280' },
  phoneVerifyBanner: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
    borderRadius: 16,
    padding: 13,
    gap: 10,
  },
  phoneVerifyTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  phoneVerifyIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#11472C',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  phoneVerifyTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  phoneVerifyTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0B3C26',
    flexShrink: 1,
  },
  mandatoryPill: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  mandatoryPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
  },
  phoneVerifySub: {
    fontSize: 11,
    color: '#4B5E52',
    lineHeight: 16,
    fontWeight: '500',
  },
  verifyProfileBtn: {
    alignSelf: 'flex-end',
    backgroundColor: '#11472C',
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  verifyProfileBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  imgCountPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF7E6',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginTop: 6,
    marginBottom: 10,
  },
  imgCountPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#174B35',
  },
  imgGuideBox: {
    backgroundColor: '#FAFDFA',
    borderWidth: 1,
    borderColor: '#DCEBD4',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
  },
  imgGuideTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 10,
    lineHeight: 17,
  },
  imgGuideGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  imgGuideCard: {
    width: '48.6%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EFE0',
    borderRadius: 12,
    padding: 9,
  },
  imgGuideCardTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 7,
  },
  imgGuidePreviewBox: {
    height: 62,
    borderRadius: 8,
    backgroundColor: '#F6FBF2',
    overflow: 'hidden',
    marginBottom: 7,
    position: 'relative',
  },
  imgGuideThumb: {
    width: '100%',
    height: '100%',
  },
  imgGuideBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  imgGuideBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  imgGuideAnglesRow: {
    flexDirection: 'row',
    gap: 4,
    height: 62,
    marginBottom: 7,
  },
  imgGuideAngleThumb: {
    flex: 1,
    height: '100%',
    borderRadius: 6,
    backgroundColor: '#F6FBF2',
  },
  imgGuideFormatBox: {
    height: 62,
    borderRadius: 8,
    backgroundColor: '#FAFDFA',
    borderWidth: 1,
    borderColor: '#EEF5EA',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginBottom: 7,
    paddingHorizontal: 4,
  },
  imgGuideFormatRow: {
    flexDirection: 'row',
    gap: 4,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  fmtPillOk: {
    backgroundColor: '#E9F5E1',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  fmtPillOkText: {
    color: '#15803D',
    fontSize: 9.5,
    fontWeight: '800',
  },
  fmtPillBad: {
    backgroundColor: '#FEE2E2',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  fmtPillBadText: {
    color: '#B91C1C',
    fontSize: 9.5,
    fontWeight: '800',
    textDecorationLine: 'line-through',
  },
  imgGuideOk: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#15803D',
    marginBottom: 2,
  },
  imgGuideBad: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#B91C1C',
  },
  imgGuideMuted: {
    fontSize: 10.5,
    fontWeight: '500',
    color: '#5A6B5E',
  },
  dropZoneNew: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#CBE0BF',
    backgroundColor: '#FAFDFA',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 12,
  },
  dropTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
  },
  dropIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EEF7E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropIconArrow: {
    fontSize: 13,
    fontWeight: '800',
    color: '#174B35',
  },
  dropTitleNew: {
    fontSize: 13,
    fontWeight: '700',
    color: '#113322',
    marginBottom: 2,
  },
  dropBrowseLink: {
    color: '#16A34A',
    textDecorationLine: 'underline',
  },
  dropSubNew: {
    fontSize: 11.5,
    color: '#5A6B5E',
    lineHeight: 16,
  },
  dropAddPillBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  dropAddPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#113322',
  },
});
