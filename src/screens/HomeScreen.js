import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ServerConfigModal } from '../components';
import ApprovalGateView from '../components/ApprovalGateView';
import BuyerCheckout from '../components/BuyerCheckout';
import BuyerAccountView from '../components/buyer/BuyerAccountView';
import BuyerBottomNav from '../components/buyer/BuyerBottomNav';
import BuyerDiscoverView from '../components/buyer/BuyerDiscoverView';
import BuyerEnquiriesView from '../components/buyer/BuyerEnquiriesView';
import BuyerHeader from '../components/buyer/BuyerHeader';
import BuyerHomeView from '../components/buyer/BuyerHomeView';
import BuyerNotificationsModal from '../components/buyer/BuyerNotificationsModal';
import BuyerProductDetailModal from '../components/buyer/BuyerProductDetailModal';
import BuyerSavedView from '../components/buyer/BuyerSavedView';
import {
  BUYER_THEME,
  doesProductMatchLocations,
  formatDateShort,
  getProductOrigin,
  getProductSellerId,
} from '../components/buyer/buyerHelpers';
import { getBaseUrl } from '../config/api';
import { resolveRoleApproval } from '../services/approvalStatus';
import {
  clearSessionCache,
  fetchLiveUser,
  getSessionCache,
} from '../services/authService';
import { fetchLiveClassifications } from '../services/categorySyncService';
import {
  computeRemainingDaysFromDates,
  createBuyerMonthlyRenewalOrder,
  createBuyerTopupOrder,
  deleteEnquiryMessage,
  editEnquiryMessage,
  fetchBuyerAccess,
  fetchBuyerEnquiries,
  fetchBuyerPaymentHistory,
  fetchBuyerProfile,
  fetchBuyerSavedProducts,
  fetchHeroBanners,
  fetchLiveMembershipPlans,
  fetchMarketplaceProducts,
  fetchProductReviews,
  hasReviewAccessFromEnquiry,
  reactToEnquiryMessage,
  recordBuyerQuantityAccess,
  replyToEnquiryAsBuyer,
  submitBuyerEnquiry,
  toggleBuyerSavedProduct,
  trackProductView,
  updateBuyerProfile,
  verifySellerPlanPayment,
  confirmBuyerMoqUpgrade,
} from '../services/sellerPortalApi';

const SEEN_NOTIFS_KEY = '@ulavan_buyer_seen_notifs_v1';

export default function HomeScreen({
  preOnboardOnly = false,
  user,
  token,
  onLogout,
  onNavigateToGetStarted,
  onNavigateToOnboarding,
  onUserUpdated,
}) {
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'discover' | 'saved' | 'enquiries' | 'account'
  const [liveUser, setLiveUser] = useState(user);
  const [refreshing, setRefreshing] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [currentUrl, setCurrentUrl] = useState(getBaseUrl());

  // Core Buyer Portal Data
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [buyerCategoriesMeta, setBuyerCategoriesMeta] = useState([]);
  const [livePlanPrices, setLivePlanPrices] = useState({
    buyerAnnual: 365,
    buyerTopup10: 10,
    buyerAnnualSlots: 10,
    buyerTopupSlots: 10,
  });
  const [heroBanners, setHeroBanners] = useState([]);
  const [defaultSlides, setDefaultSlides] = useState({});
  const [pageTheme, setPageTheme] = useState(null);
  const [savedProductIds, setSavedProductIds] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [buyerAccess, setBuyerAccess] = useState(null);
  const [buyerProfile, setBuyerProfile] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [ratingsMap, setRatingsMap] = useState({});
  const [seenNotifsMap, setSeenNotifsMap] = useState({});

  // Filters & Navigation
  const [selectedLocations, setSelectedLocations] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState('All India');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSellerId, setSelectedSellerId] = useState(null);
  const [selectedSellerName, setSelectedSellerName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [activeEnquiryId, setActiveEnquiryId] = useState(null);
  const [chatInteracting, setChatInteracting] = useState(false);
  const [notifsOpen, setNotifsOpen] = useState(false);
  const [searchFocusTick, setSearchFocusTick] = useState(0);
  const [accountNavTarget, setAccountNavTarget] = useState(null);

  // Razorpay Checkout Orders
  const [topupOrder, setTopupOrder] = useState(null);
  const [renewalOrder, setRenewalOrder] = useState(null);

  const activeToken = token || getSessionCache()?.token || '';
  const onUserUpdatedRef = useRef(onUserUpdated);
  const didApplyDefaultLocRef = useRef(false);
  const syncInFlightRef = useRef(false);

  useEffect(() => {
    onUserUpdatedRef.current = onUserUpdated;
  }, [onUserUpdated]);

  useEffect(() => {
    setLiveUser(user);
  }, [user]);

  useEffect(() => {
    AsyncStorage.getItem(SEEN_NOTIFS_KEY)
      .then((raw) => {
        if (raw) setSeenNotifsMap(JSON.parse(raw));
      })
      .catch(() => { });
  }, []);

  const syncBuyerPortalData = useCallback(async () => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setRefreshing(true);
    try {
      const [
        userRes,
        mktRes,
        clsRes,
        buyerClsRes,
        plansRes,
        bannerRes,
        enqRes,
        savedRes,
        accRes,
        profRes,
        payRes,
      ] = await Promise.all([
        activeToken ? fetchLiveUser(activeToken).catch(() => null) : Promise.resolve(null),
        fetchMarketplaceProducts({}, activeToken).catch(() => ({ success: false, products: [] })),
        fetchLiveClassifications({ role: 'seller', token: activeToken }).catch(() => null),
        fetchLiveClassifications({ role: 'buyer', token: activeToken }).catch(() => null),
        fetchLiveMembershipPlans(activeToken).catch(() => null),
        fetchHeroBanners(activeToken).catch(() => ({ success: false, banners: [], defaultSlides: {} })),
        activeToken && !preOnboardOnly ? fetchBuyerEnquiries(activeToken).catch(() => ({ success: false, enquiries: [] })) : Promise.resolve({ success: false, enquiries: [] }),
        activeToken && !preOnboardOnly ? fetchBuyerSavedProducts(activeToken).catch(() => ({ success: false, saved: [] })) : Promise.resolve({ success: false, saved: [] }),
        activeToken && !preOnboardOnly ? fetchBuyerAccess(activeToken).catch(() => ({ success: false, access: null })) : Promise.resolve({ success: false, access: null }),
        activeToken ? fetchBuyerProfile(activeToken).catch(() => ({ success: false, profile: null })) : Promise.resolve({ success: false, profile: null }),
        activeToken && !preOnboardOnly ? fetchBuyerPaymentHistory(activeToken).catch(() => ({ success: false, payments: [] })) : Promise.resolve({ success: false, payments: [] }),
      ]);

      if (userRes?.success && userRes.data) {
        setLiveUser((prev) => ({ ...(prev || {}), ...userRes.data }));
        onUserUpdatedRef.current?.(userRes.data);
      }

      const nextProducts =
        mktRes?.success && Array.isArray(mktRes.products) ? mktRes.products : null;
      if (nextProducts !== null) {
        setProducts(nextProducts);
      }

      const nextCategories =
        clsRes?.success && Array.isArray(clsRes.activeCategories) ? clsRes.activeCategories : null;
      if (nextCategories !== null) {
        setCategories(nextCategories);
      }
      if (buyerClsRes?.success && Array.isArray(buyerClsRes.allCategories)) {
        setBuyerCategoriesMeta(buyerClsRes.allCategories);
      }
      if (plansRes?.success) {
        setLivePlanPrices({
          buyerAnnual: plansRes.buyerAnnual || 365,
          buyerTopup10: plansRes.buyerTopup10 || 10,
          buyerAnnualSlots: Math.max(1, Number(plansRes.buyerAnnualSlots) || 10),
          buyerTopupSlots: Math.max(1, Number(plansRes.buyerTopupSlots) || 10),
        });
      }

      let nextBanners = null;
      let nextDefSlides = null;
      let nextTheme = null;
      if (bannerRes?.success) {
        nextBanners = Array.isArray(bannerRes.banners) ? bannerRes.banners : [];
        nextDefSlides = bannerRes.defaultSlides || {};
        nextTheme = bannerRes.pageTheme || null;
        setHeroBanners(nextBanners);
        setDefaultSlides(nextDefSlides);
        if (nextTheme) setPageTheme(nextTheme);
      }

      if (enqRes?.success && Array.isArray(enqRes.enquiries)) {
        setEnquiries(enqRes.enquiries);
      }

      if (savedRes?.success && Array.isArray(savedRes.saved)) {
        setSavedProductIds(
          savedRes.saved.map((item) => (typeof item === 'string' ? item : item?.id)).filter(Boolean)
        );
      }

      if (accRes?.success && accRes?.access) setBuyerAccess(accRes.access);
      if (profRes?.success && profRes?.profile) {
        setBuyerProfile(profRes.profile);
      }
      if (payRes?.success && Array.isArray(payRes.payments)) {
        setPaymentHistory(payRes.payments);
      }

      // Hydrate live product ratings in throttled batches to avoid mobile network congestion
      if (nextProducts && nextProducts.length > 0) {
        const targets = nextProducts.slice(0, 12);
        const batchResults = [];
        for (let i = 0; i < targets.length; i += 4) {
          const chunk = targets.slice(i, i + 4);
          const chunkRes = await Promise.all(
            chunk.map((p) =>
              fetchProductReviews(p.id, activeToken)
                .then((r) => (r.success ? { id: p.id, ...r } : null))
                .catch(() => null)
            )
          );
          batchResults.push(...chunkRes);
        }
        const map = {};
        for (const item of batchResults) {
          if (item?.id) {
            map[item.id] = {
              averageRating: item.averageRating,
              totalCount: item.totalCount,
            };
          }
        }
        if (Object.keys(map).length > 0) {
          setRatingsMap((prev) => ({ ...prev, ...map }));
        }
      }
    } finally {
      syncInFlightRef.current = false;
      setRefreshing(false);
    }
  }, [activeToken, preOnboardOnly]);

  useEffect(() => {
    syncBuyerPortalData();
  }, [syncBuyerPortalData]);

  // Poll enquiries every 5s while on Enquiries tab or viewing a product (paused during edit/react/delete)
  useEffect(() => {
    if (!activeToken || chatInteracting) return undefined;
    if (activeTab !== 'enquiries' && !selectedProduct) return undefined;
    const timer = setInterval(() => {
      fetchBuyerEnquiries(activeToken)
        .then((r) => {
          if (r.success && Array.isArray(r.enquiries)) {
            setEnquiries(r.enquiries);
          }
        })
        .catch(() => { });
    }, 5000);
    return () => clearInterval(timer);
  }, [activeTab, selectedProduct, activeToken, chatInteracting]);

  const approval = resolveRoleApproval(liveUser || user, 'buyer');

  // Derived Buyer Access & Slots (aligned with ulanvanmart_backend /api/v1/buyer/access)
  const slotsLimit = Number(
    buyerAccess?.sellerSlotsLimit ?? buyerAccess?.slotsLimit ?? 10
  );
  const unlockedSellers = useMemo(() => {
    if (Array.isArray(buyerAccess?.unlockedSellerIds)) {
      return Array.from(new Set(buyerAccess.unlockedSellerIds.map(String)));
    }
    const fromAccess = Array.isArray(buyerAccess?.unlockedSellers)
      ? buyerAccess.unlockedSellers
      : [];
    const fromEnqs = enquiries.map((e) => e.sellerId).filter(Boolean);
    return Array.from(new Set([...fromAccess, ...fromEnqs].map(String)));
  }, [buyerAccess, enquiries]);
  const sellersUsedCount = Number.isFinite(Number(buyerAccess?.usedSlots))
    ? Math.max(Number(buyerAccess.usedSlots), unlockedSellers.length)
    : unlockedSellers.length;

  const { daysRemaining } = computeRemainingDaysFromDates({
    startDate:
      buyerAccess?.planStartedAt ||
      liveUser?.buyerPlanStartedAt ||
      liveUser?.updatedAt ||
      liveUser?.createdAt,
    expiryDate: buyerAccess?.planExpiresAt || liveUser?.buyerPlanExpiresAt,
    durationDays: 365,
    fallbackDays: buyerAccess?.daysRemaining ?? 365,
  });
  const isExpired = Boolean(buyerAccess?.isExpired) || daysRemaining <= 0;

  const moqAccess = useMemo(() => {
    const bt = buyerAccess?.moqAccess?.buyerType || buyerProfile?.buyerType || 'Individual';
    const matchedCat = buyerCategoriesMeta.find(
      (c) =>
        String(c.name || '').trim().toLowerCase() === String(bt).trim().toLowerCase() ||
        String(c.code || '').trim().toLowerCase() === String(bt).trim().toLowerCase()
    );
    const adminMaxKg = Number(matchedCat?.maxKg);
    if (buyerAccess?.moqAccess) {
      return {
        ...buyerAccess.moqAccess,
        effectiveMaxKg:
          Number.isFinite(adminMaxKg) && adminMaxKg > 0
            ? Math.max(Number(buyerAccess.moqAccess.effectiveMaxKg || 0), adminMaxKg)
            : buyerAccess.moqAccess.effectiveMaxKg,
      };
    }
    const norm = String(bt).toLowerCase();
    const baseMax =
      Number.isFinite(adminMaxKg) && adminMaxKg > 0
        ? adminMaxKg
        : norm.includes('individual')
          ? 20
          : norm.includes('reseller') || norm.includes('retail')
            ? 100
            : norm.includes('business') ||
              norm.includes('wholesale') ||
              norm.includes('trader') ||
              norm.includes('bakery') ||
              norm.includes('hotel')
              ? 500
              : null;
    return {
      buyerType: bt,
      baseMaxKg: baseMax,
      unlockedMaxKg: 0,
      effectiveMaxKg: baseMax,
      pendingMoqUpgrade: null,
    };
  }, [buyerAccess, buyerProfile, buyerCategoriesMeta]);

  // Match web buyerRuntime.js: show all live marketplace products and prompt quantity confirmation when connecting
  const visibleProducts = products;

  const locationFilteredProducts = useMemo(() => {
    if (!Array.isArray(selectedLocations) || selectedLocations.length === 0) {
      return visibleProducts;
    }
    return visibleProducts.filter((p) => doesProductMatchLocations(p, selectedLocations));
  }, [visibleProducts, selectedLocations]);

  const availableLocations = useMemo(() => {
    return Array.from(new Set(visibleProducts.map(getProductOrigin).filter(Boolean))).sort();
  }, [visibleProducts]);

  // Notifications derived from pending MOQ upgrades + enquiries where Seller responded
  const notifications = useMemo(() => {
    const list = [];
    const pending = moqAccess?.pendingMoqUpgrade;
    if (pending) {
      list.push({
        id: pending.id || 'moq_upgrade',
        isMoqUpgrade: true,
        sig: pending.id || 'moq_upgrade',
        title: `Unlock ${pending.suggestedTier || 'More'} Quantity Products`,
        body: `You joined as ${pending.currentRole || 'Individual'} (showing up to ${pending.currentMaxKg || 20} kg). Since you requested ${pending.requestedQty || 25} kg for ${pending.productTitle || 'a product'}, tap Done to view products above ${pending.currentMaxKg || 20} kg. Your ${pending.currentRole || 'Individual'} role stays unchanged.`,
        dateStr: formatDateShort(pending.createdAt),
        unread: true,
      });
    }
    const enqNotifs = enquiries
      .filter((e) => {
        const msgs = Array.isArray(e.messages) ? e.messages : [];
        if (msgs.length > 0) {
          const last = msgs[msgs.length - 1];
          return String(last.senderRole || '').toUpperCase() === 'SELLER';
        }
        return String(e.status || '').toUpperCase() === 'RESPONDED';
      })
      .map((e) => {
        const msgs = Array.isArray(e.messages) ? e.messages : [];
        const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
        const sig = String(lastMsg?.id || lastMsg?.createdAt || e.updatedAt || e.id);
        const unread = seenNotifsMap[e.id] !== sig;
        return {
          id: e.id,
          sig,
          title: 'Seller responded',
          body: `${e.sellerName || 'Seller'} replied on ${e.productTitle || 'your enquiry'}.`,
          dateStr: formatDateShort(e.updatedAt || e.createdAt),
          unread,
        };
      });
    return [...list, ...enqNotifs];
  }, [enquiries, seenNotifsMap, moqAccess]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const handleStartBuyerOnboarding = () => {
    const hasDraftOrOnboarded = Boolean(
      (liveUser || user)?.hasBuyerDraft || (liveUser || user)?.buyerOnboarded
    );
    if (onNavigateToOnboarding) {
      onNavigateToOnboarding(hasDraftOrOnboarded ? 4 : 1);
    } else {
      onNavigateToGetStarted?.();
    }
  };

  const handleToggleSave = async (productId) => {
    if (preOnboardOnly) {
      handleStartBuyerOnboarding();
      return;
    }
    setSavedProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
    const res = await toggleBuyerSavedProduct(productId, activeToken).catch(() => null);
    if (res?.success) {
      const nextIds = res?.raw?.savedProductIds || res?.data?.savedProductIds;
      if (Array.isArray(nextIds)) setSavedProductIds(nextIds);
    } else if (res && res.success === false) {
      Alert.alert('Save Failed', res.error || 'Please log in as Buyer to save products.');
    }
  };

  const handleStartAddSellers = async () => {
    if (!activeToken) {
      Alert.alert('Login Required', 'Please sign in to expand seller slots.');
      return;
    }
    const res = await createBuyerTopupOrder(activeToken);
    const orderData = res?.data || res?.raw?.data || res;
    if (!res?.success || !orderData?.orderId) {
      Alert.alert(
        'Payment Error',
        res?.error || `Could not initiate +${livePlanPrices.buyerTopupSlots} Sellers order.`
      );
      return;
    }
    setTopupOrder(orderData);
  };

  const handleStartRenewPlan = async () => {
    if (!activeToken) return;
    const res = await createBuyerMonthlyRenewalOrder(activeToken);
    const orderData = res?.data || res?.raw?.data || res;
    if (!res?.success || !orderData?.orderId) {
      Alert.alert('Payment Error', res?.error || 'Could not initiate Annual Plan renewal.');
      return;
    }
    setRenewalOrder(orderData);
  };

  const handlePaymentVerified = async (receipt, isRenewal) => {
    setTopupOrder(null);
    setRenewalOrder(null);
    const verifyRes = await verifySellerPlanPayment(receipt, activeToken);
    if (!verifyRes?.success) {
      Alert.alert('Verification Failed', verifyRes?.error || 'Payment could not be verified.');
      return;
    }
    await syncBuyerPortalData();
    Alert.alert(
      isRenewal ? 'Annual Plan Renewed!' : 'Slots Added!',
      isRenewal
        ? `${livePlanPrices.buyerAnnualSlots} Seller slots are active for 365 days.`
        : `${livePlanPrices.buyerTopupSlots} more Seller slots have been added to your account.`
    );
  };

  const handleSellerUnlocked = useCallback(
    (sellerId, unlockRes) => {
      const sid = String(sellerId || '').trim();
      const serverAccess =
        unlockRes?.data && typeof unlockRes.data === 'object' && Array.isArray(unlockRes.data.unlockedSellerIds)
          ? unlockRes.data
          : unlockRes?.raw?.data && typeof unlockRes.raw.data === 'object' && Array.isArray(unlockRes.raw.data.unlockedSellerIds)
            ? unlockRes.raw.data
            : null;

      if (serverAccess) {
        setBuyerAccess(serverAccess);
      } else if (sid) {
        setBuyerAccess((prev) => {
          const base = prev && typeof prev === 'object' ? prev : {};
          const prevIds = Array.isArray(base.unlockedSellerIds)
            ? base.unlockedSellerIds
            : Array.isArray(base.unlockedSellers)
              ? base.unlockedSellers
              : [];
          const nextIds = Array.from(new Set([...prevIds.map(String), sid]));
          return {
            ...base,
            unlockedSellerIds: nextIds,
            unlockedSellers: nextIds,
            usedSlots: nextIds.length,
          };
        });
      }
      syncBuyerPortalData();
    },
    [syncBuyerPortalData]
  );

  const handleSubmitEnquiry = async (payload) => {
    const res = await submitBuyerEnquiry(payload, activeToken);
    if (res?.success) {
      const sid = String(payload?.sellerId || '').trim();
      if (sid) {
        setBuyerAccess((prev) => {
          const base = prev && typeof prev === 'object' ? prev : {};
          const prevIds = Array.isArray(base.unlockedSellerIds)
            ? base.unlockedSellerIds
            : Array.isArray(base.unlockedSellers)
              ? base.unlockedSellers
              : [];
          const nextIds = Array.from(new Set([...prevIds.map(String), sid]));
          return {
            ...base,
            unlockedSellerIds: nextIds,
            unlockedSellers: nextIds,
            usedSlots: nextIds.length,
          };
        });
      }
      await syncBuyerPortalData();
      const createdId = res?.data?.id || res?.raw?.data?.id;
      if (createdId) setActiveEnquiryId(createdId);
    }
    return res;
  };

  const handleSendReply = async (enquiryId, message) => {
    const res = await replyToEnquiryAsBuyer(enquiryId, message, activeToken);
    if (res?.success) {
      const enqRes = await fetchBuyerEnquiries(activeToken).catch(() => null);
      if (enqRes?.success && Array.isArray(enqRes.enquiries)) {
        setEnquiries(enqRes.enquiries);
      }
      return true;
    }
    Alert.alert('Send Failed', res?.error || 'Could not send message.');
    return false;
  };

  const handleEditMessage = async (enquiryId, messageId, message) => {
    const res = await editEnquiryMessage(enquiryId, messageId, message, activeToken);
    if (res?.success) {
      const enqRes = await fetchBuyerEnquiries(activeToken).catch(() => null);
      if (enqRes?.success && Array.isArray(enqRes.enquiries)) {
        setEnquiries(enqRes.enquiries);
      }
      return true;
    }
    Alert.alert('Edit Failed', res?.error || 'Could not edit message.');
    return false;
  };

  const handleDeleteMessage = async (enquiryId, messageId) => {
    const res = await deleteEnquiryMessage(enquiryId, messageId, activeToken);
    if (res?.success) {
      const enqRes = await fetchBuyerEnquiries(activeToken).catch(() => null);
      if (enqRes?.success && Array.isArray(enqRes.enquiries)) {
        setEnquiries(enqRes.enquiries);
      }
      return true;
    }
    Alert.alert('Delete Failed', res?.error || 'Could not delete message.');
    return false;
  };

  const handleReactMessage = async (enquiryId, messageId, emoji) => {
    const res = await reactToEnquiryMessage(enquiryId, messageId, emoji, activeToken);
    if (res?.success) {
      const enqRes = await fetchBuyerEnquiries(activeToken).catch(() => null);
      if (enqRes?.success && Array.isArray(enqRes.enquiries)) {
        setEnquiries(enqRes.enquiries);
      }
      return true;
    }
    return false;
  };

  const handleMarkAllNotifsRead = async () => {
    const nextMap = { ...seenNotifsMap };
    for (const n of notifications) {
      nextMap[n.id] = n.sig;
    }
    setSeenNotifsMap(nextMap);
    await AsyncStorage.setItem(SEEN_NOTIFS_KEY, JSON.stringify(nextMap)).catch(() => { });
  };

  const handleOpenNotification = async (notif) => {
    const nextMap = { ...seenNotifsMap, [notif.id]: notif.sig };
    setSeenNotifsMap(nextMap);
    AsyncStorage.setItem(SEEN_NOTIFS_KEY, JSON.stringify(nextMap)).catch(() => { });
    setNotifsOpen(false);
    setActiveEnquiryId(notif.id);
    setActiveTab('enquiries');
  };

  const handleSaveProfile = async (fields) => {
    const res = await updateBuyerProfile(fields, activeToken);
    if (res?.success) {
      await syncBuyerPortalData();
      return true;
    }
    Alert.alert('Update Failed', res?.error || 'Could not save profile changes.');
    return false;
  };

  const handleLogoutPress = () => {
    clearSessionCache();
    onLogout?.();
  };

  if (!preOnboardOnly && approval.blocked) {
    return (
      <ApprovalGateView
        role="buyer"
        user={liveUser || user}
        onRefreshStatus={syncBuyerPortalData}
        onBackToRoles={onNavigateToGetStarted}
        onLogout={handleLogoutPress}
      />
    );
  }

  const selectedProductEnquiry = selectedProduct
    ? enquiries.find((e) => String(e.productId) === String(selectedProduct.id))
    : null;

  const selectedSellerProdCount = selectedProduct
    ? visibleProducts.filter((p) => getProductSellerId(p) === getProductSellerId(selectedProduct)).length
    : 0;

  return (
    <View style={styles.safeArea}>
      <BuyerHeader
        preOnboardOnly={preOnboardOnly}
        activeTab={activeTab}
        userName={buyerProfile?.businessName || liveUser?.name || user?.name || ''}
        userCity={buyerProfile?.district || buyerProfile?.city || ''}
        sellersUsedCount={sellersUsedCount}
        slotsLimit={slotsLimit}
        selectedLocation={selectedLocation}
        selectedLocations={selectedLocations}
        availableLocations={availableLocations}
        categories={categories}
        products={visibleProducts}
        onSelectSearchCategory={(catName) => {
          setSelectedCategory(catName);
          setActiveTab('discover');
        }}
        onSelectSearchProduct={(prod) => {
          setSelectedProduct(prod);
          if (prod?.id) {
            setProducts((prev) =>
              prev.map((p) =>
                p.id === prod.id ? { ...p, viewsCount: Number(p.viewsCount || 0) + 1 } : p
              )
            );
            trackProductView(prod.id, activeToken);
          }
        }}
        onSubmitSearchQuery={(q) => {
          setSearchQuery(q);
          setActiveTab('discover');
        }}
        onApplyLocations={(locs) => {
          setSelectedLocations(locs);
          setSelectedLocation(
            locs.length === 0
              ? 'All India'
              : locs.length === 1
                ? locs[0]
                : `${locs[0]} +${locs.length - 1}`
          );
        }}
        onSelectLocation={(loc) => {
          if (!loc || loc === 'All India') {
            setSelectedLocations([]);
            setSelectedLocation('All India');
          } else {
            setSelectedLocations([loc]);
            setSelectedLocation(loc);
          }
        }}
        unreadNotifCount={unreadNotifCount}
        onPressNotifications={() => setNotifsOpen(true)}
        onPressSearch={() => {
          if (preOnboardOnly) {
            handleStartBuyerOnboarding();
            return;
          }
          setActiveTab('discover');
          setSearchFocusTick((n) => n + 1);
        }}
        onPressAccount={() => setActiveTab('account')}
        onSelectProfileOption={(optKey) => {
          const tick = Date.now();
          if (optKey === 'profile') {
            setAccountNavTarget({ subTab: 'details', infoModal: null, tick });
          } else if (optKey === 'plan') {
            setAccountNavTarget({ subTab: 'plan', infoModal: null, tick });
          } else if (optKey === 'terms') {
            setAccountNavTarget({ subTab: 'terms', infoModal: null, tick });
          } else if (optKey === 'help') {
            setAccountNavTarget({ subTab: 'help', infoModal: null, tick });
          }
          setActiveTab('account');
        }}
        onPressGetStarted={handleStartBuyerOnboarding}
        onPressLogout={handleLogoutPress}
        onLongPressLogo={() => setShowConfigModal(true)}
      />

      <View style={styles.body}>
        {activeTab === 'home' && (
          <BuyerHomeView
            preOnboardOnly={preOnboardOnly}
            products={locationFilteredProducts}
            categories={categories}
            savedProductIds={savedProductIds}
            ratingsMap={ratingsMap}
            heroBanners={heroBanners}
            defaultSlides={defaultSlides}
            pageTheme={pageTheme}
            planPrices={livePlanPrices}
            sellersUsedCount={sellersUsedCount}
            slotsLimit={slotsLimit}
            isExpired={isExpired}
            refreshing={refreshing}
            onRefresh={syncBuyerPortalData}
            onSelectCategory={(catName) => {
              if (preOnboardOnly) {
                handleStartBuyerOnboarding();
                return;
              }
              setSelectedSellerId(null);
              setSelectedSellerName('');
              setSelectedCategory(catName);
              setActiveTab('discover');
            }}
            onOpenDiscover={() => {
              if (preOnboardOnly) {
                handleStartBuyerOnboarding();
                return;
              }
              setSelectedSellerId(null);
              setSelectedSellerName('');
              setSelectedCategory('All');
              setActiveTab('discover');
            }}
            onSelectSeller={(seller) => {
              if (preOnboardOnly) {
                handleStartBuyerOnboarding();
                return;
              }
              setSelectedCategory('All');
              setSearchQuery('');
              setSelectedSellerId(seller?.sid || null);
              setSelectedSellerName(seller?.name || 'Seller');
              setActiveTab('discover');
            }}
            onPressProduct={(prod) => {
              setSelectedProduct(prod);
              if (prod?.id) {
                setProducts((prev) =>
                  prev.map((p) =>
                    p.id === prod.id ? { ...p, viewsCount: Number(p.viewsCount || 0) + 1 } : p
                  )
                );
                trackProductView(prod.id, activeToken);
              }
            }}
            onToggleSave={handleToggleSave}
            onPressAddSellers={handleStartAddSellers}
            onPressRenewPlan={handleStartRenewPlan}
            onPressStartOnboarding={handleStartBuyerOnboarding}
            onOpenEnquiries={() => setActiveTab('enquiries')}
            onOpenPlan={() => setActiveTab('account')}
          />
        )}

        {activeTab === 'discover' && (
          <BuyerDiscoverView
            products={visibleProducts}
            categories={categories}
            savedProductIds={savedProductIds}
            ratingsMap={ratingsMap}
            contactedSellerIds={unlockedSellers}
            searchQuery={searchQuery}
            onChangeSearch={setSearchQuery}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            selectedLocation={selectedLocation === 'All India' ? 'All' : selectedLocation}
            selectedLocations={selectedLocations}
            onSelectLocation={(loc) => {
              if (!loc || loc === 'All' || loc === 'All India') {
                setSelectedLocations([]);
                setSelectedLocation('All India');
              } else {
                setSelectedLocations([loc]);
                setSelectedLocation(loc);
              }
            }}
            selectedSellerId={selectedSellerId}
            selectedSellerName={selectedSellerName}
            onClearSellerFilter={() => {
              setSelectedSellerId(null);
              setSelectedSellerName('');
            }}
            refreshing={refreshing}
            onRefresh={syncBuyerPortalData}
            onPressProduct={(prod) => {
              setSelectedProduct(prod);
              if (prod?.id) {
                setProducts((prev) =>
                  prev.map((p) =>
                    p.id === prod.id ? { ...p, viewsCount: Number(p.viewsCount || 0) + 1 } : p
                  )
                );
                trackProductView(prod.id, activeToken);
              }
            }}
            onToggleSave={handleToggleSave}
            onOpenEnquiries={() => setActiveTab('enquiries')}
            onOpenPlan={() => setActiveTab('account')}
            focusSearchTrigger={searchFocusTick}
          />
        )}

        {activeTab === 'saved' && (
          <BuyerSavedView
            products={products}
            savedProductIds={savedProductIds}
            categories={categories}
            ratingsMap={ratingsMap}
            refreshing={refreshing}
            onRefresh={syncBuyerPortalData}
            onPressProduct={(prod) => {
              setSelectedProduct(prod);
              if (prod?.id) {
                setProducts((prev) =>
                  prev.map((p) =>
                    p.id === prod.id ? { ...p, viewsCount: Number(p.viewsCount || 0) + 1 } : p
                  )
                );
                trackProductView(prod.id, activeToken);
              }
            }}
            onToggleSave={handleToggleSave}
            onOpenHome={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'enquiries' && (
          <BuyerEnquiriesView
            enquiries={enquiries}
            products={products}
            buyerName={buyerProfile?.businessName || liveUser?.name || 'You'}
            currentUserId={liveUser?.id || user?.id || ''}
            selectedLocation={selectedLocation}
            activeEnquiryId={activeEnquiryId}
            onSelectEnquiry={(id) => setActiveEnquiryId(id)}
            onSendReply={handleSendReply}
            onEditMessage={handleEditMessage}
            onDeleteMessage={handleDeleteMessage}
            onReactMessage={handleReactMessage}
            onInteractionChange={setChatInteracting}
            onOpenProduct={(prod) => setSelectedProduct(prod)}
            onOpenDiscover={() => setActiveTab('discover')}
            onOpenPlan={() => setActiveTab('account')}
            refreshing={refreshing}
            onRefresh={syncBuyerPortalData}
          />
        )}

        {activeTab === 'account' && (
          <BuyerAccountView
            user={liveUser || user}
            buyerProfile={buyerProfile}
            buyerCategories={buyerCategoriesMeta}
            planPrices={livePlanPrices}
            sellersUsedCount={sellersUsedCount}
            slotsLimit={slotsLimit}
            daysRemaining={daysRemaining}
            isExpired={isExpired}
            planExpiresAt={buyerAccess?.planExpiresAt || liveUser?.buyerPlanExpiresAt || null}
            paymentHistory={paymentHistory}
            refreshing={refreshing}
            onRefresh={syncBuyerPortalData}
            onBack={() => setActiveTab('home')}
            onOpenSaved={() => setActiveTab('saved')}
            onSaveProfile={handleSaveProfile}
            onPressAddSellers={handleStartAddSellers}
            onPressRenewPlan={handleStartRenewPlan}
            onOpenNotifications={() => setNotifsOpen(true)}
            onOpenServerConfig={() => setShowConfigModal(true)}
            onSwitchToSeller={onNavigateToGetStarted}
            onLogout={handleLogoutPress}
            requestedSection={accountNavTarget}
          />
        )}
      </View>

      {!preOnboardOnly && (
        <BuyerBottomNav
          activeTab={activeTab}
          onSelectTab={(tab) => {
            if (tab !== 'enquiries' || activeTab === 'enquiries') {
              setActiveEnquiryId(null);
            }
            setActiveTab(tab);
          }}
          savedCount={savedProductIds.length}
          enquiriesCount={unreadNotifCount}
        />
      )}

      {/* Product Detail + Reviews + Connect & Chat */}
      <BuyerProductDetailModal
        visible={Boolean(selectedProduct)}
        product={selectedProduct}
        allProducts={visibleProducts}
        token={activeToken}
        preOnboardOnly={preOnboardOnly}
        buyerType={moqAccess?.buyerType || 'Individual'}
        buyerCategories={buyerCategoriesMeta}
        effectiveMaxKg={moqAccess?.effectiveMaxKg}
        sellerProductCount={selectedSellerProdCount}
        isSaved={
          selectedProduct ? savedProductIds.includes(selectedProduct.id) : false
        }
        hasEnquiry={Boolean(selectedProductEnquiry)}
        hasReviewAccess={hasReviewAccessFromEnquiry(selectedProductEnquiry)}
        contactedSellerIds={unlockedSellers}
        sellersUsedCount={sellersUsedCount}
        slotsLimit={slotsLimit}
        topupPrice={livePlanPrices.buyerTopup10}
        topupSlots={livePlanPrices.buyerTopupSlots}
        isExpired={isExpired}
        defaultDeliveryLocation={selectedLocation !== 'All India' ? selectedLocation : ''}
        onClose={() => setSelectedProduct(null)}
        onToggleSave={handleToggleSave}
        onOpenExistingChat={(prod) => {
          const match = enquiries.find(
            (e) => String(e.productId) === String(prod.id)
          );
          if (match?.id) setActiveEnquiryId(match.id);
          setActiveTab('enquiries');
        }}
        onSubmitEnquiry={handleSubmitEnquiry}
        onSellerUnlocked={handleSellerUnlocked}
        onPressAddSellers={handleStartAddSellers}
        onPressRenewPlan={handleStartRenewPlan}
        onPressStartOnboarding={handleStartBuyerOnboarding}
        onSelectProduct={(prod) => {
          setSelectedProduct(prod);
          if (prod?.id) {
            trackProductView(prod.id, activeToken)
              .then((res) => {
                const realViews = Number(res?.viewsCount ?? res?.data?.viewsCount);
                if (Number.isFinite(realViews) && realViews >= 0) {
                  setProducts((prev) =>
                    prev.map((p) =>
                      p.id === prod.id ? { ...p, viewsCount: realViews, views: realViews } : p
                    )
                  );
                }
              })
              .catch(() => {});
          }
        }}
        onSelectCategory={(catName) => {
          setSelectedProduct(null);
          if (preOnboardOnly) {
            handleStartBuyerOnboarding();
            return;
          }
          setSelectedSellerId(null);
          setSelectedSellerName('');
          setSelectedCategory(catName || 'All');
          setActiveTab('discover');
        }}
        onViewSellerProducts={(sid, sname) => {
          if (preOnboardOnly) {
            handleStartBuyerOnboarding();
            return;
          }
          setSelectedCategory('All');
          setSearchQuery('');
          setSelectedSellerId(sid || null);
          setSelectedSellerName(sname || 'Seller');
          setActiveTab('discover');
        }}
        onRecordQuantityAccess={(info) => recordBuyerQuantityAccess(info, activeToken)}
        onReviewSubmitted={(pid, r) => {
          setRatingsMap((prev) => ({
            ...prev,
            [pid]: {
              averageRating: r.averageRating,
              totalCount: r.totalCount,
            },
          }));
        }}
      />

      {/* Notifications Modal */}
      <BuyerNotificationsModal
        visible={notifsOpen}
        notifications={notifications}
        onClose={() => setNotifsOpen(false)}
        onMarkAllRead={handleMarkAllNotifsRead}
        onOpenNotification={handleOpenNotification}
        onConfirmMoqUpgrade={async () => {
          const res = await confirmBuyerMoqUpgrade(activeToken);
          if (res?.success) {
            await syncBuyerPortalData();
            const nextMax = res?.data?.moqAccess?.effectiveMaxKg || 500;
            Alert.alert(
              'Unlocked!',
              `Products up to ${nextMax >= 999999 ? 'Unlimited' : `${nextMax} kg`} are now visible (your role stays unchanged).`
            );
          } else {
            Alert.alert('Error', res?.error || 'Could not unlock products.');
          }
        }}
      />

      {/* Razorpay Checkouts */}
      {topupOrder && (
        <BuyerCheckout
          order={topupOrder}
          planName={`Add ${livePlanPrices.buyerTopupSlots} More Seller Access Slots (₹${livePlanPrices.buyerTopup10})`}
          onResult={(receipt) => handlePaymentVerified(receipt, false)}
          onCancel={(msg) => {
            setTopupOrder(null);
            if (msg) Alert.alert('Checkout Cancelled', msg);
          }}
        />
      )}

      {renewalOrder && (
        <BuyerCheckout
          order={renewalOrder}
          planName={`Buyer Annual Plan Renewal (₹${livePlanPrices.buyerAnnual})`}
          onResult={(receipt) => handlePaymentVerified(receipt, true)}
          onCancel={(msg) => {
            setRenewalOrder(null);
            if (msg) Alert.alert('Checkout Cancelled', msg);
          }}
        />
      )}

      <ServerConfigModal
        visible={showConfigModal}
        currentUrl={currentUrl}
        onClose={() => setShowConfigModal(false)}
        onSaved={(newUrl) => {
          setCurrentUrl(newUrl);
          syncBuyerPortalData();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BUYER_THEME.bg,
  },
  body: {
    flex: 1,
  },
});
