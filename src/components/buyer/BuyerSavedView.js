import React, { useMemo } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import BuyerFooter from './BuyerFooter';
import BuyerProductCard from './BuyerProductCard';
import { BUYER_THEME } from './buyerHelpers';

export default function BuyerSavedView({
  products = [],
  savedProductIds = [],
  ratingsMap = {},
  refreshing = false,
  onRefresh,
  onPressProduct,
  onToggleSave,
  onOpenDiscover,
  onOpenHome,
  onOpenEnquiries,
  onOpenPlan,
}) {
  const savedProducts = useMemo(() => {
    const idSet = new Set(savedProductIds.map((id) => String(id)));
    return products.filter((p) => idSet.has(String(p.id)));
  }, [products, savedProductIds]);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>🌿 Saved Products ({savedProducts.length})</Text>
          <Text style={styles.subtitle}>
            Your bookmarked produce, ingredients & verified seller listings.
          </Text>
        </View>
        <TouchableOpacity style={styles.exploreBtn} onPress={onOpenDiscover}>
          <Text style={styles.exploreBtnText}>Explore →</Text>
        </TouchableOpacity>
      </View>

      {savedProducts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>🔖</Text>
          <Text style={styles.emptyTitle}>No saved products yet</Text>
          <Text style={styles.emptySub}>
            Tap the heart icon on any product to save it here for quick access.
          </Text>
          <TouchableOpacity style={styles.browseBtn} onPress={onOpenHome}>
            <Text style={styles.browseBtnText}>Browse Products →</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.grid}>
          {savedProducts.map((product) => (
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
      <BuyerFooter
        onOpenDiscover={onOpenDiscover}
        onOpenEnquiries={onOpenEnquiries}
        onOpenPlan={onOpenPlan}
      />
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
  headCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  subtitle: {
    fontSize: 12,
    color: BUYER_THEME.textMuted,
    marginTop: 2,
  },
  exploreBtn: {
    backgroundColor: '#3C931B',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  exploreBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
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

