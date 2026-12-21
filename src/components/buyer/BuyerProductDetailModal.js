import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {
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

export default function BuyerProductDetailModal({
  visible,
  product,
  allProducts = [],
  token,
  preOnboardOnly = false,
  buyerType = 'Individual',
  effectiveMaxKg = null,
  sellerProductCount = 0,
  isSaved = false,
  hasEnquiry = false,
  hasReviewAccess = false,
  contactedSellerIds = [],
  sellersUsedCount = 0,
  slotsLimit = 10,
  isExpired = false,
  defaultDeliveryLocation = '',
  onClose,
  onToggleSave,
  onOpenExistingChat,
  onSubmitEnquiry,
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
  const [itemDetailsOpen, setItemDetailsOpen] = useState(false);
  const [specsAccOpen, setSpecsAccOpen] = useState(false);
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
  const [selectedQtyRange, setSelectedQtyRange] = useState('');
  const [qtyGateTermsAccepted, setQtyGateTermsAccepted] = useState(false);
  const [helpfulVotes, setHelpfulVotes] = useState({});

  const images = useMemo(() => getProductImages(product), [product]);
  const category = getProductCategory(product);
  const fallbackImg = getCategoryFallbackImage(category, 0);

  useEffect(() => {
    if (!visible || !product?.id) return;
    const baseMoq = Math.max(1, Number(getProductMoq(product)) || 1);
    setActiveImgIdx(0);
    setSelectedQtyOption(baseMoq);
    setShowMoreAbout(false);
    setItemDetailsOpen(false);
    setSpecsAccOpen(false);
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
      onPressAddSellers?.();
      return;
    }
    const chosenQty = Math.max(1, Number(selectedQtyOption || getProductMoq(product)) || 1);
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
        onPressAddSellers?.();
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
      onPressAddSellers?.();
      return;
    }
    const maxKgNum = Number(effectiveMaxKg);
    const moqKg = Number(getProductMoq(product)) || 0;
    if (Number.isFinite(maxKgNum) && maxKgNum > 0 && moqKg > maxKgNum) {
      setSelectedQtyRange('');
      setQtyGateTermsAccepted(false);
      setQtyGateOpen(true);
      return;
    }
    openHydratedContactModal();
  };

  const handleConfirmQtyRange = async () => {
    if (!selectedQtyRange || !qtyGateTermsAccepted) return;
    await onRecordQuantityAccess?.({
      buyerType,
      selectedRange: selectedQtyRange,
      maxKg: effectiveMaxKg,
      productId: product.id,
    });
    setQtyGateOpen(false);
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
        onPressAddSellers?.();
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

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backBtn} onPress={onClose}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            Product Details
          </Text>
          <TouchableOpacity
            style={[styles.saveBtn, isSaved && styles.saveBtnActive]}
            onPress={() => {
              if (preOnboardOnly) {
                onClose?.();
                onPressStartOnboarding?.();
                return;
              }
              onToggleSave?.(product.id);
            }}
          >
            <Text style={styles.saveBtnText}>{isSaved ? '♥ Saved' : '♡ Save'}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {/* Breadcrumb Strip */}
          <View style={styles.breadcrumbRow}>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.breadcrumbLink}>Home</Text>
            </TouchableOpacity>
            <Text style={styles.breadcrumbSep}>›</Text>
            <TouchableOpacity
              onPress={() => {
                if (onSelectCategory) onSelectCategory(category);
                else onClose?.();
              }}
            >
              <Text style={styles.breadcrumbLink} numberOfLines={1}>
                {category}
              </Text>
            </TouchableOpacity>
            <Text style={styles.breadcrumbSep}>›</Text>
            <Text style={styles.breadcrumbCurrent} numberOfLines={1}>
              {getProductTitle(product)}
            </Text>
          </View>

          {/* Gallery */}
          <View style={styles.galleryCard}>
            <View style={styles.mainImageWrap}>
              <Image
                source={mainImageUri ? { uri: mainImageUri } : fallbackImg}
                style={styles.mainImage}
                resizeMode="contain"
              />
              {images.length > 1 && (
                <View style={styles.imgCounterPill}>
                  <Text style={styles.imgCounterText}>
                    {activeImgIdx + 1} / {images.length}
                  </Text>
                </View>
              )}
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
          </View>

          {/* Primary Product Overview (matching Website .azc) */}
          <View style={styles.infoCard}>
            <View style={styles.badgesRow}>
              <View style={styles.catBadge}>
                <Text style={styles.catBadgeText}>{category}</Text>
              </View>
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
              {organicFlag && (
                <View style={styles.orgBadge}>
                  <Text style={styles.orgBadgeText}>🌿 Organic</Text>
                </View>
              )}
            </View>

            <Text style={styles.prodTitle}>
              {getProductTitle(product)}
              {prodSize && prodSize !== 'Standard' ? ` | ${prodSize}` : ''} | {prodOrigin} origin
              {organicFlag ? ' | Organic' : ''}
            </Text>

            <View style={styles.storeMetaRow}>
              {onViewSellerProducts ? (
                <TouchableOpacity
                  onPress={() => {
                    onClose?.();
                    onViewSellerProducts?.(sellerId, sellerDisplayName);
                  }}
                >
                  <Text style={styles.storeLink}>Visit the {sellerDisplayName} store</Text>
                </TouchableOpacity>
              ) : (
                <Text style={styles.storeLink}>{sellerDisplayName}</Text>
              )}
              <View style={styles.verifiedTagPill}>
                <Text style={styles.verifiedTagText}>✓ Verified by Admin</Text>
              </View>
            </View>

            <View style={styles.ratingSummaryLine}>
              <Text style={styles.starAmber}>
                ★ {Number(reviewsData.averageRating || 0).toFixed(1)}
              </Text>
              <Text style={styles.ratingCountMuted}>
                ({totalReviews} {totalReviews === 1 ? 'review' : 'reviews'})
              </Text>
              <Text style={styles.dotSep}>·</Text>
              <Text style={styles.originText}>📍 {prodOrigin}</Text>
            </View>

            <View style={styles.priceBlock}>
              <Text style={styles.priceBig}>{priceText}</Text>
              <Text style={styles.priceSub}>
                Minimum order {moqNumeric} {prodUnit} · confirm rate, packing and terms with the seller
              </Text>
            </View>

            {/* Interactive Quantity Needed Chips */}
            <Text style={styles.qtyHeading}>Quantity needed</Text>
            <View style={styles.qtyChipsRow}>
              {qtyChoices.map((qVal, i) => {
                const isSel = Number(selectedQtyOption || moqNumeric) === qVal;
                return (
                  <TouchableOpacity
                    key={qVal}
                    style={[styles.qtyChip, isSel && styles.qtyChipOn]}
                    onPress={() => {
                      setSelectedQtyOption(qVal);
                      setEnqQty(String(qVal));
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.qtyChipVal, isSel && styles.qtyChipValOn]}>
                      {qVal} {prodUnit}
                    </Text>
                    <Text style={[styles.qtyChipSub, isSel && styles.qtyChipSubOn]}>
                      {i === 0 ? 'MOQ' : 'Bulk'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 4-Tile Quick Summary (.azo) */}
            <View style={styles.azoGrid}>
              <View style={styles.azoTile}>
                <Text style={styles.azoLabel}>Price</Text>
                <Text style={styles.azoValue} numberOfLines={1}>
                  {priceText}
                </Text>
                <Text style={styles.azoNote}>
                  {product?.moq?.priceAmount || product?.moq?.price
                    ? `Per ${prodUnit}`
                    : 'Quote shared in chat'}
                </Text>
              </View>
              <View style={styles.azoTile}>
                <Text style={styles.azoLabel}>Certification</Text>
                <Text style={styles.azoValue} numberOfLines={1}>
                  {certLabel}
                </Text>
                <Text style={styles.azoNote}>Ask for the document</Text>
              </View>
              <View style={styles.azoTile}>
                <Text style={styles.azoLabel}>Samples</Text>
                <Text style={styles.azoValue}>Ask seller</Text>
                <Text style={styles.azoNote}>Request in chat</Text>
              </View>
              <View style={styles.azoTile}>
                <Text style={styles.azoLabel}>Delivery</Text>
                <Text style={styles.azoValue}>Confirm with seller</Text>
                <Text style={styles.azoNote}>Not handled by platform</Text>
              </View>
            </View>

            {/* 4 Marketplace Trust Row (.azi) */}
            <View style={styles.trustGrid}>
              <View style={styles.trustItem}>
                <Text style={styles.trustIcon}>👤</Text>
                <Text style={styles.trustText}>Verified seller</Text>
              </View>
              <View style={styles.trustItem}>
                <Text style={styles.trustIcon}>✉</Text>
                <Text style={styles.trustText}>Direct chat</Text>
              </View>
              <View style={styles.trustItem}>
                <Text style={styles.trustIcon}>🌿</Text>
                <Text style={styles.trustText} numberOfLines={1}>
                  {certLabel === 'Ask in chat' ? 'Grade checked' : certLabel}
                </Text>
              </View>
              <View style={styles.trustItem}>
                <Text style={styles.trustIcon}>🛡</Text>
                <Text style={styles.trustText}>Enquiry only</Text>
              </View>
            </View>
          </View>

          {/* Action & Seller Summary Card (.azbx) */}
          <View style={styles.infoCard}>
            <View style={styles.actionCardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.actionPrice}>{priceText}</Text>
                <Text style={styles.actionMoqSub}>
                  MOQ {moqNumeric} {prodUnit} · {selectedQtyOption || moqNumeric} {prodUnit} selected
                </Text>
              </View>
              <View style={[styles.stockPill, isOutOfStock && styles.outBadge]}>
                <Text style={[styles.stockPillText, isOutOfStock && styles.outBadgeText]}>
                  {isOutOfStock ? 'Unavailable' : availStr === 'Available' ? 'In stock' : availStr}
                </Text>
              </View>
            </View>

            <View style={{ gap: 8, marginBottom: 12 }}>
              <TouchableOpacity
                style={[styles.connectBtn, isOutOfStock && { opacity: 0.5 }]}
                disabled={isOutOfStock}
                onPress={handleOpenConnect}
                activeOpacity={0.85}
              >
                <Text style={styles.connectBtnText}>
                  {isOutOfStock
                    ? 'Currently unavailable'
                    : preOnboardOnly
                      ? 'Get Started to Connect & Chat →'
                      : hasEnquiry
                        ? 'Open Seller Chat →'
                        : 'Send Enquiry & Chat →'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.contactSellerBtn}
                onPress={handleOpenContactSeller}
                disabled={unlockingContact}
                activeOpacity={0.85}
              >
                <Text style={styles.contactSellerText}>
                  {unlockingContact ? 'Unlocking Seller Contact...' : '📞 Contact Seller Details'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.metaTable}>
              <View style={styles.metaTableRow}>
                <Text style={styles.metaTableKey}>Ships from</Text>
                <Text style={styles.metaTableVal}>{prodOrigin}</Text>
              </View>
              <View style={styles.metaTableRow}>
                <Text style={styles.metaTableKey}>Sold by</Text>
                <Text style={styles.metaTableVal}>{sellerDisplayName}</Text>
              </View>
              <View style={styles.metaTableRow}>
                <Text style={styles.metaTableKey}>Seller type</Text>
                <Text style={styles.metaTableVal}>{sellerRoleLabel}</Text>
              </View>
              <View style={styles.metaTableRow}>
                <Text style={styles.metaTableKey}>Payment</Text>
                <Text style={styles.metaTableVal}>Direct with seller</Text>
              </View>
            </View>

            <View style={styles.slotNoticeBox}>
              <Text style={styles.slotNoticeText}>
                {sellerAlreadyContacted
                  ? "You've already contacted this seller. Follow-ups are free."
                  : `Sending uses 1 seller slot (${sellersUsedCount} of ${slotsLimit} used).`}
              </Text>
            </View>
          </View>

          {/* Top Highlights & About This Item */}
          <View style={styles.infoCard}>
            <Text style={styles.sectionSubTitle}>Top highlights</Text>
            <View style={styles.kvTable}>
              {[
                ['Type', prodTypeStr],
                ['Grade', prodGrade],
                ['Form / size', prodSize],
                ['Origin', prodOrigin],
                ['Organic', organicFlag ? 'Yes' : 'No'],
                ['Certification', certLabel],
              ].map(([k, v]) => (
                <View key={k} style={styles.kvRow}>
                  <Text style={styles.kvKey}>{k}</Text>
                  <Text style={styles.kvVal}>{v || '—'}</Text>
                </View>
              ))}
            </View>

            <Text style={[styles.sectionSubTitle, { marginTop: 14 }]}>About this item</Text>
            <View style={styles.bulletsList}>
              {(showMoreAbout ? aboutBullets : aboutBullets.slice(0, 4)).map((b, i) => (
                <View key={i} style={styles.bulletRow}>
                  <Text style={styles.bulletDot}>•</Text>
                  <Text style={styles.bulletText}>{b}</Text>
                </View>
              ))}
            </View>
            {aboutBullets.length > 4 && (
              <TouchableOpacity
                onPress={() => setShowMoreAbout((v) => !v)}
                style={styles.showMoreBtn}
              >
                <Text style={styles.showMoreText}>
                  {showMoreAbout ? 'Show less ▲' : 'Show more ▼'}
                </Text>
              </TouchableOpacity>
            )}

            {/* Collapsible: Item details */}
            <TouchableOpacity
              style={styles.accHeader}
              onPress={() => setItemDetailsOpen((v) => !v)}
              activeOpacity={0.8}
            >
              <Text style={styles.accHeaderText}>Item details</Text>
              <Text style={styles.accHeaderArrow}>{itemDetailsOpen ? '−' : '+'}</Text>
            </TouchableOpacity>
            {itemDetailsOpen && (
              <View style={styles.kvTable}>
                {[
                  ['Category', category],
                  ['Product type', prodTypeStr],
                  ['Seller', sellerDisplayName],
                  ['Seller type', sellerRoleLabel],
                  ['Seller location', prodOrigin],
                  ['Minimum order', `${moqNumeric} ${prodUnit}`],
                  ['Product ID', String(product.id || '—')],
                ].map(([k, v]) => (
                  <View key={k} style={styles.kvRow}>
                    <Text style={styles.kvKey}>{k}</Text>
                    <Text style={styles.kvVal}>{v || '—'}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Collapsible: Features & Specs */}
            <TouchableOpacity
              style={styles.accHeader}
              onPress={() => setSpecsAccOpen((v) => !v)}
              activeOpacity={0.8}
            >
              <Text style={styles.accHeaderText}>Features &amp; Specs</Text>
              <Text style={styles.accHeaderArrow}>{specsAccOpen ? '−' : '+'}</Text>
            </TouchableOpacity>
            {specsAccOpen && (
              <View style={styles.kvTable}>
                {[
                  ['Quality grade', prodGrade],
                  ['Size', prodSize],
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
            )}
          </View>

          {/* Customer Ratings & Reviews */}
          <View style={styles.reviewsCard}>
            <View style={styles.rvHead}>
              <Text style={styles.rvTitle}>Customer Ratings & Reviews</Text>
              <View style={styles.rvAccessTag}>
                <Text style={styles.rvAccessTagText}>
                  {hasReviewAccess ? '✓ Verified Buyer' : 'Delivery Required'}
                </Text>
              </View>
            </View>

            {/* Score & Bars */}
            <View style={styles.rvScoreRow}>
              <View style={styles.rvScoreBox}>
                <Text style={styles.rvBigScore}>
                  {Number(reviewsData.averageRating || 0).toFixed(1)} ★
                </Text>
                <Text style={styles.rvScoreSub}>
                  {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
                </Text>
              </View>
              <View style={styles.rvBarsCol}>
                {[5, 4, 3, 2, 1].map((star) => {
                  const cnt = ratingCounts[star] || 0;
                  const pct = totalReviews > 0 ? Math.round((cnt / totalReviews) * 100) : 0;
                  return (
                    <View key={star} style={styles.barRow}>
                      <Text style={styles.barLabel}>{star}★</Text>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { width: `${pct}%` }]} />
                      </View>
                      <Text style={styles.barCount}>{cnt}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Write Review Box (if verified buyer) */}
            {hasReviewAccess ? (
              <View style={styles.writeBox}>
                <Text style={styles.writeTitle}>Rate & Review</Text>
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
                <Text style={styles.lockedTitle}>🔒 Verified Buyer Reviews Only</Text>
                <Text style={styles.lockedSub}>
                  {hasEnquiry
                    ? 'Rate & Review opens automatically once the seller marks your product as delivered.'
                    : 'Enquire and receive the product from the seller — the seller will grant review access after delivery.'}
                </Text>
              </View>
            )}

            {/* Sort & Reviews List */}
            {reviewsLoading ? (
              <ActivityIndicator color={BUYER_THEME.primary} style={{ marginVertical: 14 }} />
            ) : sortedReviews.length === 0 ? (
              <Text style={styles.noReviewsText}>No buyer reviews yet.</Text>
            ) : (
              <View>
                <View style={styles.sortRow}>
                  {['latest', 'highest', 'lowest'].map((sk) => (
                    <TouchableOpacity
                      key={sk}
                      style={[styles.sortChip, reviewSort === sk && styles.sortChipOn]}
                      onPress={() => setReviewSort(sk)}
                    >
                      <Text
                        style={[
                          styles.sortChipText,
                          reviewSort === sk && styles.sortChipTextOn,
                        ]}
                      >
                        {sk === 'latest'
                          ? 'Latest'
                          : sk === 'highest'
                            ? 'Highest'
                            : 'Lowest'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {sortedReviews.map((rev, idx) => (
                  <View key={rev.id || idx} style={styles.reviewItem}>
                    <View style={styles.reviewItemHead}>
                      <Text style={styles.reviewerName}>
                        {rev.buyerName || rev.reviewerName || 'Verified Buyer'}
                      </Text>
                      <Text style={styles.reviewDate}>
                        {formatDateShort(rev.createdAt)}
                      </Text>
                    </View>
                    <Text style={styles.reviewStars}>
                      {'★'.repeat(Math.round(Number(rev.rating || 5)))}
                      <Text style={{ color: '#D1D5DB' }}>
                        {'★'.repeat(5 - Math.round(Number(rev.rating || 5)))}
                      </Text>
                    </Text>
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
                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 6 }}>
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
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Similar Products (.azr matching Website) */}
          {similarProducts.length > 0 && (
            <View style={styles.infoCard}>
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
                      <Text style={styles.simChevron}>›</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          <BuyerFooter
            preOnboardOnly={preOnboardOnly}
            onOpenDiscover={() => {
              onClose?.();
              onSelectCategory?.('All');
            }}
            onOpenEnquiries={() => {
              onClose?.();
              onOpenExistingChat?.(product);
            }}
            onOpenPlan={() => {
              onClose?.();
              onPressAddSellers?.();
            }}
            onPressStartOnboarding={() => {
              onClose?.();
              onPressStartOnboarding?.();
            }}
          />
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

        {/* Quantity Range Confirmation Modal (matches buyerRuntime.js) */}
        <Modal
          visible={qtyGateOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setQtyGateOpen(false)}
        >
          <View style={styles.enqBackdrop}>
            <View style={styles.enqSheet}>
              <View style={styles.enqHead}>
                <Text style={styles.enqTitle}>Quantity Range Confirmation</Text>
                <TouchableOpacity onPress={() => setQtyGateOpen(false)}>
                  <Text style={styles.closeX}>✕</Text>
                </TouchableOpacity>
              </View>
              <Text style={{ fontSize: 13, color: '#374151', marginBottom: 12, lineHeight: 18 }}>
                Your Buyer category (<Text style={{ fontWeight: '800' }}>{buyerType}</Text>) typically sources up to{' '}
                <Text style={{ fontWeight: '800' }}>{effectiveMaxKg} kg</Text>, while this product MOQ is{' '}
                <Text style={{ fontWeight: '800' }}>
                  {getProductMoq(product)} {getProductUnit(product)}
                </Text>
                . Select your required quantity range to proceed:
              </Text>
              <View style={{ gap: 8, marginBottom: 14 }}>
                {['0 - 20 kg', '21 - 100 kg', '101 - 500 kg', '500+ kg'].map((range) => {
                  const active = selectedQtyRange === range;
                  return (
                    <TouchableOpacity
                      key={range}
                      style={[
                        styles.qtyOptionCard,
                        active && styles.qtyOptionCardActive,
                      ]}
                      onPress={() => setSelectedQtyRange(range)}
                    >
                      <Text
                        style={[
                          styles.qtyOptionText,
                          active && styles.qtyOptionTextActive,
                        ]}
                      >
                        {active ? '● ' : '○ '}
                        {range}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TouchableOpacity
                style={styles.termsRow}
                onPress={() => setQtyGateTermsAccepted((v) => !v)}
                activeOpacity={0.8}
              >
                <Text style={styles.checkbox}>{qtyGateTermsAccepted ? '☑' : '☐'}</Text>
                <Text style={styles.termsText}>
                  I accept the Terms &amp; conditions and confirm to proceed
                </Text>
              </TouchableOpacity>
              <View style={styles.enqBtnsRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setQtyGateOpen(false)}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.startChatBtn,
                    (!selectedQtyRange || !qtyGateTermsAccepted) && { opacity: 0.5 },
                  ]}
                  disabled={!selectedQtyRange || !qtyGateTermsAccepted}
                  onPress={handleConfirmQtyRange}
                >
                  <Text style={styles.startChatText}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Contact Seller Details Modal */}
        <Modal
          visible={contactSheetOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setContactSheetOpen(false)}
        >
          <View style={styles.enqBackdrop}>
            <View style={styles.enqSheet}>
              <View style={styles.enqHead}>
                <Text style={styles.enqTitle}>Seller Contact Details</Text>
                <TouchableOpacity onPress={() => setContactSheetOpen(false)}>
                  <Text style={styles.closeX}>✕</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.enqPreview}>
                <Text style={styles.enqProdName}>{getProductSellerName(product)}</Text>
                <Text style={styles.enqSellerLine}>
                  Role: {getProductSellerType(product)} · Location:{' '}
                  {contactInfo.location || getProductOrigin(product)}
                </Text>
                <Text style={[styles.enqMoqLine, { marginTop: 6 }]}>
                  📞 Mobile: {contactInfo.phone || product?.sellerMobile || 'Available in Seller Chat'}
                </Text>
                <Text style={[styles.enqMoqLine, { marginTop: 4 }]}>
                  ✉ Email: {contactInfo.email || product?.sellerEmail || 'Available in Seller Chat'}
                </Text>
              </View>
              <Text style={{ fontSize: 12, color: '#4B5563', marginBottom: 14, lineHeight: 17 }}>
                Connect directly via chat to share your target quantity and negotiate delivery schedules.
              </Text>
              <View style={styles.enqBtnsRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setContactSheetOpen(false)}
                >
                  <Text style={styles.cancelBtnText}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.startChatBtn}
                  onPress={() => {
                    setContactSheetOpen(false);
                    handleOpenConnect();
                  }}
                >
                  <Text style={styles.startChatText}>
                    {hasEnquiry ? 'Open Chat →' : 'Connect & Chat →'}
                  </Text>
                </TouchableOpacity>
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
    fontSize: 20,
    fontWeight: '900',
    color: BUYER_THEME.primaryDark,
    marginBottom: 6,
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
    backgroundColor: '#3C931B',
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
  },
  connectBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  reviewsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
  },
  rvHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  rvTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  rvAccessTag: {
    backgroundColor: '#EBF8E1',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  rvAccessTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: BUYER_THEME.primary,
  },
  rvScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  rvScoreBox: {
    backgroundColor: BUYER_THEME.primary,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    minWidth: 100,
  },
  rvBigScore: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
  },
  rvScoreSub: {
    color: '#DDFB6F',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  rvBarsCol: {
    flex: 1,
    gap: 4,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  barLabel: {
    width: 24,
    fontSize: 11.5,
    fontWeight: '700',
    color: BUYER_THEME.textMuted,
  },
  barTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E5EFE0',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#F59E0B',
  },
  barCount: {
    width: 20,
    textAlign: 'right',
    fontSize: 11.5,
    color: BUYER_THEME.textMuted,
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
    backgroundColor: '#F6FBF2',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  lockedTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 3,
  },
  lockedSub: {
    fontSize: 12,
    color: BUYER_THEME.textMuted,
    lineHeight: 17,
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
    paddingVertical: 10,
  },
  reviewItemHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  reviewerName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  reviewDate: {
    fontSize: 11.5,
    color: BUYER_THEME.textMuted,
  },
  reviewStars: {
    fontSize: 14,
    color: '#F59E0B',
    marginBottom: 4,
  },
  reviewComment: {
    fontSize: 13,
    color: '#374151',
    lineHeight: 19,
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
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    backgroundColor: '#FAFDFA',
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
    aspectRatio: 1,
    maxHeight: 280,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2EBE0',
    borderRadius: 16,
    padding: 12,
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
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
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
    width: '48.5%',
    backgroundColor: '#F6FBF2',
    borderWidth: 1,
    borderColor: '#E1EEDB',
    borderRadius: 12,
    padding: 10,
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
    gap: 10,
    padding: 8,
    borderRadius: 12,
    backgroundColor: '#F9FCF7',
    borderWidth: 1,
    borderColor: '#E1EEDB',
  },
  simImg: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: '#E5E7EB',
  },
  simTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  simMeta: {
    fontSize: 11.5,
    color: BUYER_THEME.textMuted,
    marginTop: 2,
  },
  simChevron: {
    fontSize: 20,
    color: BUYER_THEME.primary,
    paddingHorizontal: 4,
  },
});

