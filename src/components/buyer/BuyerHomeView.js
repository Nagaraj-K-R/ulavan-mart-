import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { resolveMediaUrl } from '../../services/sellerPortalApi';
import BuyerProductCard from './BuyerProductCard';
import {
  BUYER_THEME,
  getCategoryFallbackImage,
  HERO_FALLBACK_IMAGES,
} from './buyerHelpers';

const SCREEN_WIDTH = Dimensions.get('window').width;
const HERO_CARD_WIDTH = Math.max(280, SCREEN_WIDTH - 28);

export default function BuyerHomeView({
  products = [],
  categories = [],
  savedProductIds = [],
  ratingsMap = {},
  heroBanners = [],
  defaultSlides = {},
  pageTheme = null,
  sellersUsedCount = 0,
  slotsLimit = 10,
  isExpired = false,
  refreshing = false,
  onRefresh,
  onSelectCategory,
  onOpenDiscover,
  onPressProduct,
  onToggleSave,
  onPressAddSellers,
  onPressRenewPlan,
}) {
  const heroScrollRef = useRef(null);
  const catScrollRef = useRef(null);
  const [heroIdx, setHeroIdx] = useState(0);
  const [catScrollX, setCatScrollX] = useState(0);
  const [trendSlideIdx, setTrendSlideIdx] = useState(0);

  const slides = useMemo(() => {
    const def1 = defaultSlides?.['1'] || {};
    const def2 = defaultSlides?.['2'] || {};
    const def3 = defaultSlides?.['3'] || {};

    const baseSlides = [
      {
        id: 'def-1',
        title: def1.title || 'Farm-Fresh Produce. Direct From Producers.',
        ctaText: def1.ctaText || 'Agricultural Products →',
        filterKeyword: 'agri',
        imageUrl: def1.sideMediaUrl ? resolveMediaUrl(def1.sideMediaUrl) : '',
        fallbackImage: HERO_FALLBACK_IMAGES[0],
      },
      {
        id: 'def-2',
        title: def2.title || 'Source Raw Materials. Power Your Production.',
        ctaText: def2.ctaText || 'Raw Materials →',
        filterKeyword: 'raw',
        imageUrl: def2.sideMediaUrl ? resolveMediaUrl(def2.sideMediaUrl) : '',
        fallbackImage: HERO_FALLBACK_IMAGES[1],
      },
      {
        id: 'def-3',
        title: def3.title || 'Value-Added Products. Connect With Sellers.',
        ctaText: def3.ctaText || 'Value-Added Products →',
        filterKeyword: 'value',
        imageUrl: def3.sideMediaUrl ? resolveMediaUrl(def3.sideMediaUrl) : '',
        fallbackImage: HERO_FALLBACK_IMAGES[2],
      },
    ];

    const customSlides = (Array.isArray(heroBanners) ? heroBanners : []).map((b, idx) => ({
      id: String(b.id || `custom-${idx}`),
      title: b.title || 'Featured Agricultural Sourcing',
      ctaText: b.ctaText || 'Explore Now →',
      filterKeyword: b.ctaCategory || '',
      imageUrl: resolveMediaUrl(b.bgImageUrl || b.sideMediaUrl || ''),
      fallbackImage: HERO_FALLBACK_IMAGES[idx % HERO_FALLBACK_IMAGES.length],
    }));

    return [...baseSlides, ...customSlides];
  }, [defaultSlides, heroBanners]);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const timer = setInterval(() => {
      setHeroIdx((prev) => {
        const next = (prev + 1) % slides.length;
        heroScrollRef.current?.scrollTo({
          x: next * HERO_CARD_WIDTH,
          animated: true,
        });
        return next;
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const sortedProducts = useMemo(() => {
    return [...products].sort((a, b) => {
      const ra = ratingsMap[a.id] || {
        averageRating: Number(a.averageRating || 0),
        totalCount: Number(a.reviewCount || 0),
      };
      const rb = ratingsMap[b.id] || {
        averageRating: Number(b.averageRating || 0),
        totalCount: Number(b.reviewCount || 0),
      };
      const hasA = ra.totalCount > 0 ? 1 : 0;
      const hasB = rb.totalCount > 0 ? 1 : 0;
      if (hasB !== hasA) return hasB - hasA;
      if (rb.averageRating !== ra.averageRating) return rb.averageRating - ra.averageRating;
      return rb.totalCount - ra.totalCount;
    });
  }, [products, ratingsMap]);

  const buyerHomeCategories = useMemo(
    () => (Array.isArray(categories) ? categories.filter((c) => Boolean(c?.showOnBuyerHome)) : []),
    [categories]
  );

  const topViewedProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => {
        const va = Number(a?.viewsCount || 0);
        const vb = Number(b?.viewsCount || 0);
        if (vb !== va) return vb - va;
        return Number(b?.reviewCount || 0) - Number(a?.reviewCount || 0);
      })
      .slice(0, 4);
  }, [products]);

  const topReviewedSellers = useMemo(() => {
    const agg = {};
    for (const p of products) {
      const sid = String(p?.sellerId || '');
      if (!sid) continue;
      const rt = ratingsMap[p.id] || {
        averageRating: Number(p?.averageRating || 0),
        totalCount: Number(p?.reviewCount || 0),
      };
      if (!agg[sid]) {
        agg[sid] = {
          sid,
          name: p?.sellerName || 'Verified Seller',
          district: p?.sellerDistrict || getProductOrigin(p) || 'India',
          totalReviews: 0,
          ratingSum: 0,
          productCount: 0,
          totalViews: 0,
          firstProduct: p,
        };
      }
      agg[sid].totalReviews += Number(rt.totalCount || 0);
      agg[sid].ratingSum += Number(rt.averageRating || 0) * Number(rt.totalCount || 0);
      agg[sid].productCount += 1;
      agg[sid].totalViews += Number(p?.viewsCount || 0);
    }
    return Object.values(agg)
      .map((s) => ({
        ...s,
        avgRating: s.totalReviews > 0 ? Number((s.ratingSum / s.totalReviews).toFixed(1)) : 4.8,
      }))
      .sort((a, b) => {
        if (b.totalReviews !== a.totalReviews) return b.totalReviews - a.totalReviews;
        if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
        return b.totalViews - a.totalViews;
      })
      .slice(0, 3);
  }, [products, ratingsMap]);

  const pctUsed =
    slotsLimit > 0 ? Math.min(100, Math.round((sellersUsedCount / slotsLimit) * 100)) : 0;

  const handleHeroCta = (keyword) => {
    if (!keyword) {
      onOpenDiscover?.();
      return;
    }
    const kw = String(keyword).toLowerCase();
    const matched = categories.find((c) =>
      String(c.name || c).toLowerCase().includes(kw)
    );
    if (matched) {
      onSelectCategory?.(matched.name || matched);
    } else {
      onOpenDiscover?.();
    }
  };

  const scrollCategoriesBy = (delta) => {
    const nextX = Math.max(0, catScrollX + delta);
    setCatScrollX(nextX);
    catScrollRef.current?.scrollTo({ x: nextX, animated: true });
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Carousel */}
      <View style={styles.heroWrap}>
        <ScrollView
          ref={heroScrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / HERO_CARD_WIDTH);
            setHeroIdx(Math.max(0, Math.min(slides.length - 1, idx)));
          }}
        >
          {slides.map((slide) => (
            <View key={slide.id} style={[styles.heroSlide, { width: HERO_CARD_WIDTH }]}>
              <Image
                source={slide.imageUrl ? { uri: slide.imageUrl } : slide.fallbackImage}
                style={styles.heroImg}
                resizeMode="cover"
              />
              <View style={styles.heroScrim} />
              <View style={styles.heroBody}>
                <Text style={styles.heroTitle} numberOfLines={3}>
                  {slide.title}
                </Text>
                <TouchableOpacity
                  style={styles.heroCta}
                  onPress={() => handleHeroCta(slide.filterKeyword)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.heroCtaText}>{slide.ctaText}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.heroDots}>
          {slides.map((s, i) => (
            <TouchableOpacity
              key={s.id}
              onPress={() => {
                setHeroIdx(i);
                heroScrollRef.current?.scrollTo({
                  x: i * HERO_CARD_WIDTH,
                  animated: true,
                });
              }}
              style={[styles.dot, heroIdx === i && styles.dotActive]}
            />
          ))}
        </View>
      </View>

      {/* Buyer Access Plan Card */}
      <View style={styles.accessCard}>
        <View style={styles.accessTopRow}>
          <View style={styles.accessIconBox}>
            <Text style={styles.accessIconText}>👥</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.accessTitle}>Buyer Access Plan</Text>
            <Text style={styles.accessSub}>
              Unlock verified Seller contacts & direct bulk enquiries
            </Text>
          </View>
        </View>

        <View style={styles.accessMidRow}>
          <View style={styles.usageBox}>
            <Text style={styles.usageText}>
              <Text style={styles.usageStrong}>
                {sellersUsedCount} / {slotsLimit}
              </Text>{' '}
              Sellers viewed
            </Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${pctUsed}%` }]} />
            </View>
          </View>

          <TouchableOpacity
            style={styles.addSellersBtn}
            onPress={isExpired ? onPressRenewPlan : onPressAddSellers}
            activeOpacity={0.85}
          >
            <Text style={styles.addSellersText}>
              {isExpired ? 'Renew Plan (₹365)' : '+ Add 10 Sellers (₹10)'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.accessFeaturesRow}>
          <View style={styles.featurePill}>
            <View style={styles.checkCircle}>
              <Text style={styles.checkGlyph}>✓</Text>
            </View>
            <Text style={styles.featureLabel}>Browse & Compare</Text>
          </View>
          <View style={styles.featurePill}>
            <View style={styles.checkCircle}>
              <Text style={styles.checkGlyph}>✓</Text>
            </View>
            <Text style={styles.featureLabel}>₹365 Initial Plan</Text>
          </View>
          <View style={styles.featurePill}>
            <View style={styles.checkCircle}>
              <Text style={styles.checkGlyph}>✓</Text>
            </View>
            <Text style={styles.featureLabel}>+₹10 Expansion</Text>
          </View>
        </View>
      </View>

      {/* Trending on Ulavan Mart (Static Grid - No Auto Scroll) */}
      {buyerHomeCategories.length > 0 && (
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeadRow}>
            <Text style={styles.sectionHeading}>Trending on Ulavan Mart</Text>
            <Text style={styles.discoverAllLink}>
              Showing {buyerHomeCategories.length} commodities
            </Text>
          </View>
          <View style={styles.trendingCatGrid}>
            {buyerHomeCategories.map((cat, idx) => {
              const name = cat?.name || String(cat);
              const imgUrl = cat?.imageUrl ? resolveMediaUrl(cat.imageUrl) : '';
              return (
                <TouchableOpacity
                  key={cat?.id || name}
                  style={styles.trendingCatCard}
                  onPress={() => onSelectCategory?.(name)}
                  activeOpacity={0.85}
                >
                  <View style={styles.trendingCatCircle}>
                    <Image
                      source={
                        imgUrl ? { uri: imgUrl } : getCategoryFallbackImage(name, idx)
                      }
                      style={styles.catImg}
                      resizeMode="cover"
                    />
                  </View>
                  <Text style={styles.trendingCatName} numberOfLines={2}>
                    {name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* Trusted Sellers & Direct Bulk Buyers Network Banner */}
      {products.length > 0 && (() => {
        const trendTotal = topViewedProducts.length || 1;
        const activeTrendIdx = ((trendSlideIdx % trendTotal) + trendTotal) % trendTotal;
        const activeTrendProd = topViewedProducts[activeTrendIdx] || products[0];
        const activeTrendImg =
          Array.isArray(activeTrendProd?.images) && activeTrendProd.images[0]?.url
            ? resolveMediaUrl(activeTrendProd.images[0].url)
            : '';

        const themeBg =
          pageTheme && pageTheme.bgType && pageTheme.bgType !== 'default' && pageTheme.bgColor
            ? pageTheme.bgColor
            : '#FFFFFF';
        const themeHeading = pageTheme?.headingColor || '#111827';
        return (
          <View style={[styles.networkBanner, { backgroundColor: themeBg }]}>
            {/* Top Header Row */}
            <View style={styles.networkHeader}>
              <Text style={[styles.networkTitle, { color: themeHeading }]}>
                Trusted Sellers & Direct Bulk Buyers Network
              </Text>
              <Text style={styles.networkSub}>
                Connect directly with verified FPOs, spice mills, and agro-manufacturers for transparent wholesale pricing and reliable pan-India bulk supply.
              </Text>
              <TouchableOpacity
                style={styles.networkYellowBtn}
                onPress={onOpenDiscover}
                activeOpacity={0.85}
              >
                <Text style={styles.networkYellowBtnText}>Explore Now →</Text>
              </TouchableOpacity>
            </View>

            {/* Top Selling Sellers */}
            <View style={styles.networkSellersHeader}>
              <View style={[styles.networkAccentBar, pageTheme?.accentColor ? { backgroundColor: pageTheme.accentColor } : null]} />
              <Text style={[styles.networkSellersHeading, { color: themeHeading }]}>Top Selling Sellers</Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.networkSellersRow}
            >
              {topReviewedSellers.map((seller, idx) => {
                const sellerImg =
                  Array.isArray(seller.firstProduct?.images) && seller.firstProduct.images[0]?.url
                    ? resolveMediaUrl(seller.firstProduct.images[0].url)
                    : '';
                const ratingVal = seller.avgRating > 0 ? seller.avgRating.toFixed(1) : '4.8';
                return (
                  <TouchableOpacity
                    key={seller.sid || idx}
                    style={styles.networkSellerCard}
                    onPress={() => onPressProduct?.(seller.firstProduct)}
                    activeOpacity={0.9}
                  >
                    <Text style={styles.networkSellerName} numberOfLines={1}>
                      {seller.name}
                    </Text>
                    <View style={styles.networkSellerMeta}>
                      <View style={styles.networkRatingBadge}>
                        <Text style={styles.networkRatingText}>{ratingVal}★</Text>
                      </View>
                      <Text style={styles.networkProdCount}>
                        {seller.productCount} Products
                      </Text>
                    </View>
                    <Image
                      source={
                        sellerImg
                          ? { uri: sellerImg }
                          : getCategoryFallbackImage(seller.firstProduct?.category || '', idx)
                      }
                      style={styles.networkSellerImg}
                      resizeMode="cover"
                    />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Trending Products Panel */}
            <View style={styles.networkTrendingPanel}>
              <View style={styles.networkTrendingLeft}>
                <Text style={styles.networkTrendingTitle}>Trending Products</Text>
                <Text style={styles.networkTrendingSub}>
                  Most requested wholesale supplies by verified B2B buyers.
                </Text>
                <TouchableOpacity
                  style={styles.networkYellowBtn}
                  onPress={onOpenDiscover}
                  activeOpacity={0.85}
                >
                  <Text style={styles.networkYellowBtnText}>View More →</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.networkCarouselWrap}>
                <TouchableOpacity
                  style={[styles.networkArrowBtn, styles.networkArrowLeft]}
                  onPress={() => setTrendSlideIdx((prev) => prev - 1)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.networkArrowText}>‹</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.networkTrendFrame}
                  onPress={() => activeTrendProd && onPressProduct?.(activeTrendProd)}
                  activeOpacity={0.9}
                >
                  <Image
                    source={
                      activeTrendImg
                        ? { uri: activeTrendImg }
                        : getCategoryFallbackImage(activeTrendProd?.category || '', activeTrendIdx)
                    }
                    style={styles.networkTrendImg}
                    resizeMode="cover"
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.networkArrowBtn, styles.networkArrowRight]}
                  onPress={() => setTrendSlideIdx((prev) => prev + 1)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.networkArrowText}>›</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        );
      })()}

      {/* Featured Products */}
      <View style={styles.sectionHeadRow}>
        <Text style={styles.sectionHeading}>
          🌿 Featured Products ({sortedProducts.length})
        </Text>
        <TouchableOpacity onPress={onOpenDiscover}>
          <Text style={styles.discoverAllLink}>Discover all →</Text>
        </TouchableOpacity>
      </View>

      {sortedProducts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No live products yet</Text>
          <Text style={styles.emptySub}>
            Pull down to refresh or tap Discover to explore categories.
          </Text>
        </View>
      ) : (
        <View style={styles.productsGrid}>
          {sortedProducts.map((product) => (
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: BUYER_THEME.bg,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 24,
  },
  heroWrap: {
    position: 'relative',
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 14,
  },
  heroSlide: {
    height: 186,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
  },
  heroImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  heroScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(11, 49, 30, 0.56)',
  },
  heroBody: {
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 25,
    marginBottom: 12,
  },
  heroCta: {
    alignSelf: 'flex-start',
    backgroundColor: '#58A824',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  heroCtaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  heroDots: {
    position: 'absolute',
    bottom: 12,
    left: 18,
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 14,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  dotActive: {
    width: 24,
    backgroundColor: '#8CE04B',
  },
  accessCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    marginBottom: 18,
  },
  accessTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  accessIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#3C931B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accessIconText: {
    fontSize: 18,
  },
  accessTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  accessSub: {
    fontSize: 11.5,
    color: BUYER_THEME.textMuted,
    marginTop: 1,
  },
  accessMidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  usageBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E1EEDB',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#FAFDFA',
  },
  usageText: {
    fontSize: 12.5,
    color: BUYER_THEME.textMuted,
    marginBottom: 6,
  },
  usageStrong: {
    color: BUYER_THEME.primaryDark,
    fontWeight: '800',
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E1EEDB',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4F9E1E',
    borderRadius: 3,
  },
  addSellersBtn: {
    backgroundColor: '#3C931B',
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 12,
  },
  addSellersText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  accessFeaturesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  featurePill: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E5EFE0',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    backgroundColor: '#FCFEFA',
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#3C931B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  checkGlyph: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  featureLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
    textAlign: 'center',
  },
  sectionBlock: {
    marginBottom: 18,
  },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionHeading: {
    fontSize: 16.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 10,
  },
  discoverAllLink: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_THEME.primary,
    marginBottom: 10,
  },
  catCarouselWrap: {
    position: 'relative',
  },
  catScrollContent: {
    paddingHorizontal: 6,
    gap: 14,
  },
  catItem: {
    width: 82,
    alignItems: 'center',
  },
  catCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    marginBottom: 6,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  catImg: {
    width: '100%',
    height: '100%',
  },
  catName: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
    textAlign: 'center',
    lineHeight: 15,
  },
  catArrow: {
    position: 'absolute',
    top: 22,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  catArrowLeft: {
    left: 0,
  },
  catArrowRight: {
    right: 0,
  },
  catArrowText: {
    fontSize: 18,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
    lineHeight: 20,
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  trendingCatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  trendingCatCard: {
    width: '31%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  trendingCatCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 8,
  },
  trendingCatName: {
    fontSize: 11,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  networkBanner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  networkHeader: {
    marginBottom: 14,
  },
  networkTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
    lineHeight: 22,
    marginBottom: 6,
  },
  networkSub: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
    marginBottom: 12,
  },
  networkYellowBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#F5C431',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  networkYellowBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#111827',
  },
  networkSellersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  networkAccentBar: {
    width: 3,
    height: 15,
    borderRadius: 2,
    backgroundColor: '#F5C431',
  },
  networkSellersHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  networkSellersRow: {
    gap: 10,
    paddingBottom: 4,
  },
  networkSellerCard: {
    width: 172,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  networkSellerName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 5,
  },
  networkSellerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  networkRatingBadge: {
    backgroundColor: '#166534',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  networkRatingText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  networkProdCount: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4B5563',
  },
  networkSellerImg: {
    width: '100%',
    height: 105,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  networkTrendingPanel: {
    marginTop: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  networkTrendingLeft: {
    flex: 1,
  },
  networkTrendingTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 4,
  },
  networkTrendingSub: {
    fontSize: 11.5,
    color: '#475569',
    lineHeight: 16,
    marginBottom: 10,
  },
  networkCarouselWrap: {
    position: 'relative',
    width: 126,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  networkTrendFrame: {
    width: 110,
    height: 136,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  networkTrendImg: {
    width: '100%',
    height: '100%',
  },
  networkArrowBtn: {
    position: 'absolute',
    zIndex: 5,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  networkArrowLeft: {
    left: 0,
  },
  networkArrowRight: {
    right: 0,
  },
  networkArrowText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
    lineHeight: 18,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D6E8CA',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    color: BUYER_THEME.textMuted,
    textAlign: 'center',
  },
});

