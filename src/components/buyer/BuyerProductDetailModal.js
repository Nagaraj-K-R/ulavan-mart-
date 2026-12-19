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
  fetchProductReviews,
  resolveMediaUrl,
  submitProductReview,
  uploadReviewImage,
} from '../../services/sellerPortalApi';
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
  token,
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
}) {
  const [activeImgIdx, setActiveImgIdx] = useState(0);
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

  const images = useMemo(() => getProductImages(product), [product]);
  const category = getProductCategory(product);
  const fallbackImg = getCategoryFallbackImage(category, 0);

  useEffect(() => {
    if (!visible || !product?.id) return;
    setActiveImgIdx(0);
    setReviewStep(1);
    setReviewStar(5);
    setReviewImages([]);
    setReviewComment('');
    setEnqQty('0');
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
    setEnqError('');
    setEnqModalOpen(true);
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
            onPress={() => onToggleSave?.(product.id)}
          >
            <Text style={styles.saveBtnText}>{isSaved ? '♥ Saved' : '♡ Save'}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {/* Gallery */}
          <View style={styles.galleryCard}>
            <Image
              source={mainImageUri ? { uri: mainImageUri } : fallbackImg}
              style={[styles.mainImage, { backgroundColor: '#F8FAFC' }]}
              resizeMode="contain"
            />
            {images.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.thumbRow}
              >
                {images.map((uri, idx) => (
                  <TouchableOpacity
                    key={`${uri}-${idx}`}
                    style={[styles.thumbWrap, activeImgIdx === idx && styles.thumbActive]}
                    onPress={() => setActiveImgIdx(idx)}
                  >
                    <Image source={{ uri }} style={styles.thumbImg} resizeMode="cover" />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>

          {/* Badges & Title */}
          <View style={styles.infoCard}>
            <View style={styles.badgesRow}>
              <View style={styles.catBadge}>
                <Text style={styles.catBadgeText}>{category}</Text>
              </View>
              <View style={styles.availBadge}>
                <Text style={styles.availBadgeText}>{getProductAvailability(product)}</Text>
              </View>
              {isProductOrganic(product) && (
                <View style={styles.orgBadge}>
                  <Text style={styles.orgBadgeText}>🌿 Organic</Text>
                </View>
              )}
            </View>

            <Text style={styles.prodTitle}>{getProductTitle(product)}</Text>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#174B35', marginTop: 4, marginBottom: 4 }}>
              {product?.moq?.price ||
                (product?.moq?.priceAmount
                  ? `₹${Number(product.moq.priceAmount).toLocaleString('en-IN')} / ${getProductUnit(product)}`
                  : 'Price on request')}
            </Text>

            <View style={styles.ratingSummaryLine}>
              <Text style={styles.starAmber}>
                ★ {Number(reviewsData.averageRating || 0).toFixed(1)}
              </Text>
              <Text style={styles.ratingCountMuted}>
                ({totalReviews} {totalReviews === 1 ? 'review' : 'reviews'})
              </Text>
              <Text style={styles.dotSep}>·</Text>
              <Text style={styles.originText}>📍 {getProductOrigin(product)}</Text>
            </View>

            {!!product.description && (
              <Text style={styles.description}>{product.description}</Text>
            )}

            {/* Specs Grid */}
            <View style={styles.specsGrid}>
              <SpecTile
                label="MOQ"
                value={`${getProductMoq(product)} ${getProductUnit(product)}`}
              />
              <SpecTile label="Quality Grade" value={getProductGrade(product)} />
              <SpecTile label="Origin" value={getProductOrigin(product)} />
              <SpecTile
                label="Certification"
                value={product.certification || 'FSSAI / Verified'}
              />
            </View>

            {/* Seller Card */}
            <View style={styles.sellerBox}>
              <View style={styles.sellerAvatar}>
                <Text style={styles.sellerAvatarText}>
                  {getProductSellerName(product).slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sellerName}>{getProductSellerName(product)}</Text>
                <Text style={styles.sellerMeta}>
                  {getProductSellerType(product)} · {getProductOrigin(product)}
                </Text>
              </View>
              <View style={styles.verifiedPill}>
                <Text style={styles.verifiedText}>✓ Verified</Text>
              </View>
            </View>

            {/* Primary CTA */}
            <TouchableOpacity
              style={styles.connectBtn}
              onPress={handleOpenConnect}
              activeOpacity={0.85}
            >
              <Text style={styles.connectBtnText}>
                {hasEnquiry ? 'Open Seller Chat →' : 'Connect & Chat with Seller →'}
              </Text>
            </TouchableOpacity>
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
                  </View>
                ))}
              </View>
            )}
          </View>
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
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    marginBottom: 12,
  },
  mainImage: {
    width: '100%',
    height: 250,
  },
  thumbRow: {
    padding: 10,
    gap: 8,
  },
  thumbWrap: {
    width: 58,
    height: 58,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  thumbActive: {
    borderColor: BUYER_THEME.accent,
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
});

