import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { fetchProductReviews, resolveMediaUrl } from '../../services/sellerPortalApi';
import { getSessionCache } from '../../services/authService';
import {
  SELLER_CREAM,
  SELLER_DARK_GREEN,
  SELLER_GREEN,
  SellerIcon,
  StatusPill,
} from './SellerUiKit';

const STATUS_OPTIONS = [
  'All statuses',
  'Published',
  'Approved',
  'Under Review',
  'Draft',
  'Inactive',
  'Rejected',
];

const SORT_OPTIONS = ['Latest First', 'Name A-Z'];

const AVAILABILITY_OPTIONS = [
  'All',
  'Available',
  'Limited availability',
  'Out of stock',
];

export default function SellerProductsView({
  products = [],
  profile = null,
  token = '',
  categories = [],
  categoriesLoading = false,
  categoriesError = '',
  onRetryCategories,
  loading = false,
  initialStatusFilter = 'All statuses',
  onAddProduct,
  onEditProduct,
  onToggleStatus,
  onDeleteProduct,
  onRefresh,
}) {
  const [searchName, setSearchName] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('All categories');
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter || 'All statuses');
  const [availabilityFilter, setAvailabilityFilter] = useState('All');
  const [activeSubTab, setActiveSubTab] = useState('all'); // 'all' | 'active' | 'pending' | 'inactive'
  const [sortBy, setSortBy] = useState('Latest First');
  const [pickerType, setPickerType] = useState(null); // 'category' | 'status' | 'sort' | 'availability'
  const [viewProduct, setViewProduct] = useState(null);
  const [activeViewImgIdx, setActiveViewImgIdx] = useState(0);
  const [previewCertDoc, setPreviewCertDoc] = useState(null);
  const [showAllViewReviews, setShowAllViewReviews] = useState(false);
  const [viewReviewsData, setViewReviewsData] = useState({
    loading: false,
    averageRating: 0,
    totalCount: 0,
    reviews: [],
  });

  useEffect(() => {
    setActiveViewImgIdx(0);
    setPreviewCertDoc(null);
    setShowAllViewReviews(false);
    if (!viewProduct?.id) {
      setViewReviewsData({ loading: false, averageRating: 0, totalCount: 0, reviews: [] });
      return;
    }
    let alive = true;
    setViewReviewsData({
      loading: true,
      averageRating: Number(viewProduct.averageRating || 0),
      totalCount: Number(viewProduct.reviewCount || 0),
      reviews: [],
    });
    const activeToken = token || getSessionCache()?.token || '';
    fetchProductReviews(viewProduct.id, activeToken)
      .then((res) => {
        if (!alive) return;
        if (res?.success) {
          setViewReviewsData({
            loading: false,
            averageRating: Number(res.averageRating || 0),
            totalCount: Number(res.totalCount || res.reviews?.length || 0),
            reviews: Array.isArray(res.reviews) ? res.reviews : [],
          });
        } else {
          setViewReviewsData((prev) => ({ ...prev, loading: false }));
        }
      })
      .catch(() => {
        if (alive) setViewReviewsData((prev) => ({ ...prev, loading: false }));
      });
    return () => {
      alive = false;
    };
  }, [viewProduct?.id, token]);

  React.useEffect(() => {
    if (initialStatusFilter) setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  const unlockedCategories = useMemo(
    () =>
      Array.isArray(profile?.unlockedCategories) && profile.unlockedCategories.length > 0
        ? profile.unlockedCategories
        : Array.isArray(profile?.sellerTypes) && profile.sellerTypes.length > 0
          ? profile.sellerTypes
          : profile?.sellerType
            ? [profile.sellerType]
            : [],
    [profile]
  );

  const hasActiveFilters =
    categoryFilter !== 'All categories' ||
    statusFilter !== 'All statuses' ||
    availabilityFilter !== 'All';

  const categoryResolution = useMemo(() => {
    const unlockedNormSet = new Set(
      unlockedCategories.map((u) => String(u || '').trim().toLowerCase()).filter(Boolean)
    );
    const productCats = products.map((p) => String(p.category || '').trim()).filter(Boolean);
    const productCatSet = new Set(productCats.map((c) => c.toLowerCase()));

    const catByKey = new Map();
    const activeCats = [];
    for (const cat of Array.isArray(categories) ? categories : []) {
      if (!cat) continue;
      const display = String(cat.name || cat.code || '').trim();
      const active = String(cat.status || 'Active').toLowerCase() === 'active';
      if (display) {
        for (const key of [cat.id, cat.code, cat.name]) {
          const normKey = String(key || '').trim().toLowerCase();
          if (normKey) catByKey.set(normKey, { display, active });
        }
      }
      if (active && display) activeCats.push(cat);
    }

    const isUnlocked = (cat) => {
      const candidates = [cat?.name, cat?.code, cat?.id]
        .map((v) => String(v || '').trim().toLowerCase())
        .filter(Boolean);
      return candidates.some((c) => unlockedNormSet.has(c) || productCatSet.has(c));
    };

    const options = [{ value: 'All categories', label: 'All categories' }];
    const seen = new Set(['all categories']);

    for (const cat of activeCats) {
      if (!isUnlocked(cat)) continue;
      const label = String(cat.name || cat.code || '').trim();
      const norm = label.toLowerCase();
      if (!label || seen.has(norm)) continue;
      seen.add(norm);
      options.push({ value: label, label });
    }

    for (const rawUnlocked of unlockedCategories) {
      const clean = String(rawUnlocked || '').trim();
      if (!clean) continue;
      const mapped = catByKey.get(clean.toLowerCase());
      if (mapped && !mapped.active) continue;
      const label = mapped ? mapped.display : clean;
      const norm = label.toLowerCase();
      if (!seen.has(norm)) {
        seen.add(norm);
        options.push({ value: label, label });
      }
    }

    for (const pCat of productCats) {
      const mapped = catByKey.get(pCat.toLowerCase());
      const label = mapped ? mapped.display : pCat;
      const norm = label.toLowerCase();
      if (!seen.has(norm)) {
        seen.add(norm);
        options.push({ value: label, label });
      }
    }

    return { options, catByKey };
  }, [categories, products, unlockedCategories]);

  const categoryOptions = categoryResolution.options;

  const kpiCounts = useMemo(() => {
    let active = 0;
    let pending = 0;
    let inactive = 0;
    for (const p of products) {
      const st = String(p?.listingStatus || p?.status || '').toLowerCase();
      if (st === 'published' || st === 'approved' || st === 'active') {
        active += 1;
      } else if (st === 'submitted' || st === 'under review' || st === 'in review' || st === 'pending') {
        pending += 1;
      } else {
        inactive += 1;
      }
    }
    return {
      total: products.length,
      active,
      pending,
      inactive,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const selectedNorm = String(categoryFilter || '').trim().toLowerCase();
    const list = products.filter((item) => {
      const st = String(item?.listingStatus || item?.status || '').toLowerCase();
      if (activeSubTab === 'active') {
        if (st !== 'published' && st !== 'approved' && st !== 'active') return false;
      } else if (activeSubTab === 'pending') {
        if (st !== 'submitted' && st !== 'under review' && st !== 'in review' && st !== 'pending') {
          return false;
        }
      } else if (activeSubTab === 'inactive') {
        if (
          st === 'published' ||
          st === 'approved' ||
          st === 'active' ||
          st === 'submitted' ||
          st === 'under review' ||
          st === 'in review' ||
          st === 'pending'
        ) {
          return false;
        }
      }
      if (
        searchName &&
        !String(item.name || '').toLowerCase().includes(searchName.toLowerCase()) &&
        !String(item.type || '').toLowerCase().includes(searchName.toLowerCase())
      ) {
        return false;
      }
      if (categoryFilter !== 'All categories') {
        const rawItemCat = String(item.category || '').trim();
        const mappedItemCat = categoryResolution.catByKey.get(rawItemCat.toLowerCase())?.display;
        const matchesDirect = rawItemCat.toLowerCase() === selectedNorm;
        const matchesMapped = mappedItemCat && mappedItemCat.toLowerCase() === selectedNorm;
        if (!matchesDirect && !matchesMapped) {
          return false;
        }
      }
      if (statusFilter !== 'All statuses') {
        const itemSt = String(item.listingStatus || item.status || '').trim().toLowerCase();
        const filterSt = String(statusFilter || '').trim().toLowerCase();
        if (filterSt === 'under review') {
          if (itemSt !== 'under review' && itemSt !== 'submitted' && itemSt !== 'in review') return false;
        } else if (itemSt !== filterSt) {
          return false;
        }
      }
      if (availabilityFilter !== 'All' && item.availability !== availabilityFilter) {
        return false;
      }
      return true;
    });

    if (sortBy === 'Name A-Z' || sortBy === 'Name (A–Z)') {
      list.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    }
    return list;
  }, [products, activeSubTab, searchName, categoryFilter, statusFilter, availabilityFilter, sortBy, categoryResolution]);

  const confirmDelete = (item) => {
    Alert.alert(
      'Delete Product',
      `Are you sure you want to delete "${item.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDeleteProduct(item.id),
        },
      ]
    );
  };

  return (
    <View style={s.container}>
      {/* 2x2 KPI Summary Cards (img3) */}
      <View style={s.kpiGrid2x2}>
        <TouchableOpacity
          style={s.kpiCardNew}
          onPress={() => setActiveSubTab('all')}
          activeOpacity={0.85}
        >
          <View style={[s.kpiIconCircle, { backgroundColor: '#EAF5E4' }]}>
            <SellerIcon name="box" color="#174B35" size={18} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.kpiLabelNew} numberOfLines={1}>Total Products</Text>
            <Text style={s.kpiValNew}>{kpiCounts.total}</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.kpiCardNew}
          onPress={() => setActiveSubTab('active')}
          activeOpacity={0.85}
        >
          <View style={[s.kpiIconCircle, { backgroundColor: '#E9F5E1' }]}>
            <SellerIcon name="check" color="#22A83B" size={18} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.kpiLabelNew} numberOfLines={1}>Active Products</Text>
            <Text style={s.kpiValNew}>{kpiCounts.active}</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.kpiCardNew}
          onPress={() => setActiveSubTab('pending')}
          activeOpacity={0.85}
        >
          <View style={[s.kpiIconCircle, { backgroundColor: '#FEF5E2' }]}>
            <SellerIcon name="clock" color="#B45309" size={18} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.kpiLabelNew} numberOfLines={1}>Pending Approval</Text>
            <Text style={s.kpiValNew}>{kpiCounts.pending}</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.kpiCardNew}
          onPress={() => setActiveSubTab('inactive')}
          activeOpacity={0.85}
        >
          <View style={[s.kpiIconCircle, { backgroundColor: '#F3F4F6' }]}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: '#4B5563' }}>⏸</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.kpiLabelNew} numberOfLines={1}>Inactive Products</Text>
            <Text style={s.kpiValNew}>{kpiCounts.inactive}</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Underline Status Tabs (img3) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.tabsBarRow}
        style={s.tabsBarScroll}
      >
        {[
          { key: 'all', label: `All Products (${kpiCounts.total})` },
          { key: 'active', label: `Active (${kpiCounts.active})` },
          { key: 'pending', label: `Pending (${kpiCounts.pending})` },
          { key: 'inactive', label: `Inactive (${kpiCounts.inactive})` },
        ].map((t) => {
          const active = activeSubTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              style={[s.underlineTab, active && s.underlineTabActive]}
              onPress={() => {
                setActiveSubTab(t.key);
                setStatusFilter('All statuses');
                setPickerType(null);
              }}
              activeOpacity={0.8}
            >
              <Text style={[s.underlineTabText, active && s.underlineTabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Search & Inline Anchored Dropdown Filters Card — matches Website Mobile View */}
      <View style={[s.card, pickerType ? { zIndex: 40, elevation: 12 } : null]}>
        <View style={s.searchBoxNew}>
          <SellerIcon name="search" color="#8D9A91" size={16} />
          <TextInput
            style={s.searchInputNew}
            placeholder="Search by product name..."
            placeholderTextColor="#9EA8A1"
            value={searchName}
            onChangeText={setSearchName}
            onFocus={() => setPickerType(null)}
          />
        </View>

        <View style={[s.filterDropRow, (pickerType === 'category' || pickerType === 'status') && { zIndex: 50 }]}>
          {/* Category Dropdown */}
          <View style={s.dropAnchorWrap}>
            <TouchableOpacity
              style={[s.selectBtn, pickerType === 'category' && s.selectBtnOpen]}
              onPress={() =>
                setPickerType((prev) => (prev === 'category' ? null : 'category'))
              }
              activeOpacity={0.85}
            >
              <Text style={s.selectValue} numberOfLines={1}>
                {categoryFilter}
              </Text>
              <Text style={[s.chevron, pickerType === 'category' && s.chevronOpen]}>
                ⌄
              </Text>
            </TouchableOpacity>
            {pickerType === 'category' && (
              <View style={s.dropMenu}>
                <ScrollView
                  style={s.dropScroll}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                >
                  {categoriesLoading ? (
                    <View style={s.dropLoadingRow}>
                      <ActivityIndicator size="small" color={SELLER_GREEN} />
                      <Text style={s.dropLoadingTxt}>Loading...</Text>
                    </View>
                  ) : (
                    categoryOptions.map((item) => {
                      const val = typeof item === 'object' ? item.value : item;
                      const label = typeof item === 'object' ? item.label : item;
                      const active = categoryFilter === val;
                      return (
                        <TouchableOpacity
                          key={val}
                          style={[s.dropOption, active && s.dropOptionActive]}
                          onPress={() => {
                            setCategoryFilter(val);
                            setPickerType(null);
                          }}
                          activeOpacity={0.75}
                        >
                          <Text
                            style={[s.dropOptionTxt, active && s.dropOptionTxtActive]}
                            numberOfLines={1}
                          >
                            {label}
                          </Text>
                          {active && <Text style={s.dropCheck}>✓</Text>}
                        </TouchableOpacity>
                      );
                    })
                  )}
                </ScrollView>
              </View>
            )}
          </View>

          {/* Status Dropdown */}
          <View style={s.dropAnchorWrap}>
            <TouchableOpacity
              style={[s.selectBtn, pickerType === 'status' && s.selectBtnOpen]}
              onPress={() =>
                setPickerType((prev) => (prev === 'status' ? null : 'status'))
              }
              activeOpacity={0.85}
            >
              <Text style={s.selectValue} numberOfLines={1}>
                {statusFilter}
              </Text>
              <Text style={[s.chevron, pickerType === 'status' && s.chevronOpen]}>
                ⌄
              </Text>
            </TouchableOpacity>
            {pickerType === 'status' && (
              <View style={s.dropMenu}>
                <ScrollView
                  style={s.dropScroll}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                >
                  {STATUS_OPTIONS.map((opt) => {
                    const active = statusFilter === opt;
                    return (
                      <TouchableOpacity
                        key={opt}
                        style={[s.dropOption, active && s.dropOptionActive]}
                        onPress={() => {
                          setStatusFilter(opt);
                          setActiveSubTab('all');
                          setPickerType(null);
                        }}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[s.dropOptionTxt, active && s.dropOptionTxtActive]}
                          numberOfLines={1}
                        >
                          {opt}
                        </Text>
                        {active && <Text style={s.dropCheck}>✓</Text>}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </View>
        </View>

        {/* Sort Dropdown */}
        <View style={[{ position: 'relative' }, pickerType === 'sort' && { zIndex: 45 }]}>
          <TouchableOpacity
            style={[s.selectBtn, pickerType === 'sort' && s.selectBtnOpen]}
            onPress={() =>
              setPickerType((prev) => (prev === 'sort' ? null : 'sort'))
            }
            activeOpacity={0.85}
          >
            <Text style={s.selectValue} numberOfLines={1}>
              {sortBy}
            </Text>
            <Text style={[s.chevron, pickerType === 'sort' && s.chevronOpen]}>
              ⌄
            </Text>
          </TouchableOpacity>
          {pickerType === 'sort' && (
            <View style={s.dropMenu}>
              {SORT_OPTIONS.map((opt) => {
                const active = sortBy === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[s.dropOption, active && s.dropOptionActive]}
                    onPress={() => {
                      setSortBy(opt);
                      setPickerType(null);
                    }}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[s.dropOptionTxt, active && s.dropOptionTxtActive]}
                      numberOfLines={1}
                    >
                      {opt}
                    </Text>
                    {active && <Text style={s.dropCheck}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </View>

      {/* Products List / Empty State (img3) */}
      {loading ? (
        <View style={s.listCard}>
          <View style={s.loadingBox}>
            <ActivityIndicator color={SELLER_GREEN} size="small" />
            <Text style={s.loadingText}>Loading products from backend...</Text>
          </View>
        </View>
      ) : filteredProducts.length === 0 ? (
        <View style={s.listCard}>
          <View style={s.emptyWrap}>
            <View style={s.emptyCircle}>
              <SellerIcon name="box" color="#1B4D36" size={22} />
            </View>
            <Text style={s.emptyTitle}>
              {products.length === 0
                ? 'No products added yet'
                : 'No products match your filters'}
            </Text>
            <Text style={s.emptyDesc}>
              {products.length === 0
                ? 'Start showcasing your crops and agriculture-derived products to reach bulk buyers across the state.'
                : 'Try adjusting your search query or clearing filters to view all your product listings.'}
            </Text>
            {products.length === 0 ? (
              <TouchableOpacity
                style={s.emptyCtaBtn}
                onPress={onAddProduct}
                activeOpacity={0.85}
              >
                <Text style={s.emptyCtaText}>+  Add your first product</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={s.emptyClearBtn}
                onPress={() => {
                  setSearchName('');
                  setActiveSubTab('all');
                  setCategoryFilter('All categories');
                  setStatusFilter('All statuses');
                  setAvailabilityFilter('All');
                  onRefresh?.();
                }}
              >
                <Text style={s.emptyClearText}>Reset filters</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {filteredProducts.map((p) => {
            const priceLabel =
              p.moqData?.price ||
              (p.moqData?.priceAmount
                ? `₹${Number(p.moqData.priceAmount).toLocaleString('en-IN')} / ${p.moqData?.unit || 'kg'}`
                : 'Price on request');
            const isLive = p.listingStatus === 'Published' || p.listingStatus === 'Active';
            return (
              <View key={p.id} style={s.prodCardNew}>
                <View style={s.prodTopNew}>
                  <View style={s.thumbBoxNew}>
                    {p.image ? (
                      <Image
                        source={{ uri: p.image }}
                        style={s.thumbImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <SellerIcon name="box" color="#1B4D36" size={24} />
                    )}
                  </View>

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.prodTitleNew} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={s.prodCatNew} numberOfLines={2}>
                      {p.category}
                      {p.type ? `\n${p.type}` : ''}
                    </Text>
                    <View style={s.prodLocRow}>
                      <Text style={s.prodLocPin}>📍</Text>
                      <Text style={s.prodLocText} numberOfLines={1}>
                        {p.origin || 'India'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={s.prodMidRow}>
                  <View style={{ gap: 2 }}>
                    <Text style={s.prodMoqLine}>
                      MOQ: <Text style={s.prodMoqBold}>{p.moq}</Text>
                    </Text>
                    <Text style={s.prodMoqLine}>
                      Stock:{' '}
                      <Text
                        style={[
                          s.prodStockBold,
                          String(p.availability || '').toLowerCase().includes('out') && {
                            color: '#B91C1C',
                          },
                        ]}
                      >
                        {p.availability || 'Available'}
                      </Text>
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end', gap: 3 }}>
                    <Text style={s.prodPriceRight}>{priceLabel}</Text>
                    <View style={s.prodViewsRow}>
                      <SellerIcon name="eye" color="#52A322" size={13} />
                      <Text style={s.prodViewsText}>
                        {(() => {
                          const vc = Number(
                            p.viewsCount ?? p.views ?? p.raw?.viewsCount ?? p.raw?.views_count ?? 0
                          ) || 0;
                          return `${vc.toLocaleString('en-IN')} ${vc === 1 ? 'view' : 'views'}`;
                        })()}
                      </Text>
                    </View>
                  </View>
                </View>

                {!!p.adminComments && (
                  <View style={s.adminCommentBox}>
                    <Text style={s.adminCommentText}>
                      Admin note: {p.adminComments}
                    </Text>
                  </View>
                )}

                <View style={s.prodFooterNew}>
                  <View style={s.statusPillSoft}>
                    <Text style={s.statusPillSoftText}>
                      {isLive ? '● ' : '⏸ '}
                      {p.listingStatus || 'Draft'}
                    </Text>
                  </View>

                  <View style={s.prodActionsRight}>
                    <TouchableOpacity
                      style={s.actionChipBtn}
                      onPress={() => setViewProduct(p)}
                      activeOpacity={0.8}
                    >
                      <SellerIcon name="eye" color="#113322" size={13} />
                      <Text style={s.actionChipText}>View</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={s.actionChipBtn}
                      onPress={() => onEditProduct(p)}
                      activeOpacity={0.8}
                    >
                      <Text style={s.actionChipText}>✎ Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={s.powerIconBtn}
                      onPress={() =>
                        onToggleStatus(p.id, isLive ? 'INACTIVE' : 'PUBLISHED')
                      }
                      activeOpacity={0.8}
                    >
                      <Text style={s.powerIconText}>{isLive ? '⏸' : '⏻'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Bottom Summary Card (img3) */}
      <View style={s.bottomSummaryCard}>
        <Text style={s.bottomSummaryTitle}>
          Showing <Text style={{ fontWeight: '800' }}>{filteredProducts.length}</Text> of{' '}
          <Text style={{ fontWeight: '800' }}>{products.length}</Text> products
        </Text>
        <Text style={s.bottomSummarySub}>
          Admin reviews submitted listings before publishing them live to buyers.
        </Text>
      </View>

      {/* Product Detail Quick View Modal (img2, img3, img4) */}
      <Modal
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        visible={!!viewProduct}
        animationType="slide"
        onRequestClose={() => setViewProduct(null)}
      >
        <View style={s.pvBackdrop}>
          <View style={s.pvSheet}>
            {/* Top Bar */}
            <View style={s.pvTopBar}>
              <TouchableOpacity
                style={s.pvBackBtnRow}
                onPress={() => setViewProduct(null)}
                activeOpacity={0.8}
              >
                <View style={s.pvCircleBtn}>
                  <Text style={s.pvCircleIcon}>←</Text>
                </View>
                <Text style={s.pvBackLabel}>Back to My Products</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.pvCircleBtn}
                onPress={() => setViewProduct(null)}
                activeOpacity={0.8}
              >
                <Text style={s.pvCircleIcon}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={s.pvScrollContent}
            >
              {(() => {
                const raw = viewProduct?.raw || {};
                const galleryImages = Array.isArray(raw.images)
                  ? raw.images.map((i) => resolveMediaUrl(i?.url || i)).filter(Boolean)
                  : Array.isArray(viewProduct?.images)
                    ? viewProduct.images.map((i) => resolveMediaUrl(i?.url || i)).filter(Boolean)
                    : [];
                if (galleryImages.length === 0 && viewProduct?.image) {
                  galleryImages.push(resolveMediaUrl(viewProduct.image));
                }
                const currentImg = galleryImages[activeViewImgIdx] || galleryImages[0] || '';
                const moqUnit = raw.moq?.unit || viewProduct?.moqData?.unit || 'kg';
                const moqQty = raw.moq?.quantity ?? viewProduct?.moqData?.quantity ?? '';
                const moqDisplay = moqQty ? `${moqQty} ${moqUnit}` : viewProduct?.moq || '';
                const numericPrice = Number(raw.price ?? viewProduct?.price ?? 0);
                const hasPrice = Number.isFinite(numericPrice) && numericPrice > 0;
                const viewsCount = Number(
                  raw.viewsCount ??
                    raw.views_count ??
                    viewProduct?.viewsCount ??
                    viewProduct?.views ??
                    0
                ) || 0;
                const descriptionText =
                  raw.description ||
                  viewProduct?.description ||
                  raw.shortDescription ||
                  raw.summary ||
                  '';
                const rawCerts = Array.isArray(raw.certifications)
                  ? raw.certifications
                  : Array.isArray(viewProduct?.certifications)
                    ? viewProduct.certifications
                    : [];
                const certList = rawCerts.filter(
                  (c) =>
                    c &&
                    (typeof c === 'string' ||
                      c.name ||
                      c.certificationName ||
                      c.number ||
                      c.certificationNumber ||
                      c.authority ||
                      c.issuingAuthority ||
                      c.documentUrl ||
                      c.url ||
                      c.documentName)
                );
                const placeOfOrigin =
                  raw.originLocation?.placeOfOrigin ||
                  viewProduct?.originLocation?.placeOfOrigin ||
                  (viewProduct?.origin && viewProduct.origin !== 'India' ? viewProduct.origin : '');
                const productionLocation =
                  raw.originLocation?.productionLocation ||
                  viewProduct?.originLocation?.productionLocation ||
                  '';
                const packagingText =
                  raw.processing?.packagingDetails ||
                  viewProduct?.processing?.packagingDetails ||
                  raw.packaging?.details ||
                  raw.packaging?.type ||
                  '';
                const rawSpecs = Array.isArray(raw.specifications)
                  ? raw.specifications
                  : Array.isArray(viewProduct?.specifications)
                    ? viewProduct.specifications
                    : [];
                const specsText =
                  rawSpecs.length > 0
                    ? rawSpecs
                        .filter((sp) => sp && (sp.name || sp.key) && (sp.value || sp.val))
                        .map((sp) => `${sp.name || sp.key}: ${sp.value || sp.val}`)
                        .join(', ')
                    : typeof raw.specifications === 'string'
                      ? raw.specifications
                      : raw.processing?.specificationsText || '';
                const dynamicEntries =
                  raw.processing?.dynamicFields && typeof raw.processing.dynamicFields === 'object'
                    ? Object.entries(raw.processing.dynamicFields).filter(([, v]) =>
                        Boolean(String(v || '').trim())
                      )
                    : [];
                const availLabel = raw.moq?.availability || viewProduct?.availability || 'Available';
                const subcatLabel = raw.subcategory || viewProduct?.subcategory || '';
                const prodTypeLabel = raw.productType || viewProduct?.productType || viewProduct?.type || '';
                const varietyLabel = raw.variety || viewProduct?.variety || '';
                const gradeLabel = raw.grade || raw.qualityGrade || viewProduct?.qualityGrade || '';
                const sizeLabel = raw.size || viewProduct?.size || '';

                const detailRows = [
                  { label: 'Category', value: viewProduct?.category || raw.category || '—' },
                  ...(subcatLabel ? [{ label: 'Subcategory', value: subcatLabel }] : []),
                  ...(prodTypeLabel ? [{ label: 'Product Type', value: prodTypeLabel }] : []),
                  ...(hasPrice
                    ? [{ label: 'Price', value: `₹${numericPrice.toLocaleString('en-IN')} / ${moqUnit}` }]
                    : []),
                  ...(moqDisplay ? [{ label: 'Minimum Order (MOQ)', value: moqDisplay }] : []),
                  ...(availLabel ? [{ label: 'Availability', value: availLabel }] : []),
                  { label: 'Product Views', value: viewsCount.toLocaleString('en-IN') },
                  ...(placeOfOrigin ? [{ label: 'Place of Origin', value: placeOfOrigin }] : []),
                  ...(productionLocation ? [{ label: 'Production Location', value: productionLocation }] : []),
                  ...(specsText ? [{ label: 'Specifications', value: specsText }] : []),
                  ...(packagingText ? [{ label: 'Packaging Details', value: packagingText }] : []),
                  ...(varietyLabel ? [{ label: 'Variety', value: varietyLabel }] : []),
                  ...(gradeLabel ? [{ label: 'Quality Grade', value: gradeLabel }] : []),
                  ...(sizeLabel ? [{ label: 'Size / Count', value: String(sizeLabel) }] : []),
                  ...(raw.processing?.details ? [{ label: 'Processing Details', value: raw.processing.details }] : []),
                  ...(raw.processing?.location ? [{ label: 'Processing Location', value: raw.processing.location }] : []),
                  ...(raw.manufacturing?.details ? [{ label: 'Manufacturing Details', value: raw.manufacturing.details }] : []),
                  ...(raw.manufacturing?.location ? [{ label: 'Manufacturing Location', value: raw.manufacturing.location }] : []),
                  ...dynamicEntries.map(([k, v]) => ({
                    label: String(k).replace(/_/g, ' '),
                    value: String(v),
                  })),
                ];

                const reviews = viewReviewsData.reviews || [];
                const totalRatings = Math.max(
                  viewReviewsData.totalCount || 0,
                  reviews.length
                );
                const avg =
                  totalRatings > 0
                    ? Number(viewReviewsData.averageRating || 0).toFixed(1)
                    : '0.0';
                const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
                reviews.forEach((r) => {
                  const sVal = Math.min(5, Math.max(1, Math.round(Number(r?.rating || 0))));
                  if (sVal) counts[sVal] += 1;
                });
                const breakdown = [
                  { star: 5, label: 'Very Good', color: '#1C9C4B' },
                  { star: 4, label: 'Good', color: '#1C9C4B' },
                  { star: 3, label: 'Ok-Ok', color: '#F4B400' },
                  { star: 2, label: 'Bad', color: '#F59E0B' },
                  { star: 1, label: 'Very Bad', color: '#E07A16' },
                ];
                const visibleReviews = showAllViewReviews ? reviews : reviews.slice(0, 2);

                return (
                  <>
                    {/* Card 1: Product Images + Thumbnails */}
                    <View style={s.pvCard}>
                      <View style={s.pvHeroImgWrap}>
                        {currentImg ? (
                          <Image
                            source={{ uri: currentImg }}
                            style={s.pvHeroImg}
                            resizeMode="contain"
                          />
                        ) : (
                          <SellerIcon name="box" color="#24583B" size={44} />
                        )}
                      </View>
                      {galleryImages.length > 1 && (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={s.pvThumbsRow}
                        >
                          {galleryImages.map((imgUrl, idx) => (
                            <TouchableOpacity
                              key={`${imgUrl}-${idx}`}
                              style={[
                                s.pvThumbWrap,
                                idx === activeViewImgIdx && s.pvThumbWrapActive,
                              ]}
                              onPress={() => setActiveViewImgIdx(idx)}
                              activeOpacity={0.85}
                            >
                              <Image
                                source={{ uri: imgUrl }}
                                style={s.pvThumbImg}
                                resizeMode="cover"
                              />
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      )}
                    </View>

                    {/* Card 2: Title, Pills, Price, MOQ, Description, Certifications & Summary Strip */}
                    <View style={s.pvCard}>
                      <Text style={s.pvTitle}>{viewProduct?.name}</Text>

                      <View style={s.pvPillsCol}>
                        <View style={s.pvPillGreen}>
                          <Text style={s.pvPillGreenText}>
                            {viewProduct?.listingStatus || 'Draft'}
                          </Text>
                        </View>
                        <View style={s.pvPillOutline}>
                          <Text style={s.pvPillOutlineText}>
                            🛡  {viewProduct?.category || 'Agricultural Produce'}
                          </Text>
                        </View>
                        <View style={s.pvPillOutline}>
                          <Text style={s.pvPillOutlineText}>
                            🕒  {availLabel}
                          </Text>
                        </View>
                        <View style={[s.pvPillOutline, s.pvViewsPill]}>
                          <SellerIcon name="eye" color="#2D8A3E" size={13} />
                          <Text style={s.pvViewsPillText}>
                            {viewsCount.toLocaleString('en-IN')} {viewsCount === 1 ? 'view' : 'views'}
                          </Text>
                        </View>
                      </View>

                      {hasPrice && (
                        <View style={s.pvMoqBox}>
                          <View style={{ flex: 1 }}>
                            <Text style={s.pvMoqKicker}>SELLING PRICE</Text>
                            <Text style={s.pvMoqVal}>
                              ₹{numericPrice.toLocaleString('en-IN')}{' '}
                              <Text style={s.pvPriceUnit}>/ {moqUnit}</Text>
                            </Text>
                          </View>
                          <View style={s.pvPerUnitPill}>
                            <Text style={s.pvPerUnitText}>Per {moqUnit}</Text>
                          </View>
                        </View>
                      )}

                      {!!moqDisplay && (
                        <View style={s.pvMoqBox}>
                          <View style={{ flex: 1 }}>
                            <Text style={s.pvMoqKicker}>MINIMUM ORDER QUANTITY (MOQ)</Text>
                            <Text style={s.pvMoqVal}>{moqDisplay}</Text>
                          </View>
                          <View style={s.pvMoqIconBox}>
                            <SellerIcon name="box" color="#174B35" size={18} />
                          </View>
                        </View>
                      )}

                      <Text style={s.pvDescHeading}>Product Description</Text>
                      <Text style={s.pvDescBody}>
                        {descriptionText || 'No description provided.'}
                      </Text>

                      {/* Certifications & Uploaded Documents */}
                      {certList.length > 0 && (
                        <View style={s.pvCertSection}>
                          <Text style={s.pvDescHeading}>
                            Certifications &amp; Uploaded Documents
                          </Text>
                          <View style={{ gap: 10 }}>
                            {certList.map((cert, idx) => {
                              const isObj = typeof cert === 'object' && cert !== null;
                              const label = isObj
                                ? cert.name || cert.certificationName || 'Certificate'
                                : String(cert);
                              const certNum = isObj
                                ? cert.number || cert.certificationNumber || ''
                                : '';
                              const certAuth = isObj
                                ? cert.authority || cert.issuingAuthority || ''
                                : '';
                              const rawDocUrl = isObj
                                ? cert.documentUrl || cert.url || ''
                                : '';
                              const docUrl = rawDocUrl ? resolveMediaUrl(rawDocUrl) : '';
                              const docName = isObj
                                ? cert.documentName ||
                                  (rawDocUrl
                                    ? decodeURIComponent(
                                        String(rawDocUrl).split('/').pop().split('?')[0]
                                      )
                                    : 'Certificate Document')
                                : '';
                              const validFrom =
                                isObj && cert.validFrom
                                  ? String(cert.validFrom).slice(0, 10)
                                  : '';
                              const validUntil =
                                isObj && cert.validUntil
                                  ? String(cert.validUntil).slice(0, 10)
                                  : '';
                              const validityStr =
                                validFrom || validUntil
                                  ? `${validFrom || '—'} to ${validUntil || '—'}`
                                  : '';
                              return (
                                <View key={`${label}-${idx}`} style={s.pvCertCard}>
                                  <View style={s.pvCertTitleRow}>
                                    <Text style={s.pvCertTitle}>
                                      🛡  {label}
                                      {certNum ? `  ·  #${certNum}` : ''}
                                    </Text>
                                  </View>
                                  {(certAuth || validityStr) && (
                                    <Text style={s.pvCertMeta}>
                                      {certAuth ? `Issued by ${certAuth}` : ''}
                                      {certAuth && validityStr ? ' · ' : ''}
                                      {validityStr ? `Valid: ${validityStr}` : ''}
                                    </Text>
                                  )}
                                  {!!docName && !docUrl && (
                                    <Text style={s.pvCertMeta}>📄 {docName}</Text>
                                  )}
                                  {!!docUrl && (
                                    <TouchableOpacity
                                      style={s.pvViewDocBtn}
                                      activeOpacity={0.85}
                                      onPress={() =>
                                        setPreviewCertDoc({
                                          name: docName || label,
                                          url: docUrl,
                                        })
                                      }
                                    >
                                      <SellerIcon name="eye" color="#D4F54A" size={14} />
                                      <Text style={s.pvViewDocText}>View Document</Text>
                                    </TouchableOpacity>
                                  )}
                                </View>
                              );
                            })}
                          </View>
                        </View>
                      )}

                      {/* Bottom Summary Strip: Origin · Status · Views */}
                      <View style={s.pvSummaryStrip}>
                        {!!placeOfOrigin && (
                          <View style={s.pvSummaryItem}>
                            <SellerIcon name="pin" color="#4F9E1E" size={13} />
                            <Text style={s.pvStatusLabel}>
                              Origin: <Text style={s.pvStatusBold}>{placeOfOrigin}</Text>
                            </Text>
                          </View>
                        )}
                        <View style={s.pvSummaryItem}>
                          <SellerIcon name="box" color="#4F9E1E" size={13} />
                          <Text style={s.pvStatusLabel}>
                            Status:{' '}
                            <Text style={s.pvStatusBold}>
                              {viewProduct?.listingStatus || 'Draft'}
                            </Text>
                          </Text>
                        </View>
                        <View style={s.pvSummaryItem}>
                          <SellerIcon name="eye" color="#4F9E1E" size={13} />
                          <Text style={s.pvStatusLabel}>
                            Views:{' '}
                            <Text style={s.pvStatusBold}>
                              {viewsCount.toLocaleString('en-IN')}
                            </Text>
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Card 3: Buyer Ratings & Reviews */}
                    <View style={s.pvCard}>
                      <View style={s.pvRvHeadRow}>
                        <Text style={s.pvSectionTitle}>Buyer Ratings &amp; Reviews</Text>
                        {totalRatings > 0 && (
                          <Text style={s.pvRvCountText}>
                            {totalRatings} {totalRatings === 1 ? 'rating' : 'ratings'}
                          </Text>
                        )}
                      </View>

                      {viewReviewsData.loading ? (
                        <ActivityIndicator
                          color={SELLER_GREEN}
                          size="small"
                          style={{ marginTop: 12 }}
                        />
                      ) : totalRatings === 0 && reviews.length === 0 ? (
                        <View style={s.pvRvEmptyBox}>
                          <Text style={s.pvRvEmptyText}>
                            No buyer ratings or reviews yet for this product.
                          </Text>
                        </View>
                      ) : (
                        <>
                          <View style={s.pvRvInnerBox}>
                            <View style={s.pvRvScoreBanner}>
                              <Text style={s.pvRvBigScore}>{avg} ★</Text>
                              <Text style={s.pvRvBannerSub}>
                                {totalRatings} {totalRatings === 1 ? 'rating' : 'ratings'}
                              </Text>
                              <Text style={s.pvRvBannerSub}>
                                {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
                              </Text>
                            </View>

                            <View style={s.pvRvBarsWrap}>
                              {breakdown.map((row) => {
                                const pct =
                                  reviews.length > 0
                                    ? Math.round((counts[row.star] / reviews.length) * 100)
                                    : 0;
                                return (
                                  <View key={row.star} style={s.pvRvBarRow}>
                                    <Text style={s.pvRvBarLabel}>{row.label}</Text>
                                    <View style={s.pvRvBarTrack}>
                                      <View
                                        style={[
                                          s.pvRvBarFill,
                                          { width: `${pct}%`, backgroundColor: row.color },
                                        ]}
                                      />
                                    </View>
                                    <Text style={s.pvRvBarPct}>{pct}%</Text>
                                  </View>
                                );
                              })}
                            </View>
                          </View>

                          {reviews.length === 0 ? (
                            <Text style={s.pvRvEmpty}>No written buyer comments yet.</Text>
                          ) : (
                            <View style={{ gap: 10, marginTop: 12 }}>
                              {visibleReviews.map((rev, idx) => {
                                const rName =
                                  rev.buyerName ||
                                  rev.reviewerName ||
                                  rev.userName ||
                                  'Verified Buyer';
                                const rInitial =
                                  String(rName).trim().charAt(0).toUpperCase() || 'B';
                                const rStars = Math.min(
                                  5,
                                  Math.max(1, Math.round(Number(rev.rating || 5)))
                                );
                                const rDate = rev.createdAt
                                  ? new Date(rev.createdAt).toLocaleDateString('en-GB', {
                                      day: '2-digit',
                                      month: 'short',
                                      year: 'numeric',
                                    })
                                  : '';
                                const revImages = [
                                  ...(Array.isArray(rev?.images) ? rev.images : []),
                                  ...(Array.isArray(rev?.photos) ? rev.photos : []),
                                  ...(rev?.imageUrl ? [rev.imageUrl] : []),
                                ]
                                  .map((u) => resolveMediaUrl(u))
                                  .filter((u, i, arr) => u && arr.indexOf(u) === i);
                                return (
                                  <View key={rev.id || idx} style={s.pvRvItemCard}>
                                    <View style={s.pvRvItemTop}>
                                      <View style={s.pvRvAvatar}>
                                        <Text style={s.pvRvAvatarText}>{rInitial}</Text>
                                      </View>
                                      <Text style={s.pvRvAuthor} numberOfLines={1}>
                                        {rName}
                                      </Text>
                                      <View style={s.pvRvStarPill}>
                                        <Text style={s.pvRvStarPillText}>{rStars}★</Text>
                                      </View>
                                      {!!rDate && <Text style={s.pvRvDate}>{rDate}</Text>}
                                    </View>
                                    {!!(rev.comment || rev.reviewText) && (
                                      <Text style={s.pvRvComment}>
                                        {rev.comment || rev.reviewText}
                                      </Text>
                                    )}
                                    {revImages.length > 0 && (
                                      <View style={s.pvRevPhotosRow}>
                                        {revImages.map((imgUrl, imgIdx) => (
                                          <Image
                                            key={`${imgUrl}-${imgIdx}`}
                                            source={{ uri: imgUrl }}
                                            style={s.pvRevPhoto}
                                            resizeMode="cover"
                                          />
                                        ))}
                                      </View>
                                    )}
                                  </View>
                                );
                              })}
                              {reviews.length > 2 && (
                                <TouchableOpacity
                                  style={s.pvViewMoreBtn}
                                  onPress={() => setShowAllViewReviews((v) => !v)}
                                  activeOpacity={0.8}
                                >
                                  <Text style={s.pvViewMoreText}>
                                    {showAllViewReviews
                                      ? 'Show Less'
                                      : `View More (${reviews.length - 2} more)`}
                                  </Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          )}
                        </>
                      )}
                    </View>

                    {/* Card 4: Complete Product Details */}
                    <View style={s.pvCard}>
                      <Text style={s.pvSectionTitle}>Product Details</Text>
                      <View style={s.pvDetailsList}>
                        {detailRows.map((row, idx, arr) => (
                          <View
                            key={`${row.label}-${idx}`}
                            style={[
                              s.pvDetailRow,
                              idx === arr.length - 1 && {
                                borderBottomWidth: 0,
                                paddingBottom: 0,
                              },
                            ]}
                          >
                            <Text style={s.pvDetailLabel}>{row.label}</Text>
                            <Text style={s.pvDetailVal}>{row.value}</Text>
                          </View>
                        ))}
                      </View>

                      <TouchableOpacity
                        style={s.pvEditBtn}
                        onPress={() => {
                          const target = viewProduct;
                          setViewProduct(null);
                          onEditProduct(target);
                        }}
                        activeOpacity={0.85}
                      >
                        <Text style={s.modalEditText}>✎  Edit this product</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                );
              })()}
            </ScrollView>
          </View>
        </View>

        {/* Certificate Document Viewer Modal */}
        <Modal
          visible={!!previewCertDoc}
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewCertDoc(null)}
        >
          <View style={s.docModalBackdrop}>
            <View style={s.docModalCard}>
              <View style={s.docModalHead}>
                <Text style={s.docModalTitle} numberOfLines={1}>
                  📄  {previewCertDoc?.name || 'Document'}
                </Text>
                <TouchableOpacity
                  style={s.pvCircleBtn}
                  onPress={() => setPreviewCertDoc(null)}
                  activeOpacity={0.8}
                >
                  <Text style={s.pvCircleIcon}>✕</Text>
                </TouchableOpacity>
              </View>
              <View style={s.docModalBody}>
                {previewCertDoc?.url && /\.pdf($|\?)/i.test(previewCertDoc.url) ? (
                  <View style={s.docPdfBox}>
                    <Text style={s.docPdfTitle}>PDF Certificate Document</Text>
                    <Text style={s.docPdfSub}>
                      Tap below to view or download this certificate PDF.
                    </Text>
                    <TouchableOpacity
                      style={s.pvViewDocBtn}
                      onPress={() => Linking.openURL(previewCertDoc.url).catch(() => {})}
                      activeOpacity={0.85}
                    >
                      <Text style={s.pvViewDocText}>Open PDF Document</Text>
                    </TouchableOpacity>
                  </View>
                ) : previewCertDoc?.url ? (
                  <Image
                    source={{ uri: previewCertDoc.url }}
                    style={s.docModalImg}
                    resizeMode="contain"
                  />
                ) : null}
              </View>
              {!!previewCertDoc?.url && (
                <TouchableOpacity
                  style={s.docExternalBtn}
                  onPress={() => Linking.openURL(previewCertDoc.url).catch(() => {})}
                  activeOpacity={0.8}
                >
                  <Text style={s.docExternalText}>Open in browser / viewer</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Modal>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { gap: 16 },
  header: { gap: 6 },
  pageTitle: { fontSize: 28, fontWeight: '900', color: '#111827', letterSpacing: -0.5 },
  pageSubtitle: { fontSize: 13.5, color: '#4B5563', fontWeight: '500' },
  primaryAddBtn: {
    marginTop: 8,
    backgroundColor: '#1B4D36',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryAddText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },

  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  fieldBlock: { gap: 6 },
  fieldLabel: { fontSize: 12.5, fontWeight: '700', color: '#38453D' },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: '#DCD6C9',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#1F2922' },
  filterIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCD6C9',
    backgroundColor: '#FAF8F5',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  filterIconBtnActive: {
    backgroundColor: SELLER_DARK_GREEN,
    borderColor: SELLER_DARK_GREEN,
  },
  filterDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#C5F340',
  },
  expandedFilters: {
    gap: 12,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#F0EDE6',
  },
  clearFiltersLink: {
    alignSelf: 'flex-end',
    paddingVertical: 2,
  },
  clearFiltersText: {
    fontSize: 12,
    fontWeight: '700',
    color: SELLER_GREEN,
  },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#DCE3DA',
    borderRadius: 14,
    paddingHorizontal: 13,
    height: 44,
  },
  selectBtnOpen: {
    borderWidth: 2,
    borderColor: '#DCEFC0',
    backgroundColor: '#FFFFFF',
  },
  selectValue: { fontSize: 13.5, color: '#1F2922', fontWeight: '600', flex: 1, marginRight: 6 },
  chevron: { fontSize: 15, color: '#475569', fontWeight: '700' },
  chevronOpen: {
    transform: [{ rotate: '180deg' }],
    color: '#174B35',
  },
  dropAnchorWrap: {
    flex: 1,
    position: 'relative',
  },
  dropMenu: {
    position: 'absolute',
    top: 49,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E9DE',
    borderRadius: 16,
    paddingVertical: 6,
    shadowColor: '#0F172A',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 16,
    zIndex: 100,
    overflow: 'hidden',
  },
  dropScroll: {
    maxHeight: 280,
  },
  dropOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginHorizontal: 4,
    borderRadius: 10,
  },
  dropOptionActive: {
    backgroundColor: '#EEF7D8',
  },
  dropOptionTxt: {
    fontSize: 13.5,
    color: '#374151',
    fontWeight: '500',
    flex: 1,
  },
  dropOptionTxtActive: {
    color: '#174B35',
    fontWeight: '800',
  },
  dropCheck: {
    color: '#174B35',
    fontSize: 14,
    fontWeight: '900',
    marginLeft: 8,
  },
  dropLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  dropLoadingTxt: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '600',
  },

  listCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E0D5',
    borderRadius: 16,
    overflow: 'hidden',
  },
  loadingBox: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 12.5, color: '#6B7280', fontWeight: '500' },
  emptyWrap: { paddingHorizontal: 22, paddingVertical: 44, alignItems: 'center', gap: 10 },
  emptyCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EAF2EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#111827', textAlign: 'center' },
  emptyDesc: {
    fontSize: 12.5,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 300,
  },
  emptyCtaBtn: {
    marginTop: 6,
    backgroundColor: '#1B4D36',
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  emptyCtaText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  emptyClearBtn: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#D5CEC0',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  emptyClearText: { fontSize: 12.5, fontWeight: '700', color: SELLER_DARK_GREEN },

  productRows: {},
  productCard: { padding: 15, gap: 12 },
  productCardBorder: { borderBottomWidth: 1, borderBottomColor: '#F0EDE6' },
  productTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumbBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#EAEFEA',
    borderWidth: 1,
    borderColor: '#D1E0D3',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: { width: '100%', height: '100%' },
  productName: { fontSize: 14, fontWeight: '800', color: '#111827' },
  productType: { fontSize: 12, color: '#4B5563', marginTop: 1 },

  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: '#EDE8DE',
    borderRadius: 12,
    padding: 10,
  },
  metaCell: { width: '46%', gap: 2 },
  metaLabel: { fontSize: 10.5, color: '#7A877E', fontWeight: '600' },
  metaVal: { fontSize: 12.5, fontWeight: '700', color: '#1F2922' },

  adminCommentBox: {
    backgroundColor: '#FFF6E7',
    borderRadius: 10,
    padding: 9,
    borderWidth: 1,
    borderColor: '#FDE0B4',
  },
  adminCommentText: { fontSize: 11.5, color: '#92400E', fontWeight: '600' },

  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionBtnWide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D8D2C4',
    backgroundColor: '#FFFFFF',
  },
  actionBtnText: { fontSize: 12, fontWeight: '700', color: '#4A574E' },
  actionBtnIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D8D2C4',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  powerGlyph: { fontSize: 12, color: SELLER_GREEN, fontWeight: '800' },
  footerNote: { fontSize: 12, color: '#6B7280', lineHeight: 18 },

  modalShade: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: '#EAE6DD',
  },
  modalHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 14 },
  modalThumb: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#EAF2EC',
    borderWidth: 1,
    borderColor: '#D1E0D3',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#1F2922' },
  modalSub: { fontSize: 12.5, color: '#6B7870', marginTop: 2 },
  modalBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  modalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: '#ECE6D8',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  modalCell: { width: '46%', gap: 2 },
  modalDescBox: {
    backgroundColor: SELLER_CREAM,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    gap: 4,
  },
  modalInfoNote: {
    backgroundColor: '#F7FAF8',
    borderWidth: 1,
    borderColor: '#D8E6DB',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    gap: 4,
  },
  modalDescLabel: { fontSize: 12, fontWeight: '800', color: '#1F2922' },
  modalDescText: { fontSize: 12.5, color: '#526056', lineHeight: 18 },
  modalActions: { gap: 8 },
  modalEditBtn: {
    backgroundColor: '#24583B',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  modalEditText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  modalCloseBtn: {
    borderWidth: 1,
    borderColor: '#D5CEC0',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modalCloseText: { color: '#38463D', fontSize: 13, fontWeight: '700' },
  kpiGrid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCardNew: {
    width: '48.3%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1EEDB',
    borderRadius: 16,
    padding: 14,
  },
  kpiIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabelNew: {
    fontSize: 12,
    color: '#5A6B5E',
    fontWeight: '500',
  },
  kpiValNew: {
    fontSize: 22,
    fontWeight: '800',
    color: '#113322',
    marginTop: 2,
  },
  tabsBarScroll: {
    borderBottomWidth: 1,
    borderBottomColor: '#DCEBD4',
  },
  tabsBarRow: {
    flexDirection: 'row',
    gap: 18,
    paddingHorizontal: 4,
  },
  underlineTab: {
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  underlineTabActive: {
    borderBottomColor: '#174B35',
  },
  underlineTabText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#5A6B5E',
  },
  underlineTabTextActive: {
    color: '#113322',
    fontWeight: '800',
  },
  searchBoxNew: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#DCEBD4',
    backgroundColor: '#FAFDFA',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 10,
  },
  searchInputNew: {
    flex: 1,
    fontSize: 13.5,
    color: '#113322',
  },
  filterDropRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  prodCardNew: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1EEDB',
    padding: 14,
  },
  prodTopNew: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  thumbBoxNew: {
    width: 86,
    height: 86,
    borderRadius: 12,
    backgroundColor: '#F6FBF2',
    borderWidth: 1,
    borderColor: '#E5EFE0',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prodTitleNew: {
    fontSize: 16,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 3,
  },
  prodCatNew: {
    fontSize: 12.5,
    color: '#5A6B5E',
    lineHeight: 17,
    marginBottom: 6,
  },
  prodLocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  prodLocPin: {
    fontSize: 12,
  },
  prodLocText: {
    fontSize: 12.5,
    color: '#4B5E52',
    fontWeight: '500',
  },
  prodMidRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  prodMoqLine: {
    fontSize: 12.5,
    color: '#5A6B5E',
  },
  prodMoqBold: {
    fontWeight: '800',
    color: '#113322',
  },
  prodStockBold: {
    fontWeight: '800',
    color: '#174B35',
  },
  prodPriceRight: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#113322',
  },
  prodViewsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  prodViewsText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#174B35',
  },
  pvViewsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderColor: '#C5E3B3',
    backgroundColor: '#F3FAEC',
  },
  pvViewsPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#174B35',
  },
  prodFooterNew: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    gap: 8,
  },
  statusPillSoft: {
    backgroundColor: '#F3F6F4',
    borderWidth: 1,
    borderColor: '#DCE5DF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusPillSoftText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5E52',
  },
  prodActionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D5E5C7',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  actionChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#113322',
  },
  powerIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#EEF7E6',
    borderWidth: 1,
    borderColor: '#D5E5C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  powerIconText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#174B35',
  },
  bottomSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1EEDB',
    padding: 14,
  },
  bottomSummaryTitle: {
    fontSize: 13,
    color: '#4B5E52',
    marginBottom: 4,
  },
  bottomSummarySub: {
    fontSize: 12,
    color: '#6B7C6E',
    lineHeight: 17,
  },
  pvBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 49, 30, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 28,
  },
  pvSheet: {
    flex: 1,
    maxHeight: '92%',
    backgroundColor: '#F3FAEC',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#CBE0BF',
  },
  pvTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E1EEDB',
  },
  pvBackBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pvCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEBD4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pvCircleIcon: {
    fontSize: 15,
    fontWeight: '700',
    color: '#174B35',
  },
  pvBackLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#174B35',
  },
  pvScrollContent: {
    padding: 14,
    gap: 14,
  },
  pvCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCEBD4',
    padding: 16,
  },
  pvHeroImgWrap: {
    width: '100%',
    height: 210,
    borderRadius: 14,
    backgroundColor: '#F6FBF2',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pvHeroImg: {
    width: '100%',
    height: '100%',
  },
  pvTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 10,
  },
  pvPillsCol: {
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 14,
  },
  pvPillGreen: {
    backgroundColor: '#E9F5E1',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pvPillGreenText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#174B35',
  },
  pvPillOutline: {
    backgroundColor: '#F6FBF2',
    borderWidth: 1,
    borderColor: '#DCEBD4',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  pvPillOutlineText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#174B35',
  },
  pvMoqBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F6FBF2',
    borderWidth: 1,
    borderColor: '#E1EEDB',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  pvMoqKicker: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5A6B5E',
    marginBottom: 4,
  },
  pvMoqVal: {
    fontSize: 20,
    fontWeight: '800',
    color: '#113322',
  },
  pvMoqIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEBD4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pvDescHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 4,
  },
  pvDescBody: {
    fontSize: 13.5,
    color: '#4B5E52',
    lineHeight: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  pvStatusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingTop: 12,
  },
  pvStatusLabel: {
    fontSize: 13,
    color: '#4B5E52',
  },
  pvStatusBold: {
    fontWeight: '800',
    color: '#113322',
  },
  pvRvHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pvSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#113322',
  },
  pvRvCountText: {
    fontSize: 13,
    color: '#5A6B5E',
    fontWeight: '600',
  },
  pvRvInnerBox: {
    borderWidth: 1,
    borderColor: '#E5EFE0',
    borderRadius: 16,
    padding: 12,
    gap: 14,
  },
  pvRvScoreBanner: {
    backgroundColor: '#174B35',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pvRvBigScore: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  pvRvBannerSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.88)',
    fontWeight: '500',
  },
  pvRvBarsWrap: {
    gap: 7,
  },
  pvRvBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pvRvBarLabel: {
    width: 68,
    fontSize: 12,
    color: '#4B5E52',
    fontWeight: '500',
  },
  pvRvBarTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
  },
  pvRvBarFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#16A34A',
  },
  pvRvBarPct: {
    width: 38,
    fontSize: 12,
    color: '#4B5E52',
    textAlign: 'right',
    fontWeight: '600',
  },
  pvRvEmpty: {
    fontSize: 13,
    color: '#5A6B5E',
    textAlign: 'center',
    marginTop: 12,
  },
  pvRvItemCard: {
    borderWidth: 1,
    borderColor: '#E5EFE0',
    backgroundColor: '#FAFDFA',
    borderRadius: 14,
    padding: 12,
  },
  pvRvItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  pvRvAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E9F5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pvRvAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#174B35',
  },
  pvRvAuthor: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#113322',
  },
  pvRvStarPill: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pvRvStarPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  pvRvDate: {
    fontSize: 11.5,
    color: '#6B7C6E',
  },
  pvRvComment: {
    fontSize: 13,
    color: '#374151',
    lineHeight: 19,
  },
  pvDetailsList: {
    marginTop: 8,
  },
  pvDetailRow: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
    gap: 3,
  },
  pvDetailLabel: {
    fontSize: 12,
    color: '#6B7C6E',
    fontWeight: '500',
  },
  pvDetailVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#113322',
  },
  pvEditBtn: {
    marginTop: 14,
    backgroundColor: '#174B35',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  pvThumbsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 10,
  },
  pvThumbWrap: {
    width: 56,
    height: 56,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E2EBE0',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  pvThumbWrapActive: {
    borderColor: '#1B5E3A',
  },
  pvThumbImg: {
    width: '100%',
    height: '100%',
  },
  pvPriceUnit: {
    fontSize: 13,
    fontWeight: '600',
    color: '#586B5E',
  },
  pvPerUnitPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pvPerUnitText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1B5E3A',
  },
  pvCertSection: {
    marginTop: 14,
    gap: 8,
  },
  pvCertCard: {
    backgroundColor: '#F8FCF5',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  pvCertTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pvCertTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0B3C26',
  },
  pvCertMeta: {
    fontSize: 12,
    color: '#586B5E',
    lineHeight: 17,
  },
  pvViewDocBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#11472C',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  pvViewDocText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  pvSummaryStrip: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF5EA',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  pvSummaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pvRvEmptyBox: {
    marginTop: 10,
    backgroundColor: '#F8FCF5',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 12,
    padding: 14,
  },
  pvRvEmptyText: {
    fontSize: 12.5,
    color: '#586B5E',
  },
  pvRevPhotosRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  pvRevPhoto: {
    width: 52,
    height: 52,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D6E8CA',
  },
  pvViewMoreBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  pvViewMoreText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0B5D29',
  },
  docModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.68)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  docModalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    overflow: 'hidden',
  },
  docModalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#F8FCF5',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  docModalTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0B3C26',
  },
  docModalBody: {
    minHeight: 240,
    maxHeight: 420,
    backgroundColor: '#F4FCEB',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  docModalImg: {
    width: '100%',
    height: 360,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  docPdfBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    padding: 20,
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  docPdfTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0B3C26',
  },
  docPdfSub: {
    fontSize: 12.5,
    color: '#586B5E',
    textAlign: 'center',
    marginBottom: 6,
  },
  docExternalBtn: {
    paddingVertical: 12,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#EEF5EA',
    backgroundColor: '#FFFFFF',
  },
  docExternalText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#174B35',
  },
});

