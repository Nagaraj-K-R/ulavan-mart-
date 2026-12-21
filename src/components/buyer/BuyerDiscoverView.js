import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import BuyerFooter from './BuyerFooter';
import BuyerProductCard from './BuyerProductCard';
import {
  BUYER_THEME,
  getProductAvailability,
  getProductCategory,
  getProductGrade,
  getProductMoq,
  getProductOrigin,
  getProductSellerId,
  getProductSellerName,
  getProductSellerType,
  getProductTitle,
  isProductOrganic,
} from './buyerHelpers';

const SORT_OPTIONS = [
  { key: 'rel', label: 'Relevance' },
  { key: 'rating', label: 'Top Rated' },
  { key: 'moq_asc', label: 'MOQ: Low to High' },
  { key: 'newest', label: 'Newest' },
];

const AV_OPTIONS = [
  'Available',
  'Limited availability',
  'Temporarily unavailable',
  'Out of stock',
  'Discontinued',
];

function normalizeAvailability(val) {
  const s = String(val || 'Available').trim();
  const low = s.toLowerCase();
  if (low === 'limited' || low === 'limited availability') return 'Limited availability';
  if (low === 'temporarily unavailable') return 'Temporarily unavailable';
  if (low === 'out of stock') return 'Out of stock';
  if (low === 'discontinued') return 'Discontinued';
  if (low === 'available' || low === 'in stock') return 'Available';
  return s;
}

export default function BuyerDiscoverView({
  products = [],
  categories = [],
  savedProductIds = [],
  ratingsMap = {},
  contactedSellerIds = [],
  searchQuery = '',
  onChangeSearch,
  selectedCategory = 'All',
  onSelectCategory,
  selectedLocation = 'All',
  selectedLocations = [],
  onSelectLocation,
  selectedSellerId = null,
  selectedSellerName = '',
  onClearSellerFilter,
  refreshing = false,
  onRefresh,
  onPressProduct,
  onToggleSave,
  onOpenEnquiries,
  onOpenPlan,
  focusSearchTrigger = 0,
}) {
  const [sortBy, setSortBy] = useState('rel');
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (focusSearchTrigger > 0) {
      const t = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 60);
      return () => clearTimeout(t);
    }
  }, [focusSearchTrigger]);
  const [filters, setFilters] = useState({
    grade: [],
    moq: [],
    availability: [],
    organic: [],
    sellerType: [],
    enqStatus: [],
  });

  const origins = useMemo(() => {
    return Array.from(new Set(products.map(getProductOrigin).filter(Boolean))).sort();
  }, [products]);

  const sellerTypes = useMemo(() => {
    return Array.from(new Set(products.map(getProductSellerType).filter(Boolean))).sort();
  }, [products]);

  const grades = useMemo(() => {
    const base = ['Grade A', 'Grade B', 'Grade C', 'Standard'];
    const dynamic = products.map(getProductGrade).filter(Boolean);
    return Array.from(new Set([...base, ...dynamic]));
  }, [products]);

  const activeFilterCount = useMemo(() => {
    return (
      (selectedCategory && selectedCategory !== 'All' ? 1 : 0) +
      (selectedLocation && selectedLocation !== 'All' && selectedLocation !== 'All India' ? 1 : 0) +
      Object.values(filters).reduce((sum, arr) => sum + arr.length, 0)
    );
  }, [selectedCategory, selectedLocation, filters]);

  const toggleFilterValue = (group, value) => {
    setFilters((prev) => {
      const current = prev[group] || [];
      const exists = current.includes(value);
      return {
        ...prev,
        [group]: exists ? current.filter((v) => v !== value) : [...current, value],
      };
    });
  };

  const clearAllFilters = () => {
    onSelectCategory?.('All');
    onSelectLocation?.('All');
    onChangeSearch?.('');
    setFilters({
      grade: [],
      moq: [],
      availability: [],
      organic: [],
      sellerType: [],
      enqStatus: [],
    });
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedSellerId) {
        if (String(getProductSellerId(p)) !== String(selectedSellerId)) {
          return false;
        }
      }
      if (selectedCategory && selectedCategory !== 'All') {
        if (getProductCategory(p).toLowerCase() !== selectedCategory.toLowerCase()) {
          return false;
        }
      }
      if (Array.isArray(selectedLocations) && selectedLocations.length > 0) {
        const origLow = getProductOrigin(p).toLowerCase();
        const matchesAny = selectedLocations.some((loc) => {
          const l = String(loc || '').trim().toLowerCase();
          return l && (origLow === l || origLow.includes(l));
        });
        if (!matchesAny) return false;
      } else if (selectedLocation && selectedLocation !== 'All' && selectedLocation !== 'All India') {
        if (getProductOrigin(p).toLowerCase() !== selectedLocation.toLowerCase()) {
          return false;
        }
      }
      if (q) {
        const hay = `${getProductTitle(p)} ${getProductSellerName(p)} ${getProductCategory(p)} ${getProductOrigin(p)} ${p.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.grade.length > 0 && !filters.grade.includes(getProductGrade(p))) {
        return false;
      }
      if (filters.availability.length > 0 && !filters.availability.includes(normalizeAvailability(getProductAvailability(p)))) {
        return false;
      }
      if (filters.organic.length > 0) {
        const orgLabel = isProductOrganic(p) ? 'Organic' : 'Non-organic';
        if (!filters.organic.includes(orgLabel)) return false;
      }
      if (filters.sellerType.length > 0 && !filters.sellerType.includes(getProductSellerType(p))) {
        return false;
      }
      if (filters.moq.length > 0) {
        const m = Number(getProductMoq(p)) || 0;
        const bucket =
          m <= 25
            ? 'Up to 25 kg'
            : m <= 50
              ? '26–50 kg'
              : m <= 100
                ? '51–100 kg'
                : 'Over 100 kg';
        if (!filters.moq.includes(bucket)) return false;
      }
      if (filters.enqStatus.length > 0) {
        const isEnq = contactedSellerIds.includes(getProductSellerId(p));
        const label = isEnq ? 'Already enquired' : 'Not yet enquired';
        if (!filters.enqStatus.includes(label)) return false;
      }
      return true;
    });

    if (sortBy === 'rating') {
      list.sort((a, b) => {
        const ra = ratingsMap[a.id]?.averageRating ?? Number(a.averageRating || 0);
        const rb = ratingsMap[b.id]?.averageRating ?? Number(b.averageRating || 0);
        return rb - ra;
      });
    } else if (sortBy === 'moq_asc') {
      list.sort((a, b) => (Number(getProductMoq(a)) || 0) - (Number(getProductMoq(b)) || 0));
    } else if (sortBy === 'newest') {
      list.sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
    }

    return list;
  }, [
    products,
    selectedCategory,
    selectedLocation,
    selectedLocations,
    selectedSellerId,
    searchQuery,
    filters,
    contactedSellerIds,
    sortBy,
    ratingsMap,
  ]);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Active Seller Filter Pill */}
        {selectedSellerId ? (
          <View style={styles.sellerFilterBanner}>
            <Text style={styles.sellerFilterText} numberOfLines={1}>
              Seller Storefront: <Text style={{ fontWeight: '900' }}>{selectedSellerName || 'Seller'}</Text>
            </Text>
            <TouchableOpacity onPress={onClearSellerFilter} style={styles.sellerFilterClearBtn}>
              <Text style={styles.sellerFilterClearText}>✕ Show all</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Search Input */}
        <View style={styles.searchWrap}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            ref={searchInputRef}
            style={styles.searchInput}
            placeholder="Search products, sellers, origin..."
            placeholderTextColor={BUYER_THEME.textMuted}
            value={searchQuery}
            onChangeText={onChangeSearch}
          />
          {!!searchQuery && (
            <TouchableOpacity onPress={() => onChangeSearch?.('')}>
              <Text style={styles.clearX}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Category Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <TouchableOpacity
            style={[styles.chip, selectedCategory === 'All' && styles.chipActive]}
            onPress={() => onSelectCategory?.('All')}
          >
            <Text style={[styles.chipText, selectedCategory === 'All' && styles.chipTextActive]}>
              All Categories
            </Text>
          </TouchableOpacity>
          {categories.map((cat) => {
            const name = cat?.name || String(cat);
            const active = selectedCategory.toLowerCase() === name.toLowerCase();
            return (
              <TouchableOpacity
                key={cat?.id || name}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => onSelectCategory?.(name)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Location Chips */}
        {origins.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            <TouchableOpacity
              style={[
                styles.chipSoft,
                (selectedLocation === 'All' || selectedLocation === 'All India') &&
                  styles.chipSoftActive,
              ]}
              onPress={() => onSelectLocation?.('All')}
            >
              <Text
                style={[
                  styles.chipSoftText,
                  (selectedLocation === 'All' || selectedLocation === 'All India') &&
                    styles.chipSoftTextActive,
                ]}
              >
                📍 All Locations
              </Text>
            </TouchableOpacity>
            {origins.map((loc) => {
              const active = selectedLocation.toLowerCase() === loc.toLowerCase();
              return (
                <TouchableOpacity
                  key={loc}
                  style={[styles.chipSoft, active && styles.chipSoftActive]}
                  onPress={() => onSelectLocation?.(loc)}
                >
                  <Text style={[styles.chipSoftText, active && styles.chipSoftTextActive]}>
                    {loc}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Toolbar: Results count, Filters, Sort */}
        <View style={styles.toolbar}>
          <Text style={styles.countText}>
            {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'}
          </Text>
          <View style={styles.toolbarRight}>
            <TouchableOpacity
              style={[styles.filterBtn, activeFilterCount > 0 && styles.filterBtnActive]}
              onPress={() => setFilterModalOpen(true)}
            >
              <Text style={styles.filterBtnText}>
                ⚙ Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </Text>
            </TouchableOpacity>
            {activeFilterCount > 0 && (
              <TouchableOpacity onPress={clearAllFilters}>
                <Text style={styles.clearLink}>Clear all</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Sort Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {SORT_OPTIONS.map((opt) => {
            const on = sortBy === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[styles.sortPill, on && styles.sortPillActive]}
                onPress={() => setSortBy(opt.key)}
              >
                <Text style={[styles.sortText, on && styles.sortTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Product Grid or Empty State */}
        {filteredProducts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🌿</Text>
            <Text style={styles.emptyTitle}>No matching seller products found</Text>
            <Text style={styles.emptySub}>
              Try clearing the active filter or explore categories with live seller listings.
            </Text>
            <TouchableOpacity style={styles.showAllBtn} onPress={clearAllFilters}>
              <Text style={styles.showAllText}>
                Show All Live Products ({products.length}) →
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.productsGrid}>
            {filteredProducts.map((product) => (
              <BuyerProductCard
                key={product.id}
                product={product}
                isSaved={savedProductIds.includes(product.id)}
                ratingInfo={ratingsMap[product.id]}
                onPress={onPressProduct}
                onToggleSave={onToggleSave}
              />
            ))}
          </View>
        )}

        <BuyerFooter
          onOpenDiscover={() => {}}
          onOpenEnquiries={onOpenEnquiries}
          onOpenPlan={onOpenPlan}
        />
      </ScrollView>

      {/* Comprehensive Filter Modal */}
      <Modal
        visible={filterModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </Text>
              <TouchableOpacity
                onPress={() => setFilterModalOpen(false)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <FilterSection
                title="Quality Grade"
                options={grades}
                selected={filters.grade}
                onToggle={(v) => toggleFilterValue('grade', v)}
              />
              <FilterSection
                title="MOQ Range"
                options={['Up to 25 kg', '26–50 kg', '51–100 kg', 'Over 100 kg']}
                selected={filters.moq}
                onToggle={(v) => toggleFilterValue('moq', v)}
              />
              <FilterSection
                title="Availability"
                options={AV_OPTIONS}
                selected={filters.availability}
                onToggle={(v) => toggleFilterValue('availability', v)}
              />
              <FilterSection
                title="Organic Status"
                options={['Organic', 'Non-organic']}
                selected={filters.organic}
                onToggle={(v) => toggleFilterValue('organic', v)}
              />
              {sellerTypes.length > 0 && (
                <FilterSection
                  title="Seller Type"
                  options={sellerTypes}
                  selected={filters.sellerType}
                  onToggle={(v) => toggleFilterValue('sellerType', v)}
                />
              )}
              <FilterSection
                title="Enquiry Status"
                options={['Not yet enquired', 'Already enquired']}
                selected={filters.enqStatus}
                onToggle={(v) => toggleFilterValue('enqStatus', v)}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.clearBtn} onPress={clearAllFilters}>
                <Text style={styles.clearBtnText}>Clear Filters</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.applyBtn}
                onPress={() => setFilterModalOpen(false)}
              >
                <Text style={styles.applyBtnText}>
                  Show {filteredProducts.length} results
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function FilterSection({ title, options, selected, onToggle }) {
  return (
    <View style={styles.filterGroup}>
      <Text style={styles.filterGroupTitle}>{title}</Text>
      <View style={styles.filterPillsWrap}>
        {options.map((opt) => {
          const on = selected.includes(opt);
          return (
            <TouchableOpacity
              key={opt}
              style={[styles.filterPill, on && styles.filterPillOn]}
              onPress={() => onToggle(opt)}
            >
              <Text style={[styles.filterPillText, on && styles.filterPillTextOn]}>
                {opt}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BUYER_THEME.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 24,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  searchIcon: {
    fontSize: 15,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: BUYER_THEME.text,
  },
  clearX: {
    fontSize: 15,
    color: BUYER_THEME.textMuted,
    padding: 4,
  },
  chipsRow: {
    gap: 8,
    paddingBottom: 8,
  },
  chip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: BUYER_THEME.primary,
    borderColor: BUYER_THEME.primary,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  chipSoft: {
    backgroundColor: '#F3FAEC',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipSoftActive: {
    backgroundColor: '#4F9E1E',
    borderColor: '#4F9E1E',
  },
  chipSoftText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_THEME.primary,
  },
  chipSoftTextActive: {
    color: '#FFFFFF',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 6,
  },
  countText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  filterBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterBtnActive: {
    backgroundColor: '#EBF8E1',
    borderColor: '#4F9E1E',
  },
  filterBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  clearLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#DC2626',
  },
  sortPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E1EEDB',
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  sortPillActive: {
    backgroundColor: '#DDFB6F',
    borderColor: '#B5DF3B',
  },
  sortText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_THEME.textMuted,
  },
  sortTextActive: {
    color: BUYER_THEME.primaryDark,
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    marginTop: 8,
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    color: BUYER_THEME.textMuted,
    textAlign: 'center',
    marginBottom: 14,
  },
  showAllBtn: {
    backgroundColor: '#3C931B',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
  },
  showAllText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 49, 30, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: '84%',
  },
  modalHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3FAEC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  filterGroup: {
    marginBottom: 16,
  },
  filterGroupTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 8,
  },
  filterPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterPill: {
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#FAFDFA',
  },
  filterPillOn: {
    backgroundColor: BUYER_THEME.primary,
    borderColor: BUYER_THEME.primary,
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: BUYER_THEME.text,
  },
  filterPillTextOn: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E1EEDB',
  },
  clearBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  clearBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  applyBtn: {
    flex: 1.4,
    backgroundColor: '#3C931B',
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  applyBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  sellerFilterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EBF8E1',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  sellerFilterText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: BUYER_THEME.primaryDark,
  },
  sellerFilterClearBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBE0BF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginLeft: 8,
  },
  sellerFilterClearText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
});

