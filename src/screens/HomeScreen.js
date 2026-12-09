import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Colors from '../theme/colors';
import { AuthHeader, ServerConfigModal } from '../components';
import ApprovalGateView from '../components/ApprovalGateView';
import BuyerCheckout from '../components/BuyerCheckout';
import { getBaseUrl } from '../config/api';
import { clearSessionCache, fetchLiveUser, getSessionCache } from '../services/authService';
import { resolveRoleApproval } from '../services/approvalStatus';
import {
  fetchLiveClassifications,
  fetchPlatformContent,
} from '../services/categorySyncService';
import {
  computeRemainingDaysFromDates,
  createBuyerMonthlyRenewalOrder,
  createBuyerTopupOrder,
  fetchBuyerAccess,
  fetchBuyerEnquiries,
  fetchBuyerProfile,
  fetchBuyerSavedProducts,
  fetchMarketplaceProducts,
  fetchProductReviews,
  replyToEnquiryAsBuyer,
  submitBuyerEnquiry,
  submitProductReview,
  toggleBuyerSavedProduct,
  updateBuyerProfile,
  verifySellerPlanPayment,
} from '../services/sellerPortalApi';

export default function HomeScreen({
  user,
  token,
  onLogout,
  onNavigateToGetStarted,
  onUserUpdated,
}) {
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'discover' | 'enquiries' | 'saved' | 'account'
  const [selectedRole, setSelectedRole] = useState(
    user?.role === 'SELLER' ? 'seller' : 'buyer'
  );
  const [liveUser, setLiveUser] = useState(user);
  const [refreshing, setRefreshing] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [currentUrl, setCurrentUrl] = useState(getBaseUrl());

  // Live Marketplace, Categories, Saved, Access, Announcements & Enquiries State
  const [products, setProducts] = useState([]);
  const [savedProducts, setSavedProducts] = useState([]);
  const [buyerAccess, setBuyerAccess] = useState(null);
  const [buyerProfile, setBuyerProfile] = useState(null);
  const [profileDistrict, setProfileDistrict] = useState('');
  const [profileCity, setProfileCity] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [topupOrder, setTopupOrder] = useState(null);
  const [showExpiredPopup, setShowExpiredPopup] = useState(false);
  const [renewalOrder, setRenewalOrder] = useState(null);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedLocation, setSelectedLocation] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [announcements, setAnnouncements] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);

  // Send Enquiry Modal State
  const [enqQty, setEnqQty] = useState('');
  const [enqUnit, setEnqUnit] = useState('kg');
  const [enqPrice, setEnqPrice] = useState('');
  const [enqLocation, setEnqLocation] = useState('');
  const [enqMessage, setEnqMessage] = useState('');
  const [sendingEnq, setSendingEnq] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [reviewsSummary, setReviewsSummary] = useState({ averageRating: 0, totalCount: 0, reviews: [] });
  const [reviewStar, setReviewStar] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const activeToken = token || getSessionCache()?.token || '';

  const syncBuyerPortalData = useCallback(async () => {
    setRefreshing(true);
    setLoadingProducts(true);
    try {
      const [userRes, mktRes, clsRes, annRes, enqRes, savedRes, accRes, profRes] = await Promise.all([
        activeToken ? fetchLiveUser(activeToken).catch(() => null) : Promise.resolve(null),
        fetchMarketplaceProducts(
          { category: selectedCategory, location: selectedLocation, search: searchQuery },
          activeToken
        ).catch(() => ({ success: false, products: [] })),
        fetchLiveClassifications({ role: 'seller', token: activeToken }).catch(() => null),
        fetchPlatformContent({ token: activeToken }).catch(() => []),
        activeToken ? fetchBuyerEnquiries(activeToken).catch(() => ({ enquiries: [] })) : Promise.resolve({ enquiries: [] }),
        activeToken ? fetchBuyerSavedProducts(activeToken).catch(() => ({ saved: [] })) : Promise.resolve({ saved: [] }),
        activeToken ? fetchBuyerAccess(activeToken).catch(() => ({ access: null })) : Promise.resolve({ access: null }),
        activeToken ? fetchBuyerProfile(activeToken).catch(() => ({ profile: null })) : Promise.resolve({ profile: null }),
      ]);

      if (userRes?.success && userRes.data) {
        setLiveUser((prev) => ({ ...(prev || {}), ...userRes.data }));
        onUserUpdated?.(userRes.data);
      }
      if (Array.isArray(mktRes?.products)) {
        setProducts(mktRes.products);
      }
      if (clsRes?.success && Array.isArray(clsRes.activeCategories)) {
        setCategories(clsRes.activeCategories);
      }
      if (Array.isArray(annRes)) {
        setAnnouncements(annRes);
      }
      if (Array.isArray(enqRes?.enquiries)) {
        setEnquiries(enqRes.enquiries);
      }
      if (Array.isArray(savedRes?.saved)) {
        setSavedProducts(savedRes.saved);
      }
      if (accRes?.access) {
        setBuyerAccess(accRes.access);
        if (accRes.access.isExpired) {
          setShowExpiredPopup(true);
        }
      }
      if (profRes?.profile) {
        setBuyerProfile(profRes.profile);
        setProfileDistrict(profRes.profile.district || '');
        setProfileCity(profRes.profile.city || '');
      }
    } finally {
      setRefreshing(false);
      setLoadingProducts(false);
    }
  }, [activeToken, selectedCategory, selectedLocation, searchQuery, onUserUpdated]);

  useEffect(() => {
    syncBuyerPortalData();
  }, [syncBuyerPortalData]);

  useEffect(() => {
    if (activeTab !== 'enquiries' || !activeToken) return;
    const timer = setInterval(async () => {
      const enqRes = await fetchBuyerEnquiries(activeToken).catch(() => null);
      if (Array.isArray(enqRes?.enquiries)) {
        setEnquiries(enqRes.enquiries);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [activeTab, activeToken]);

  const activeUser = {
    ...(getSessionCache()?.user || {}),
    ...(user || {}),
    ...(liveUser || {}),
  };
  const buyerApproval = resolveRoleApproval(activeUser, 'buyer');

  const handleLogoutPress = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of Ulavan Santhai?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          clearSessionCache();
          onLogout();
        },
      },
    ]);
  };

  if (buyerApproval.blocked) {
    return (
      <ApprovalGateView
        role="buyer"
        status={buyerApproval.status}
        message={buyerApproval.noticeMessage}
        refreshing={refreshing}
        onRefresh={syncBuyerPortalData}
        onBackToRoles={onNavigateToGetStarted}
        onLogout={handleLogoutPress}
      />
    );
  }

  const openProductModal = (prod) => {
    setSelectedProduct(prod);
    setEnqQty(String(prod?.moq?.quantity || '100'));
    setEnqUnit(String(prod?.moq?.unit || 'kg'));
    setEnqPrice('');
    setEnqLocation(activeUser?.buyerData?.district || '');
    setEnqMessage(`Hi, I am interested in procuring ${prod?.name}. Please share latest batch availability and quote.`);
    setReviewStar(5);
    setReviewComment('');
    setReviewsSummary({ averageRating: 0, totalCount: 0, reviews: [] });
    if (prod?.id) {
      fetchProductReviews(prod.id, activeToken).then((r) => {
        if (r?.success) {
          setReviewsSummary({
            averageRating: r.averageRating,
            totalCount: r.totalCount,
            reviews: r.reviews,
          });
        }
      }).catch(() => {});
    }
  };

  const handleSubmitReview = async () => {
    if (!selectedProduct?.id) return;
    const clean = reviewComment.trim();
    if (clean.length < 3) {
      Alert.alert('Review', 'Please write a comment (at least 3 characters).');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await submitProductReview(
        selectedProduct.id,
        { rating: reviewStar, comment: clean },
        activeToken
      );
      if (res?.success) {
        setReviewComment('');
        setReviewsSummary({
          averageRating: res.averageRating,
          totalCount: res.totalCount,
          reviews: res.reviews,
        });
        Alert.alert('Review Posted', 'Thank you for sharing your review!');
      } else {
        Alert.alert('Review Failed', res?.error || 'Unable to submit review.');
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSubmitEnquiry = async () => {
    if (!selectedProduct) return;
    if (buyerAccess?.isExpired) {
      setSelectedProduct(null);
      setShowExpiredPopup(true);
      return;
    }
    if (!enqMessage.trim()) {
      Alert.alert('Enquiry', 'Please enter your requirement message.');
      return;
    }
    setSendingEnq(true);
    try {
      const res = await submitBuyerEnquiry(
        {
          productId: selectedProduct.id,
          productTitle: selectedProduct.name,
          productCategory: selectedProduct.category,
          sellerId: selectedProduct.sellerId,
          sellerName: selectedProduct.sellerName,
          buyerName: activeUser?.name || '',
          buyerType: buyerProfile?.buyerType || activeUser?.buyerData?.buyerType || 'Verified Buyer',
          buyerPhone: activeUser?.mobile || '',
          buyerEmail: activeUser?.email || '',
          requestedQuantity: enqQty.trim() || '100',
          quantity: enqQty.trim() || '100',
          unit: enqUnit.trim() || 'kg',
          targetPrice: enqPrice.trim() || undefined,
          deliveryLocation: enqLocation.trim() || undefined,
          message: enqMessage.trim(),
        },
        activeToken
      );
      if (res?.success) {
        Alert.alert('Connected!', 'Chat opened with seller.');
        setSelectedProduct(null);
        await syncBuyerPortalData();
        setActiveTab('enquiries');
      } else {
        Alert.alert('Could Not Send', res?.error || 'Please try again.');
      }
    } finally {
      setSendingEnq(false);
    }
  };

  const handleToggleSaved = async (productId) => {
    if (!activeToken || !productId) return;
    const res = await toggleBuyerSavedProduct(productId, activeToken);
    if (res?.success) {
      await syncBuyerPortalData();
    } else {
      Alert.alert('Save Failed', res?.error || 'Could not update saved items.');
    }
  };

  const handleStartMonthlyRenewal = async () => {
    const res = await createBuyerMonthlyRenewalOrder(activeToken);
    const data = res?.data || res?.raw || {};
    if (res?.success && data?.orderId && data?.keyId) {
      setShowExpiredPopup(false);
      setRenewalOrder({
        orderId: data.orderId,
        keyId: data.keyId,
        amount: Number(data.amount) || 36500,
        currency: data.currency || 'INR',
      });
    } else {
      Alert.alert('Renewal Error', res?.error || 'Unable to start ₹365 monthly renewal.');
    }
  };

  const handleVerifyMonthlyRenewal = async (receipt) => {
    setRenewalOrder(null);
    const res = await verifySellerPlanPayment(
      { ...receipt, planId: 'BUYER_ANNUAL' },
      activeToken
    );
    if (res?.success) {
      setShowExpiredPopup(false);
      Alert.alert('Plan Renewed', 'Your 1-month Buyer plan (10 Seller slots) is active for 30 days!');
      await syncBuyerPortalData();
    } else {
      Alert.alert('Verification Failed', res?.error || 'Please contact support.');
    }
  };

  const handleStartTopup = async () => {
    if (buyerAccess?.isExpired) {
      setShowExpiredPopup(true);
      return;
    }
    const res = await createBuyerTopupOrder(activeToken);
    const data = res?.data || res?.raw || {};
    if (res?.success && data?.orderId && data?.keyId) {
      setTopupOrder({
        orderId: data.orderId,
        keyId: data.keyId,
        amount: Number(data.amount) || 1000,
        currency: data.currency || 'INR',
      });
    } else {
      Alert.alert('Top-up Error', res?.error || 'Unable to create top-up order.');
    }
  };

  const handleVerifyTopup = async (receipt) => {
    setTopupOrder(null);
    const res = await verifySellerPlanPayment(
      { ...receipt, planId: 'BUYER_TOPUP_10' },
      activeToken
    );
    if (res?.success) {
      Alert.alert('Slots Added', '+10 Seller Access Slots unlocked!');
      await syncBuyerPortalData();
    } else {
      Alert.alert('Verification Failed', res?.error || 'Please contact support.');
    }
  };

  const handleSaveBuyerProfile = async () => {
    setSavingProfile(true);
    try {
      const res = await updateBuyerProfile(
        { district: profileDistrict.trim(), city: profileCity.trim() },
        activeToken
      );
      if (res?.success) {
        Alert.alert('Profile Updated', 'Your buyer profile has been saved.');
        await syncBuyerPortalData();
      } else {
        Alert.alert('Update Failed', res?.error || 'Could not save profile.');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleBuyerReply = async (enquiryId) => {
    const text = String(replyDrafts[enquiryId] || '').trim();
    if (!text) return;
    const res = await replyToEnquiryAsBuyer(enquiryId, text, activeToken);
    if (res?.success) {
      setReplyDrafts((prev) => ({ ...prev, [enquiryId]: '' }));
      await syncBuyerPortalData();
    } else {
      Alert.alert('Reply Failed', res?.error || 'Unable to send reply.');
    }
  };

  const categoryFilterNames = [
    'All',
    ...Array.from(
      new Set([
        ...categories.map((c) => c.code || c.name).filter(Boolean),
        ...products.map((p) => p.category).filter(Boolean),
      ])
    ),
  ];

  const locationFilterNames = [
    'All',
    ...Array.from(
      new Set([
        ...(buyerProfile?.district ? [buyerProfile.district] : []),
        ...products
          .map((p) => p.originLocation?.placeOfOrigin || p.sellerDistrict)
          .filter(Boolean),
      ])
    ),
  ];

  const visibleProducts = products.filter((p) => {
    const matchCat =
      selectedCategory === 'All' ||
      String(p.category || '').toLowerCase() === selectedCategory.toLowerCase() ||
      String(p.sellerClassification || '').toLowerCase() === selectedCategory.toLowerCase();
    const prodLoc = String(
      p.originLocation?.placeOfOrigin || p.sellerDistrict || ''
    ).toLowerCase();
    const matchLoc =
      selectedLocation === 'All' ||
      prodLoc.includes(selectedLocation.toLowerCase());
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      String(p.name || '').toLowerCase().includes(q) ||
      String(p.variety || '').toLowerCase().includes(q) ||
      String(p.category || '').toLowerCase().includes(q) ||
      String(p.sellerName || '').toLowerCase().includes(q) ||
      prodLoc.includes(q);
    return matchCat && matchLoc && matchSearch;
  });

  const getExistingThreadForProduct = (prod) => {
    if (!prod) return null;
    return enquiries.find(
      (e) =>
        (e.productId && e.productId === prod.id) ||
        (e.sellerId && prod.sellerId && e.sellerId === prod.sellerId && e.productName === prod.name)
    ) || null;
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={syncBuyerPortalData} />
        }
      >
        {/* Website-Matching Top Brand & Navigation Bar */}
        <View style={styles.webTopBar}>
          <View style={styles.webBrandRow}>
            <Image
              source={require('../../assets/images/ulavan-mart-animated.gif')}
              style={styles.webBrandLogo}
              resizeMode="contain"
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.webBrandTitle}>Ulavan Mart</Text>
              <Text style={styles.webBrandSub}>
                Welcome, {activeUser?.name || 'Buyer'} · 📍 {buyerProfile?.district || buyerProfile?.city || 'Tamil Nadu'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.webIconBtn}
              onPress={() => setActiveTab('saved')}
            >
              <Text style={{ fontSize: 15 }}>🔖</Text>
              {savedProducts.length > 0 && (
                <View style={styles.webBadge}><Text style={styles.webBadgeText}>{savedProducts.length}</Text></View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.webIconBtn}
              onPress={() => setActiveTab('account')}
            >
              <Text style={{ fontSize: 15 }}>👤</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.tabRow}>
            {[
              { id: 'home', label: 'Home' },
              { id: 'discover', label: `Discover (${visibleProducts.length})` },
              { id: 'enquiries', label: `Enquiries (${enquiries.length})` },
              { id: 'saved', label: `Saved (${savedProducts.length})` },
            ].map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[styles.tabPill, activeTab === t.id && styles.tabPillActive]}
                onPress={() => setActiveTab(t.id)}
              >
                <Text style={[styles.tabPillText, activeTab === t.id && styles.tabPillTextActive]} numberOfLines={1}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Buyer Seller-Access Slots Banner */}
        {buyerAccess && (activeTab === 'home' || activeTab === 'discover') && (
          <View style={styles.accessCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.accessTitle}>
                Seller Slots: {buyerAccess.usedSlots ?? buyerAccess.unlockedSellerIds?.length ?? 0} / {buyerAccess.sellerSlotsLimit ?? buyerAccess.slotsLimit ?? 10} used
              </Text>
              <Text style={styles.accessSub}>
                {buyerAccess.isExpired
                  ? 'Monthly Plan Expired · Renew ₹365/mo'
                  : `Monthly Plan · ${Math.min(30, Number(buyerAccess.daysRemaining ?? 30))} days left`}
              </Text>
            </View>
            <TouchableOpacity style={styles.topupBtn} onPress={handleStartTopup}>
              <Text style={styles.topupBtnText}>+10 Slots (₹10)</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Live Admin Announcements Banner */}
        {announcements.length > 0 && activeTab === 'home' && (
          <View style={styles.announcementBanner}>
            <Text style={styles.announcementTag}>📢 ADMIN NOTICE</Text>
            <Text style={styles.announcementTitle}>{announcements[0].title}</Text>
            {!!announcements[0].message && (
              <Text style={styles.announcementMsg}>{announcements[0].message}</Text>
            )}
          </View>
        )}

        {/* TAB 0: HOME (Matches Website Buyer Home) */}
        {activeTab === 'home' && (
          <View style={{ gap: 16 }}>
            <View style={styles.pibiHeroCard}>
              <Text style={styles.pibiHeroBadge}>🌾 ULAVAN MART · DIRECT FARM SOURCING</Text>
              <Text style={styles.pibiHeroTitle}>
                Source organic grains, spices &amp; produce straight from verified farmers
              </Text>
              <Text style={styles.pibiHeroSub}>
                Certified, traceable to origin, and ready for direct seller chat.
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <TouchableOpacity
                  style={styles.pibiHeroPrimaryBtn}
                  onPress={() => setActiveTab('discover')}
                >
                  <Text style={styles.pibiHeroPrimaryText}>Discover Products ({products.length}) →</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.pibiHeroSecondaryBtn}
                  onPress={() => setActiveTab('enquiries')}
                >
                  <Text style={styles.pibiHeroSecondaryText}>Enquiries ({enquiries.length})</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Shop by Category */}
            <View style={{ gap: 8 }}>
              <View style={styles.sectionRow}>
                <Text style={styles.sectionHeading}>Shop by category</Text>
                <TouchableOpacity onPress={() => { setSelectedCategory('All'); setActiveTab('discover'); }}>
                  <Text style={styles.sectionLink}>See all →</Text>
                </TouchableOpacity>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {categoryFilterNames.filter((c) => c !== 'All').map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={styles.homeCatCard}
                    onPress={() => {
                      setSelectedCategory(cat);
                      setActiveTab('discover');
                    }}
                  >
                    <Text style={styles.homeCatTitle} numberOfLines={2}>{cat}</Text>
                    <Text style={styles.homeCatSub}>Browse →</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Featured / Recent Products */}
            <View style={{ gap: 10 }}>
              <View style={styles.sectionRow}>
                <Text style={styles.sectionHeading}>Latest from verified sellers</Text>
                <TouchableOpacity onPress={() => setActiveTab('discover')}>
                  <Text style={styles.sectionLink}>View Discover →</Text>
                </TouchableOpacity>
              </View>
              {visibleProducts.slice(0, 4).map((prod) => {
                const primaryImageUrl = Array.isArray(prod.images) && prod.images[0]?.url ? prod.images[0].url : null;
                const originText = prod.originLocation?.placeOfOrigin || prod.sellerDistrict || 'Tamil Nadu';
                const moqText = typeof prod.moq === 'string' ? prod.moq : `${prod.moq?.quantity || '1'} ${prod.moq?.unit || 'kg'}`;
                const existingThread = getExistingThreadForProduct(prod);
                return (
                  <View key={prod.id} style={styles.productCard}>
                    {primaryImageUrl && (
                      <Image source={{ uri: primaryImageUrl }} style={styles.prodCardImg} resizeMode="cover" />
                    )}
                    <Text style={styles.prodCatBadge}>{prod.category}</Text>
                    <Text style={styles.prodName}>{prod.name}</Text>
                    <View style={styles.metaGrid}>
                      <Text style={styles.metaItem}>🏪 {prod.sellerName || 'Verified Seller'}</Text>
                      <Text style={styles.metaItem}>📍 {originText}</Text>
                      <Text style={styles.metaItem}>📦 MOQ: {moqText}</Text>
                    </View>
                    <View style={styles.prodFooter}>
                      <Text style={styles.prodPrice}>Price on request</Text>
                      <TouchableOpacity style={styles.enquireBtn} onPress={() => openProductModal(prod)}>
                        <Text style={styles.enquireBtnText}>
                          {existingThread ? 'Open Seller Chat →' : 'View & Seller Chat →'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* TAB 1: DISCOVER PRODUCTS (Matches Website Discover Page) */}
        {activeTab === 'discover' && (
          <View style={{ gap: 14 }}>
            {/* PIBI Market Hero Banner */}
            <View style={styles.pibiHeroCard}>
              <Text style={styles.pibiHeroBadge}>🌾 PIBI MARKET · DIRECT FARM SOURCING</Text>
              <Text style={styles.pibiHeroTitle}>
                Source Verified Agricultural &amp; Value-Added Produce
              </Text>
              <Text style={styles.pibiHeroSub}>
                Filter by location and category, inspect quality specs, and connect directly with verified sellers via live chat.
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <TouchableOpacity
                  style={styles.pibiHeroPrimaryBtn}
                  onPress={() => {
                    setSelectedCategory('All');
                    setSelectedLocation('All');
                  }}
                >
                  <Text style={styles.pibiHeroPrimaryText}>All Produce ({products.length})</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.pibiHeroSecondaryBtn}
                  onPress={() => setActiveTab('enquiries')}
                >
                  <Text style={styles.pibiHeroSecondaryText}>Seller Chats ({enquiries.length})</Text>
                </TouchableOpacity>
              </View>
            </View>

            <TextInput
              style={styles.searchInput}
              placeholder="Search products, ingredients, sellers, or location..."
              placeholderTextColor="#586B5E"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />

            {/* Category Filter Chips */}
            <View style={{ gap: 6 }}>
              <Text style={styles.filterGroupLabel}>Category</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
              >
                {categoryFilterNames.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catChip, selectedCategory === cat && styles.catChipActive]}
                    onPress={() => setSelectedCategory(cat)}
                  >
                    <Text style={[styles.catChipText, selectedCategory === cat && styles.catChipTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Location Filter Chips */}
            {locationFilterNames.length > 1 && (
              <View style={{ gap: 6 }}>
                <Text style={styles.filterGroupLabel}>Location</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
                >
                  {locationFilterNames.map((loc) => (
                    <TouchableOpacity
                      key={loc}
                      style={[styles.locChip, selectedLocation === loc && styles.locChipActive]}
                      onPress={() => setSelectedLocation(loc)}
                    >
                      <Text style={[styles.locChipText, selectedLocation === loc && styles.locChipTextActive]}>
                        {loc === 'All' ? '📍 All Locations' : `📍 ${loc}`}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {loadingProducts && visibleProducts.length === 0 ? (
              <View style={styles.emptyCard}>
                <ActivityIndicator color="#11472C" />
                <Text style={styles.emptySub}>Loading live farm listings from PostgreSQL...</Text>
              </View>
            ) : visibleProducts.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No Verified Listings Found</Text>
                <Text style={styles.emptySub}>
                  No products matched your location or category filter. Tap &quot;All Produce&quot; or pull down to refresh.
                </Text>
              </View>
            ) : (
              visibleProducts.map((prod) => {
                const moqText =
                  typeof prod.moq === 'string'
                    ? prod.moq
                    : `${prod.moq?.quantity || '1'} ${prod.moq?.unit || 'unit'}`;
                const priceText =
                  prod.specifications?.price || prod.moq?.price || prod.price || 'Price on Request';
                const availText = prod.moq?.availability || 'Available';
                const primaryImageUrl = Array.isArray(prod.images) && prod.images[0]?.url ? prod.images[0].url : null;
                const originText = prod.originLocation?.placeOfOrigin || prod.sellerDistrict || 'Tamil Nadu';
                const existingThread = getExistingThreadForProduct(prod);
                return (
                  <View key={prod.id} style={styles.productCard}>
                    {primaryImageUrl && (
                      <Image
                        source={{ uri: primaryImageUrl }}
                        style={styles.prodCardImg}
                        resizeMode="cover"
                      />
                    )}
                    <View style={styles.productHead}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.prodCatBadge}>
                          {prod.category}
                          {prod.subcategory ? ` • ${prod.subcategory}` : ''}
                        </Text>
                        <Text style={styles.prodName}>{prod.name}</Text>
                      </View>
                      <View style={styles.gradePill}>
                        <Text style={styles.gradePillText}>{prod.qualityGrade || prod.dynamicFields?.qualityGrade || 'Standard'}</Text>
                      </View>
                    </View>

                    {!!prod.description && (
                      <Text style={styles.prodDesc} numberOfLines={2}>
                        {prod.description}
                      </Text>
                    )}

                    <View style={styles.metaGrid}>
                      <Text style={styles.metaItem}>🏪 {prod.sellerName || 'Verified Seller'}</Text>
                      <Text style={styles.metaItem}>📍 {originText}</Text>
                      <Text style={styles.metaItem}>📦 MOQ: {moqText}</Text>
                      <Text style={styles.metaItem}>✅ {availText}</Text>
                    </View>

                    <View style={styles.prodFooter}>
                      <Text style={styles.prodPrice}>{priceText}</Text>
                      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                        <TouchableOpacity
                          style={styles.heartBtn}
                          onPress={() => handleToggleSaved(prod.id)}
                        >
                          <Text style={styles.heartBtnText}>
                            {savedProducts.some((s) => (s.id || s.productId) === prod.id) ? '♥' : '♡'}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.enquireBtn}
                          onPress={() => openProductModal(prod)}
                        >
                          <Text style={styles.enquireBtnText}>
                            {existingThread ? 'Seller · Open Chat →' : 'View & Seller Chat →'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* TAB 2: SAVED PRODUCTS */}
        {activeTab === 'saved' && (
          <View style={{ gap: 12 }}>
            {savedProducts.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No Saved Produce Yet</Text>
                <Text style={styles.emptySub}>
                  Tap the heart icon on any Marketplace listing to bookmark it here.
                </Text>
              </View>
            ) : (
              savedProducts.map((prod) => (
                <View key={prod.id || prod.productId} style={styles.productCard}>
                  <View style={styles.productHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.prodCatBadge}>{prod.category || 'Produce'}</Text>
                      <Text style={styles.prodName}>{prod.name || prod.productTitle}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.heartBtn}
                      onPress={() => handleToggleSaved(prod.id || prod.productId)}
                    >
                      <Text style={styles.heartBtnText}>♥</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.metaItem}>
                    🏪 {prod.sellerName || 'Verified Seller'} · 📍 {prod.sellerDistrict || 'Tamil Nadu'}
                  </Text>
                  <TouchableOpacity
                    style={[styles.enquireBtn, { alignSelf: 'flex-start', marginTop: 10 }]}
                    onPress={() => openProductModal(prod)}
                  >
                    <Text style={styles.enquireBtnText}>Inspect & Enquire →</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        )}

        {/* TAB 3: BUYER ENQUIRIES & LIVE CHAT (Synced with Website) */}
        {activeTab === 'enquiries' && (
          <View style={{ gap: 12 }}>
            {enquiries.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No Enquiries Yet</Text>
                <Text style={styles.emptySub}>
                  Explore products in Discover and tap &quot;Seller · Connect &amp; Chat&quot; to message sellers directly.
                </Text>
              </View>
            ) : (
              enquiries.map((enq) => {
                const thread = Array.isArray(enq.messages) ? enq.messages : [];
                const prodTitle = enq.productTitle || enq.productName || 'Agricultural Product';
                const qtyLabel = enq.requestedQuantity || enq.quantity || '—';
                const statusLabel = String(enq.status || 'SENT').toUpperCase();
                return (
                  <View key={enq.id} style={styles.productCard}>
                    <View style={styles.productHead}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.prodCatBadge}>
                          {enq.sellerName || 'Verified Seller'}
                          {enq.sellerDistrict ? ` · ${enq.sellerDistrict}` : ''}
                        </Text>
                        <Text style={styles.prodName}>{prodTitle}</Text>
                      </View>
                      <View style={styles.gradePill}>
                        <Text style={styles.gradePillText}>{statusLabel}</Text>
                      </View>
                    </View>
                    <Text style={styles.metaItem}>
                      Requested: {qtyLabel} {enq.unit || ''} {enq.targetPrice ? `• Target: ${enq.targetPrice}` : ''}
                    </Text>

                    <View style={styles.threadBox}>
                      {thread.length > 0 ? (
                        thread.map((msg) => {
                          const isSellerMsg = String(msg.senderRole || '').toUpperCase() === 'SELLER';
                          const msgBody = msg.message || msg.text || '';
                          const msgTime = msg.createdAt
                            ? new Date(msg.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                            : '';
                          return (
                            <View
                              key={msg.id}
                              style={[
                                styles.msgBubble,
                                isSellerMsg ? styles.msgBubbleSeller : styles.msgBubbleBuyer,
                              ]}
                            >
                              <View style={styles.msgBubbleHead}>
                                <Text style={styles.msgSender}>
                                  {isSellerMsg ? `🌱 ${enq.sellerName || 'Seller'}` : '🛒 You'}
                                </Text>
                                {!!msgTime && <Text style={styles.msgTime}>{msgTime}</Text>}
                              </View>
                              <Text style={styles.msgText}>{msgBody}</Text>
                            </View>
                          );
                        })
                      ) : (
                        <View style={[styles.msgBubble, styles.msgBubbleBuyer]}>
                          <Text style={styles.msgSender}>🛒 You</Text>
                          <Text style={styles.msgText}>{enq.message}</Text>
                        </View>
                      )}
                    </View>

                    {/* Quick Reply Chips matching Website */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 8 }}>
                      {['Share best price', 'Send certificate details', 'Can you send a sample?'].map((chip) => (
                        <TouchableOpacity
                          key={chip}
                          style={styles.quickChip}
                          onPress={() => setReplyDrafts((prev) => ({ ...prev, [enq.id]: chip }))}
                        >
                          <Text style={styles.quickChipText}>{chip}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>

                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                      <TextInput
                        style={[styles.searchInput, { flex: 1, marginBottom: 0, height: 42 }]}
                        placeholder={`Message ${enq.sellerName || 'Seller'}...`}
                        value={replyDrafts[enq.id] || ''}
                        onChangeText={(txt) => setReplyDrafts((prev) => ({ ...prev, [enq.id]: txt }))}
                      />
                      <TouchableOpacity
                        style={[styles.enquireBtn, { justifyContent: 'center' }]}
                        onPress={() => handleBuyerReply(enq.id)}
                      >
                        <Text style={styles.enquireBtnText}>Send</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* TAB 3: ACCOUNT & ROLE SWITCHER (Preserved) */}
        {activeTab === 'account' && (
          <View>
            <View style={styles.userCard}>
              <View style={styles.avatarRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {(activeUser?.name || 'U').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.avatarDetails}>
                  <Text style={styles.userName}>{activeUser?.name || 'Authorized Member'}</Text>
                  <Text style={styles.userEmail}>{activeUser?.email || 'user@example.com'}</Text>
                  {activeUser?.mobile ? (
                    <Text style={styles.userMobile}>📞 +91 {activeUser.mobile}</Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.badgeRow}>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusBadgeText}>
                    {buyerApproval.approved ? '✓ Verified Plan Active' : '✓ Account Verified'}
                  </Text>
                </View>
                <View style={[styles.statusBadge, styles.roleBadge]}>
                  <Text style={styles.roleBadgeText}>
                    {selectedRole === 'seller' ? '🌱 Farmer / Seller' : '🛒 Buyer'}
                  </Text>
                </View>
              </View>
            </View>

            <Text style={styles.sectionHeader}>Choose Your Operating Mode</Text>

            {onNavigateToGetStarted && (
              <TouchableOpacity
                style={styles.switchRoleBanner}
                onPress={onNavigateToGetStarted}
                activeOpacity={0.85}
              >
                <View style={styles.switchRoleLeft}>
                  <Text style={styles.switchRoleIcon}>🌾</Text>
                  <View>
                    <Text style={styles.switchRoleTitle}>Marketplace Role Selection</Text>
                    <Text style={styles.switchRoleSubtitle}>Switch between Buyer & Seller Portal</Text>
                  </View>
                </View>
                <Text style={styles.switchRoleArrow}>→</Text>
              </TouchableOpacity>
            )}

            <View style={styles.roleOptions}>
              <TouchableOpacity
                style={[styles.roleCard, selectedRole === 'seller' && styles.roleCardActive]}
                onPress={() => {
                  setSelectedRole('seller');
                  onNavigateToGetStarted?.();
                }}
                activeOpacity={0.85}
              >
                <View style={styles.roleIconWrapper}>
                  <Text style={styles.roleIcon}>🚜</Text>
                </View>
                <Text style={styles.roleTitle}>Farmer / Seller</Text>
                <Text style={styles.roleTamil}>உழவர் / விற்பனையாளர்</Text>
                <Text style={styles.roleDesc}>
                  List fresh farm produce, grains, and vegetables directly to buyers.
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.roleCard, selectedRole === 'buyer' && styles.roleCardActive]}
                onPress={() => setSelectedRole('buyer')}
                activeOpacity={0.85}
              >
                <View style={styles.roleIconWrapper}>
                  <Text style={styles.roleIcon}>🏪</Text>
                </View>
                <Text style={styles.roleTitle}>Buyer / Wholesaler</Text>
                <Text style={styles.roleTamil}>வாங்குபவர்</Text>
                <Text style={styles.roleDesc}>
                  Browse produce, place inquiries, and purchase directly from verified farmers.
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.productCard}>
              <Text style={styles.sectionHeader}>Buyer Procurement Profile</Text>
              <Text style={styles.fieldLbl}>Operating District</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. Coimbatore"
                value={profileDistrict}
                onChangeText={setProfileDistrict}
              />
              <Text style={styles.fieldLbl}>City / Town</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. Pollachi"
                value={profileCity}
                onChangeText={setProfileCity}
              />
              <TouchableOpacity
                style={[styles.enquireBtn, { alignSelf: 'flex-start' }, savingProfile && { opacity: 0.6 }]}
                disabled={savingProfile}
                onPress={handleSaveBuyerProfile}
              >
                <Text style={styles.enquireBtnText}>
                  {savingProfile ? 'Saving...' : 'Save Buyer Profile'}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.configPill}
              onPress={() => setShowConfigModal(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.configPillText}>
                ⚙ Backend Server: <Text style={styles.boldIp}>{currentUrl}</Text>
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.logoutButton}
              onPress={handleLogoutPress}
              activeOpacity={0.85}
            >
              <Text style={styles.logoutText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Product Inspect & Send Enquiry Modal */}
      <Modal
        transparent
        animationType="slide"
        visible={!!selectedProduct}
        onRequestClose={() => setSelectedProduct(null)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.enquiryModalScroll}>
            <View style={[styles.modalCard, { maxWidth: 420 }]}>
              <Text style={styles.prodCatBadge}>
                {selectedProduct?.category}
                {selectedProduct?.subcategory ? ` • ${selectedProduct.subcategory}` : ''}
              </Text>
              <Text style={styles.modalTitle}>{selectedProduct?.name}</Text>
              <Text style={styles.modalDesc}>
                Seller: {selectedProduct?.sellerName} ({selectedProduct?.sellerDistrict || 'Tamil Nadu'})
              </Text>
              {!!selectedProduct?.description && (
                <Text style={[styles.modalDesc, { color: Colors.textBody }]}>
                  {selectedProduct.description}
                </Text>
              )}

              <Text style={styles.fieldLbl}>Required Quantity & Unit</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[styles.modalInput, { flex: 1 }]}
                  placeholder="Quantity (e.g. 500)"
                  keyboardType="numeric"
                  value={enqQty}
                  onChangeText={setEnqQty}
                />
                <TextInput
                  style={[styles.modalInput, { width: 100 }]}
                  placeholder="kg / tonne"
                  value={enqUnit}
                  onChangeText={setEnqUnit}
                />
              </View>

              <Text style={styles.fieldLbl}>Target Price (Optional)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. ₹45/kg"
                value={enqPrice}
                onChangeText={setEnqPrice}
              />

              <Text style={styles.fieldLbl}>Delivery Location</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="District / City"
                value={enqLocation}
                onChangeText={setEnqLocation}
              />

              <Text style={styles.fieldLbl}>Message to Seller *</Text>
              <TextInput
                style={[styles.modalInput, { height: 84, textAlignVertical: 'top', paddingTop: 10 }]}
                multiline
                value={enqMessage}
                onChangeText={setEnqMessage}
              />

              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={styles.modalCancel}
                  onPress={() => setSelectedProduct(null)}
                >
                  <Text style={styles.modalCancelText}>Close</Text>
                </TouchableOpacity>
                {getExistingThreadForProduct(selectedProduct) ? (
                  <TouchableOpacity
                    style={styles.modalSave}
                    onPress={() => {
                      setSelectedProduct(null);
                      setActiveTab('enquiries');
                    }}
                  >
                    <Text style={styles.modalSaveText}>Open Seller Chat →</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[styles.modalSave, sendingEnq && { opacity: 0.6 }]}
                    disabled={sendingEnq}
                    onPress={handleSubmitEnquiry}
                  >
                    <Text style={styles.modalSaveText}>
                      {sendingEnq ? 'Connecting...' : 'Seller · Connect & Chat'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Ratings & Reviews Section */}
              <View style={styles.reviewsSection}>
                <View style={styles.reviewsHeader}>
                  <Text style={styles.reviewsTitle}>Ratings &amp; Reviews</Text>
                  <View style={styles.ratingBadge}>
                    <Text style={styles.ratingBadgeText}>
                      ★ {Number(reviewsSummary.averageRating || 0).toFixed(1)} ({reviewsSummary.totalCount})
                    </Text>
                  </View>
                </View>

                <View style={styles.writeReviewBox}>
                  <Text style={styles.writeReviewTitle}>Write a Review</Text>
                  <View style={styles.starRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <TouchableOpacity key={star} onPress={() => setReviewStar(star)}>
                        <Text style={[styles.starIcon, { color: star <= reviewStar ? '#F59E0B' : '#D1D5DB' }]}>
                          ★
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={[styles.modalInput, { height: 70, textAlignVertical: 'top', paddingTop: 8, backgroundColor: '#FFFFFF' }]}
                    multiline
                    placeholder="Share product quality, packaging, or seller response..."
                    value={reviewComment}
                    onChangeText={setReviewComment}
                  />
                  <TouchableOpacity
                    style={[styles.postReviewBtn, submittingReview && { opacity: 0.6 }]}
                    disabled={submittingReview}
                    onPress={handleSubmitReview}
                  >
                    <Text style={styles.postReviewBtnText}>
                      {submittingReview ? 'Posting...' : 'Post Review'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {reviewsSummary.reviews.length === 0 ? (
                  <Text style={styles.noReviewsText}>
                    No buyer reviews yet. Be the first to review this product!
                  </Text>
                ) : (
                  reviewsSummary.reviews.map((rev) => (
                    <View key={rev.id} style={styles.reviewCard}>
                      <View style={styles.reviewCardHead}>
                        <Text style={styles.reviewAuthor}>{rev.buyerName || 'Verified Buyer'}</Text>
                        <Text style={styles.reviewStars}>
                          {'★'.repeat(Math.max(1, Math.min(5, Number(rev.rating || 5))))}
                        </Text>
                      </View>
                      {!!rev.buyerLocation && (
                        <Text style={styles.reviewLoc}>{rev.buyerLocation}</Text>
                      )}
                      <Text style={styles.reviewBody}>{rev.comment}</Text>
                    </View>
                  ))
                )}
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Buyer +10 Seller Access Top-up Checkout */}
      {topupOrder && (
        <BuyerCheckout
          order={topupOrder}
          planName="Buyer +10 Seller Access Top-up"
          onResult={handleVerifyTopup}
          onCancel={() => setTopupOrder(null)}
        />
      )}

      {/* Buyer Monthly Plan Expired Popup */}
      <Modal
        transparent
        animationType="fade"
        visible={showExpiredPopup}
        onRequestClose={() => setShowExpiredPopup(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 380 }]}>
            <Text style={[styles.modalTitle, { color: '#DC2626' }]}>Monthly Plan Expired</Text>
            <Text style={styles.modalDesc}>
              Your 1-month Buyer access plan has expired. You cannot message or connect with sellers until you pay ₹365 for this month.
            </Text>
            <View style={{ backgroundColor: '#F6FBEF', borderColor: '#C5E37A', borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 14 }}>
              <Text style={{ fontWeight: '800', color: '#11472C', fontSize: 13 }}>
                Buyer Monthly Plan · ₹365 / Month
              </Text>
              <Text style={{ color: '#4B5563', fontSize: 12, marginTop: 4, lineHeight: 17 }}>
                Includes 10 Seller slots valid for 30 days from today. Unused slots from previous months do not carry over.
              </Text>
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setShowExpiredPopup(false)}
              >
                <Text style={styles.modalCancelText}>Later</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSave}
                onPress={handleStartMonthlyRenewal}
              >
                <Text style={styles.modalSaveText}>Pay ₹365 &amp; Renew</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Buyer ₹365 Monthly Renewal Checkout */}
      {renewalOrder && (
        <BuyerCheckout
          order={renewalOrder}
          planName="Buyer Monthly Plan (1 Month · 10 Sellers)"
          onResult={handleVerifyMonthlyRenewal}
          onCancel={() => setRenewalOrder(null)}
        />
      )}

      {/* Backend IP Config Modal */}
      <ServerConfigModal
        visible={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        onSaved={(newUrl) => setCurrentUrl(newUrl)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  webTopBar: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#DDE7CE',
    gap: 10,
  },
  webBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  webBrandLogo: {
    width: 96,
    height: 34,
  },
  webBrandTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0B3C26',
  },
  webBrandSub: {
    fontSize: 11,
    color: '#4E6D45',
    fontWeight: '600',
  },
  webIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ECF9C4',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  webBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#0B3C26',
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  webBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0B3C26',
  },
  sectionLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2D8A3E',
  },
  homeCatCard: {
    width: 140,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7CE',
    borderRadius: 16,
    padding: 14,
    justifyContent: 'space-between',
    minHeight: 84,
  },
  homeCatTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0B3C26',
  },
  homeCatSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2D8A3E',
    marginTop: 6,
  },
  msgBubble: {
    padding: 10,
    borderRadius: 12,
    marginBottom: 8,
  },
  msgBubbleBuyer: {
    backgroundColor: '#ECF9C4',
    borderWidth: 1,
    borderColor: '#C5E37A',
    marginLeft: 24,
  },
  msgBubbleSeller: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7CE',
    marginRight: 24,
  },
  msgBubbleHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  msgTime: {
    fontSize: 10,
    color: '#6B7280',
  },
  quickChip: {
    backgroundColor: '#F2FAE0',
    borderWidth: 1,
    borderColor: '#C5E37A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  quickChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0B3C26',
  },
  container: {
    flex: 1,
    backgroundColor: '#EAF7E1',
  },
  pibiHeroCard: {
    backgroundColor: '#11472C',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1B5E3A',
  },
  pibiHeroBadge: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#9EE448',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  pibiHeroTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 24,
  },
  pibiHeroSub: {
    fontSize: 12,
    color: '#DCF2CB',
    marginTop: 6,
    lineHeight: 17,
  },
  pibiHeroPrimaryBtn: {
    backgroundColor: '#68B82B',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  pibiHeroPrimaryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  pibiHeroSecondaryBtn: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  pibiHeroSecondaryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  filterGroupLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#11472C',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  locChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  locChipActive: {
    backgroundColor: '#68B82B',
    borderColor: '#68B82B',
  },
  locChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#11472C',
  },
  locChipTextActive: {
    color: '#FFFFFF',
  },
  prodCardImg: {
    width: '100%',
    height: 150,
    borderRadius: 12,
    marginBottom: 10,
    backgroundColor: '#EBF8E1',
  },
  reviewsSection: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2EBE0',
    gap: 10,
  },
  reviewsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewsTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#11472C',
  },
  ratingBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  ratingBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B45309',
  },
  writeReviewBox: {
    backgroundColor: '#F6FBEF',
    borderWidth: 1,
    borderColor: '#C5E37A',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  writeReviewTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#11472C',
  },
  starRow: {
    flexDirection: 'row',
    gap: 6,
  },
  starIcon: {
    fontSize: 24,
  },
  postReviewBtn: {
    backgroundColor: '#11472C',
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  postReviewBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  noReviewsText: {
    fontSize: 12,
    color: '#586B5E',
    textAlign: 'center',
    paddingVertical: 8,
  },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2EBE0',
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  reviewCardHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewAuthor: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#152B1E',
  },
  reviewStars: {
    fontSize: 12,
    color: '#F59E0B',
    fontWeight: '800',
  },
  reviewLoc: {
    fontSize: 11,
    color: '#586B5E',
  },
  reviewBody: {
    fontSize: 12.5,
    color: '#1F2937',
    lineHeight: 18,
  },
  scrollContent: {
    padding: 20,
    paddingTop: 36,
    paddingBottom: 40,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#E8F0E3',
    borderRadius: 16,
    padding: 4,
    marginBottom: 16,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  tabPillActive: {
    backgroundColor: Colors.primary,
  },
  tabPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  tabPillTextActive: {
    color: '#FFFFFF',
  },
  announcementBanner: {
    backgroundColor: '#ECF9C4',
    borderColor: '#C5E37A',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
  },
  announcementTag: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.primary,
    marginBottom: 2,
  },
  announcementTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#111827',
  },
  announcementMsg: {
    fontSize: 12,
    color: '#374151',
    marginTop: 2,
  },
  searchInput: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 13,
    color: Colors.textBody,
  },
  catChip: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  catChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  catChipTextActive: {
    color: '#FFFFFF',
  },
  productCard: {
    backgroundColor: Colors.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.primaryDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  productHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  prodCatBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 2,
  },
  prodName: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textBody,
  },
  gradePill: {
    backgroundColor: Colors.mintBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  gradePillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: Colors.primary,
  },
  prodDesc: {
    fontSize: 12.5,
    color: Colors.textMuted,
    marginBottom: 10,
    lineHeight: 18,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  metaItem: {
    fontSize: 11.5,
    color: '#374151',
    fontWeight: '600',
  },
  prodFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 10,
  },
  prodPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: Colors.primary,
  },
  enquireBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  enquireBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  emptyCard: {
    backgroundColor: Colors.white,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textBody,
  },
  emptySub: {
    fontSize: 12.5,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  threadBox: {
    backgroundColor: '#F8FAF7',
    borderRadius: 12,
    padding: 10,
    marginTop: 8,
    gap: 6,
  },
  msgItem: {
    gap: 2,
  },
  msgSender: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  msgText: {
    fontSize: 12.5,
    color: Colors.textBody,
    lineHeight: 17,
  },
  fieldLbl: {
    fontSize: 11.5,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 4,
  },
  enquiryModalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  userCard: {
    backgroundColor: Colors.white,
    borderRadius: 22,
    padding: 20,
    marginBottom: 24,
    shadowColor: Colors.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.mintBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.primary,
  },
  avatarDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textBody,
  },
  userEmail: {
    fontSize: 12.5,
    color: Colors.textMuted,
    marginTop: 2,
  },
  userMobile: {
    fontSize: 12,
    color: Colors.primary,
    marginTop: 2,
    fontWeight: '600',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusBadge: {
    backgroundColor: Colors.successBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.success,
  },
  roleBadge: {
    backgroundColor: Colors.mintPill,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
    marginLeft: 4,
  },
  roleOptions: {
    gap: 12,
    marginBottom: 24,
  },
  roleCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 18,
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  roleCardActive: {
    borderColor: Colors.primary,
    backgroundColor: '#F7FCF8',
  },
  roleIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.mintBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  roleIcon: {
    fontSize: 22,
  },
  roleTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textBody,
  },
  roleTamil: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 2,
    marginBottom: 6,
  },
  roleDesc: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 17,
  },
  configPill: {
    backgroundColor: '#EAEFE9',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  configPillText: {
    fontSize: 11.5,
    color: Colors.textMuted,
  },
  boldIp: {
    fontWeight: '700',
    color: Colors.primary,
  },
  logoutButton: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: {
    color: '#DC2626',
    fontWeight: '800',
    fontSize: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
  },
  modalCard: {
    backgroundColor: Colors.white,
    borderRadius: 22,
    padding: 20,
    width: '100%',
    maxWidth: 340,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textBody,
    marginBottom: 6,
  },
  modalDesc: {
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 10,
    lineHeight: 18,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 13,
    backgroundColor: Colors.inputBg,
    color: Colors.textBody,
    marginBottom: 12,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalCancel: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  modalCancelText: {
    fontSize: 13,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  modalSave: {
    backgroundColor: Colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  modalSaveText: {
    fontSize: 13,
    color: Colors.white,
    fontWeight: '700',
  },
  switchRoleBanner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    padding: 14,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: Colors.primaryDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  switchRoleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  switchRoleIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  switchRoleTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primary,
  },
  switchRoleSubtitle: {
    fontSize: 11.5,
    color: Colors.textMuted,
    marginTop: 2,
  },
  switchRoleArrow: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.primary,
    marginLeft: 10,
  },
  accessCard: {
    backgroundColor: '#ECF9C4',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C5E37A',
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  accessTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
  accessSub: {
    fontSize: 11,
    color: '#4B5563',
    marginTop: 2,
  },
  topupBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  topupBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  heartBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBtnText: {
    fontSize: 18,
    color: '#DC2626',
    lineHeight: 20,
  },
});
