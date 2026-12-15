import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  OptionPickerModal,
  SELLER_CREAM,
  SELLER_DARK_GREEN,
  SELLER_GREEN,
  SellerIcon,
  StatusPill,
} from './SellerUiKit';

const STATUS_OPTIONS = [
  'All statuses',
  'Published',
  'Approved & Live',
  'In Review',
  'Under Review',
  'Approved',
  'Submitted',
  'Draft',
  'Inactive / Issues',
  'Inactive',
  'Rejected',
];

const STAGE_STATUS_MAP = {
  'In Review': ['Submitted', 'Under Review'],
  'Approved & Live': ['Approved', 'Published'],
  'Inactive / Issues': ['Inactive', 'Rejected', 'Expired / Unavailable'],
};

const AVAILABILITY_OPTIONS = [
  'All',
  'Available',
  'Limited availability',
  'Out of stock',
];

export default function SellerProductsView({
  products = [],
  profile = null,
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
  const [pickerType, setPickerType] = useState(null); // 'category' | 'status' | 'availability'
  const [viewProduct, setViewProduct] = useState(null);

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

  const filteredProducts = useMemo(() => {
    const selectedNorm = String(categoryFilter || '').trim().toLowerCase();
    return products.filter((item) => {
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
        const group = STAGE_STATUS_MAP[statusFilter];
        if (
          group
            ? !group.includes(item.listingStatus)
            : item.listingStatus !== statusFilter
        ) {
          return false;
        }
      }
      if (availabilityFilter !== 'All' && item.availability !== availabilityFilter) {
        return false;
      }
      return true;
    });
  }, [products, searchName, categoryFilter, statusFilter, availabilityFilter, categoryResolution]);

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
      {/* Header */}
      <View style={s.header}>
        <Text style={s.pageTitle}>My products</Text>
        <Text style={s.pageSubtitle}>
          Create, edit and manage your agricultural product listings
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          style={s.primaryAddBtn}
          onPress={onAddProduct}
          activeOpacity={0.85}
        >
          <Text style={s.primaryAddText}>+  Add product</Text>
        </TouchableOpacity>
      </View>

      {/* Filters Card */}
      <View style={s.card}>
        <View style={s.fieldBlock}>
          <Text style={s.fieldLabel}>Search by product name</Text>
          <View style={s.searchRow}>
            <View style={[s.searchBox, { flex: 1 }]}>
              <TextInput
                style={s.searchInput}
                placeholder="e.g. Millet flour"
                placeholderTextColor="#9EA8A1"
                value={searchName}
                onChangeText={setSearchName}
              />
              <SellerIcon name="search" color="#8D9A91" size={15} />
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Toggle product filters"
              style={[
                s.filterIconBtn,
                (filtersOpen || hasActiveFilters) && s.filterIconBtnActive,
              ]}
              onPress={() => setFiltersOpen((prev) => !prev)}
              activeOpacity={0.8}
            >
              <SellerIcon
                name="filter"
                color={filtersOpen || hasActiveFilters ? '#FFFFFF' : SELLER_DARK_GREEN}
                size={16}
              />
              {hasActiveFilters && <View style={s.filterDot} />}
            </TouchableOpacity>
          </View>
        </View>

        {filtersOpen && (
          <View style={s.expandedFilters}>
            <View style={s.fieldBlock}>
              <Text style={s.fieldLabel}>Category</Text>
              <TouchableOpacity
                style={s.selectBtn}
                onPress={() => setPickerType('category')}
              >
                <Text style={s.selectValue} numberOfLines={1}>
                  {categoryFilter}
                </Text>
                <Text style={s.chevron}>⌄</Text>
              </TouchableOpacity>
            </View>

            <View style={s.fieldBlock}>
              <Text style={s.fieldLabel}>Listing status</Text>
              <TouchableOpacity
                style={s.selectBtn}
                onPress={() => setPickerType('status')}
              >
                <Text style={s.selectValue} numberOfLines={1}>
                  {statusFilter}
                </Text>
                <Text style={s.chevron}>⌄</Text>
              </TouchableOpacity>
            </View>

            <View style={s.fieldBlock}>
              <Text style={s.fieldLabel}>Availability</Text>
              <TouchableOpacity
                style={s.selectBtn}
                onPress={() => setPickerType('availability')}
              >
                <Text style={s.selectValue} numberOfLines={1}>
                  {availabilityFilter}
                </Text>
                <Text style={s.chevron}>⌄</Text>
              </TouchableOpacity>
            </View>

            {hasActiveFilters && (
              <TouchableOpacity
                style={s.clearFiltersLink}
                onPress={() => {
                  setCategoryFilter('All categories');
                  setStatusFilter('All statuses');
                  setAvailabilityFilter('All');
                }}
              >
                <Text style={s.clearFiltersText}>Clear filters</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* Products List / Empty State */}
      <View style={s.listCard}>
        {loading ? (
          <View style={s.loadingBox}>
            <ActivityIndicator color={SELLER_GREEN} size="small" />
            <Text style={s.loadingText}>Loading products from backend...</Text>
          </View>
        ) : filteredProducts.length === 0 ? (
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
        ) : (
          <View style={s.productRows}>
            {filteredProducts.map((p, index) => (
              <View
                key={p.id}
                style={[
                  s.productCard,
                  index < filteredProducts.length - 1 && s.productCardBorder,
                ]}
              >
                <View style={s.productTop}>
                  <View style={s.thumbBox}>
                    {p.image ? (
                      <Image
                        source={{ uri: p.image }}
                        style={s.thumbImg}
                        resizeMode="contain"
                      />
                    ) : (
                      <SellerIcon name="box" color="#1B4D36" size={18} />
                    )}
                  </View>

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.productName} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={s.productType} numberOfLines={1}>
                      {p.type || p.category}
                    </Text>
                  </View>

                  <StatusPill status={p.listingStatus} compact />
                </View>

                <View style={s.metaGrid}>
                  <View style={s.metaCell}>
                    <Text style={s.metaLabel}>Category</Text>
                    <Text style={s.metaVal} numberOfLines={1}>
                      {p.category}
                    </Text>
                  </View>
                  <View style={s.metaCell}>
                    <Text style={s.metaLabel}>Place of Origin</Text>
                    <Text style={s.metaVal} numberOfLines={1}>
                      {p.origin}
                    </Text>
                  </View>
                  <View style={s.metaCell}>
                    <Text style={s.metaLabel}>MOQ</Text>
                    <Text style={s.metaVal} numberOfLines={1}>
                      {p.moq}
                    </Text>
                  </View>
                  <View style={s.metaCell}>
                    <Text style={s.metaLabel}>Price</Text>
                    <Text style={[s.metaVal, { color: '#174B35', fontWeight: '800' }]} numberOfLines={1}>
                      {p.moqData?.price ||
                        (p.moqData?.priceAmount
                          ? `₹${Number(p.moqData.priceAmount).toLocaleString('en-IN')}`
                          : '—')}
                    </Text>
                  </View>
                  <View style={s.metaCell}>
                    <Text style={s.metaLabel}>Availability</Text>
                    <View style={{ marginTop: 2 }}>
                      <StatusPill status={p.availability} compact />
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

                <View style={s.actionsRow}>
                  <TouchableOpacity
                    style={s.actionBtnWide}
                    onPress={() => setViewProduct(p)}
                  >
                    <SellerIcon name="eye" color="#4A574E" size={13} />
                    <Text style={s.actionBtnText}>View</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={s.actionBtnWide}
                    onPress={() => onEditProduct(p)}
                  >
                    <Text style={s.actionBtnText}>✎ Edit</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={s.actionBtnIcon}
                    onPress={() =>
                      onToggleStatus(
                        p.id,
                        p.listingStatus === 'Published' ? 'INACTIVE' : 'PUBLISHED'
                      )
                    }
                  >
                    <Text style={s.powerGlyph}>
                      {p.listingStatus === 'Published' ? '⏸' : '▶'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[s.actionBtnIcon, { borderColor: '#FAC7C7' }]}
                    onPress={() => confirmDelete(p)}
                  >
                    <SellerIcon name="trash" color="#B91C1C" size={13} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      <Text style={s.footerNote}>
        Row actions: View product · Edit product · Activate / Deactivate · Delete · Admin reviews listings and approves or publishes them to Buyers.
      </Text>

      {/* Filter Option Modal */}
      <OptionPickerModal
        visible={!!pickerType}
        title={
          pickerType === 'category'
            ? 'Filter by category'
            : pickerType === 'status'
              ? 'Filter by listing status'
              : 'Filter by availability'
        }
        options={
          pickerType === 'category'
            ? categoryOptions
            : pickerType === 'status'
              ? STATUS_OPTIONS
              : AVAILABILITY_OPTIONS
        }
        selectedValue={
          pickerType === 'category'
            ? categoryFilter
            : pickerType === 'status'
              ? statusFilter
              : availabilityFilter
        }
        searchable={pickerType === 'category'}
        searchPlaceholder="Search categories..."
        loading={pickerType === 'category' && categoriesLoading}
        error={pickerType === 'category' ? categoriesError : ''}
        onRetry={pickerType === 'category' ? onRetryCategories : undefined}
        onSelect={(item) => {
          if (pickerType === 'category') {
            setCategoryFilter(item.value);
          } else if (pickerType === 'status') {
            setStatusFilter(item.value);
          } else {
            setAvailabilityFilter(item.value);
          }
          setPickerType(null);
        }}
        onClose={() => setPickerType(null)}
      />

      {/* Product Detail Quick View Modal */}
      <Modal
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        visible={!!viewProduct}
        animationType="fade"
        onRequestClose={() => setViewProduct(null)}
      >
        <View style={s.modalShade}>
          <View style={s.modalCard}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={s.modalHead}>
                <View style={s.modalThumb}>
                  {viewProduct?.image ? (
                    <Image
                      source={{ uri: viewProduct.image }}
                      style={s.thumbImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <SellerIcon name="box" color="#24583B" size={24} />
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.modalTitle}>{viewProduct?.name}</Text>
                  <Text style={s.modalSub}>{viewProduct?.type}</Text>
                  <View style={s.modalBadges}>
                    <StatusPill status={viewProduct?.listingStatus} compact />
                    <StatusPill status={viewProduct?.availability} compact />
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setViewProduct(null)}
                  style={{ padding: 4 }}
                >
                  <Text style={{ fontSize: 18, color: '#6B7870' }}>✕</Text>
                </TouchableOpacity>
              </View>

              <View style={s.modalGrid}>
                <View style={s.modalCell}>
                  <Text style={s.metaLabel}>Category</Text>
                  <Text style={s.metaVal}>{viewProduct?.category || '—'}</Text>
                </View>
                <View style={s.modalCell}>
                  <Text style={s.metaLabel}>Place of Origin</Text>
                  <Text style={s.metaVal}>{viewProduct?.origin || '—'}</Text>
                </View>
                <View style={s.modalCell}>
                  <Text style={s.metaLabel}>Minimum Order Quantity (MOQ)</Text>
                  <Text style={s.metaVal}>{viewProduct?.moq || '—'}</Text>
                </View>
                <View style={s.modalCell}>
                  <Text style={s.metaLabel}>Listing Status</Text>
                  <Text style={s.metaVal}>
                    {viewProduct?.listingStatus || '—'}
                  </Text>
                </View>
              </View>

              {!!viewProduct?.description && (
                <View style={s.modalDescBox}>
                  <Text style={s.modalDescLabel}>Description</Text>
                  <Text style={s.modalDescText}>{viewProduct.description}</Text>
                </View>
              )}

              <View style={s.modalInfoNote}>
                <Text style={s.modalDescLabel}>Producer Listing Details:</Text>
                <Text style={s.modalDescText}>
                  Verified agricultural listing showcased on Ulavan Santhai. Subject to platform rules and administrator approval.
                </Text>
              </View>

              <View style={s.modalActions}>
                <TouchableOpacity
                  style={s.modalEditBtn}
                  onPress={() => {
                    const target = viewProduct;
                    setViewProduct(null);
                    onEditProduct(target);
                  }}
                >
                  <Text style={s.modalEditText}>✎  Edit this product</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.modalCloseBtn}
                  onPress={() => setViewProduct(null)}
                >
                  <Text style={s.modalCloseText}>Close</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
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
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: '#DCD6C9',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
  },
  selectValue: { fontSize: 13, color: '#1F2922', fontWeight: '600', flex: 1 },
  chevron: { fontSize: 15, color: '#64748B', fontWeight: '700' },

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
});

