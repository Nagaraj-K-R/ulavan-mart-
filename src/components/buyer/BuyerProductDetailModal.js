import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {
  fetchLiveMembershipPlans,
  fetchMarketplaceProductById,
  fetchProductReviews,
  resolveMediaUrl,
  submitProductReview,
  unlockBuyerSellerAccess,
  uploadReviewImage,
} from '../../services/sellerPortalApi';
import BuyerFooter from './BuyerFooter';
import {
  BUYER_THEME,
  formatDateShort,
  getCategoryFallbackImage,
  getProductAvailability,
  getProductCategory,
  getProductGrade,
  getProductImages,
  getProductMoq,
  getProductOrigin,
  getProductSellerId,
  getProductSellerName,
  getProductSellerType,
  getProductTitle,
  getProductUnit,
  isProductOrganic,
} from './buyerHelpers';

const STAR_LABELS = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

function ShareOutlineIcon({ color = '#174B35' }) {
  return (
    <View style={{ width: 15, height: 15, alignItems: 'center', justifyContent: 'flex-end' }}>
      <View
        style={{
          width: 12,
          height: 8,
          borderLeftWidth: 1.6,
          borderRightWidth: 1.6,
          borderBottomWidth: 1.6,
          borderColor: color,
          borderBottomLeftRadius: 2.5,
          borderBottomRightRadius: 2.5,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 1,
          width: 1.6,
          height: 9,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 1,
          width: 6,
          height: 6,
          borderTopWidth: 1.6,
          borderLeftWidth: 1.6,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

function BookmarkOutlineIcon({ color = '#174B35', filled = false }) {
  return (
    <View style={{ width: 12, height: 15, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 11,
          height: 14,
          borderWidth: 1.6,
          borderColor: color,
          borderTopLeftRadius: 2.5,
          borderTopRightRadius: 2.5,
          backgroundColor: filled ? color : 'transparent',
        }}
      />
      {!filled && (
        <View
          style={{
            position: 'absolute',
            bottom: -1,
            width: 7,
            height: 7,
            backgroundColor: '#FFFFFF',
            borderTopWidth: 1.6,
            borderLeftWidth: 1.6,
            borderColor: color,
            transform: [{ rotate: '45deg' }],
          }}
        />
      )}
    </View>
  );
}

function ChatBubbleOutlineIcon({ color = '#FFFFFF' }) {
  return (
    <View style={{ width: 15, height: 14, justifyContent: 'center', alignItems: 'center' }}>
      <View
        style={{
          width: 14,
          height: 11,
          borderWidth: 1.6,
          borderColor: color,
          borderRadius: 3,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
        }}
      >
        <View style={{ width: 7, height: 1.3, backgroundColor: color }} />
        <View style={{ width: 5, height: 1.3, backgroundColor: color, alignSelf: 'flex-start', marginLeft: 2 }} />
      </View>
    </View>
  );
}

function PhoneOutlineIcon({ color = '#174B35' }) {
  return (
    <View
      style={{
        width: 14,
        height: 14,
        borderLeftWidth: 2,
        borderBottomWidth: 2,
        borderColor: color,
        borderBottomLeftRadius: 6,
        transform: [{ rotate: '-10deg' }],
      }}
    />
  );
}

function UserOutlineIcon({ color = '#174B35' }) {
  return (
    <View style={{ width: 16, height: 16, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 7,
          height: 7,
          borderRadius: 3.5,
          borderWidth: 1.7,
          borderColor: color,
          marginBottom: 1.5,
        }}
      />
      <View
        style={{
          width: 13,
          height: 6,
          borderTopLeftRadius: 6.5,
          borderTopRightRadius: 6.5,
          borderWidth: 1.7,
          borderBottomWidth: 0,
          borderColor: color,
        }}
      />
    </View>
  );
}

function MailOutlineIcon({ color = '#174B35' }) {
  return (
    <View
      style={{
        width: 16,
        height: 12,
        borderWidth: 1.7,
        borderColor: color,
        borderRadius: 2.5,
        overflow: 'hidden',
        alignItems: 'center',
      }}
    >
      <View
        style={{
          width: 12,
          height: 12,
          borderRightWidth: 1.6,
          borderBottomWidth: 1.6,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
          marginTop: -7,
        }}
      />
    </View>
  );
}

function PinOutlineIcon({ color = '#174B35' }) {
  return (
    <View style={{ width: 16, height: 17, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 11.5,
          height: 11.5,
          borderRadius: 6,
          borderBottomRightRadius: 1,
          transform: [{ rotate: '45deg' }],
          borderWidth: 1.7,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: -2,
        }}
      >
        <View
          style={{
            width: 3.5,
            height: 3.5,
            borderRadius: 2,
            borderWidth: 1.4,
            borderColor: color,
          }}
        />
      </View>
    </View>
  );
}

function getMoqTierInfo(moqKg, buyerCategories = [], unit = 'kg') {
  const n = Number(moqKg) || 0;
  const activeWithLimits = (Array.isArray(buyerCategories) ? buyerCategories : [])
    .filter((c) => c && c.status !== 'Inactive' && Number(c.maxKg) > 0)
    .sort((a, b) => Number(a.maxKg) - Number(b.maxKg));
  if (activeWithLimits.length > 0) {
    const matched = activeWithLimits.find((c) => Number(c.maxKg) >= n);
    if (matched) {
      return {
        label: String(matched.name || matched.code || 'Higher Tier'),
        limitText: `up to ${Number(matched.maxKg)} ${unit}`,
      };
    }
    const highest = activeWithLimits[activeWithLimits.length - 1];
    return {
      label: String(highest?.name || highest?.code || 'Enterprise Bulk'),
      limitText: `higher / bulk ${unit}`,
    };
  }
  if (n <= 20) return { label: 'Individual', limitText: `up to 20 ${unit}` };
  if (n <= 50) return { label: 'Agri-Exporters & Global Sourcing', limitText: `up to 50 ${unit}` };
  if (n <= 100) return { label: 'Resellers & Retailers', limitText: `up to 100 ${unit}` };
  if (n <= 500) return { label: 'Bulk Wholesale & Traders', limitText: `up to 500 ${unit}` };
  return { label: 'Enterprise Bulk', limitText: `500+ ${unit}` };
}

export default function BuyerProductDetailModal({
  visible,
  product,
  allProducts = [],
  token,
  preOnboardOnly = false,
  buyerType = 'Individual',
  buyerCategories = [],
  effectiveMaxKg = null,
  sellerProductCount = 0,
  isSaved = false,
  hasEnquiry = false,
  hasReviewAccess = false,
  contactedSellerIds = [],
  sellersUsedCount = 0,
  slotsLimit = 10,
  topupPrice = 10,
  topupSlots = 10,
  isExpired = false,
  defaultDeliveryLocation = '',
  onClose,
  onToggleSave,
  onOpenExistingChat,
  onSubmitEnquiry,
  onSellerUnlocked,
  onPressAddSellers,
  onPressRenewPlan,
  onReviewSubmitted,
  onPressStartOnboarding,
  onViewSellerProducts,
  onSelectProduct,
  onSelectCategory,
  onRecordQuantityAccess,
}) {
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedQtyOption, setSelectedQtyOption] = useState(null);
  const [showMoreAbout, setShowMoreAbout] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsData, setReviewsData] = useState({
    averageRating: 0,
    totalCount: 0,
    reviews: [],
  });
  const [reviewSort, setReviewSort] = useState('latest');

  // 3-step review writer
  const [reviewStep, setReviewStep] = useState(1);
  const [reviewStar, setReviewStar] = useState(5);
  const [reviewImages, setReviewImages] = useState([]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Connect & Chat Modal
  const [enqModalOpen, setEnqModalOpen] = useState(false);
  const [enqQty, setEnqQty] = useState('');
  const [enqLocation, setEnqLocation] = useState('');
  const [enqMessage, setEnqMessage] = useState('');
  const [enqTermsAccepted, setEnqTermsAccepted] = useState(true);
  const [sendingEnq, setSendingEnq] = useState(false);
  const [enqError, setEnqError] = useState('');
  const [contactSheetOpen, setContactSheetOpen] = useState(false);
  const [contactInfo, setContactInfo] = useState({ phone: '', email: '', location: '' });
  const [unlockingContact, setUnlockingContact] = useState(false);
  const [qtyGateOpen, setQtyGateOpen] = useState(false);
  const [qtyGateMode, setQtyGateMode] = useState('contact'); // 'contact' | 'chat'
  const [selectedQtyRange, setSelectedQtyRange] = useState('');
  const [qtyGateTermsAccepted, setQtyGateTermsAccepted] = useState(false);
  const [slotLimitOpen, setSlotLimitOpen] = useState(false);
  const [liveTopupPrice, setLiveTopupPrice] = useState(() => Number(topupPrice) > 0 ? Number(topupPrice) : 10);
  const [liveTopupSlots, setLiveTopupSlots] = useState(() => Number(topupSlots) > 0 ? Math.round(Number(topupSlots)) : 10);
  const [loadingTopupPrice, setLoadingTopupPrice] = useState(false);
  const [helpfulVotes, setHelpfulVotes] = useState({});

  useEffect(() => {
    if (Number(topupPrice) > 0) {
      setLiveTopupPrice(Number(topupPrice));
    }
  }, [topupPrice]);

  useEffect(() => {
    if (Number(topupSlots) > 0) {
      setLiveTopupSlots(Math.round(Number(topupSlots)));
    }
  }, [topupSlots]);

  const openSlotLimitPopup = () => {
    setSlotLimitOpen(true);
    setLoadingTopupPrice(true);
    fetchLiveMembershipPlans(token)
      .then((res) => {
        if (res?.success) {
          if (Number(res.buyerTopup10) > 0) {
            setLiveTopupPrice(Number(res.buyerTopup10));
          }
          if (Number(res.buyerTopupSlots) >= 1) {
            setLiveTopupSlots(Math.round(Number(res.buyerTopupSlots)));
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoadingTopupPrice(false));
  };

  const images = useMemo(() => getProductImages(product), [product]);
  const category = getProductCategory(product);
  const fallbackImg = getCategoryFallbackImage(category, 0);

  useEffect(() => {
    if (!visible || !product?.id) return;
    const baseMoq = Math.max(1, Number(getProductMoq(product)) || 1);
    setActiveImgIdx(0);
    setSelectedQtyOption(baseMoq);
    setShowMoreAbout(false);
    setShowAllReviews(false);
    setReviewStep(1);
    setReviewStar(5);
    setReviewImages([]);
    setReviewComment('');
    setEnqQty(String(baseMoq));
    setEnqLocation(defaultDeliveryLocation || '');
    setEnqMessage('');
    setEnqError('');

    let cancelled = false;
    setReviewsLoading(true);
    fetchProductReviews(product.id, token)
      .then((res) => {
        if (!cancelled && res.success) {
          setReviewsData({
            averageRating: res.averageRating,
            totalCount: res.totalCount,
            reviews: res.reviews,
          });
        }
      })
      .finally(() => {
        if (!cancelled) setReviewsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, product?.id, token, defaultDeliveryLocation, product]);

  const sortedReviews = useMemo(() => {
    const list = [...(reviewsData.reviews || [])];
    list.sort((a, b) => {
      if (reviewSort === 'highest') return Number(b.rating || 0) - Number(a.rating || 0);
      if (reviewSort === 'lowest') return Number(a.rating || 0) - Number(b.rating || 0);
      return (
        new Date(b.updatedAt || b.createdAt || 0).getTime() -
        new Date(a.updatedAt || a.createdAt || 0).getTime()
      );
    });
    return list;
  }, [reviewsData.reviews, reviewSort]);

  const ratingCounts = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviewsData.reviews || []) {
      const s = Math.min(5, Math.max(1, Math.round(Number(r.rating || 0))));
      counts[s] = (counts[s] || 0) + 1;
    }
    return counts;
  }, [reviewsData.reviews]);

  if (!product) return null;

  const sellerId = getProductSellerId(product);
  const sellerAlreadyContacted = contactedSellerIds.includes(sellerId);

  const handleOpenConnect = () => {
    if (preOnboardOnly) {
      onClose?.();
      onPressStartOnboarding?.();
      return;
    }
    if (isExpired) {
      onPressRenewPlan?.();
      return;
    }
    if (hasEnquiry) {
      onClose?.();
      onOpenExistingChat?.(product);
      return;
    }
    if (!sellerAlreadyContacted && sellersUsedCount >= slotsLimit) {
      openSlotLimitPopup();
      return;
    }
    const maxKgNum = Number(effectiveMaxKg);
    const moqKg = Number(getProductMoq(product)) || 0;
    const unit = getProductUnit(product);
    if (Number.isFinite(maxKgNum) && maxKgNum > 0 && moqKg > maxKgNum) {
      setQtyGateMode('chat');
      setSelectedQtyRange(`${moqKg} ${unit}`);
      setQtyGateTermsAccepted(false);
      setQtyGateOpen(true);
      return;
    }
    const chosenQty = Math.max(1, moqKg || 1);
    setEnqQty(String(chosenQty));
    setEnqError('');
    setEnqModalOpen(true);
  };

  const openHydratedContactModal = async () => {
    setUnlockingContact(true);
    const unlockRes = await unlockBuyerSellerAccess(
      { sellerId, productId: product.id },
      token
    ).catch(() => null);

    if (unlockRes && !unlockRes.success) {
      setUnlockingContact(false);
      if (unlockRes?.raw?.code === 'BUYER_PLAN_EXPIRED') {
        onPressRenewPlan?.();
        return;
      }
      if (unlockRes?.raw?.code === 'SELLER_SLOTS_EXHAUSTED') {
        openSlotLimitPopup();
        return;
      }
      Alert.alert('Unable to Unlock', unlockRes.error || 'Could not unlock seller contact.');
      return;
    }

    let resolvedPhone = product?.sellerMobile || product?.sellerPhone || '';
    let resolvedEmail = product?.sellerEmail || '';
    let resolvedLoc = getProductOrigin(product);
    if (!resolvedPhone || !resolvedEmail) {
      const detRes = await fetchMarketplaceProductById(product.id, token).catch(() => null);
      const prod = detRes?.product;
      if (prod && typeof prod === 'object') {
        const sObj = prod.seller && typeof prod.seller === 'object' ? prod.seller : {};
        const uObj = sObj.user && typeof sObj.user === 'object' ? sObj.user : {};
        resolvedPhone =
          resolvedPhone ||
          prod.sellerMobile ||
          prod.sellerPhone ||
          sObj.mobile ||
          sObj.phone ||
          uObj.mobile ||
          uObj.phone ||
          '';
        resolvedEmail = resolvedEmail || prod.sellerEmail || sObj.email || uObj.email || '';
        resolvedLoc = prod.sellerDistrict || sObj.district || resolvedLoc;
      }
    }
    setContactInfo({ phone: resolvedPhone, email: resolvedEmail, location: resolvedLoc });
    onSellerUnlocked?.(sellerId, unlockRes);
    setUnlockingContact(false);
    setContactSheetOpen(true);
  };

  const handleOpenContactSeller = () => {
    if (preOnboardOnly) {
      onClose?.();
      onPressStartOnboarding?.();
      return;
    }
    if (isExpired && !sellerAlreadyContacted) {
      onPressRenewPlan?.();
      return;
    }
    if (!sellerAlreadyContacted && sellersUsedCount >= slotsLimit) {
      openSlotLimitPopup();
      return;
    }
    const maxKgNum = Number(effectiveMaxKg);
    const moqKg = Number(getProductMoq(product)) || 0;
    const unit = getProductUnit(product);
    if (Number.isFinite(maxKgNum) && maxKgNum > 0 && moqKg > maxKgNum) {
      setQtyGateMode('contact');
      setSelectedQtyRange(`${moqKg} ${unit}`);
      setQtyGateTermsAccepted(false);
      setQtyGateOpen(true);
      return;
    }
    openHydratedContactModal();
  };

  const handleConfirmQtyRange = async () => {
    if (!qtyGateTermsAccepted) return;
    const maxKgNum = Number(effectiveMaxKg);
    const moqKg = Number(getProductMoq(product)) || 0;
    const unit = getProductUnit(product);
    if (Number.isFinite(maxKgNum) && maxKgNum > 0 && moqKg > maxKgNum) {
      const tierInfo = getMoqTierInfo(moqKg, buyerCategories, unit);
      await onRecordQuantityAccess?.({
        productId: product.id,
        productTitle: getProductTitle(product),
        buyerType,
        fromCategory: buyerType,
        fromMaxKg: maxKgNum,
        fromMaxValue: maxKgNum,
        fromMaxUnit: unit,
        toCategory: tierInfo.label,
        requestedKg: moqKg,
        requestedValue: moqKg,
        requestedUnit: unit,
        unit,
        selectedRange: selectedQtyRange || `${moqKg} ${unit}`,
        quantityDetails: {
          unit,
          fromMax: { value: maxKgNum, unit },
          requested: { value: moqKg, unit },
        },
        source: qtyGateMode === 'chat' ? 'CONNECT_CHAT_POPUP' : 'CONTACT_SELLER_POPUP',
      });
    }
    const mode = qtyGateMode;
    setQtyGateOpen(false);
    if (mode === 'chat') {
      const chosenQty = Math.max(1, moqKg || 1);
      setEnqQty(String(chosenQty));
      setEnqError('');
      setEnqModalOpen(true);
      return;
    }
    openHydratedContactModal();
  };

  const toggleHelpfulVote = (revId) => {
    setHelpfulVotes((prev) => ({ ...prev, [revId]: !prev[revId] }));
  };

  const handleSendEnquiry = async () => {
    if (!enqTermsAccepted) {
      setEnqError('Please accept the Terms & conditions.');
      return;
    }
    const rawQtyStr = String(enqQty || '').trim();
    const parsedQty = parseFloat(rawQtyStr);
    if (!rawQtyStr || Number.isNaN(parsedQty) || parsedQty <= 0) {
      setEnqError('Please enter how many kg you need before starting chat.');
      return;
    }
    const qtyNum = rawQtyStr;
    const unit = getProductUnit(product);
    const msg =
      enqMessage.trim() ||
      'Hi, I am interested in this product. Please share price, packing, and availability.';
    if (msg.length < 5) {
      setEnqError('Please enter at least 5 characters for your message.');
      return;
    }

    setSendingEnq(true);
    setEnqError('');
    const maxKgCheck = Number(effectiveMaxKg);
    if (Number.isFinite(maxKgCheck) && maxKgCheck > 0 && parsedQty > maxKgCheck) {
      const tierInfo = getMoqTierInfo(parsedQty, buyerCategories, unit);
      onRecordQuantityAccess?.({
        productId: product.id,
        productTitle: getProductTitle(product),
        buyerType,
        fromCategory: buyerType,
        fromMaxKg: maxKgCheck,
        fromMaxValue: maxKgCheck,
        fromMaxUnit: unit,
        toCategory: tierInfo.label,
        requestedKg: parsedQty,
        requestedValue: parsedQty,
        requestedUnit: unit,
        unit,
        selectedRange: `${parsedQty} ${unit}`,
        quantityDetails: {
          unit,
          fromMax: { value: maxKgCheck, unit },
          requested: { value: parsedQty, unit },
        },
        source: 'CONNECT_CHAT_MODAL',
      });
    }
    const res = await onSubmitEnquiry?.({
      productId: product.id,
      productTitle: getProductTitle(product),
      productCategory: category,
      sellerId,
      sellerName: getProductSellerName(product),
      requestedQuantity: `${qtyNum} ${unit}`,
      unit,
      deliveryLocation: enqLocation.trim(),
      message: msg,
    });
    setSendingEnq(false);

    if (!res?.success) {
      if (res?.raw?.code === 'BUYER_PLAN_EXPIRED') {
        setEnqModalOpen(false);
        onPressRenewPlan?.();
        return;
      }
      if (res?.raw?.code === 'SELLER_SLOTS_EXHAUSTED') {
        setEnqModalOpen(false);
        openSlotLimitPopup();
        return;
      }
      setEnqError(res?.error || 'Failed to send enquiry.');
      return;
    }

    setEnqModalOpen(false);
    const pendingUpgrade = res?.moqUpgradePending || res?.raw?.moqUpgradePending;
    if (pendingUpgrade) {
      Alert.alert(
        'Enquiry Sent',
        `Check Notifications (🔔) and tap "Done" to unlock products above ${pendingUpgrade.currentMaxKg || 20} kg.`
      );
    }
    onClose?.();
    onOpenExistingChat?.(product);
  };

  const handlePickReviewPhoto = async () => {
    if (reviewImages.length >= 4) return;
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['image/*'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets?.length) return;
      const asset = picked.assets[0];
      setUploadingImg(true);
      const upRes = await uploadReviewImage(asset, token);
      setUploadingImg(false);
      if (upRes.success && upRes.url) {
        setReviewImages((prev) => [...prev, upRes.url].slice(0, 4));
      } else {
        Alert.alert('Upload Failed', upRes.error || 'Could not upload photo.');
      }
    } catch {
      setUploadingImg(false);
      Alert.alert('Error', 'Unable to open photo picker.');
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewComment.trim()) {
      Alert.alert('Review Required', 'Please write a short comment about the product.');
      return;
    }
    setSubmittingReview(true);
    const res = await submitProductReview(
      product.id,
      {
        rating: reviewStar,
        comment: reviewComment.trim(),
        images: reviewImages,
      },
      token
    );
    setSubmittingReview(false);
    if (res.success) {
      setReviewsData({
        averageRating: res.averageRating,
        totalCount: res.totalCount,
        reviews: res.reviews,
      });
      setReviewComment('');
      setReviewImages([]);
      setReviewStep(1);
      onReviewSubmitted?.(product.id, res);
      Alert.alert('Thank you!', 'Your review has been submitted.');
    } else {
      Alert.alert('Review Failed', res.error || 'Could not submit review.');
    }
  };

  const mainImageUri = images[activeImgIdx] || images[0] || '';
  const totalReviews = reviewsData.totalCount || reviewsData.reviews.length || 0;
  const moqNumeric = Math.max(1, Number(getProductMoq(product)) || 1);
  const prodUnit = getProductUnit(product) || 'kg';
  const qtyChoices = [moqNumeric, moqNumeric * 2, moqNumeric * 5];
  const priceText =
    product?.moq?.price ||
    (product?.moq?.priceAmount
      ? `₹${Number(product.moq.priceAmount).toLocaleString('en-IN')} / ${prodUnit}`
      : 'Price on request');
  const certLabel =
    product?.certification ||
    (Array.isArray(product?.certifications) && product.certifications.length > 0
      ? product.certifications
        .map((c) => c?.certificationName || c?.name || '')
        .filter(Boolean)
        .join(', ')
      : '') ||
    'Ask in chat';
  const availStr = getProductAvailability(product) || 'Available';
  const isOutOfStock = String(availStr).toLowerCase().includes('out of stock');
  const prodOrigin = getProductOrigin(product);
  const sellerDisplayName = getProductSellerName(product);
  const sellerRoleLabel = getProductSellerType(product);
  const prodGrade = getProductGrade(product);
  const prodSize = product?.size || product?.packSize || 'Standard';
  const prodTypeStr = product?.productType || product?.type || category;
  const organicFlag = isProductOrganic(product);

  const aboutBullets = [
    product?.description,
    `Quality grade: ${prodGrade}. Form / size: ${prodSize}.`,
    `Origin: ${prodOrigin}.`,
    `Certification: ${certLabel}.`,
    `Minimum order ${moqNumeric} ${prodUnit}. Price, packing and terms are confirmed directly with the seller.`,
    `${organicFlag ? 'Organic product.' : 'Non-organic / natural agricultural produce.'} Supplied by ${sellerDisplayName} (${sellerRoleLabel}).`,
    'Enquiry-only platform: no cart, no checkout and no delivery promise.',
  ].filter(Boolean);

  const extraSpecRows = [
    ...(Array.isArray(product?.specifications) ? product.specifications : []),
    ...(Array.isArray(product?.otherAttributes) ? product.otherAttributes : []),
  ].filter((item) => item && (item.name || item.key) && (item.value || item.val));

  const similarProducts = (Array.isArray(allProducts) ? allProducts : [])
    .filter((q) => q && String(q.id) !== String(product.id))
    .sort((a, b) => {
      const aMatch = getProductCategory(a) === category || getProductSellerId(a) === sellerId ? 1 : 0;
      const bMatch = getProductCategory(b) === category || getProductSellerId(b) === sellerId ? 1 : 0;
      return bMatch - aMatch;
    })
    .slice(0, 3);

  const handleShareProduct = async () => {
    try {
      await Share.share({
        message: `${getProductTitle(product)} (${priceText}) · ${prodOrigin} — Ulavan Santhai`,
      });
    } catch {
      // ignore
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {/* Back Row (img2) */}
          <TouchableOpacity style={styles.backRowBtn} onPress={onClose} activeOpacity={0.75}>
            <View style={styles.backCircleIcon}>
              <Text style={styles.backCircleArrow}>←</Text>
            </View>
            <Text style={styles.backLabelText}>Back</Text>
          </TouchableOpacity>

          {/* CARD 1: Gallery + Stock + Seller Slots + Connect & Contact Seller (img2) */}
          <View style={styles.galleryCard}>
            <View style={styles.mainImageWrap}>
              <Image
                source={mainImageUri ? { uri: mainImageUri } : fallbackImg}
                style={styles.mainImage}
                resizeMode="contain"
              />
              <View style={styles.floatingGalleryActions}>
                <TouchableOpacity
                  style={styles.galleryCircleBtn}
                  onPress={handleShareProduct}
                  accessibilityLabel="Share product"
                >
                  <ShareOutlineIcon color="#174B35" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.galleryCircleBtn, isSaved && styles.galleryCircleBtnSaved]}
                  onPress={() => {
                    if (preOnboardOnly) {
                      onClose?.();
                      onPressStartOnboarding?.();
                      return;
                    }
                    onToggleSave?.(product.id);
                  }}
                  accessibilityLabel="Save product"
                >
                  <BookmarkOutlineIcon color={isSaved ? '#DC2626' : '#174B35'} filled={isSaved} />
                </TouchableOpacity>
              </View>
            </View>

            {images.length > 1 && (
              <View style={styles.thumbRow}>
                {images.map((uri, idx) => (
                  <TouchableOpacity
                    key={`${uri}-${idx}`}
                    style={[styles.thumbWrap, activeImgIdx === idx && styles.thumbActive]}
                    onPress={() => setActiveImgIdx(idx)}
                  >
                    <Image source={{ uri }} style={styles.thumbImg} resizeMode="cover" />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.galleryDivider} />

            <Text style={[styles.inStockLine, isOutOfStock && { color: '#B91C1C' }]}>
              {isOutOfStock ? 'Unavailable' : availStr === 'Available' ? 'In stock' : availStr}
            </Text>

            <View style={styles.slotCardBox}>
              <View style={styles.slotCardTopRow}>
                <Text style={styles.slotCardTitle}>Seller slots</Text>
                <Text style={styles.slotCardCount}>
                  {Math.max(0, slotsLimit - sellersUsedCount)} of {slotsLimit} left · {sellersUsedCount} used
                </Text>
              </View>
              <Text style={styles.slotCardSub}>
                {sellerAlreadyContacted
                  ? "You've already contacted this seller. Follow-ups are free."
                  : 'Sending an enquiry uses 1 slot.'}
              </Text>
            </View>

            <View style={{ gap: 10 }}>
              <TouchableOpacity
                style={[styles.connectBtn, isOutOfStock && { opacity: 0.5 }]}
                disabled={isOutOfStock}
                onPress={handleOpenConnect}
                activeOpacity={0.85}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ChatBubbleOutlineIcon color="#FFFFFF" />
                  <Text style={styles.connectBtnText}>
                    {isOutOfStock
                      ? 'Currently unavailable'
                      : preOnboardOnly
                        ? 'Seller · Connect & Chat'
                        : hasEnquiry
                          ? 'Open Seller Chat'
                          : 'Seller · Connect & Chat'}
                  </Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.contactSellerBtn}
                onPress={handleOpenContactSeller}
                disabled={unlockingContact}
                activeOpacity={0.85}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <PhoneOutlineIcon color="#174B35" />
                  <Text style={styles.contactSellerText}>
                    {unlockingContact ? 'Unlocking Seller Contact...' : 'Contact Seller'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* CARD 2: Title, Rating, Seller, Price, Send Enquiry, Info Tiles, Details & Description (img3 & img4) */}
          <View style={styles.infoCard}>
            <View style={styles.titleAvailRow}>
              <Text style={styles.prodTitle}>{getProductTitle(product)}</Text>
              <View
                style={[
                  styles.availCornerPill,
                  isOutOfStock
                    ? styles.availCornerOut
                    : String(availStr).toLowerCase().includes('limit')
                      ? styles.availCornerLimit
                      : styles.availCornerOk,
                ]}
              >
                <View
                  style={[
                    styles.availCornerDot,
                    {
                      backgroundColor: isOutOfStock
                        ? '#DC2626'
                        : String(availStr).toLowerCase().includes('limit')
                          ? '#D97706'
                          : '#16A34A',
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.availCornerText,
                    {
                      color: isOutOfStock
                        ? '#B91C1C'
                        : String(availStr).toLowerCase().includes('limit')
                          ? '#B45309'
                          : '#15803D',
                    },
                  ]}
                >
                  {availStr}
                </Text>
              </View>
            </View>

            <View style={styles.ratingStarsRow}>
              <Text style={styles.ratingScoreGreen}>
                {Number(reviewsData.averageRating || 0).toFixed(1)}
              </Text>
              <Text style={styles.ratingStarsAmber}>
                {'★'.repeat(Math.max(1, Math.round(Number(reviewsData.averageRating || 5))))}
              </Text>
              <Text style={styles.ratingLinkMuted}>
                {totalReviews} ratings
              </Text>
            </View>

            <View style={styles.sellerLimePill}>
              <Text style={styles.sellerLimePillText} numberOfLines={1}>
                Seller: {sellerDisplayName}
              </Text>
            </View>

            {onViewSellerProducts ? (
              <TouchableOpacity
                onPress={() => {
                  onClose?.();
                  onViewSellerProducts?.(sellerId, sellerDisplayName);
                }}
              >
                <Text style={styles.visitStoreLine}>Visit the {sellerDisplayName} store</Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.visitStoreLine}>Visit the {sellerDisplayName} store</Text>
            )}

            <View style={styles.verifiedTagPill}>
              <Text style={styles.verifiedTagText}>Verified by Admin</Text>
            </View>

            <View style={styles.priceBlock}>
              <Text style={styles.priceBig}>{priceText}</Text>
              <Text style={styles.priceSub}>
                Minimum order {moqNumeric} {prodUnit}
              </Text>
            </View>

            {/* Duplicate 'Send enquiry' button removed — Card 1 above already shows 'Seller · Connect & Chat' & 'Contact Seller' (matches website). */}

            {/* 2-Column Green-Bordered Spec Tiles (img3) */}
            <View style={styles.azoGrid}>
              <View style={styles.azoTile}>
                <Text style={styles.azoLabel}>Price</Text>
                <Text style={styles.azoValue} numberOfLines={1}>{priceText}</Text>
                <Text style={styles.azoNote}>Per {prodUnit}</Text>
              </View>
              <View style={styles.azoTile}>
                <Text style={styles.azoLabel}>MOQ</Text>
                <Text style={styles.azoValue} numberOfLines={1}>
                  {moqNumeric} {prodUnit}
                </Text>
                <Text style={styles.azoNote}>Minimum order</Text>
              </View>
              <View style={styles.azoTile}>
                <Text style={styles.azoLabel}>Origin</Text>
                <Text style={styles.azoValue} numberOfLines={2}>{prodOrigin}</Text>
              </View>
              <View style={styles.azoTile}>
                <Text style={styles.azoLabel}>Availability</Text>
                <Text style={styles.azoValue} numberOfLines={1}>{availStr}</Text>
              </View>
              <View style={styles.azoTile}>
                <Text style={styles.azoLabel}>Certification</Text>
                <Text style={styles.azoValue} numberOfLines={1}>{certLabel}</Text>
              </View>
            </View>

            {/* Product Details Table (img3 & img4) */}
            <Text style={[styles.sectionSubTitle, { marginTop: 18 }]}>Product Details</Text>
            <View style={styles.kvTable}>
              {[
                ['Category', category],
                ['Product type', prodTypeStr],
                ['Place of origin', prodOrigin],
                ['Minimum order', `${moqNumeric} ${prodUnit}`],
                ['Availability', availStr],
                ['Certification', certLabel],
                ...extraSpecRows.map((item) => [
                  item.name || item.key,
                  item.value || item.val,
                ]),
              ].map(([k, v], i) => (
                <View key={`${k}-${i}`} style={styles.kvRow}>
                  <Text style={styles.kvKey}>{k}</Text>
                  <Text style={styles.kvVal}>{v || '—'}</Text>
                </View>
              ))}
            </View>

            {/* Product Description (img4) */}
            <Text style={[styles.sectionSubTitle, { marginTop: 18 }]}>Product Description</Text>
            <Text style={styles.descriptionPara}>
              {product?.description ||
                `${getProductTitle(product)} sourced directly from ${sellerDisplayName} in ${prodOrigin}. Grade: ${prodGrade}. Minimum order: ${moqNumeric} ${prodUnit}.`}
            </Text>
          </View>

          {/* CARD 3: Seller Ratings & Reviews (img4 & img5) */}
          <View style={styles.reviewsCard}>
            <View style={styles.rvHead}>
              <Text style={styles.rvHeadIcon}>👥</Text>
              <Text style={styles.rvTitle}>
                Seller Ratings &amp; Reviews · {sellerDisplayName}
              </Text>
            </View>
            <View style={styles.rvAccessTag}>
              <Text style={styles.rvAccessTagText}>
                {hasReviewAccess ? '✓ Verified Buyer' : 'Delivery Required to Review'}
              </Text>
            </View>

            {/* Big Green Score Box (img4 & img5) */}
            <View style={styles.rvGreenScoreBox}>
              <Text style={styles.rvBigScore}>
                {Number(reviewsData.averageRating || 0).toFixed(1)} ★
              </Text>
              <Text style={styles.rvScoreSub}>
                {totalReviews} {totalReviews === 1 ? 'rating' : 'ratings'}
              </Text>
              <Text style={styles.rvScoreSub}>
                {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
              </Text>
            </View>

            {/* 5 Distribution Bars with % (img5) */}
            <View style={styles.rvBarsCol}>
              {[
                { star: 5, label: 'Very Good' },
                { star: 4, label: 'Good' },
                { star: 3, label: 'Ok-Ok' },
                { star: 2, label: 'Bad' },
                { star: 1, label: 'Very Bad' },
              ].map((row) => {
                const cnt = ratingCounts[row.star] || 0;
                const pct = totalReviews > 0 ? Math.round((cnt / totalReviews) * 100) : 0;
                return (
                  <View key={row.star} style={styles.barRow}>
                    <Text style={styles.barLabel}>{row.label}</Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${pct}%` }]} />
                    </View>
                    <Text style={styles.barCount}>{pct}%</Text>
                  </View>
                );
              })}
            </View>

            {/* Seller Summary Strip (img5) */}
            <View style={styles.sellerSummaryFooter}>
              <View style={styles.sellerInitialBox}>
                <Text style={styles.sellerInitialText}>
                  {String(sellerDisplayName || 'S').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sellerSummaryName} numberOfLines={1}>
                  {sellerDisplayName}
                </Text>
                <Text style={styles.sellerSummarySub} numberOfLines={1}>
                  Verified Seller · {prodOrigin} · {sellerProductCount || 1} Product
                </Text>
              </View>
              {onViewSellerProducts && (
                <TouchableOpacity
                  style={styles.sellerProductsPillBtn}
                  onPress={() => {
                    onClose?.();
                    onViewSellerProducts?.(sellerId, sellerDisplayName);
                  }}
                >
                  <Text style={styles.sellerProductsPillText}>
                    Products ({sellerProductCount || 1}) →
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* CARD 4: Seller Reviews (img5 & img6) */}
          <View style={styles.reviewsCard}>
            <View style={styles.rvHead}>
              <Text style={styles.rvHeadIcon}>💬</Text>
              <Text style={styles.rvTitle}>Seller Reviews</Text>
            </View>

            {reviewsLoading ? (
              <ActivityIndicator color={BUYER_THEME.primary} style={{ marginVertical: 14 }} />
            ) : sortedReviews.length === 0 ? (
              <Text style={styles.noReviewsText}>No buyer reviews yet.</Text>
            ) : (
              <View>
                {(showAllReviews ? sortedReviews : sortedReviews.slice(0, 2)).map((rev, idx) => {
                  const rName = rev.buyerName || rev.reviewerName || 'Verified Buyer';
                  const rStar = Math.round(Number(rev.rating || 5));
                  return (
                    <View key={rev.id || idx} style={styles.reviewItem}>
                      <View style={styles.reviewItemHead}>
                        <View style={styles.reviewerAvatar}>
                          <Text style={styles.reviewerAvatarText}>
                            {String(rName).charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <Text style={styles.reviewerName} numberOfLines={1}>
                          {rName}
                        </Text>
                        <View style={styles.reviewGreenPill}>
                          <Text style={styles.reviewGreenPillText}>{rStar}★</Text>
                        </View>
                        <Text style={styles.reviewDate}>
                          Posted {formatDateShort(rev.createdAt)}
                        </Text>
                      </View>
                      {!!rev.comment && (
                        <Text style={styles.reviewComment}>{rev.comment}</Text>
                      )}
                      {Array.isArray(rev.images) && rev.images.length > 0 && (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          style={{ marginTop: 6 }}
                        >
                          {rev.images.map((imgUrl, i) => (
                            <Image
                              key={`${imgUrl}-${i}`}
                              source={{ uri: resolveMediaUrl(imgUrl) }}
                              style={styles.reviewAttachImg}
                            />
                          ))}
                        </ScrollView>
                      )}
                      <TouchableOpacity
                        style={[
                          styles.helpfulBtn,
                          helpfulVotes[rev.id || idx] && styles.helpfulBtnActive,
                        ]}
                        onPress={() => toggleHelpfulVote(rev.id || idx)}
                      >
                        <Text
                          style={[
                            styles.helpfulBtnText,
                            helpfulVotes[rev.id || idx] && styles.helpfulBtnTextActive,
                          ]}
                        >
                          👍 Helpful (
                          {Number(rev.helpfulCount || 0) + (helpfulVotes[rev.id || idx] ? 1 : 0)})
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}

                {sortedReviews.length > 0 && (
                  <TouchableOpacity
                    style={styles.viewAllReviewsBtn}
                    onPress={() => setShowAllReviews((v) => !v)}
                  >
                    <Text style={styles.viewAllReviewsText}>
                      {showAllReviews ? 'Show Less' : 'View All Reviews →'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Write Review Box or Locked Verified Buyer Reviews Only Banner (img6) */}
            {hasReviewAccess ? (
              <View style={styles.writeBox}>
                <Text style={styles.writeTitle}>Rate &amp; Review</Text>
                <View style={styles.stepTabs}>
                  {[
                    { n: 1, label: '1. Rating' },
                    { n: 2, label: '2. Photos' },
                    { n: 3, label: '3. Comment' },
                  ].map((st) => (
                    <TouchableOpacity
                      key={st.n}
                      style={[
                        styles.stepTab,
                        reviewStep === st.n && styles.stepTabActive,
                      ]}
                      onPress={() => setReviewStep(st.n)}
                    >
                      <Text
                        style={[
                          styles.stepTabText,
                          reviewStep === st.n && styles.stepTabTextActive,
                        ]}
                      >
                        {st.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {reviewStep === 1 && (
                  <View>
                    <View style={styles.starsRow}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <TouchableOpacity
                          key={n}
                          style={[
                            styles.starPickBtn,
                            n === reviewStar && styles.starPickBtnActive,
                          ]}
                          onPress={() => setReviewStar(n)}
                        >
                          <Text
                            style={[
                              styles.starGlyph,
                              { color: n <= reviewStar ? '#F59E0B' : '#D1D5DB' },
                            ]}
                          >
                            ★
                          </Text>
                          <Text style={styles.starLabel}>{STAR_LABELS[n]}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <TouchableOpacity
                      style={styles.nextStepBtn}
                      onPress={() => setReviewStep(2)}
                    >
                      <Text style={styles.nextStepText}>Next: Add Photos →</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {reviewStep === 2 && (
                  <View>
                    <TouchableOpacity
                      style={styles.uploadPhotoBtn}
                      onPress={handlePickReviewPhoto}
                      disabled={uploadingImg || reviewImages.length >= 4}
                    >
                      <Text style={styles.uploadPhotoText}>
                        {uploadingImg
                          ? 'Uploading photo...'
                          : `📷 Add Photo (${reviewImages.length}/4)`}
                      </Text>
                    </TouchableOpacity>
                    {reviewImages.length > 0 && (
                      <View style={styles.rvPhotoRow}>
                        {reviewImages.map((u, idx) => (
                          <View key={`${u}-${idx}`} style={styles.rvPhotoTile}>
                            <Image
                              source={{ uri: resolveMediaUrl(u) }}
                              style={styles.rvPhotoImg}
                            />
                            <TouchableOpacity
                              style={styles.rvPhotoRemove}
                              onPress={() =>
                                setReviewImages((prev) => prev.filter((_, i) => i !== idx))
                              }
                            >
                              <Text style={styles.rvPhotoRemoveText}>✕</Text>
                            </TouchableOpacity>
                          </View>
                        ))}
                      </View>
                    )}
                    <View style={styles.stepNavRow}>
                      <TouchableOpacity
                        style={styles.prevStepBtn}
                        onPress={() => setReviewStep(1)}
                      >
                        <Text style={styles.prevStepText}>Back</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.nextStepBtn}
                        onPress={() => setReviewStep(3)}
                      >
                        <Text style={styles.nextStepText}>
                          {reviewImages.length > 0 ? 'Next →' : 'Skip →'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {reviewStep === 3 && (
                  <View>
                    <TextInput
                      style={styles.commentInput}
                      multiline
                      numberOfLines={3}
                      placeholder="Write your review about product quality and packaging..."
                      placeholderTextColor={BUYER_THEME.textMuted}
                      value={reviewComment}
                      onChangeText={setReviewComment}
                    />
                    <View style={styles.stepNavRow}>
                      <TouchableOpacity
                        style={styles.prevStepBtn}
                        onPress={() => setReviewStep(2)}
                      >
                        <Text style={styles.prevStepText}>Back</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.nextStepBtn}
                        onPress={handleSubmitReview}
                        disabled={submittingReview}
                      >
                        <Text style={styles.nextStepText}>
                          {submittingReview ? 'Submitting...' : 'Submit Review'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.lockedBanner}>
                <Text style={styles.lockedTitle}>🔒  Verified Buyer Reviews Only</Text>
                <Text style={styles.lockedSub}>
                  {hasEnquiry
                    ? 'Rate & Review opens automatically once the seller marks your product as delivered.'
                    : 'Enquire and receive the product from the seller — the seller will grant review access after delivery.'}
                </Text>
                <TouchableOpacity
                  style={styles.connectSellerOutlineBtn}
                  onPress={handleOpenConnect}
                  activeOpacity={0.85}
                >
                  <Text style={styles.connectSellerOutlineText}>Connect with Seller</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* CARD 5: Similar products (img6 & img7) */}
          {similarProducts.length > 0 && (
            <View style={styles.similarCard}>
              <Text style={styles.sectionSubTitle}>Similar products</Text>
              <View style={styles.simList}>
                {similarProducts.map((simProd, idx) => {
                  const simImgs = getProductImages(simProd);
                  const simFallback = getCategoryFallbackImage(getProductCategory(simProd), idx);
                  return (
                    <TouchableOpacity
                      key={simProd.id || idx}
                      style={styles.simRow}
                      onPress={() => onSelectProduct?.(simProd)}
                      activeOpacity={0.85}
                    >
                      <Image
                        source={simImgs[0] ? { uri: simImgs[0] } : simFallback}
                        style={styles.simImg}
                        resizeMode="cover"
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.simTitle} numberOfLines={1}>
                          {getProductTitle(simProd)}
                        </Text>
                        <Text style={styles.simMeta} numberOfLines={1}>
                          MOQ {getProductMoq(simProd)} {getProductUnit(simProd)} · {getProductSellerName(simProd)}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Connect & Chat Modal */}
        <Modal
          visible={enqModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setEnqModalOpen(false)}
        >
          <View style={styles.enqBackdrop}>
            <View style={styles.enqSheet}>
              <View style={styles.enqHead}>
                <Text style={styles.enqTitle}>Connect & Chat with Seller</Text>
                <TouchableOpacity onPress={() => setEnqModalOpen(false)}>
                  <Text style={styles.closeX}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.enqPreview}>
                  <Text style={styles.enqProdName}>{getProductTitle(product)}</Text>
                  <Text style={styles.enqSellerLine}>
                    Seller: {getProductSellerName(product)} · {getProductOrigin(product)}
                  </Text>
                  <Text style={styles.enqMoqLine}>
                    MOQ {getProductMoq(product)} {getProductUnit(product)} · Price on request
                  </Text>
                </View>

                <Text style={styles.inputLabel}>
                  Quantity ({getProductUnit(product)})
                </Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={enqQty}
                  onChangeText={setEnqQty}
                />

                <Text style={styles.inputLabel}>Delivery Location</Text>
                <TextInput
                  style={styles.input}
                  placeholder="City, state"
                  placeholderTextColor={BUYER_THEME.textMuted}
                  value={enqLocation}
                  onChangeText={setEnqLocation}
                />

                <Text style={styles.inputLabel}>First Message to Seller</Text>
                <TextInput
                  style={[styles.input, { height: 84, textAlignVertical: 'top' }]}
                  multiline
                  placeholder="Hi, I am interested in this product. Please share price, packing, and availability."
                  placeholderTextColor={BUYER_THEME.textMuted}
                  value={enqMessage}
                  onChangeText={setEnqMessage}
                />

                <View style={styles.slotBox}>
                  <Text style={styles.slotText}>
                    {sellerAlreadyContacted
                      ? `You already contacted this seller (${Math.max(0, slotsLimit - sellersUsedCount)} of ${slotsLimit} slots left, no change)`
                      : `Connecting uses 1 of your ${slotsLimit} seller slots (${Math.max(0, slotsLimit - sellersUsedCount)} left).`}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.termsRow}
                  onPress={() => setEnqTermsAccepted((v) => !v)}
                >
                  <Text style={styles.checkbox}>{enqTermsAccepted ? '☑' : '☐'}</Text>
                  <Text style={styles.termsText}>I accept the Terms & conditions</Text>
                </TouchableOpacity>

                {!!enqError && <Text style={styles.errorText}>{enqError}</Text>}

                <View style={styles.enqBtnsRow}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setEnqModalOpen(false)}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.startChatBtn}
                    onPress={handleSendEnquiry}
                    disabled={sendingEnq}
                  >
                    <Text style={styles.startChatText}>
                      {sendingEnq ? 'Sending...' : 'Start Chat with Seller'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Quantity Range Confirmation Modal (img2) */}
        <Modal
          visible={qtyGateOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setQtyGateOpen(false)}
        >
          <View style={styles.enqBackdrop}>
            <View style={styles.enqSheet}>
              <Text style={styles.qtyModalTitle}>Quantity Range Confirmation</Text>

              <View style={styles.qtyProdCard}>
                <Image
                  source={
                    images.length > 0
                      ? { uri: images[0] }
                      : getCategoryFallbackImage(getProductCategory(product), 0)
                  }
                  style={styles.qtyProdThumb}
                  resizeMode="cover"
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.qtyProdName} numberOfLines={1}>
                    {getProductTitle(product)}
                  </Text>
                  <Text style={styles.qtyProdMeta} numberOfLines={1}>
                    Seller: {getProductSellerName(product)}
                  </Text>
                  <Text style={styles.qtyProdMeta}>
                    MOQ {getProductMoq(product)} {getProductUnit(product)}
                  </Text>
                </View>
              </View>

              {(() => {
                const maxKgNum = Number(effectiveMaxKg);
                const hasLimit = Number.isFinite(maxKgNum) && maxKgNum > 0;
                const moqKg = Number(getProductMoq(product)) || 0;
                const unit = getProductUnit(product);
                const tierInfo = getMoqTierInfo(moqKg, buyerCategories, unit);
                const exceedsLimit = hasLimit && moqKg > maxKgNum;
                const nextActionText =
                  qtyGateMode === 'chat'
                    ? 'start chat with the seller.'
                    : 'view seller contact details.';
                return (
                  <View style={styles.qtyInfoBox}>
                    <Text style={styles.qtyInfoText}>
                      You are in <Text style={styles.qtyInfoBold}>{buyerType}</Text>
                      {hasLimit ? (
                        <>
                          {' '}(Admin allowed limit:{' '}
                          <Text style={styles.qtyInfoBold}>{maxKgNum} {unit}</Text>).
                        </>
                      ) : (
                        '.'
                      )}
                    </Text>
                    <Text style={[styles.qtyInfoText, { marginTop: 12 }]}>
                      {exceedsLimit ? (
                        <>
                          You can chat directly for products up to{' '}
                          <Text style={styles.qtyInfoBold}>{maxKgNum} {unit}</Text>. This product
                          requires <Text style={styles.qtyInfoBold}>{moqKg} {unit}</Text>, which
                          belongs to <Text style={styles.qtyInfoBold}>{tierInfo.label}</Text> (
                          {tierInfo.limitText}). Click{' '}
                          <Text style={styles.qtyInfoBold}>Done</Text> if you want to proceed and{' '}
                          {nextActionText}
                        </>
                      ) : (
                        <>
                          This product requires{' '}
                          <Text style={styles.qtyInfoBold}>{moqKg} {unit}</Text>. Click{' '}
                          <Text style={styles.qtyInfoBold}>Done</Text> if you want to proceed and{' '}
                          {nextActionText}
                        </>
                      )}
                    </Text>
                  </View>
                );
              })()}

              <TouchableOpacity
                style={styles.qtyTermsRow}
                onPress={() => setQtyGateTermsAccepted((v) => !v)}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.qtyCheckboxBox,
                    qtyGateTermsAccepted && styles.qtyCheckboxBoxChecked,
                  ]}
                >
                  {qtyGateTermsAccepted && <Text style={styles.qtyCheckTick}>✓</Text>}
                </View>
                <Text style={styles.qtyTermsText}>
                  I accept the Terms &amp; conditions and confirm to proceed
                </Text>
              </TouchableOpacity>

              <View style={styles.qtyBtnsRow}>
                <TouchableOpacity
                  style={styles.qtyCancelBtn}
                  onPress={() => setQtyGateOpen(false)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.qtyCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.qtyDoneBtn,
                    !qtyGateTermsAccepted && styles.qtyDoneBtnDisabled,
                  ]}
                  disabled={!qtyGateTermsAccepted}
                  onPress={handleConfirmQtyRange}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[
                      styles.qtyDoneText,
                      !qtyGateTermsAccepted && styles.qtyDoneTextDisabled,
                    ]}
                  >
                    Done
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Seller Limit Reached Popup (live Admin top-up price) */}
        <Modal
          visible={slotLimitOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setSlotLimitOpen(false)}
        >
          <View style={styles.limitBackdrop}>
            <View style={styles.limitCard}>
              <View style={styles.limitIconCircle}>
                <Text style={styles.limitIconBang}>!</Text>
              </View>
              <Text style={styles.limitTitle}>Seller limit reached</Text>
              <Text style={styles.limitBody}>
                You&apos;ve used all {slotsLimit} seller enquiries in your plan. Add{' '}
                <Text style={styles.limitBodyBold}>
                  {liveTopupSlots} more sellers for just ₹{liveTopupPrice}
                </Text>{' '}
                to send this request to {sellerDisplayName}.
              </Text>
              <View style={styles.limitBtnsRow}>
                <TouchableOpacity
                  style={styles.limitNotNowBtn}
                  onPress={() => setSlotLimitOpen(false)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.limitNotNowText}>Not now</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.limitPayBtn, loadingTopupPrice && { opacity: 0.75 }]}
                  disabled={loadingTopupPrice}
                  onPress={() => {
                    setSlotLimitOpen(false);
                    onPressAddSellers?.();
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.limitPayText}>
                    {loadingTopupPrice
                      ? 'Loading...'
                      : `Pay ₹${liveTopupPrice} & continue`}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Contact Seller Details Modal (img3) */}
        <Modal
          visible={contactSheetOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setContactSheetOpen(false)}
        >
          <View style={styles.enqBackdrop}>
            <View style={styles.enqSheet}>
              <View style={styles.contactHeadRow}>
                <View style={styles.contactHeadLeft}>
                  <View style={styles.contactHeadIconBox}>
                    <PhoneOutlineIcon color="#174B35" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.contactTitle}>Contact Details</Text>
                    <Text style={styles.contactSub}>
                      Get in touch with the seller directly.
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.contactCloseBtn}
                  onPress={() => setContactSheetOpen(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.contactCloseX}>✕</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.contactRowsWrap}>
                <View style={styles.contactDetailRow}>
                  <View style={styles.contactRowIconBox}>
                    <UserOutlineIcon color="#174B35" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.contactRowLabel}>Seller Name</Text>
                    <Text style={styles.contactRowValue} numberOfLines={1}>
                      {getProductSellerName(product)}
                    </Text>
                  </View>
                </View>

                <View style={styles.contactDetailRow}>
                  <View style={styles.contactRowIconBox}>
                    <PhoneOutlineIcon color="#174B35" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.contactRowLabel}>Mobile Number</Text>
                    <Text style={styles.contactRowValue} numberOfLines={1}>
                      {sellerAlreadyContacted
                        ? contactInfo.phone || product?.sellerMobile || product?.sellerPhone || 'Not provided'
                        : contactInfo.phone || 'Unlock contact to view'}
                    </Text>
                  </View>
                </View>

                <View style={styles.contactDetailRow}>
                  <View style={styles.contactRowIconBox}>
                    <MailOutlineIcon color="#174B35" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.contactRowLabel}>Email</Text>
                    <Text style={styles.contactRowValue} numberOfLines={1}>
                      {sellerAlreadyContacted
                        ? contactInfo.email || product?.sellerEmail || 'Not provided'
                        : contactInfo.email || 'Unlock contact to view'}
                    </Text>
                  </View>
                </View>

                <View style={styles.contactDetailRow}>
                  <View style={styles.contactRowIconBox}>
                    <PinOutlineIcon color="#174B35" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.contactRowLabel}>Location</Text>
                    <Text style={styles.contactRowValue} numberOfLines={1}>
                      {contactInfo.location || getProductOrigin(product)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
}

function SpecTile({ label, value }) {
  return (
    <View style={styles.specTile}>
      <Text style={styles.specLabel}>{label}</Text>
      <Text style={styles.specValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BUYER_THEME.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#D6E8CA',
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  backText: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_THEME.primary,
  },
  topBarTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    flex: 1,
    textAlign: 'center',
  },
  saveBtn: {
    backgroundColor: '#F3FAEC',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  saveBtnActive: {
    backgroundColor: '#DDFB6F',
    borderColor: '#68B82B',
  },
  saveBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 14,
    paddingBottom: 32,
  },
  galleryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#D6E8CA',
    padding: 14,
    marginBottom: 12,
  },
  mainImage: {
    width: '100%',
    height: '100%',
  },
  thumbRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  thumbWrap: {
    width: 58,
    height: 58,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#D6E8CA',
  },
  thumbActive: {
    borderColor: '#4F9E1E',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    marginBottom: 12,
  },
  availCornerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginLeft: 'auto',
  },
  availCornerOk: {
    backgroundColor: '#DCFCE7',
    borderColor: '#4ADE80',
  },
  availCornerLimit: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FCD34D',
  },
  availCornerOut: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
  },
  availCornerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  availCornerText: {
    fontSize: 11,
    fontWeight: '800',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  catBadge: {
    backgroundColor: '#EBF8E1',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  catBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: BUYER_THEME.primary,
  },
  availBadge: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  availBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803D',
  },
  orgBadge: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  orgBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#92400E',
  },
  prodTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '900',
    color: BUYER_THEME.primaryDark,
    lineHeight: 25,
  },
  ratingSummaryLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  starAmber: {
    color: '#F59E0B',
    fontWeight: '800',
    fontSize: 13.5,
  },
  ratingCountMuted: {
    color: BUYER_THEME.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  dotSep: {
    color: BUYER_THEME.textMuted,
  },
  originText: {
    color: BUYER_THEME.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  description: {
    fontSize: 13.5,
    color: '#374151',
    lineHeight: 20,
    marginBottom: 12,
  },
  specsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  specTile: {
    width: '48.5%',
    backgroundColor: '#F6FBF2',
    borderWidth: 1,
    borderColor: '#E1EEDB',
    borderRadius: 12,
    padding: 10,
  },
  specLabel: {
    fontSize: 11,
    color: BUYER_THEME.textMuted,
    fontWeight: '600',
  },
  specValue: {
    fontSize: 13.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginTop: 2,
  },
  sellerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F3FAEC',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 14,
    padding: 10,
    marginBottom: 14,
  },
  sellerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BUYER_THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerAvatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  sellerName: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  sellerMeta: {
    fontSize: 12,
    color: BUYER_THEME.textMuted,
  },
  verifiedPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  connectBtn: {
    backgroundColor: '#114B35',
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
  },
  connectBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  reviewsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    marginBottom: 14,
  },
  rvHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  rvHeadIcon: {
    fontSize: 18,
    marginTop: 1,
  },
  rvTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '900',
    color: '#111827',
    lineHeight: 22,
  },
  rvAccessTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#F3FAEC',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 14,
  },
  rvAccessTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#174B35',
  },
  rvGreenScoreBox: {
    backgroundColor: '#1B6E2D',
    borderRadius: 14,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  rvBigScore: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '900',
  },
  rvScoreSub: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  rvBarsCol: {
    gap: 8,
    marginBottom: 14,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barLabel: {
    width: 68,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#374151',
  },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#399522',
  },
  barCount: {
    width: 34,
    textAlign: 'right',
    fontSize: 12.5,
    fontWeight: '600',
    color: '#4B5563',
  },
  writeBox: {
    backgroundColor: '#F6FBF2',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    padding: 12,
    marginBottom: 14,
  },
  writeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 8,
  },
  stepTabs: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  stepTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    alignItems: 'center',
  },
  stepTabActive: {
    backgroundColor: BUYER_THEME.primary,
    borderColor: BUYER_THEME.primary,
  },
  stepTabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  stepTabTextActive: {
    color: '#FFFFFF',
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
    marginBottom: 10,
  },
  starPickBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1EEDB',
  },
  starPickBtnActive: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFBEB',
  },
  starGlyph: {
    fontSize: 22,
  },
  starLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: BUYER_THEME.textMuted,
    marginTop: 2,
  },
  uploadPhotoBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#4F9E1E',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  uploadPhotoText: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_THEME.primary,
  },
  rvPhotoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  rvPhotoTile: {
    width: 64,
    height: 64,
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  rvPhotoImg: {
    width: '100%',
    height: '100%',
  },
  rvPhotoRemove: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rvPhotoRemoveText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  commentInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 12,
    padding: 10,
    fontSize: 13.5,
    color: BUYER_THEME.text,
    minHeight: 72,
    textAlignVertical: 'top',
    marginBottom: 10,
  },
  stepNavRow: {
    flexDirection: 'row',
    gap: 8,
  },
  prevStepBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  prevStepText: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  nextStepBtn: {
    flex: 1.5,
    backgroundColor: '#3C931B',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  nextStepText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  lockedBanner: {
    backgroundColor: '#FAFDFA',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBE0BF',
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
    gap: 6,
  },
  lockedTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#111827',
  },
  lockedSub: {
    fontSize: 12.5,
    color: '#4B5563',
    lineHeight: 18,
  },
  connectSellerOutlineBtn: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  connectSellerOutlineText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#174B35',
  },
  noReviewsText: {
    textAlign: 'center',
    color: BUYER_THEME.textMuted,
    fontSize: 13,
    paddingVertical: 14,
  },
  sortRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  sortChip: {
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
    backgroundColor: '#FAFDFA',
  },
  sortChipOn: {
    backgroundColor: BUYER_THEME.primary,
    borderColor: BUYER_THEME.primary,
  },
  sortChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_THEME.textMuted,
  },
  sortChipTextOn: {
    color: '#FFFFFF',
  },
  reviewItem: {
    borderTopWidth: 1,
    borderTopColor: '#EEF5EA',
    paddingVertical: 12,
    gap: 6,
  },
  reviewItemHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reviewerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E8F3E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewerAvatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#174B35',
  },
  reviewerName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#111827',
    flexShrink: 1,
  },
  reviewGreenPill: {
    backgroundColor: '#1B6E2D',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  reviewGreenPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  reviewDate: {
    fontSize: 11.5,
    color: '#64748B',
    marginLeft: 'auto',
  },
  reviewStars: {
    fontSize: 14,
    color: '#F59E0B',
    marginBottom: 4,
  },
  reviewComment: {
    fontSize: 13.5,
    color: '#374151',
    lineHeight: 19,
    paddingLeft: 42,
  },
  reviewAttachImg: {
    width: 64,
    height: 64,
    borderRadius: 10,
    marginRight: 8,
  },
  enqBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 49, 30, 0.5)',
    justifyContent: 'flex-end',
  },
  enqSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: '88%',
  },
  enqHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  enqTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  closeX: {
    fontSize: 18,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
    padding: 4,
  },
  enqPreview: {
    backgroundColor: '#F3FAEC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    marginBottom: 12,
  },
  enqProdName: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  enqSellerLine: {
    fontSize: 12.5,
    color: BUYER_THEME.textMuted,
    marginTop: 2,
  },
  enqMoqLine: {
    fontSize: 12,
    color: BUYER_THEME.primary,
    fontWeight: '700',
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: BUYER_THEME.text,
    backgroundColor: '#FAFDFA',
    marginBottom: 10,
  },
  slotBox: {
    backgroundColor: '#EBF8E1',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  slotText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  checkbox: {
    fontSize: 18,
    color: BUYER_THEME.primary,
  },
  termsText: {
    fontSize: 13,
    color: BUYER_THEME.text,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 10,
  },
  enqBtnsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  startChatBtn: {
    flex: 1.6,
    backgroundColor: '#3C931B',
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  startChatText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  contactSellerBtn: {
    borderWidth: 1.5,
    borderColor: '#174B35',
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
    backgroundColor: '#F3FAEC',
  },
  contactSellerText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#174B35',
  },
  helpfulBtn: {
    alignSelf: 'flex-start',
    marginLeft: 42,
    marginTop: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'transparent',
  },
  helpfulBtnActive: {
    backgroundColor: '#EBF8E1',
    borderColor: '#58A824',
  },
  helpfulBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4B5563',
  },
  helpfulBtnTextActive: {
    color: '#174B35',
  },
  qtyOptionCard: {
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: '#FAFDFA',
  },
  qtyOptionCardActive: {
    borderColor: '#174B35',
    backgroundColor: '#EBF8E1',
  },
  qtyOptionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1F2937',
  },
  qtyOptionTextActive: {
    fontWeight: '800',
    color: '#174B35',
  },
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  breadcrumbLink: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_THEME.primary,
  },
  breadcrumbSep: {
    fontSize: 12,
    color: BUYER_THEME.textMuted,
  },
  breadcrumbCurrent: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_THEME.textMuted,
    flexShrink: 1,
  },
  mainImageWrap: {
    position: 'relative',
    width: '100%',
    height: 290,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2EBE0',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  imgCounterPill: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(11, 49, 30, 0.78)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  imgCounterText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  outBadge: {
    backgroundColor: '#FEE2E2',
  },
  outBadgeText: {
    color: '#B91C1C',
  },
  storeMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  storeLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#174B35',
    textDecorationLine: 'underline',
  },
  verifiedTagPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3.5,
  },
  verifiedTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  priceBlock: {
    borderTopWidth: 1,
    borderTopColor: '#EEF5EA',
    paddingTop: 10,
    marginBottom: 12,
  },
  priceBig: {
    fontSize: 22,
    fontWeight: '900',
    color: BUYER_THEME.primaryDark,
  },
  priceSub: {
    fontSize: 12,
    color: BUYER_THEME.textMuted,
    marginTop: 2,
  },
  qtyHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 8,
  },
  qtyChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  qtyChip: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#D6E8CA',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    backgroundColor: '#FAFDFA',
  },
  qtyChipOn: {
    borderColor: '#174B35',
    backgroundColor: '#EBF8E1',
  },
  qtyChipVal: {
    fontSize: 13,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  qtyChipValOn: {
    color: '#174B35',
  },
  qtyChipSub: {
    fontSize: 10.5,
    color: BUYER_THEME.textMuted,
    fontWeight: '600',
  },
  qtyChipSubOn: {
    color: '#174B35',
  },
  azoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  azoTile: {
    width: '48.4%',
    backgroundColor: '#F8FCF6',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderLeftWidth: 3.5,
    borderLeftColor: '#4F9E1E',
    borderRadius: 12,
    padding: 12,
  },
  azoLabel: {
    fontSize: 10.5,
    color: BUYER_THEME.textMuted,
    fontWeight: '700',
  },
  azoValue: {
    fontSize: 13,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginTop: 2,
  },
  azoNote: {
    fontSize: 10.5,
    color: '#54754B',
    marginTop: 2,
  },
  trustGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF5EA',
    paddingTop: 10,
  },
  trustItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trustIcon: {
    fontSize: 14,
  },
  trustText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
    flexShrink: 1,
  },
  actionCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  actionPrice: {
    fontSize: 19,
    fontWeight: '900',
    color: BUYER_THEME.primaryDark,
  },
  actionMoqSub: {
    fontSize: 12,
    color: BUYER_THEME.textMuted,
    marginTop: 2,
  },
  stockPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stockPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#15803D',
  },
  metaTable: {
    borderTopWidth: 1,
    borderTopColor: '#EEF5EA',
    paddingTop: 10,
    gap: 6,
  },
  metaTableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  metaTableKey: {
    fontSize: 12.5,
    color: BUYER_THEME.textMuted,
    fontWeight: '600',
  },
  metaTableVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
    flexShrink: 1,
    textAlign: 'right',
  },
  slotNoticeBox: {
    marginTop: 10,
    backgroundColor: '#F3FAEC',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 10,
    padding: 9,
  },
  slotNoticeText: {
    fontSize: 12,
    color: BUYER_THEME.primaryDark,
    fontWeight: '600',
  },
  sectionSubTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 10,
  },
  kvTable: {
    borderTopWidth: 1,
    borderTopColor: '#EEF5EA',
  },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  kvKey: {
    fontSize: 12.5,
    color: BUYER_THEME.textMuted,
    fontWeight: '600',
    flex: 0.45,
  },
  kvVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
    flex: 0.55,
    textAlign: 'right',
  },
  bulletsList: {
    gap: 6,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  bulletDot: {
    fontSize: 14,
    color: BUYER_THEME.primary,
    lineHeight: 19,
  },
  bulletText: {
    fontSize: 13,
    color: '#374151',
    lineHeight: 19,
    flex: 1,
  },
  showMoreBtn: {
    marginTop: 8,
    marginBottom: 6,
  },
  showMoreText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: BUYER_THEME.primary,
  },
  accHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#F6FBF2',
    borderWidth: 1,
    borderColor: '#E1EEDB',
  },
  accHeaderText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  accHeaderArrow: {
    fontSize: 17,
    fontWeight: '700',
    color: BUYER_THEME.primary,
  },
  simList: {
    gap: 10,
  },
  simRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1EEDB',
  },
  simImg: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: '#F3FAEC',
  },
  simTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  simMeta: {
    fontSize: 12,
    color: BUYER_THEME.textMuted,
    marginTop: 2,
  },
  simChevron: {
    fontSize: 20,
    color: BUYER_THEME.primary,
    paddingHorizontal: 4,
  },
  backRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    alignSelf: 'flex-start',
  },
  backCircleIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backCircleArrow: {
    fontSize: 15,
    fontWeight: '800',
    color: '#174B35',
  },
  backLabelText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#174B35',
  },
  floatingGalleryActions: {
    position: 'absolute',
    top: 10,
    right: 10,
    gap: 8,
  },
  galleryCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  galleryCircleBtnSaved: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FFF1F2',
  },
  galleryCircleIcon: {
    fontSize: 15,
    color: '#374151',
    fontWeight: '700',
  },
  galleryDivider: {
    height: 1,
    backgroundColor: '#EEF5EA',
    marginTop: 14,
    marginBottom: 14,
  },
  inStockLine: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#15803D',
    marginBottom: 10,
  },
  slotCardBox: {
    backgroundColor: '#F3FAEC',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 14,
    gap: 14,
  },
  slotCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slotCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
  },
  slotCardCount: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
  },
  slotCardSub: {
    fontSize: 12,
    color: '#4B5563',
  },
  titleAvailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  ratingStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  ratingScoreGreen: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#15803D',
  },
  ratingStarsAmber: {
    fontSize: 14,
    color: '#F59E0B',
  },
  ratingLinkMuted: {
    fontSize: 12.5,
    color: '#4B5563',
    textDecorationLine: 'underline',
  },
  sellerLimePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#E3FB92',
    borderWidth: 1,
    borderColor: '#B5DF52',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 8,
  },
  sellerLimePillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#174B35',
  },
  visitStoreLine: {
    fontSize: 13,
    fontWeight: '700',
    color: '#174B35',
    marginBottom: 6,
  },
  descriptionPara: {
    fontSize: 13.5,
    color: '#374151',
    lineHeight: 20,
  },
  sellerSummaryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF5EA',
  },
  sellerInitialBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerInitialText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#174B35',
  },
  sellerSummaryName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#111827',
  },
  sellerSummarySub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  sellerProductsPillBtn: {
    backgroundColor: '#399522',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  sellerProductsPillText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  viewAllReviewsBtn: {
    alignSelf: 'flex-end',
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  viewAllReviewsText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#174B35',
  },
  similarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#A7E074',
    marginBottom: 16,
  },
  qtyModalTitle: {
    fontSize: 18.5,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 14,
  },
  qtyProdCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F4FBF0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  qtyProdThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#E5EFE0',
  },
  qtyProdName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 2,
  },
  qtyProdMeta: {
    fontSize: 12.5,
    color: '#5A6B5E',
    fontWeight: '500',
  },
  qtyInfoBox: {
    borderWidth: 1.4,
    borderColor: '#7CB342',
    backgroundColor: '#F4FBF0',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  qtyInfoText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#1F3B2B',
  },
  qtyInfoBold: {
    fontWeight: '800',
    color: '#113322',
  },
  qtyTermsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
  },
  qtyCheckboxBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#9CA3AF',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  qtyCheckboxBoxChecked: {
    borderColor: '#174B35',
    backgroundColor: '#174B35',
  },
  qtyCheckTick: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  qtyTermsText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#1F2937',
    lineHeight: 18,
  },
  qtyBtnsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  qtyCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#D5E5C7',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#113322',
  },
  qtyDoneBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#174B35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyDoneBtnDisabled: {
    backgroundColor: '#E5E7EB',
  },
  qtyDoneText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  qtyDoneTextDisabled: {
    color: '#6B7280',
  },
  contactHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 18,
  },
  contactHeadLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  contactHeadIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EEF7E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactTitle: {
    fontSize: 18.5,
    fontWeight: '800',
    color: '#113322',
  },
  contactSub: {
    fontSize: 13,
    color: '#5A6B5E',
    marginTop: 1,
  },
  contactCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F6FBF2',
    borderWidth: 1,
    borderColor: '#DCEBD4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactCloseX: {
    fontSize: 14,
    fontWeight: '700',
    color: '#113322',
  },
  contactRowsWrap: {
    gap: 16,
    paddingBottom: 8,
  },
  contactDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  contactRowIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EEF7E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactRowLabel: {
    fontSize: 12,
    color: '#6B7C6E',
    fontWeight: '500',
    marginBottom: 2,
  },
  contactRowValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#113322',
  },
  limitBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  limitCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  limitIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  limitIconBang: {
    fontSize: 32,
    fontWeight: '800',
    color: '#D97706',
    lineHeight: 36,
  },
  limitTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#112A1E',
    marginBottom: 10,
    textAlign: 'center',
  },
  limitBody: {
    fontSize: 14,
    lineHeight: 21,
    color: '#526458',
    textAlign: 'center',
    marginBottom: 24,
  },
  limitBodyBold: {
    fontWeight: '800',
    color: '#112A1E',
  },
  limitBtnsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  limitNotNowBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#D6E2D9',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  limitNotNowText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#174B35',
  },
  limitPayBtn: {
    flex: 1.25,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#113A28',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  limitPayText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

