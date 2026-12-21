import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  ImageBackground,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { resolveMediaUrl } from '../../services/sellerPortalApi';
import BuyerFooter from './BuyerFooter';
import BuyerProductCard from './BuyerProductCard';
import {
  BUYER_THEME,
  getCategoryFallbackImage,
  getProductOrigin,
  HERO_FALLBACK_IMAGES,
} from './buyerHelpers';

const HERO_CARD_HEIGHT = 272;

function isVideoOnlyUrl(url = '', mediaType = '') {
  if (mediaType === 'video') return true;
  return /\.(mp4|webm|mov)(\?.*)?$/i.test(String(url || '').trim());
}

function buildInlineVideoHtml(mediaUrl) {
  const safeUrl = String(mediaUrl || '').replace(/"/g, '&quot;');
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:100%;height:100%;overflow:hidden;background:#0F2E19}</style></head><body><video src="${safeUrl}" autoplay loop muted playsinline style="width:100%;height:100%;object-fit:cover;display:block;"></video></body></html>`;
}

function resolveHeroImageSource(rawUrl, fallbackAsset, hasFailed = false) {
  if (hasFailed) return fallbackAsset;
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return fallbackAsset;
  if (/\/images\/pibi\/hero-1\.jpg/i.test(trimmed)) return HERO_FALLBACK_IMAGES[0];
  if (/\/images\/pibi\/hero-2\.jpg/i.test(trimmed)) return HERO_FALLBACK_IMAGES[1];
  if (/\/images\/pibi\/hero-3\.jpg/i.test(trimmed)) return HERO_FALLBACK_IMAGES[2];
  if (/\/images\/pibi\/bulk-banner\.jpg/i.test(trimmed)) return HERO_FALLBACK_IMAGES[3];
  const resolved = resolveMediaUrl(trimmed);
  return resolved ? { uri: resolved } : fallbackAsset;
}

export default function BuyerHomeView({
  preOnboardOnly = false,
  products = [],
  categories = [],
  savedProductIds = [],
  ratingsMap = {},
  heroBanners = [],
  defaultSlides = {},
  pageTheme = null,
  planPrices = { buyerAnnual: 365, buyerTopup10: 2 },
  sellersUsedCount = 0,
  slotsLimit = 10,
  isExpired = false,
  refreshing = false,
  onRefresh,
  onSelectCategory,
  onOpenDiscover,
  onPressProduct,
  onSelectSeller,
  onToggleSave,
  onPressAddSellers,
  onPressRenewPlan,
  onPressStartOnboarding,
  onOpenEnquiries,
  onOpenPlan,
}) {
  const { width: windowWidth } = useWindowDimensions();
  const heroCardWidth = Math.max(280, Math.round(windowWidth - 28));
  const heroScrollRef = useRef(null);
  const catScrollRef = useRef(null);
  const heroIdxRef = useRef(0);
  const manualPauseUntilRef = useRef(0);
  const [heroIdx, setHeroIdx] = useState(0);
  const [catScrollX, setCatScrollX] = useState(0);
  const [trendSlideIdx, setTrendSlideIdx] = useState(0);
  const [failedHeroImgs, setFailedHeroImgs] = useState({});
  const [failedSideImgs, setFailedSideImgs] = useState({});
  const [failedCatImgs, setFailedCatImgs] = useState({});

  const buyerAnnual = Number(planPrices?.buyerAnnual || 365);
  const buyerTopup10 = Number(planPrices?.buyerTopup10 || 2);

  const slides = useMemo(() => {
    const def1 = defaultSlides?.['1'] || {};
    const def2 = defaultSlides?.['2'] || {};
    const def3 = defaultSlides?.['3'] || {};

    const itemMap = new Map();
    itemMap.set('default:1', {
      id: 'default:1',
      isCustomBanner: false,
      eyebrow: def1.eyebrow || 'Centralized Agricultural Marketplace',
      title: def1.title || 'Farm-Fresh Produce. Direct From Producers.',
      subtitle:
        def1.subtitle ||
        'Discover verified agricultural produce and certified organic products with transparent origin, quality grade, and MOQ.',
      badgeText: def1.badgeText || 'Origin & Grade Verified',
      ctaText: def1.ctaText || 'Agricultural Products →',
      filterKeyword: def1.ctaCategory || 'agri',
      secondaryCtaText: 'Organic Products ›',
      secondaryKeyword: 'organic',
      textColor: def1.textColor || '#0B311E',
      textAlign: def1.textAlign || 'left',
      rawImageUrl: def1.sideMediaUrl || def1.bgImageUrl || '',
      fallbackImage: HERO_FALLBACK_IMAGES[0],
    });
    itemMap.set('default:2', {
      id: 'default:2',
      isCustomBanner: false,
      eyebrow: def2.eyebrow || 'Raw Materials & Derived Ingredients',
      title: def2.title || 'Source Raw Materials. Power Your Production.',
      subtitle:
        def2.subtitle ||
        'Find graded grains, flours, spices, starches, and natural ingredients for food processing, baking, and manufacturing.',
      badgeText: def2.badgeText || 'For Processing & Baking',
      ctaText: def2.ctaText || 'Raw Materials →',
      filterKeyword: def2.ctaCategory || 'raw',
      secondaryCtaText: 'Derived Ingredients ›',
      secondaryKeyword: 'derived',
      textColor: def2.textColor || '#0B311E',
      textAlign: def2.textAlign || 'left',
      rawImageUrl: def2.sideMediaUrl || def2.bgImageUrl || '',
      fallbackImage: HERO_FALLBACK_IMAGES[1],
    });
    itemMap.set('default:3', {
      id: 'default:3',
      isCustomBanner: false,
      eyebrow: def3.eyebrow || 'Value-Added & Direct Connections',
      title: def3.title || 'Value-Added Products. Connect With Sellers.',
      subtitle:
        def3.subtitle ||
        'Explore millet-based foods, cold-pressed oils, and FSSAI-certified finished goods—evaluate specs and approach Sellers directly.',
      badgeText: def3.badgeText || 'Direct Buyer-Seller Connect',
      ctaText: def3.ctaText || 'Value-Added Products →',
      filterKeyword: def3.ctaCategory || 'value',
      secondaryCtaText: 'Buyer Access Plan ›',
      secondaryAction: 'access',
      textColor: def3.textColor || '#0B311E',
      textAlign: def3.textAlign || 'left',
      rawImageUrl: def3.sideMediaUrl || def3.bgImageUrl || '',
      fallbackImage: HERO_FALLBACK_IMAGES[2],
    });

    (Array.isArray(heroBanners) ? heroBanners : []).forEach((b, idx) => {
      if (b && b.isActive !== false) {
        const key = `banner:${b.id}`;
        itemMap.set(key, {
          id: key,
          isCustomBanner: true,
          eyebrow: b.eyebrow || '',
          title: b.title || 'Featured Agricultural Sourcing',
          subtitle: b.subtitle || '',
          badgeText: b.badgeText || '',
          ctaText: b.ctaText || 'Explore Now →',
          filterKeyword: b.ctaCategory || '',
          textColor: b.textColor || '#FFFFFF',
          textAlign: b.textAlign || 'center',
          rawBgUrl: b.bgImageUrl || '',
          rawSideUrl: b.sideMediaUrl || '',
          sideMediaType: b.sideMediaType || '',
          fallbackImage: HERO_FALLBACK_IMAGES[idx % HERO_FALLBACK_IMAGES.length],
        });
      }
    });

    const ordered = [];
    const seen = new Set();
    const orderArr = Array.isArray(pageTheme?.slideOrder) ? pageTheme.slideOrder : [];
    for (const k of orderArr) {
      if (itemMap.has(k) && !seen.has(k)) {
        ordered.push(itemMap.get(k));
        seen.add(k);
      }
    }
    itemMap.forEach((val, k) => {
      if (!seen.has(k)) {
        ordered.push(val);
        seen.add(k);
      }
    });
    return ordered;
  }, [defaultSlides, heroBanners, pageTheme]);

  const firstSlideId = slides[0]?.id || '';

  useEffect(() => {
    heroIdxRef.current = 0;
    setHeroIdx(0);
    heroScrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [firstSlideId]);

  useEffect(() => {
    heroIdxRef.current = heroIdx;
  }, [heroIdx]);

  useEffect(() => {
    if (heroIdx >= slides.length && slides.length > 0) {
      heroIdxRef.current = 0;
      setHeroIdx(0);
      heroScrollRef.current?.scrollTo({ x: 0, animated: false });
    }
  }, [slides.length, heroIdx]);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const timer = setInterval(() => {
      if (Date.now() < manualPauseUntilRef.current) return;
      const next = (heroIdxRef.current + 1) % slides.length;
      heroIdxRef.current = next;
      setHeroIdx(next);
      heroScrollRef.current?.scrollTo({
        x: next * heroCardWidth,
        animated: true,
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [slides.length, heroCardWidth]);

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

  const goToHeroSlide = (targetIndex) => {
    if (!slides.length) return;
    manualPauseUntilRef.current = Date.now() + 7000;
    const bounded = ((targetIndex % slides.length) + slides.length) % slides.length;
    heroIdxRef.current = bounded;
    setHeroIdx(bounded);
    heroScrollRef.current?.scrollTo({
      x: bounded * heroCardWidth,
      animated: true,
    });
  };

  const hasValidPageBgColor = Boolean(
    pageTheme &&
      pageTheme.bgType &&
      pageTheme.bgType !== 'default' &&
      (pageTheme.bgType !== 'image' || pageTheme.bgImageUrl) &&
      pageTheme.bgColor
  );
  const pageBgImageUri =
    pageTheme?.bgType === 'image' && pageTheme?.bgImageUrl
      ? resolveMediaUrl(pageTheme.bgImageUrl)
      : '';
  const scrollBgColor = pageBgImageUri
    ? 'transparent'
    : hasValidPageBgColor
      ? pageTheme.bgColor
      : BUYER_THEME.bg;
  const headingColor = pageTheme?.headingColor || BUYER_THEME.primaryDark;
  const accentColor = pageTheme?.accentColor || '#58A824';

  const scrollNode = (
    <ScrollView
      style={[styles.scroll, { backgroundColor: scrollBgColor }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Carousel (Website 1:1 Split Card for Defaults + Rich Overlay for Admin Custom Banners) */}
      <View style={[styles.heroSection, { width: heroCardWidth }]}>
        <View style={[styles.heroWrap, { width: heroCardWidth }]}>
          <ScrollView
            ref={heroScrollRef}
            horizontal
            pagingEnabled
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            onTouchStart={() => {
              manualPauseUntilRef.current = Date.now() + 7000;
            }}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / heroCardWidth);
              const bounded = Math.max(0, Math.min(slides.length - 1, idx));
              heroIdxRef.current = bounded;
              setHeroIdx(bounded);
            }}
          >
          {slides.map((slide) => {
            const heroSource = resolveHeroImageSource(
              slide.rawImageUrl,
              slide.fallbackImage,
              Boolean(failedHeroImgs[slide.id])
            );

            if (slide.isCustomBanner) {
              const bgUri = slide.rawBgUrl ? resolveMediaUrl(slide.rawBgUrl) : '';
              const bgIsVideo = Boolean(bgUri && isVideoOnlyUrl(bgUri, ''));
              const hasBgImage = Boolean(bgUri && !bgIsVideo && !failedHeroImgs[slide.id]);
              const sideUri =
                slide.rawSideUrl && !failedSideImgs[slide.id]
                  ? resolveMediaUrl(slide.rawSideUrl)
                  : '';
              const sideIsVideo = Boolean(
                sideUri && isVideoOnlyUrl(sideUri, slide.sideMediaType)
              );
              const alignStyle =
                slide.textAlign === 'left'
                  ? { alignItems: 'flex-start' }
                  : slide.textAlign === 'right'
                    ? { alignItems: 'flex-end' }
                    : { alignItems: 'center' };
              const textAlignProp =
                slide.textAlign === 'center'
                  ? 'center'
                  : slide.textAlign === 'right'
                    ? 'right'
                    : 'left';
              const rawTitle = String(slide.title || '').trim();
              const titleWords = rawTitle ? rawTitle.split(/\s+/) : [];
              const ctaRaw = String(slide.ctaText || 'Explore Now').trim();
              const ctaLabel = ctaRaw.includes('→') ? ctaRaw : `${ctaRaw} →`;

              return (
                <View
                  key={slide.id}
                  style={[styles.heroCustomSlide, { width: heroCardWidth }]}
                >
                  {bgIsVideo ? (
                    <WebView
                      source={{ html: buildInlineVideoHtml(bgUri) }}
                      style={[styles.heroBgMediaFixed, { width: heroCardWidth }]}
                      originWhitelist={['*']}
                      androidLayerType="software"
                      nestedScrollEnabled={false}
                      overScrollMode="never"
                      scrollEnabled={false}
                      bounces={false}
                      showsHorizontalScrollIndicator={false}
                      showsVerticalScrollIndicator={false}
                    />
                  ) : hasBgImage ? (
                    <Image
                      source={{ uri: bgUri }}
                      style={[styles.heroBgMediaFixed, { width: heroCardWidth }]}
                      resizeMode="cover"
                      onError={() =>
                        setFailedHeroImgs((prev) => ({ ...prev, [slide.id]: true }))
                      }
                    />
                  ) : null}
                  <View
                    pointerEvents="none"
                    style={[styles.heroScrimFixed, { width: heroCardWidth }]}
                  />
                  <View style={[styles.heroCustomInner, { width: heroCardWidth }]}>
                    <View style={[styles.heroCustomCopy, alignStyle]}>
                      <View style={styles.heroOfferBadge}>
                        <Text style={styles.heroOfferBadgeText}>★ Celebration Offer ★</Text>
                      </View>
                      {titleWords.length > 1 ? (
                        <View style={styles.heroCustomTitleStack}>
                          <Text
                            style={[
                              styles.heroCustomTitleTop,
                              { color: slide.textColor || '#FFFFFF', textAlign: textAlignProp },
                            ]}
                            numberOfLines={1}
                          >
                            {titleWords[0]}
                          </Text>
                          <Text
                            style={[styles.heroCustomTitleAccent, { textAlign: textAlignProp }]}
                            numberOfLines={2}
                          >
                            {titleWords.slice(1).join(' ')}
                          </Text>
                        </View>
                      ) : (
                        <Text
                          style={[styles.heroCustomTitleAccent, { textAlign: textAlignProp }]}
                          numberOfLines={2}
                        >
                          {rawTitle}
                        </Text>
                      )}
                      {!!slide.subtitle && (
                        <Text
                          style={[
                            styles.heroCustomSub,
                            { color: slide.textColor || '#FFFFFF', textAlign: textAlignProp },
                          ]}
                          numberOfLines={2}
                        >
                          {slide.subtitle}
                        </Text>
                      )}
                      <View
                        style={[
                          styles.heroActionRow,
                          slide.textAlign === 'center' ? { justifyContent: 'center' } : null,
                          slide.textAlign === 'right' ? { justifyContent: 'flex-end' } : null,
                        ]}
                      >
                        <TouchableOpacity
                          style={styles.heroCustomCta}
                          onPress={() =>
                            preOnboardOnly ? onPressStartOnboarding?.() : handleHeroCta(slide.filterKeyword)
                          }
                          activeOpacity={0.85}
                        >
                          <Text style={styles.heroCustomCtaText}>{ctaLabel}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                    {!!sideUri && (
                      <View pointerEvents="none" style={styles.heroCustomSideWrap}>
                        {sideIsVideo ? (
                          <WebView
                            source={{ html: buildInlineVideoHtml(sideUri) }}
                            style={styles.heroCustomSideWeb}
                            originWhitelist={['*']}
                            androidLayerType="software"
                            nestedScrollEnabled={false}
                            overScrollMode="never"
                            scrollEnabled={false}
                            bounces={false}
                            showsHorizontalScrollIndicator={false}
                            showsVerticalScrollIndicator={false}
                          />
                        ) : (
                          <Image
                            source={{ uri: sideUri }}
                            style={styles.heroCustomSideImg}
                            resizeMode="contain"
                            onError={() =>
                              setFailedSideImgs((prev) => ({ ...prev, [slide.id]: true }))
                            }
                          />
                        )}
                      </View>
                    )}
                  </View>
                </View>
              );
            }

            const splitSideUri =
              typeof heroSource === 'object' && heroSource?.uri ? heroSource.uri : '';
            const splitIsVideo = Boolean(
              splitSideUri && isVideoOnlyUrl(splitSideUri, '')
            );

            return (
              <View key={slide.id} style={[styles.heroSplitCard, { width: heroCardWidth }]}>
                <View style={[styles.heroMediaWrap, { width: heroCardWidth }]}>
                  {splitIsVideo ? (
                    <WebView
                      source={{ html: buildInlineVideoHtml(splitSideUri) }}
                      style={styles.heroWebMedia}
                      originWhitelist={['*']}
                      androidLayerType="software"
                      nestedScrollEnabled={false}
                      overScrollMode="never"
                      scrollEnabled={false}
                      bounces={false}
                      showsHorizontalScrollIndicator={false}
                      showsVerticalScrollIndicator={false}
                    />
                  ) : (
                    <Image
                      source={heroSource}
                      style={[styles.heroMediaImg, { width: heroCardWidth }]}
                      resizeMode="cover"
                      onError={() =>
                        setFailedHeroImgs((prev) => ({ ...prev, [slide.id]: true }))
                      }
                    />
                  )}
                  {!!slide.badgeText && (
                    <View style={styles.heroMediaBadge}>
                      <Text style={styles.heroMediaBadgeText}>{slide.badgeText}</Text>
                    </View>
                  )}
                  <View style={styles.heroCurveDivider} />
                </View>

                <View style={[styles.heroSplitBody, { width: heroCardWidth }]}>
                  {!!slide.eyebrow && (
                    <View style={styles.heroEyebrowRow}>
                      <View
                        style={[
                          styles.heroEyebrowBar,
                          pageTheme?.accentColor ? { backgroundColor: pageTheme.accentColor } : null,
                        ]}
                      />
                      <Text style={styles.heroEyebrow} numberOfLines={1}>
                        {slide.eyebrow}
                      </Text>
                    </View>
                  )}

                  <Text
                    style={[
                      styles.heroTitle,
                      pageTheme?.headingColor ? { color: pageTheme.headingColor } : null,
                    ]}
                    numberOfLines={2}
                  >
                    {slide.title}
                  </Text>

                  {!!slide.subtitle && (
                    <Text style={styles.heroSub} numberOfLines={2}>
                      {slide.subtitle}
                    </Text>
                  )}

                  <View style={styles.heroActionRow}>
                    <TouchableOpacity
                      style={[
                        styles.heroCta,
                        pageTheme?.accentColor ? { backgroundColor: pageTheme.accentColor } : null,
                      ]}
                      onPress={() =>
                        preOnboardOnly ? onPressStartOnboarding?.() : handleHeroCta(slide.filterKeyword)
                      }
                      activeOpacity={0.85}
                    >
                      <Text style={styles.heroCtaText}>{slide.ctaText}</Text>
                    </TouchableOpacity>

                    {!!slide.secondaryCtaText && (
                      <TouchableOpacity
                        style={styles.heroSecondaryBtn}
                        onPress={() => {
                          if (slide.secondaryAction === 'access') {
                            if (preOnboardOnly) {
                              onPressStartOnboarding?.();
                            } else if (isExpired) {
                              onPressRenewPlan?.();
                            } else {
                              onPressAddSellers?.();
                            }
                          } else {
                            if (preOnboardOnly) {
                              onPressStartOnboarding?.();
                            } else {
                              handleHeroCta(slide.secondaryKeyword);
                            }
                          }
                        }}
                        activeOpacity={0.75}
                      >
                        <Text style={styles.heroSecondaryText}>{slide.secondaryCtaText}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </ScrollView>

          {slides.length > 1 && (
            <>
              <TouchableOpacity
                style={[styles.heroArrowBtn, styles.heroArrowLeft]}
                onPress={() => goToHeroSlide(heroIdx - 1)}
                activeOpacity={0.85}
              >
                <Text style={styles.heroArrowText}>‹</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.heroArrowBtn, styles.heroArrowRight]}
                onPress={() => goToHeroSlide(heroIdx + 1)}
                activeOpacity={0.85}
              >
                <Text style={styles.heroArrowText}>›</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {slides.length > 1 && (
          <View style={styles.heroDotsBar}>
            {slides.map((s, i) => (
              <TouchableOpacity
                key={s.id}
                onPress={() => goToHeroSlide(i)}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                style={[
                  styles.dot,
                  heroIdx === i && [styles.dotActive, { backgroundColor: accentColor }],
                ]}
              />
            ))}
          </View>
        )}
      </View>

      {/* Buyer Access Plan Card (active onboarded Buyers only) */}
      {!preOnboardOnly && (
        <View style={styles.accessCard}>
          <View style={styles.accessTopRow}>
            <View style={styles.accessIconBox}>
              <Text style={styles.accessIconText}>👥</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.accessTitle}>Buyer Access Plan</Text>
              <Text style={styles.accessSub}>
                Unlock verified Seller contacts &amp; direct bulk enquiries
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
                {isExpired ? `Renew Plan (₹${buyerAnnual})` : `+ Add 2 Sellers (₹${buyerTopup10})`}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.accessFeaturesRow}>
            <View style={styles.featurePill}>
              <View style={styles.checkCircle}>
                <Text style={styles.checkGlyph}>✓</Text>
              </View>
              <Text style={styles.featureLabel}>Browse &amp; Compare</Text>
            </View>
            <View style={styles.featurePill}>
              <View style={styles.checkCircle}>
                <Text style={styles.checkGlyph}>✓</Text>
              </View>
              <Text style={styles.featureLabel}>₹{buyerAnnual} Initial Plan</Text>
            </View>
            <View style={styles.featurePill}>
              <View style={styles.checkCircle}>
                <Text style={styles.checkGlyph}>✓</Text>
              </View>
              <Text style={styles.featureLabel}>+₹{buyerTopup10} Expansion</Text>
            </View>
          </View>
        </View>
      )}

      {/* Trending on Ulavan Mart (Static Grid - No Auto Scroll) */}
      {buyerHomeCategories.length > 0 && (
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeadRow}>
            <Text style={[styles.sectionHeading, { color: headingColor }]}>
              Trending on Ulavan Mart
            </Text>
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
                  style={[styles.trendingCatCard, { borderColor: accentColor }]}
                  onPress={() => onSelectCategory?.(name)}
                  activeOpacity={0.85}
                >
                  <View style={[styles.trendingCatCircle, { borderColor: accentColor }]}>
                    <Image
                      source={
                        imgUrl && !failedCatImgs[cat?.id || name]
                          ? { uri: imgUrl }
                          : getCategoryFallbackImage(name, idx)
                      }
                      style={styles.catImg}
                      resizeMode="cover"
                      onError={() =>
                        setFailedCatImgs((prev) => ({ ...prev, [cat?.id || name]: true }))
                      }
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
        const themeBgImage =
          pageTheme?.bgType === 'image' && pageTheme?.bgImageUrl
            ? resolveMediaUrl(pageTheme.bgImageUrl)
            : '';
        const BannerWrapper = themeBgImage ? ImageBackground : View;
        const bannerWrapperProps = themeBgImage
          ? {
              source: { uri: themeBgImage },
              style: [styles.networkBanner, { overflow: 'hidden' }],
              imageStyle: { borderRadius: 18, opacity: 0.25 },
            }
          : { style: [styles.networkBanner, { backgroundColor: themeBg }] };

        return (
          <BannerWrapper {...bannerWrapperProps}>
            {/* Top Header Row */}
            <View style={styles.networkHeader}>
              <Text style={[styles.networkTitle, { color: themeHeading }]}>
                Trusted Sellers &amp; Direct Bulk Buyers Network
              </Text>
              <Text style={styles.networkSub}>
                Connect directly with verified FPOs, spice mills, and agro-manufacturers for transparent wholesale pricing and reliable pan-India bulk supply.
              </Text>
              <TouchableOpacity
                style={styles.networkYellowBtn}
                onPress={preOnboardOnly ? onPressStartOnboarding : onOpenDiscover}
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

            <View style={styles.networkSellersGrid}>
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
                    onPress={() => {
                      if (preOnboardOnly) {
                        onPressStartOnboarding?.();
                      } else if (onSelectSeller) {
                        onSelectSeller(seller);
                      } else {
                        onPressProduct?.(seller.firstProduct);
                      }
                    }}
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
            </View>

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
                  {Number(activeTrendProd?.viewsCount || 0) > 0 && (
                    <View style={styles.trendViewsPill}>
                      <Text style={styles.trendViewsText}>
                        👁 {activeTrendProd.viewsCount}
                      </Text>
                    </View>
                  )}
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
          </BannerWrapper>
        );
      })()}

      {/* Featured Products */}
      <View style={styles.sectionHeadRow}>
        <Text style={[styles.sectionHeading, { color: headingColor }]}>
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
              accentColor={pageTheme?.accentColor}
              onPress={onPressProduct}
              onToggleSave={onToggleSave}
            />
          ))}
        </View>
      )}

      <BuyerFooter
        preOnboardOnly={preOnboardOnly}
        onOpenDiscover={onOpenDiscover}
        onOpenEnquiries={onOpenEnquiries}
        onOpenPlan={onOpenPlan}
        onPressStartOnboarding={onPressStartOnboarding}
      />
    </ScrollView>
  );

  if (pageBgImageUri) {
    return (
      <ImageBackground
        source={{ uri: pageBgImageUri }}
        style={{ flex: 1, backgroundColor: BUYER_THEME.bg }}
        resizeMode="cover"
      >
        {scrollNode}
      </ImageBackground>
    );
  }

  return scrollNode;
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
  heroSection: {
    marginBottom: 14,
  },
  heroWrap: {
    position: 'relative',
    height: HERO_CARD_HEIGHT,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    shadowColor: '#0B311E',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  heroSplitCard: {
    height: HERO_CARD_HEIGHT,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    overflow: 'hidden',
  },
  heroMediaWrap: {
    height: 102,
    position: 'relative',
    backgroundColor: '#DCEFD2',
  },
  heroMediaImg: {
    height: 102,
  },
  heroCurveDivider: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3.5,
    backgroundColor: '#77C139',
  },
  heroMediaBadge: {
    position: 'absolute',
    top: 8,
    right: 10,
    backgroundColor: '#1E6B24',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  heroMediaBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  heroSplitBody: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 9,
    paddingBottom: 12,
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
  },
  heroEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  heroEyebrowBar: {
    width: 3,
    height: 11,
    borderRadius: 2,
    backgroundColor: '#2F855A',
  },
  heroEyebrow: {
    color: '#174B35',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  heroTitle: {
    color: '#0B311E',
    fontSize: 15,
    fontWeight: '900',
    lineHeight: 19,
    marginBottom: 2,
  },
  heroSub: {
    color: '#475569',
    fontSize: 11,
    lineHeight: 15,
    marginBottom: 6,
  },
  heroCustomSlide: {
    height: HERO_CARD_HEIGHT,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#133D22',
  },
  heroBgMediaFixed: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: HERO_CARD_HEIGHT,
    zIndex: 0,
  },
  heroWebMedia: {
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
    opacity: 0.99,
  },
  heroScrimFixed: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: HERO_CARD_HEIGHT,
    backgroundColor: 'rgba(11, 28, 18, 0.42)',
    zIndex: 1,
  },
  heroCustomInner: {
    position: 'relative',
    zIndex: 3,
    height: HERO_CARD_HEIGHT,
    paddingHorizontal: 38,
    paddingTop: 14,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroCustomCopy: {
    flex: 1,
    minWidth: 0,
  },
  heroCustomEyebrow: {
    color: '#D4F54A',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  heroOfferBadge: {
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: '#FCD34D',
    backgroundColor: 'rgba(15, 10, 10, 0.28)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginBottom: 6,
  },
  heroOfferBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  heroCustomTitleStack: {
    width: '100%',
    marginBottom: 4,
  },
  heroCustomTitleTop: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 17,
  },
  heroCustomTitleAccent: {
    color: '#FCD34D',
    fontSize: 18.5,
    fontWeight: '900',
    lineHeight: 22,
    marginBottom: 4,
  },
  heroCustomSub: {
    color: 'rgba(255,255,255,0.94)',
    fontSize: 10.5,
    lineHeight: 14.5,
    marginBottom: 9,
  },
  heroCustomCta: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 6.5,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  heroCustomCtaText: {
    color: '#174B35',
    fontSize: 11,
    fontWeight: '800',
  },
  heroCustomSideWrap: {
    width: 114,
    height: 132,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    flexShrink: 0,
    position: 'relative',
  },
  heroCustomSideImg: {
    width: 114,
    height: 132,
  },
  heroCustomSideWeb: {
    width: 114,
    height: 132,
    backgroundColor: 'transparent',
    opacity: 0.99,
  },
  heroActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  heroBadgePill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  heroCta: {
    alignSelf: 'flex-start',
    backgroundColor: '#399522',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  heroCtaText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  heroSecondaryBtn: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  heroSecondaryText: {
    color: '#174B35',
    fontSize: 12,
    fontWeight: '700',
  },
  heroArrowBtn: {
    position: 'absolute',
    top: Math.round(HERO_CARD_HEIGHT / 2) - 14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    zIndex: 6,
  },
  heroArrowLeft: {
    left: 6,
  },
  heroArrowRight: {
    right: 6,
  },
  heroArrowText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0B311E',
    lineHeight: 20,
  },
  heroDotsBar: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 14,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },
  dotActive: {
    width: 26,
    backgroundColor: '#58A824',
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
    marginBottom: 16,
  },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 14,
    marginBottom: 14,
  },
  sectionHeading: {
    flex: 1,
    flexShrink: 1,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '800',
    color: '#0B311E',
  },
  discoverAllLink: {
    flexShrink: 0,
    fontSize: 11.5,
    fontWeight: '700',
    color: BUYER_THEME.primary,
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
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    lineHeight: 23,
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
  networkSellersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    paddingBottom: 4,
  },
  networkSellerCard: {
    width: '48.2%',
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
  trendViewsPill: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(17, 24, 39, 0.78)',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  trendViewsText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '700',
  },
});

