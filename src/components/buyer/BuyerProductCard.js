import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  getCategoryFallbackImage,
  getProductCategory,
  getProductImages,
  getProductOrigin,
  getProductTitle,
  isProductOrganic,
} from './buyerHelpers';

export default function BuyerProductCard({
  product,
  isSaved = false,
  ratingInfo,
  accentColor,
  onPress,
  onToggleSave,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const title = getProductTitle(product);
  const category = getProductCategory(product);
  const origin = getProductOrigin(product);
  const organic = isProductOrganic(product);
  const sellerName = product?.sellerName || category || 'Verified Seller';
  const images = getProductImages(product);
  const primaryUri = images.length > 0 ? images[0] : '';

  useEffect(() => {
    setImgFailed(false);
  }, [primaryUri]);

  const remoteUri = !imgFailed && primaryUri ? primaryUri : null;
  const fallbackSource = getCategoryFallbackImage(category, 0);

  const totalRev = Number(ratingInfo?.totalCount ?? product?.reviewCount ?? 0);
  const avg = Number(ratingInfo?.averageRating ?? product?.averageRating ?? 0);
  const scoreLabel = avg > 0 ? avg.toFixed(1) : '0.0';
  const priceText =
    product?.moq?.price ||
    (product?.moq?.priceAmount
      ? `₹${Number(product.moq.priceAmount).toLocaleString('en-IN')} / ${product?.moq?.unit || 'kg'}`
      : 'Price on request');
  const moqText = product?.moq?.quantity
    ? `MOQ: ${product.moq.quantity} ${product.moq.unit || 'kg'}`
    : 'Bulk MOQ';

  return (
    <TouchableOpacity
      style={[styles.card, accentColor ? { borderColor: accentColor } : null]}
      onPress={() => onPress?.(product)}
      activeOpacity={0.88}
    >
      <View style={styles.imgBox}>
        <Image
          source={remoteUri ? { uri: remoteUri } : fallbackSource}
          style={styles.image}
          resizeMode="contain"
          onError={() => setImgFailed(true)}
        />
        <View style={styles.verifiedBadge}>
          <Text style={styles.verifiedBadgeText}>✓ Verified</Text>
        </View>
        {organic ? (
          <View style={styles.organicBadge}>
            <Text style={styles.organicBadgeText}>🌿 Organic</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.metaTopRow}>
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingText}>
              {scoreLabel} ★ ({totalRev})
            </Text>
          </View>
          <Text style={styles.originTxt} numberOfLines={1}>
            {origin}
          </Text>
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>

        <View style={styles.sellerPill}>
          <Text style={styles.sellerText} numberOfLines={1}>
            {sellerName}
          </Text>
        </View>

        <Text style={styles.price} numberOfLines={1}>
          {priceText}
        </Text>
        <Text style={styles.moq} numberOfLines={1}>
          {moqText}
        </Text>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.heartBtn, isSaved && styles.heartBtnSaved]}
            onPress={() => onToggleSave?.(product.id)}
            activeOpacity={0.8}
            accessibilityLabel={isSaved ? 'Remove from saved' : 'Save product'}
          >
            <Text style={[styles.heartIcon, isSaved && styles.heartIconSaved]}>
              {isSaved ? '♥' : '♡'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.moreBtn}
            onPress={() => onPress?.(product)}
            activeOpacity={0.85}
          >
            <Text style={styles.moreBtnText}>More →</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48.6%',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 10,
  },
  imgBox: {
    width: '100%',
    height: 116,
    backgroundColor: '#F7FAF6',
    position: 'relative',
    padding: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4EA',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  verifiedBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#68B82B',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  verifiedBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  organicBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: '#E8F7DC',
    borderWidth: 1,
    borderColor: '#BEE39F',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  organicBadgeText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#174B35',
  },
  body: {
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 9,
    gap: 3.5,
  },
  metaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  ratingBadge: {
    backgroundColor: '#174B35',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  ratingText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  originTxt: {
    flex: 1,
    textAlign: 'right',
    fontSize: 10,
    fontWeight: '600',
    color: '#5B6C61',
  },
  title: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#111827',
    minHeight: 32,
    lineHeight: 16,
  },
  sellerPill: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: '#EEF7EE',
    borderWidth: 1,
    borderColor: '#D1E7D3',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  sellerText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#174B35',
  },
  price: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#114B35',
    marginTop: 2,
  },
  moq: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
  },
  actionRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heartBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: '#FAFCF8',
    borderWidth: 1,
    borderColor: '#D6E4CF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBtnSaved: {
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2',
  },
  heartIcon: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '700',
  },
  heartIconSaved: {
    color: '#E11D48',
  },
  moreBtn: {
    flex: 1,
    height: 28,
    borderRadius: 7,
    backgroundColor: '#114B35',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  moreBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
});
