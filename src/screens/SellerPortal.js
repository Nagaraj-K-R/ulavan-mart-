import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  BackHandler,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SELLER_CREAM,
  SELLER_DARK_GREEN,
  SELLER_GREEN,
  SellerDrawerModal,
  SellerIcon,
  SellerTopHeader,
} from '../components/seller/SellerUiKit';
import ApprovalGateView from '../components/ApprovalGateView';
import SellerDashboardView from '../components/seller/SellerDashboardView';
import SellerHomeView from '../components/seller/SellerHomeView';
import SellerProductsView from '../components/seller/SellerProductsView';
import SellerAddProductView from '../components/seller/SellerAddProductView';
import SellerEnquiriesView from '../components/seller/SellerEnquiriesView';
import SellerSubscriptionView from '../components/seller/SellerSubscriptionView';
import SellerNotificationsView from '../components/seller/notifications/SellerNotificationsView';
import SellerProfileView from '../components/seller/SellerProfileView';
import {
  buildSellerProfileSummary,
  deleteSellerProduct,
  fetchMarketplaceProducts,
  fetchSellerDashboard,
  fetchSellerEnquiries,
  fetchSellerNotifications,
  fetchSellerPaymentHistory,
  fetchSellerPlans,
  fetchSellerProducts,
  fetchSellerUnlockedCategories,
  markSellerNotificationsRead,
  normalizeSellerEnquiry,
  normalizeSellerNotification,
  normalizeSellerProduct,
  respondToSellerEnquiry,
  toggleSellerProductStatus,
} from '../services/sellerPortalApi';
import { clearSessionCache, fetchLiveUser, getSessionCache } from '../services/authService';
import { resolveRoleApproval } from '../services/approvalStatus';
import {
  fetchLiveClassifications,
  getCachedClassifications,
} from '../services/categorySyncService';

export default function SellerPortal({
  user,
  token,
  onLogout,
  onNavigateToGetStarted,
  onOpenSellerOnboarding,
  onUserUpdated,
}) {
  const [activeTab, setActiveTab] = useState('home'); // home | dashboard | products | addProduct | enquiries | subscription | notifications | profile
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);

  const [liveUser, setLiveUser] = useState(user);
  const [dashboardData, setDashboardData] = useState(null);
  const [planInfo, setPlanInfo] = useState(null);
  const [products, setProducts] = useState([]);
  const [marketplaceProducts, setMarketplaceProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState('');
  const [enquiries, setEnquiries] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);

  const [editingProduct, setEditingProduct] = useState(null);
  const [unlockCategoryTarget, setUnlockCategoryTarget] = useState(null);
  const [productStatusFilter, setProductStatusFilter] = useState('All statuses');
  const [todayKey, setTodayKey] = useState(() => new Date().toDateString());
  const [localActivatedAt, setLocalActivatedAt] = useState(null);

  const scrollRef = useRef(null);
  const activeToken = token || getSessionCache()?.token || '';
  const mergedUser = useMemo(
    () => ({ ...(user || {}), ...(liveUser || {}) }),
    [user, liveUser]
  );

  const sellerStorageId = String(
    mergedUser?.id || mergedUser?.userId || mergedUser?.email || 'default'
  ).toLowerCase();
  const activationStorageKey = `@ulavan_seller_pass_activated_at_${sellerStorageId}`;

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(activationStorageKey)
      .then((saved) => {
        if (!active) return;
        if (saved) {
          setLocalActivatedAt(saved);
        } else {
          const nowIso = new Date().toISOString();
          setLocalActivatedAt(nowIso);
          AsyncStorage.setItem(activationStorageKey, nowIso).catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activationStorageKey]);

  const profile = useMemo(
    () =>
      buildSellerProfileSummary(
        mergedUser,
        dashboardData,
        planInfo,
        categories,
        paymentHistory,
        localActivatedAt
      ),
    [mergedUser, dashboardData, planInfo, categories, paymentHistory, localActivatedAt, todayKey]
  );

  const syncSellerCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError('');
    try {
      const cached = await getCachedClassifications('seller');
      if (cached.length > 0) {
        setCategories((prev) => (prev.length > 0 ? prev : cached));
      }
      const res = await fetchLiveClassifications({ role: 'seller', token: activeToken });
      if (res.success) {
        setCategories(res.activeCategories);
        setCategoriesError(res.fromCache ? res.error : '');
      } else {
        setCategoriesError(res.error || 'Could not load categories from server.');
      }
      return res;
    } finally {
      setCategoriesLoading(false);
    }
  }, [activeToken]);

  const syncAllSellerData = useCallback(async () => {
    const sellerId = mergedUser?.id || mergedUser?.userId;
    setTodayKey(new Date().toDateString());
    setProductsLoading(true);
    try {
      const [
        liveUserRes,
        dashRes,
        planRes,
        prodRes,
        liveClassRes,
        enqRes,
        notifRes,
        historyRes,
        unlockedRes,
        mktProdRes,
      ] = await Promise.all([
        fetchLiveUser(activeToken),
        fetchSellerDashboard(activeToken, mergedUser),
        fetchSellerPlans(activeToken),
        fetchSellerProducts({}, activeToken, sellerId),
        syncSellerCategories(),
        fetchSellerEnquiries(sellerId, activeToken),
        fetchSellerNotifications(sellerId, activeToken),
        fetchSellerPaymentHistory(activeToken, mergedUser),
        fetchSellerUnlockedCategories(activeToken, sellerId).catch(() => ({ categories: [] })),
        fetchMarketplaceProducts({}, activeToken).catch(() => []),
      ]);

      const unlockedNames = Array.isArray(unlockedRes?.categories)
        ? unlockedRes.categories
            .map((c) => (typeof c === 'string' ? c : c?.name || c?.code || ''))
            .filter(Boolean)
        : [];

      const resolvedLiveUser =
        liveUserRes?.success && liveUserRes.data
          ? { ...(dashRes.liveUser || {}), ...liveUserRes.data }
          : dashRes.liveUser;

      if (resolvedLiveUser || unlockedNames.length > 0) {
        const mergedUnlocked = Array.from(
          new Set([
            ...(Array.isArray(resolvedLiveUser?.unlockedCategories)
              ? resolvedLiveUser.unlockedCategories
              : []),
            ...unlockedNames,
          ])
        );
        const nextUser = {
          ...(resolvedLiveUser || {}),
          ...(mergedUnlocked.length > 0 ? { unlockedCategories: mergedUnlocked } : {}),
        };
        setLiveUser((prev) => ({ ...(prev || {}), ...nextUser }));
        onUserUpdated?.(nextUser);
      }
      const dash = dashRes.dashboard || null;
      if (dash) {
        setDashboardData(dash);
      }
      if (planRes) {
        setPlanInfo(planRes);
      }
      const dashFallbackProducts = Array.isArray(dash?.products)
        ? dash.products.map(normalizeSellerProduct)
        : Array.isArray(dash?.recentProducts)
          ? dash.recentProducts.map(normalizeSellerProduct)
          : [];
      if (prodRes.success) {
        setProducts(prodRes.data.length > 0 ? prodRes.data : dashFallbackProducts);
      } else if (dashFallbackProducts.length > 0) {
        setProducts(dashFallbackProducts);
      }

      if (liveClassRes?.success && Array.isArray(liveClassRes.activeCategories)) {
        setCategories(liveClassRes.activeCategories);
      }

      const dashFallbackEnquiries = Array.isArray(dash?.enquiries)
        ? dash.enquiries.map(normalizeSellerEnquiry)
        : Array.isArray(dash?.recentEnquiries)
          ? dash.recentEnquiries.map(normalizeSellerEnquiry)
          : [];
      if (Array.isArray(enqRes) && enqRes.length > 0) {
        setEnquiries(enqRes);
      } else if (dashFallbackEnquiries.length > 0) {
        setEnquiries(dashFallbackEnquiries);
      } else if (Array.isArray(enqRes)) {
        setEnquiries(enqRes);
      }

      const dashFallbackNotifs = Array.isArray(dash?.notifications)
        ? dash.notifications.map(normalizeSellerNotification)
        : Array.isArray(dash?.recentNotifications)
          ? dash.recentNotifications.map(normalizeSellerNotification)
          : [];
      if (Array.isArray(notifRes) && notifRes.length > 0) {
        setNotifications(notifRes);
      } else if (dashFallbackNotifs.length > 0) {
        setNotifications(dashFallbackNotifs);
      } else if (Array.isArray(notifRes)) {
        setNotifications(notifRes);
      }

      if (Array.isArray(historyRes)) {
        setPaymentHistory(historyRes);
      }
      if (Array.isArray(mktProdRes)) {
        setMarketplaceProducts(mktProdRes);
      } else if (Array.isArray(mktProdRes?.products)) {
        setMarketplaceProducts(mktProdRes.products);
      } else if (Array.isArray(mktProdRes?.data)) {
        setMarketplaceProducts(mktProdRes.data);
      }
    } finally {
      setProductsLoading(false);
    }
  }, [activeToken, mergedUser?.id, syncSellerCategories]);

  useEffect(() => {
    syncAllSellerData();

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setTodayKey(new Date().toDateString());
        syncAllSellerData();
      }
    });
    return () => {
      sub?.remove?.();
    };
  }, [syncAllSellerData]);

  const navigate = useCallback((tab) => {
    if (tab !== 'addProduct') setEditingProduct(null);
    if (tab === 'products') setProductStatusFilter('All statuses');
    setActiveTab(tab);
    if (['addProduct', 'products', 'profile'].includes(tab)) {
      syncSellerCategories();
    }
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [syncSellerCategories]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (activeTab === 'addProduct') {
        navigate('products');
        return true;
      }
      if (activeTab !== 'dashboard') {
        navigate('dashboard');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [drawerOpen, activeTab, navigate]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await syncAllSellerData();
    setRefreshing(false);
  };

  useEffect(() => {
    if (activeTab !== 'enquiries') return;
    const timer = setInterval(async () => {
      const sellerId = mergedUser?.id || mergedUser?.userId || user?.id;
      const enqList = await fetchSellerEnquiries(sellerId, activeToken).catch(() => null);
      if (Array.isArray(enqList)) {
        setEnquiries(enqList);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [activeTab, activeToken, mergedUser?.id, mergedUser?.userId, user?.id]);

  const handleLogout = () => {
    clearSessionCache();
    onLogout?.();
  };

  const unreadNotifCount = notifications.filter((n) => n.unread).length;
  const newEnqCount = enquiries.filter((e) => e.status === 'New').length;
  const sellerApproval = resolveRoleApproval(mergedUser, 'seller');

  if (sellerApproval.blocked) {
    return (
      <ApprovalGateView
        role="seller"
        status={sellerApproval.status}
        message={sellerApproval.noticeMessage}
        refreshing={refreshing || productsLoading}
        onRefresh={handleRefresh}
        onBackToRoles={onNavigateToGetStarted}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <View style={s.screen}>
      <SellerTopHeader
        initials={profile.avatarInitials}
        enquiryCount={newEnqCount}
        notificationCount={unreadNotifCount}
        enquiries={enquiries}
        notifications={notifications}
        onOpenDrawer={() => setDrawerOpen(true)}
        onNavigate={navigate}
      />

      <ScrollView
        ref={scrollRef}
        style={s.scroll}
        contentContainerStyle={[
          s.scrollContent,
          activeTab === 'home' && s.scrollContentFullBleed,
        ]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {activeTab === 'home' && (
          <SellerHomeView
            profile={profile}
            categories={categories}
            products={marketplaceProducts.length > 0 ? marketplaceProducts : products}
            onNavigate={navigate}
          />
        )}

        {activeTab === 'dashboard' && (
          <SellerDashboardView
            profile={profile}
            products={products}
            enquiries={enquiries}
            notifications={notifications}
            dashboardData={dashboardData}
            onNavigate={navigate}
            onNavigateProductsWithStatus={(status) => {
              setProductStatusFilter(status || 'All statuses');
              setEditingProduct(null);
              setActiveTab('products');
              scrollRef.current?.scrollTo({ y: 0, animated: false });
            }}
            onSwitchRole={onNavigateToGetStarted}
          />
        )}

        {activeTab === 'products' && (
          <SellerProductsView
            products={products}
            profile={profile}
            categories={categories}
            categoriesLoading={categoriesLoading}
            categoriesError={categoriesError}
            onRetryCategories={syncSellerCategories}
            loading={productsLoading}
            initialStatusFilter={productStatusFilter}
            onUnlockClassification={(targetCategory) => {
              setUnlockCategoryTarget(targetCategory);
              navigate('subscription');
            }}
            onAddProduct={() => {
              setEditingProduct(null);
              setActiveTab('addProduct');
              scrollRef.current?.scrollTo({ y: 0, animated: false });
            }}
            onEditProduct={(prod) => {
              setEditingProduct(prod);
              setActiveTab('addProduct');
              scrollRef.current?.scrollTo({ y: 0, animated: false });
            }}
            onToggleStatus={async (id, nextStatus) => {
              const res = await toggleSellerProductStatus(
                id,
                nextStatus,
                activeToken,
                profile.id
              );
              if (res.success) await syncAllSellerData();
            }}
            onDeleteProduct={async (id) => {
              const res = await deleteSellerProduct(id, activeToken, profile.id);
              if (res.success) await syncAllSellerData();
            }}
            onRefresh={syncAllSellerData}
          />
        )}

        {activeTab === 'addProduct' && (
          <SellerAddProductView
            editingProduct={editingProduct}
            profile={profile}
            categories={categories}
            categoriesLoading={categoriesLoading}
            categoriesError={categoriesError}
            onRetryCategories={syncSellerCategories}
            token={activeToken}
            sellerId={profile.id}
            onSaved={async () => {
              setEditingProduct(null);
              await syncAllSellerData();
              navigate('products');
            }}
            onCancel={() => {
              setEditingProduct(null);
              navigate('products');
            }}
            onUnlockClassification={(targetCategory) => {
              setUnlockCategoryTarget(targetCategory);
              navigate('subscription');
            }}
          />
        )}

        {activeTab === 'enquiries' && (
          <SellerEnquiriesView
            enquiries={enquiries}
            onSendResponse={async (id, text) => {
              const res = await respondToSellerEnquiry(
                id,
                text,
                activeToken,
                profile.id
              );
              setEnquiries((prev) =>
                prev.map((item) =>
                  item.id === id ? { ...item, status: 'Replied' } : item
                )
              );
              if (res.success) await syncAllSellerData();
            }}
          />
        )}

        {(activeTab === 'subscription' || activeTab === 'billing') && (
          <SellerSubscriptionView
            mode={activeTab}
            initialUnlockCategory={unlockCategoryTarget}
            profile={profile}
            paymentHistory={paymentHistory}
            categories={categories}
            token={activeToken}
            onScrollToHistory={(y) =>
              scrollRef.current?.scrollTo({ y, animated: true })
            }
            onUnlockClassification={(cat) => {
              setUnlockCategoryTarget(cat);
              navigate('subscription');
            }}
            onBackToAddProduct={() => {
              setUnlockCategoryTarget(null);
              navigate('addProduct');
            }}
            onAddProductForCategory={(cat) => {
              setEditingProduct({ category: cat });
              navigate('addProduct');
            }}
            onSwitchTab={(tab) => {
              setUnlockCategoryTarget(null);
              navigate(tab);
            }}
            onPaymentCompleted={async () => {
              setUnlockCategoryTarget(null);
              await syncAllSellerData();
            }}
          />
        )}

        {activeTab === 'notifications' && (
          <SellerNotificationsView
            notifications={notifications}
            onMarkAllRead={async () => {
              setNotifications((prev) =>
                prev.map((n) => ({ ...n, unread: false }))
              );
              await markSellerNotificationsRead(activeToken, profile.id);
            }}
            onToggleRead={(id) =>
              setNotifications((prev) =>
                prev.map((n) =>
                  n.id === id ? { ...n, unread: !n.unread } : n
                )
              )
            }
          />
        )}

        {(activeTab === 'profile' || activeTab === 'settings') && (
          <SellerProfileView
            mode={activeTab}
            profile={profile}
            user={mergedUser}
            token={activeToken}
            categories={categories}
            categoriesLoading={categoriesLoading}
            categoriesError={categoriesError}
            onRetryCategories={syncSellerCategories}
            onNavigateTab={(tab) => navigate(tab)}
            onUnlockMore={() => navigate('subscription')}
            onProfileSaved={async (updatedForm) => {
              setLiveUser((prev) => ({
                ...(prev || {}),
                email: updatedForm.email || prev?.email,
                mobile:
                  String(updatedForm.phone || '').replace(/\D/g, '') ||
                  prev?.mobile,
                useAsBuyerToo: updatedForm.useAsBuyerToo,
                showPhoneToBuyers: updatedForm.showPhoneToBuyers,
                notificationChannels: updatedForm.notificationChannels,
                ...(Array.isArray(updatedForm.documents) && updatedForm.documents.length > 0
                  ? { documents: updatedForm.documents }
                  : {}),
                sellerData: {
                  ...(prev?.sellerData || {}),
                  sellerType: updatedForm.sellerType,
                  businessName: updatedForm.businessName,
                  otherActivity: updatedForm.businessDetails,
                  farmAddress: updatedForm.address,
                  district: updatedForm.district,
                  village: updatedForm.city,
                  state: updatedForm.state,
                  pinCode: updatedForm.pinCode,
                  farmerCrops: updatedForm.categories,
                  onboardingDetails: updatedForm.onboardingDetails,
                  complianceAnswers: updatedForm.complianceAnswers,
                  gstin: updatedForm.gstin,
                },
              }));
              await syncAllSellerData();
            }}
            onSwitchToBuyer={onNavigateToGetStarted}
            onLogout={handleLogout}
          />
        )}
      </ScrollView>

      {/* Bottom Sticky Seller Bar — matches Website Mobile View */}
      <View style={s.bottomBar}>
        {[
          { key: 'home', label: 'Home', icon: 'home' },
          { key: 'dashboard', label: 'Dashboard', icon: 'store' },
          { key: 'addProduct', label: 'Add', isAdd: true },
          { key: 'products', label: 'Products', icon: 'box' },
          { key: 'enquiries', label: 'Enquiries', icon: 'mail', badge: newEnqCount },
        ].map((item) => {
          const isActive = activeTab === item.key;
          if (item.isAdd) {
            return (
              <TouchableOpacity
                key={item.key}
                style={s.bottomAddWrap}
                onPress={() => {
                  setEditingProduct(null);
                  navigate('addProduct');
                }}
                activeOpacity={0.85}
              >
                <View style={s.bottomAddCircle}>
                  <Text style={s.bottomAddPlus}>+</Text>
                </View>
                <Text style={[s.bottomLabel, isActive && s.bottomLabelActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          }
          return (
            <TouchableOpacity
              key={item.key}
              style={s.bottomItem}
              onPress={() => navigate(item.key)}
              activeOpacity={0.8}
            >
              <View style={{ position: 'relative' }}>
                <SellerIcon
                  name={item.icon}
                  color={isActive ? SELLER_GREEN : '#64748B'}
                  size={18}
                />
                {item.badge > 0 && (
                  <View style={s.bottomBadge}>
                    <Text style={s.bottomBadgeText}>{item.badge}</Text>
                  </View>
                )}
              </View>
              <Text style={[s.bottomLabel, isActive && s.bottomLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <SellerDrawerModal
        visible={drawerOpen}
        activeScreen={activeTab}
        sellerName={profile.businessName || 'Seller'}
        sellerType={profile.sellerType || 'Seller Account'}
        initials={profile.avatarInitials}
        enquiryCount={newEnqCount}
        notificationCount={unreadNotifCount}
        onClose={() => setDrawerOpen(false)}
        onSelectScreen={navigate}
        onSwitchRole={onNavigateToGetStarted}
        onLogout={handleLogout}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: SELLER_CREAM,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'android' ? 84 : 74,
  },
  scrollContentFullBleed: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: Platform.OS === 'android' ? 80 : 70,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2ECE0',
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 24 : 52,
    paddingHorizontal: 6,
  },
  bottomItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  bottomAddWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
    gap: 2,
  },
  bottomAddCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: SELLER_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    elevation: 4,
  },
  bottomAddPlus: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 24,
  },
  bottomLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
  },
  bottomLabelActive: {
    color: SELLER_DARK_GREEN,
    fontWeight: '800',
  },
  bottomBadge: {
    position: 'absolute',
    top: -5,
    right: -8,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#279D35',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bottomBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
});
