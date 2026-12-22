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
    ? `MOQ ${product.moq.quantity} ${product.moq.unit || 'kg'}`
    : 'Bulk MOQ';

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress?.(product)}
      activeOpacity={0.88}
    >
      <View style={styles.imgBox}>
        <Image
          source={remoteUri ? { uri: remoteUri } : fallbackSource}
          style={styles.image}
          resizeMode="cover"
          onError={() => setImgFailed(true)}
        />
        <View style={styles.verifiedBadge}>
          <Text style={styles.verifiedBadgeText}>Verified</Text>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>

        <Text style={styles.moq} numberOfLines={1}>
          {moqText}
        </Text>

        <View style={styles.sellerPill}>
          <Text style={styles.sellerText} numberOfLines={1}>
            {sellerName}
          </Text>
        </View>

        <View style={styles.ratingBadge}>
          <Text style={styles.ratingText}>
            {scoreLabel} ★ ({totalRev})
          </Text>
        </View>

        <Text style={styles.price} numberOfLines={1}>
          {priceText}
        </Text>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.moreBtn}
            onPress={() => onPress?.(product)}
            activeOpacity={0.85}
          >
            <Text style={styles.moreBtnText}>More →</Text>
          </TouchableOpacity>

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
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48.4%',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EDE0',
    marginBottom: 12,
    shadowColor: '#0B311E',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  imgBox: {
    width: '100%',
    height: 122,
    backgroundColor: '#F5F8F4',
    position: 'relative',
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '88%',
    height: '100%',
    borderRadius: 8,
  },
  verifiedBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#68B82B',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  verifiedBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  body: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 12,
    alignItems: 'center',
    gap: 5,
  },
  ratingBadge: {
    backgroundColor: '#14452B',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  ratingText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  title: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0B3C26',
    textAlign: 'center',
    minHeight: 36,
    lineHeight: 18,
  },
  sellerPill: {
    alignSelf: 'center',
    maxWidth: '94%',
    backgroundColor: '#F1F8EC',
    borderWidth: 1,
    borderColor: '#CFE2C3',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  sellerText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#174B35',
    textAlign: 'center',
  },
  price: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0B3C26',
    marginTop: 2,
    textAlign: 'center',
  },
  moq: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '600',
    textAlign: 'center',
  },
  actionRow: {
    marginTop: 6,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heartBtn: {
    width: 34,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CFE2C3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBtnSaved: {
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2',
  },
  heartIcon: {
    fontSize: 15,
    color: '#14452B',
    fontWeight: '700',
  },
  heartIconSaved: {
    color: '#E11D48',
  },
  moreBtn: {
    flex: 1,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#14452B',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  moreBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
});
