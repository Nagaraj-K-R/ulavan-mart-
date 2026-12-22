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
  doesProductMatchLocations,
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
  const [sortModalOpen, setSortModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (focusSearchTrigger > 0) {
      setSearchOpen(true);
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
    const hasLocFilter =
      (Array.isArray(selectedLocations) && selectedLocations.length > 0) ||
      (selectedLocation && selectedLocation !== 'All' && selectedLocation !== 'All India');
    return (
      (selectedCategory && selectedCategory !== 'All' ? 1 : 0) +
      (hasLocFilter ? 1 : 0) +
      Object.values(filters).reduce((sum, arr) => sum + arr.length, 0)
    );
  }, [selectedCategory, selectedLocation, selectedLocations, filters]);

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
        if (!doesProductMatchLocations(p, selectedLocations)) {
          return false;
        }
      } else if (selectedLocation && selectedLocation !== 'All' && selectedLocation !== 'All India') {
        if (!doesProductMatchLocations(p, [selectedLocation])) {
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

        {/* Discover Products Header Card (img2 single-row) */}
        <View style={styles.discoverHeaderCard}>
          <View style={styles.discoverSingleRow}>
            <Text style={styles.discoverCardTitle} numberOfLines={1}>
              Discover products
            </Text>

            <View style={styles.discoverVerticalDivider} />

            <View style={styles.sortInlineRow}>
              <Text style={styles.sortByLabel}>Sort by</Text>
              <TouchableOpacity
                style={styles.sortDropdownPill}
                onPress={() => setSortModalOpen(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.sortDropdownText} numberOfLines={1}>
                  {SORT_OPTIONS.find((o) => o.key === sortBy)?.label || 'Relevance'}
                </Text>
                <Text style={styles.sortDropdownChevron}>⌄</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.filtersPillBtn,
                activeFilterCount > 0 && styles.filtersPillBtnActive,
              ]}
              onPress={() => setFilterModalOpen(true)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.filtersPillText,
                  activeFilterCount > 0 && styles.filtersPillTextActive,
                ]}
              >
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Active Filter Chips + Clear All Row (img3) */}
        {(activeFilterCount > 0 || !!searchQuery) && (
          <View style={styles.activeChipsBar}>
            {selectedCategory && selectedCategory !== 'All' && (
              <TouchableOpacity
                style={styles.activeFilterChip}
                onPress={() => onSelectCategory?.('All')}
                activeOpacity={0.8}
              >
                <Text style={styles.activeFilterChipText}>{selectedCategory}  ✕</Text>
              </TouchableOpacity>
            )}
            {Array.isArray(selectedLocations) && selectedLocations.length > 0 ? (
              selectedLocations.map((loc) => (
                <TouchableOpacity
                  key={loc}
                  style={styles.activeFilterChip}
                  onPress={() => onSelectLocation?.('All')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.activeFilterChipText}>{loc}  ✕</Text>
                </TouchableOpacity>
              ))
            ) : (
              selectedLocation &&
              selectedLocation !== 'All' &&
              selectedLocation !== 'All India' && (
                <TouchableOpacity
                  style={styles.activeFilterChip}
                  onPress={() => onSelectLocation?.('All')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.activeFilterChipText}>{selectedLocation}  ✕</Text>
                </TouchableOpacity>
              )
            )}
            {Object.entries(filters).flatMap(([groupKey, vals]) =>
              (vals || []).map((val) => (
                <TouchableOpacity
                  key={`${groupKey}-${val}`}
                  style={styles.activeFilterChip}
                  onPress={() => toggleFilterValue(groupKey, val)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.activeFilterChipText}>{val}  ✕</Text>
                </TouchableOpacity>
              ))
            )}
            <TouchableOpacity onPress={clearAllFilters} activeOpacity={0.8}>
              <Text style={styles.clearLink}>Clear all</Text>
            </TouchableOpacity>
          </View>
        )}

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
              {categories.length > 0 && (
                <FilterSection
                  title="Category"
                  options={['All', ...categories.map((c) => c?.name || String(c))]}
                  selected={[selectedCategory || 'All']}
                  onToggle={(v) => onSelectCategory?.(v)}
                />
              )}
              {origins.length > 0 && (
                <FilterSection
                  title="Location"
                  options={['All', ...origins]}
                  selected={
                    Array.isArray(selectedLocations) && selectedLocations.length > 0
                      ? selectedLocations
                      : [selectedLocation === 'All India' ? 'All' : selectedLocation || 'All']
                  }
                  onToggle={(v) => onSelectLocation?.(v)}
                />
              )}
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

      {/* Sort Picker Modal */}
      <Modal
        visible={sortModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSortModalOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setSortModalOpen(false)}
        >
          <View style={[styles.modalSheet, { maxHeight: '45%' }]}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Sort by</Text>
              <TouchableOpacity onPress={() => setSortModalOpen(false)}>
                <Text style={styles.closeX}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={{ gap: 8 }}>
              {SORT_OPTIONS.map((opt) => {
                const active = sortBy === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.sortModalRow,
                      active && styles.sortModalRowActive,
                    ]}
                    onPress={() => {
                      setSortBy(opt.key);
                      setSortModalOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.sortModalText,
                        active && styles.sortModalTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {active && <Text style={{ color: '#174B35', fontWeight: '800' }}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

function FilterSection({ title, options, selected, onToggle }) {
  const uniqueOptions = Array.from(
    new Set((Array.isArray(options) ? options : []).map((opt) => String(opt || '').trim()).filter(Boolean))
  );
  return (
    <View style={styles.filterGroup}>
      <Text style={styles.filterGroupTitle}>{title}</Text>
      <View style={styles.filterPillsWrap}>
        {uniqueOptions.map((opt, idx) => {
          const on = selected.includes(opt);
          return (
            <TouchableOpacity
              key={`${opt}-${idx}`}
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
  discoverHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCEBD4',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    shadowColor: '#0B311E',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  discoverSingleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  discoverCardTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#113322',
    flexShrink: 1,
  },
  discoverVerticalDivider: {
    width: 1,
    height: 18,
    backgroundColor: '#DCEBD4',
    marginHorizontal: 2,
  },
  sortInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  sortByLabel: {
    fontSize: 11.5,
    color: '#6B7280',
    fontWeight: '500',
  },
  sortDropdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E0D6',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  sortDropdownText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#113322',
    maxWidth: 74,
  },
  sortDropdownChevron: {
    fontSize: 12,
    fontWeight: '700',
    color: '#174B35',
    marginTop: -3,
  },
  filtersPillBtn: {
    backgroundColor: '#EDF6EA',
    borderWidth: 1,
    borderColor: '#C5DEC0',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  filtersPillBtnActive: {
    backgroundColor: '#E1F3D8',
    borderColor: '#9ED86E',
  },
  filtersPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#174B35',
  },
  filtersPillTextActive: {
    color: '#113322',
  },
  activeChipsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  activeFilterChip: {
    backgroundColor: '#F0F5EC',
    borderWidth: 1,
    borderColor: '#D5E5C7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  activeFilterChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#174B35',
  },
  sortModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#FAFDFA',
    borderWidth: 1,
    borderColor: '#EEF5EA',
  },
  sortModalRowActive: {
    backgroundColor: '#E9F5E1',
    borderColor: '#A7E074',
  },
  sortModalText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#113322',
  },
  sortModalTextActive: {
    fontWeight: '800',
    color: '#174B35',
  },
});

