import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  getCategoryFallbackImage,
  getProductCategory,
  getProductImages,
  getProductOrigin,
  getProductTitle,
} from './buyerHelpers';

export default function BuyerProductCard({
  product,
  isSaved = false,
  ratingInfo,
  onPress,
  onToggleSave,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const title = getProductTitle(product);
  const category = getProductCategory(product);
  const origin = getProductOrigin(product);
  const sellerName = product?.sellerName || category || 'Verified Seller';
  const images = getProductImages(product);
  const remoteUri = !imgFailed && images.length > 0 ? images[0] : null;
  const fallbackSource = getCategoryFallbackImage(category, 0);

  const avg = Number(ratingInfo?.averageRating ?? product?.averageRating ?? 0);
  const scoreLabel = avg > 0 ? avg.toFixed(1) : '4.8';
  const priceText =
    product?.moq?.price ||
    (product?.moq?.priceAmount
      ? `₹${Number(product.moq.priceAmount).toLocaleString('en-IN')}`
      : 'Price on request');
  const moqText = product?.moq?.quantity
    ? `MOQ: ${product.moq.quantity} ${product.moq.unit || 'kg'}`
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
          resizeMode="contain"
          onError={() => setImgFailed(true)}
        />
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

      <View style={styles.body}>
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
        <View style={styles.foot}>
          <Text style={styles.verified} numberOfLines={1}>
            Verified · {origin}
          </Text>
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingText}>{scoreLabel} ★</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48.2%',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
  },
  imgBox: {
    width: '100%',
    height: 132,
    backgroundColor: '#F8FAFC',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  heartBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: '#E5E7EB',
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
  body: {
    padding: 10,
    gap: 4,
  },
  title: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#111827',
    minHeight: 34,
    lineHeight: 17,
  },
  sellerPill: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: '#EEF7EE',
    borderWidth: 1,
    borderColor: '#D1E7D3',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  sellerText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#174B35',
  },
  price: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
    marginTop: 2,
  },
  moq: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  foot: {
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  verified: {
    flex: 1,
    fontSize: 10,
    fontWeight: '700',
    color: '#1D7A47',
  },
  ratingBadge: {
    backgroundColor: '#174B35',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  ratingText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
