import React, { useMemo, useState } from 'react';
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
import BuyerProductCard from './BuyerProductCard';
import { BUYER_THEME } from './buyerHelpers';

function SearchOutlineIcon({ color = '#174B35' }) {
  return (
    <View style={{ width: 16, height: 16, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 10.5,
          height: 10.5,
          borderRadius: 5.25,
          borderWidth: 1.8,
          borderColor: color,
          position: 'absolute',
          top: 1.5,
          left: 1.5,
        }}
      />
      <View
        style={{
          width: 5.5,
          height: 1.8,
          borderRadius: 1,
          backgroundColor: color,
          position: 'absolute',
          bottom: 2,
          right: 1.5,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

function ChevronDownIcon({ color = '#174B35' }) {
  return (
    <View
      style={{
        width: 7,
        height: 7,
        borderRightWidth: 1.8,
        borderBottomWidth: 1.8,
        borderColor: color,
        transform: [{ rotate: '45deg' }],
        marginTop: -3,
      }}
    />
  );
}

export default function BuyerSavedView({
  products = [],
  savedProductIds = [],
  categories = [],
  ratingsMap = {},
  refreshing = false,
  onRefresh,
  onPressProduct,
  onToggleSave,
  onOpenHome,
}) {
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [catMenuOpen, setCatMenuOpen] = useState(false);

  const savedProducts = useMemo(() => {
    const idSet = new Set(savedProductIds.map((id) => String(id)));
    return products.filter((p) => idSet.has(String(p.id)));
  }, [products, savedProductIds]);

  const categoryOptions = useMemo(() => {
    const seen = new Set();
    const list = ['All'];
    const addCat = (cat) => {
      const clean = String(cat || '').trim();
      if (!clean || clean === 'All') return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(clean);
    };
    (categories || []).forEach((c) => addCat(typeof c === 'string' ? c : c?.name));
    savedProducts.forEach((p) => addCat(p.category));
    return list;
  }, [categories, savedProducts]);

  const filteredSavedProducts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return savedProducts.filter((p) => {
      if (
        selectedCategory !== 'All' &&
        String(p.category || '').trim().toLowerCase() !== selectedCategory.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.sellerName || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q) ||
        String(p.location || '').toLowerCase().includes(q)
      );
    });
  }, [savedProducts, searchText, selectedCategory]);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.pageHeading}>Saved Items</Text>

      <View style={styles.filterBarCard}>
        <View style={styles.searchWrap}>
          <SearchOutlineIcon color="#174B35" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search saved items..."
            placeholderTextColor="#6B7280"
            value={searchText}
            onChangeText={setSearchText}
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText('')}>
              <Text style={styles.clearX}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterVerticalDivider} />

        <TouchableOpacity
          style={styles.catFilterBtn}
          activeOpacity={0.8}
          onPress={() => setCatMenuOpen(true)}
        >
          <Text style={styles.catFilterText} numberOfLines={1}>
            {selectedCategory === 'All' ? 'All Categories' : selectedCategory}
          </Text>
          <ChevronDownIcon color="#174B35" />
        </TouchableOpacity>
      </View>

      {filteredSavedProducts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>🔖</Text>
          <Text style={styles.emptyTitle}>
            {savedProducts.length === 0 ? 'No saved products yet' : 'No matching saved items'}
          </Text>
          <Text style={styles.emptySub}>
            {savedProducts.length === 0
              ? 'Tap the heart icon on any product to save it here for quick access.'
              : 'Try clearing your search or selecting another category.'}
          </Text>
          {savedProducts.length === 0 && (
            <TouchableOpacity style={styles.browseBtn} onPress={onOpenHome}>
              <Text style={styles.browseBtnText}>Browse Products →</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <View style={styles.grid}>
          {filteredSavedProducts.map((product) => (
            <BuyerProductCard
              key={product.id}
              product={product}
              isSaved
              ratingInfo={ratingsMap[product.id]}
              onPress={onPressProduct}
              onToggleSave={onToggleSave}
            />
          ))}
        </View>
      )}

      <Modal
        visible={catMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCatMenuOpen(false)}
      >
        <TouchableOpacity
          style={styles.catModalBackdrop}
          activeOpacity={1}
          onPress={() => setCatMenuOpen(false)}
        >
          <View style={styles.catModalCard} onStartShouldSetResponder={() => true}>
            <Text style={styles.catModalTitle}>Filter by Category</Text>
            <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
              {categoryOptions.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catModalOption, active && styles.catModalOptionActive]}
                    onPress={() => {
                      setSelectedCategory(cat);
                      setCatMenuOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.catModalOptionText,
                        active && styles.catModalOptionTextActive,
                      ]}
                    >
                      {cat === 'All' ? 'All Categories' : cat}
                    </Text>
                    {active && <Text style={styles.catCheck}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: BUYER_THEME.bg,
  },
  content: {
    padding: 14,
    paddingBottom: 24,
  },
  pageHeading: {
    fontSize: 20,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 12,
  },
  filterBarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCEBD4',
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 8,
    marginBottom: 14,
    shadowColor: '#0B311E',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C5D8C5',
    borderRadius: 999,
    paddingHorizontal: 12,
    height: 38,
    gap: 7,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: BUYER_THEME.primaryDark,
    paddingVertical: 4,
  },
  clearX: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5A6B5E',
    paddingHorizontal: 2,
  },
  filterVerticalDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#D6E2D6',
  },
  catFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5FAF2',
    borderWidth: 1,
    borderColor: '#C5D8C5',
    borderRadius: 999,
    paddingHorizontal: 13,
    height: 38,
    maxWidth: 145,
    gap: 7,
  },
  catFilterText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#113322',
    flexShrink: 1,
  },
  catModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 49, 30, 0.4)',
    justifyContent: 'center',
    padding: 20,
  },
  catModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#D6E8CA',
  },
  catModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 10,
  },
  catModalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  catModalOptionActive: {
    backgroundColor: '#EBF8E1',
  },
  catModalOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: BUYER_THEME.text,
  },
  catModalOptionTextActive: {
    color: BUYER_THEME.primary,
    fontWeight: '800',
  },
  catCheck: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_THEME.accent,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D6E8CA',
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    color: BUYER_THEME.textMuted,
    textAlign: 'center',
    marginBottom: 14,
  },
  browseBtn: {
    backgroundColor: '#3C931B',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  browseBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});

