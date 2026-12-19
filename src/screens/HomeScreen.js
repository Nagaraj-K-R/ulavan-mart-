import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, SafeAreaView, StyleSheet, View } from 'react-native';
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
  fetchBuyerAccess,
  fetchBuyerEnquiries,
  fetchBuyerPaymentHistory,
  fetchBuyerProfile,
  fetchBuyerSavedProducts,
  fetchHeroBanners,
  fetchMarketplaceProducts,
  fetchProductReviews,
  hasReviewAccessFromEnquiry,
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
  user,
  token,
  onLogout,
  onNavigateToGetStarted,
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
  const [selectedLocation, setSelectedLocation] = useState('All India');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [activeEnquiryId, setActiveEnquiryId] = useState(null);
  const [notifsOpen, setNotifsOpen] = useState(false);

  // Razorpay Checkout Orders
  const [topupOrder, setTopupOrder] = useState(null);
  const [renewalOrder, setRenewalOrder] = useState(null);

  const activeToken = token || getSessionCache()?.token || '';

  useEffect(() => {
    setLiveUser(user);
  }, [user]);

  useEffect(() => {
    AsyncStorage.getItem(SEEN_NOTIFS_KEY)
      .then((raw) => {
        if (raw) setSeenNotifsMap(JSON.parse(raw));
      })
      .catch(() => {});
  }, []);

  const syncBuyerPortalData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [
        userRes,
        mktRes,
        clsRes,
        bannerRes,
        enqRes,
        savedRes,
        accRes,
        profRes,
        payRes,
      ] = await Promise.all([
        activeToken ? fetchLiveUser(activeToken).catch(() => null) : Promise.resolve(null),
        fetchMarketplaceProducts({}, activeToken).catch(() => ({ products: [] })),
        fetchLiveClassifications({ role: 'seller', token: activeToken }).catch(() => null),
        fetchHeroBanners(activeToken).catch(() => ({ banners: [], defaultSlides: {} })),
        activeToken ? fetchBuyerEnquiries(activeToken).catch(() => ({ enquiries: [] })) : Promise.resolve({ enquiries: [] }),
        activeToken ? fetchBuyerSavedProducts(activeToken).catch(() => ({ saved: [] })) : Promise.resolve({ saved: [] }),
        activeToken ? fetchBuyerAccess(activeToken).catch(() => ({ access: null })) : Promise.resolve({ access: null }),
        activeToken ? fetchBuyerProfile(activeToken).catch(() => ({ profile: null })) : Promise.resolve({ profile: null }),
        activeToken ? fetchBuyerPaymentHistory(activeToken).catch(() => ({ payments: [] })) : Promise.resolve({ payments: [] }),
      ]);

      if (userRes?.success && userRes.data) {
        setLiveUser((prev) => ({ ...(prev || {}), ...userRes.data }));
        onUserUpdated?.(userRes.data);
      }
      const nextProducts = Array.isArray(mktRes?.products) ? mktRes.products : [];
      setProducts(nextProducts);

      if (clsRes?.success && Array.isArray(clsRes.activeCategories)) {
        setCategories(clsRes.activeCategories);
      }
      setHeroBanners(Array.isArray(bannerRes?.banners) ? bannerRes.banners : []);
      setDefaultSlides(bannerRes?.defaultSlides || {});
      if (bannerRes?.pageTheme) setPageTheme(bannerRes.pageTheme);
      setEnquiries(Array.isArray(enqRes?.enquiries) ? enqRes.enquiries : []);

      const rawSaved = Array.isArray(savedRes?.saved) ? savedRes.saved : [];
      setSavedProductIds(
        rawSaved.map((item) => (typeof item === 'string' ? item : item?.id)).filter(Boolean)
      );

      if (accRes?.access) setBuyerAccess(accRes.access);
      if (profRes?.profile) {
        setBuyerProfile(profRes.profile);
        if (selectedLocation === 'All India') {
          const profCity = profRes.profile.city || profRes.profile.district;
          if (profCity) setSelectedLocation(profCity);
        }
      }
      setPaymentHistory(Array.isArray(payRes?.payments) ? payRes.payments : []);

      // Hydrate live product ratings
      if (nextProducts.length > 0) {
        Promise.all(
          nextProducts.slice(0, 30).map((p) =>
            fetchProductReviews(p.id, activeToken)
              .then((r) => (r.success ? { id: p.id, ...r } : null))
              .catch(() => null)
          )
        ).then((results) => {
          const map = {};
          for (const item of results) {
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
        });
      }
    } finally {
      setRefreshing(false);
    }
  }, [activeToken, onUserUpdated, selectedLocation]);

  useEffect(() => {
    syncBuyerPortalData();
  }, [syncBuyerPortalData]);

  // Poll enquiries every 5s while on Enquiries tab or viewing a product
  useEffect(() => {
    if (!activeToken) return undefined;
    if (activeTab !== 'enquiries' && !selectedProduct) return undefined;
    const timer = setInterval(() => {
      fetchBuyerEnquiries(activeToken)
        .then((r) => {
          if (r.success && Array.isArray(r.enquiries)) {
            setEnquiries(r.enquiries);
          }
        })
        .catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [activeTab, selectedProduct, activeToken]);

  const approval = resolveRoleApproval(liveUser || user, 'buyer');

  // Derived Buyer Access & Slots
  const slotsLimit = Number(buyerAccess?.slotsLimit ?? 10);
  const unlockedSellers = useMemo(() => {
    const fromAccess = Array.isArray(buyerAccess?.unlockedSellers)
      ? buyerAccess.unlockedSellers
      : [];
    const fromEnqs = enquiries.map((e) => e.sellerId).filter(Boolean);
    return Array.from(new Set([...fromAccess, ...fromEnqs].map(String)));
  }, [buyerAccess, enquiries]);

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
    if (buyerAccess?.moqAccess) return buyerAccess.moqAccess;
    const bt = buyerProfile?.buyerType || 'Individual';
    const norm = String(bt).toLowerCase();
    const baseMax = norm.includes('individual')
      ? 20
      : norm.includes('reseller') || norm.includes('retail')
      ? 100
      : norm.includes('business') ||
        norm.includes('wholesale') ||
        norm.includes('trader') ||
        norm.includes('bakery') ||
        norm.includes('hotel')
      ? 500
      : 999999;
    return {
      buyerType: bt,
      baseMaxKg: baseMax,
      unlockedMaxKg: 0,
      effectiveMaxKg: baseMax,
      pendingMoqUpgrade: null,
    };
  }, [buyerAccess, buyerProfile]);

  const visibleProducts = useMemo(() => {
    const maxKg = Number(moqAccess?.effectiveMaxKg || 20);
    return products.filter((prod) => {
      const rawQty = Number(prod?.moq?.quantity ?? prod?.moqQty ?? 1) || 1;
      const u = String(prod?.moq?.unit || prod?.unit || 'kg').trim().toLowerCase();
      const qtyInKg =
        u === 'ton' || u === 'tons' || u === 'tonne'
          ? rawQty * 1000
          : u === 'quintal'
          ? rawQty * 100
          : u === 'g' || u === 'gram' || u === 'grams'
          ? rawQty / 1000
          : rawQty;
      return qtyInKg <= maxKg;
    });
  }, [products, moqAccess]);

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

  const handleToggleSave = async (productId) => {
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
      Alert.alert('Payment Error', res?.error || 'Could not initiate +10 Sellers order.');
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
        ? '10 Seller slots are active for 365 days.'
        : '10 more Seller slots have been added to your account.'
    );
  };

  const handleSubmitEnquiry = async (payload) => {
    const res = await submitBuyerEnquiry(payload, activeToken);
    if (res?.success) {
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

  const handleMarkAllNotifsRead = async () => {
    const nextMap = { ...seenNotifsMap };
    for (const n of notifications) {
      nextMap[n.id] = n.sig;
    }
    setSeenNotifsMap(nextMap);
    await AsyncStorage.setItem(SEEN_NOTIFS_KEY, JSON.stringify(nextMap)).catch(() => {});
  };

  const handleOpenNotification = async (notif) => {
    const nextMap = { ...seenNotifsMap, [notif.id]: notif.sig };
    setSeenNotifsMap(nextMap);
    AsyncStorage.setItem(SEEN_NOTIFS_KEY, JSON.stringify(nextMap)).catch(() => {});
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

  if (approval.blocked) {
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
    ? enquiries.find(
        (e) =>
          String(e.productId) === String(selectedProduct.id) ||
          String(e.sellerId) === getProductSellerId(selectedProduct)
      )
    : null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <BuyerHeader
        selectedLocation={selectedLocation}
        availableLocations={availableLocations}
        onSelectLocation={(loc) => setSelectedLocation(loc)}
        unreadNotifCount={unreadNotifCount}
        onPressNotifications={() => setNotifsOpen(true)}
        onPressSearch={() => setActiveTab('discover')}
        onLongPressLogo={() => setShowConfigModal(true)}
      />

      <View style={styles.body}>
        {activeTab === 'home' && (
          <BuyerHomeView
            products={visibleProducts}
            categories={categories}
            savedProductIds={savedProductIds}
            ratingsMap={ratingsMap}
            heroBanners={heroBanners}
            defaultSlides={defaultSlides}
            pageTheme={pageTheme}
            sellersUsedCount={unlockedSellers.length}
            slotsLimit={slotsLimit}
            isExpired={isExpired}
            refreshing={refreshing}
            onRefresh={syncBuyerPortalData}
            onSelectCategory={(catName) => {
              setSelectedCategory(catName);
              setActiveTab('discover');
            }}
            onOpenDiscover={() => {
              setSelectedCategory('All');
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
            onSelectLocation={(loc) =>
              setSelectedLocation(loc === 'All' ? 'All India' : loc)
            }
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
          />
        )}

        {activeTab === 'saved' && (
          <BuyerSavedView
            products={products}
            savedProductIds={savedProductIds}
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
            onOpenDiscover={() => setActiveTab('discover')}
            onOpenHome={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'enquiries' && (
          <BuyerEnquiriesView
            enquiries={enquiries}
            products={products}
            buyerName={buyerProfile?.businessName || liveUser?.name || 'You'}
            selectedLocation={selectedLocation}
            activeEnquiryId={activeEnquiryId}
            onSelectEnquiry={(id) => setActiveEnquiryId(id)}
            onSendReply={handleSendReply}
            onOpenProduct={(prod) => setSelectedProduct(prod)}
            onOpenDiscover={() => setActiveTab('discover')}
            refreshing={refreshing}
            onRefresh={syncBuyerPortalData}
          />
        )}

        {activeTab === 'account' && (
          <BuyerAccountView
            user={liveUser || user}
            buyerProfile={buyerProfile}
            sellersUsedCount={unlockedSellers.length}
            slotsLimit={slotsLimit}
            daysRemaining={daysRemaining}
            isExpired={isExpired}
            paymentHistory={paymentHistory}
            refreshing={refreshing}
            onRefresh={syncBuyerPortalData}
            onSaveProfile={handleSaveProfile}
            onPressAddSellers={handleStartAddSellers}
            onPressRenewPlan={handleStartRenewPlan}
            onOpenNotifications={() => setNotifsOpen(true)}
            onOpenServerConfig={() => setShowConfigModal(true)}
            onSwitchToSeller={onNavigateToGetStarted}
            onLogout={handleLogoutPress}
          />
        )}
      </View>

      <BuyerBottomNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab !== 'enquiries') setActiveEnquiryId(null);
          setActiveTab(tab);
        }}
        savedCount={savedProductIds.length}
        enquiriesCount={unreadNotifCount}
      />

      {/* Product Detail + Reviews + Connect & Chat */}
      <BuyerProductDetailModal
        visible={Boolean(selectedProduct)}
        product={selectedProduct}
        token={activeToken}
        isSaved={
          selectedProduct ? savedProductIds.includes(selectedProduct.id) : false
        }
        hasEnquiry={Boolean(selectedProductEnquiry)}
        hasReviewAccess={hasReviewAccessFromEnquiry(selectedProductEnquiry)}
        contactedSellerIds={unlockedSellers}
        sellersUsedCount={unlockedSellers.length}
        slotsLimit={slotsLimit}
        isExpired={isExpired}
        defaultDeliveryLocation={selectedLocation !== 'All India' ? selectedLocation : ''}
        onClose={() => setSelectedProduct(null)}
        onToggleSave={handleToggleSave}
        onOpenExistingChat={(prod) => {
          const match = enquiries.find(
            (e) =>
              String(e.productId) === String(prod.id) ||
              String(e.sellerId) === getProductSellerId(prod)
          );
          if (match?.id) setActiveEnquiryId(match.id);
          setActiveTab('enquiries');
        }}
        onSubmitEnquiry={handleSubmitEnquiry}
        onPressAddSellers={handleStartAddSellers}
        onPressRenewPlan={handleStartRenewPlan}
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
          planName="Add 10 More Seller Access Slots (₹10)"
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
          planName="Buyer Annual Plan Renewal (₹365)"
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
    </SafeAreaView>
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
