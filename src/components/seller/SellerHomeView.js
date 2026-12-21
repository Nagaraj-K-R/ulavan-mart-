import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getBaseUrl } from '../../config/api';
import { resolveMediaUrl } from '../../services/sellerPortalApi';
import { SELLER_DARK_GREEN, SELLER_GREEN } from './SellerUiKit';

const FALLBACK_CAT_IMGS = [
  'seller-home-10.jpg',
  'seller-home-11.jpg',
  'seller-home-12.jpg',
  'seller-home-13.jpg',
  'seller-home-14.jpg',
  'seller-home-15.jpg',
];

const buildToolsTabs = (price = 365) => [
  {
    key: 'catalog',
    label: 'Product catalogue',
    sub: 'Add and manage your agricultural products',
    title: 'Product catalogue',
    subtitle: 'Manage your products and listings',
    button: '+ Add product',
    targetTab: 'addProduct',
    stats: [
      ['Product types', '5 groups', 'Flexible categories'],
      ['Listing details', 'Images', 'Specs and availability'],
      ['Seller actions', 'Manage', 'Add · edit · update'],
    ],
    heading: 'Recently updated products',
    rows: [
      ['✦', 'Organic Turmeric', 'Organic', 'Available'],
      ['◈', 'Raw Cashew Nuts', 'Raw material', 'Available'],
      ['❋', 'Coconut Oil', 'Value-added', 'Available'],
    ],
  },
  {
    key: 'enquiries',
    label: 'Buyer discovery',
    sub: 'Help buyers find products that match their needs',
    title: 'Product discovery',
    subtitle: 'How buyers explore your products',
    button: 'Explore listings',
    targetTab: 'products',
    stats: [
      ['Search by', 'Product', 'Name or category'],
      ['Filter by', 'Details', 'Origin · grade · MOQ'],
      ['Discover', 'Sellers', 'Relevant products'],
    ],
    heading: 'Product information buyers can review',
    rows: [
      ['01', 'Product category', 'Agricultural', 'Browse'],
      ['02', 'Specifications', 'Grade · Origin', 'Compare'],
      ['03', 'Availability', 'MOQ · Quantity', 'Review'],
    ],
  },
  {
    key: 'plan',
    label: 'Subscription & access',
    sub: 'View your seller plan and payment status',
    title: 'Seller subscription',
    subtitle: 'Your seller access at a glance',
    button: 'View payment records',
    targetTab: 'subscription',
    stats: [
      ['Seller plan', `₹${price}`, 'Per year'],
      ['Access', 'Seller', 'Product showcase'],
      ['Payments', 'Track', 'Payment records'],
    ],
    heading: 'Subscription information',
    rows: [
      ['✓', 'Seller subscription', `₹${price} / year`, 'Initial plan'],
      ['✓', 'Product showcase', 'Eligible products', 'Platform access'],
      ['✓', 'Payment record', 'Transaction details', 'Maintained'],
    ],
  },
];

const buildFaqItems = (price = 365) => [
  {
    q: 'What is Ulavan Mart?',
    a: 'Ulavan Mart is a digital marketplace for agricultural products, organic products, agricultural raw materials, agriculture-derived ingredients and value-added products.',
  },
  {
    q: 'Who can sell on Ulavan Mart?',
    a: 'Farmers, agricultural producers, organic producers, raw-material providers, ingredient producers, manufacturers and value-added product manufacturers can register as sellers.',
  },
  {
    q: 'What products can I list?',
    a: 'You can showcase agricultural produce, organic products, raw materials, flours, grains, spices, seeds, nuts, and value-added products.',
  },
  {
    q: 'What information should I add to a product listing?',
    a: 'Add the product name, category, description and clear images, plus origin, variety, grade, size, MOQ, availability, price and certifications.',
  },
  {
    q: 'How much does the seller subscription cost?',
    a: `The initial seller subscription is ₹${price} per year per classification, providing eligible product showcasing and platform access privileges.`,
    extra: true,
  },
  {
    q: 'Can I be both a buyer and a seller?',
    a: 'Yes. The platform supports users who both source products as buyers and showcase their own products as sellers.',
    extra: true,
  },
  {
    q: 'Can I update my product details later?',
    a: 'Yes. You can add, view, edit, activate, deactivate or delete listings and update images and availability anytime.',
    extra: true,
  },
];

export default function SellerHomeView({ profile, planPrice = 365, onNavigate }) {
  const unitPrice = Number(planPrice) > 0 ? Number(planPrice) : 365;
  const TOOLS_TABS = useMemo(() => buildToolsTabs(unitPrice), [unitPrice]);
  const FAQ_ITEMS = useMemo(() => buildFaqItems(unitPrice), [unitPrice]);
  const [activeToolKey, setActiveToolKey] = useState('catalog');
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [showAllFaq, setShowAllFaq] = useState(false);
  const handPulse = useRef(new Animated.Value(0)).current;
  const heroFloat = useRef(new Animated.Value(0)).current;
  const marqueeAnim = useRef(new Animated.Value(0)).current;
  const stripRow0Anim = useRef(new Animated.Value(0)).current;
  const stripRow1Anim = useRef(new Animated.Value(0)).current;
  const stripRow2Anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const handLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(handPulse, { toValue: 1, duration: 950, useNativeDriver: true }),
        Animated.timing(handPulse, { toValue: 0, duration: 950, useNativeDriver: true }),
      ])
    );
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(heroFloat, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(heroFloat, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    const marqueeLoop = Animated.loop(
      Animated.timing(marqueeAnim, {
        toValue: 1,
        duration: 14000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const row0Loop = Animated.loop(
      Animated.timing(stripRow0Anim, {
        toValue: 1,
        duration: 18000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const row1Loop = Animated.loop(
      Animated.timing(stripRow1Anim, {
        toValue: 1,
        duration: 21000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const row2Loop = Animated.loop(
      Animated.timing(stripRow2Anim, {
        toValue: 1,
        duration: 24000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    handLoop.start();
    floatLoop.start();
    marqueeLoop.start();
    row0Loop.start();
    row1Loop.start();
    row2Loop.start();

    const toolTimer = setInterval(() => {
      setActiveToolKey((prev) => {
        const idx = TOOLS_TABS.findIndex((t) => t.key === prev);
        return TOOLS_TABS[(idx + 1) % TOOLS_TABS.length].key;
      });
    }, 3800);

    return () => {
      handLoop.stop();
      floatLoop.stop();
      marqueeLoop.stop();
      row0Loop.stop();
      row1Loop.stop();
      row2Loop.stop();
      clearInterval(toolTimer);
    };
  }, [handPulse, heroFloat, marqueeAnim, stripRow0Anim, stripRow1Anim, stripRow2Anim]);

  const leftHandShift = handPulse.interpolate({ inputRange: [0, 1], outputRange: [-3, 3] });
  const rightHandShift = handPulse.interpolate({ inputRange: [0, 1], outputRange: [3, -3] });
  const heroFloatY = heroFloat.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const marqueeTranslateX = marqueeAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -520] });
  const row0TranslateX = stripRow0Anim.interpolate({ inputRange: [0, 1], outputRange: [0, -480] });
  const row1TranslateX = stripRow1Anim.interpolate({ inputRange: [0, 1], outputRange: [-480, 0] });
  const row2TranslateX = stripRow2Anim.interpolate({ inputRange: [0, 1], outputRange: [-60, -540] });

  const webOrigin = useMemo(() => {
    const base = getBaseUrl() || 'http://10.201.6.193:5000';
    return base.replace(/:\d+$/, ':3000');
  }, []);

  const imgUri = (file) => `${webOrigin}/images/seller-home/${file}`;
  const activeTool = TOOLS_TABS.find((t) => t.key === activeToolKey) || TOOLS_TABS[0];
  const visibleFaqs = showAllFaq ? FAQ_ITEMS : FAQ_ITEMS.filter((f) => !f.extra);

  return (
    <View style={st.wrap}>
      {/* 1. Hero Section — Exact 1:1 match with Website Mobile View */}
      <View style={st.heroSection}>
        <Animated.Image
          source={{ uri: imgUri('seller-home-2.png') }}
          style={[st.heroTreeImg, { transform: [{ translateY: heroFloatY }] }]}
          resizeMode="contain"
        />

        <View style={st.heroCopy}>
          <Text style={st.heroTitle}>
            Connect with buyers.{'\n'}Grow your sales.
          </Text>
          <View style={st.heroHighlightPill}>
            <Text style={st.heroHighlight}>Endless connections.</Text>
          </View>
          <Text style={st.heroSub}>
            Showcase your agricultural products, find the right buyers, sell in bulk and expand to wider markets — all in one marketplace.
          </Text>
          <View style={st.heroSwoosh} />

          <View style={st.heroFeatureRow}>
            <View style={st.heroFeatureItem}>
              <View style={st.heroFeatureCircle}>
                <Text style={st.heroFeatureEmoji}>🤝</Text>
              </View>
              <Text style={st.heroFeatureTitle}>Endless{'\n'}connections.</Text>
            </View>
            <View style={st.heroFeatureItem}>
              <View style={st.heroFeatureCircle}>
                <Text style={st.heroFeatureEmoji}>📈</Text>
              </View>
              <Text style={st.heroFeatureTitle}>Grow beyond{'\n'}boundaries.</Text>
            </View>
            <View style={st.heroFeatureItem}>
              <View style={st.heroFeatureCircle}>
                <Text style={st.heroFeatureEmoji}>📦</Text>
              </View>
              <Text style={st.heroFeatureTitle}>Sell in larger{'\n'}quantities.</Text>
            </View>
          </View>
        </View>
      </View>

      {/* 2. How Buyers and Sellers Connect */}
      <View style={st.sectionCard}>
        <Text style={st.sectionTitle}>How Buyers and Sellers Connect</Text>
        <View style={st.connectActors}>
          <View style={st.actorCard}>
            <Image
              source={{ uri: imgUri('buyer-card.jpg') }}
              style={st.actorImg}
              resizeMode="cover"
            />
            <Text style={st.actorCardLabel}>Buyer</Text>
          </View>
          <Text style={st.actorArrow}>→</Text>
          <View style={[st.actorCard, st.actorCardCenter]}>
            <View style={st.handshakeBox}>
              <Animated.Text style={[st.handEmoji, { transform: [{ translateX: leftHandShift }] }]}>
                🫱
              </Animated.Text>
              <Animated.Text style={[st.handEmoji, { transform: [{ translateX: rightHandShift }] }]}>
                🫲
              </Animated.Text>
            </View>
            <Text style={st.actorCardLabel}>Ulavan Mart</Text>
          </View>
          <Text style={st.actorArrow}>→</Text>
          <View style={st.actorCard}>
            <Image
              source={{ uri: imgUri('seller-card.jpg') }}
              style={st.actorImg}
              resizeMode="cover"
            />
            <Text style={[st.actorCardLabel, { color: '#A75D00' }]}>Seller</Text>
          </View>
        </View>

        <View style={st.stepsGrid}>
          {[
            ['📝', '1. Sign Up & Profile'],
            ['🛡️', `2. KYC & ₹${unitPrice} Plan`],
            ['✅', '3. Admin Approval'],
            ['📦', '4. Product Listing'],
            ['🔍', '5. Search & Discover'],
            ['💬', '6. Enquiry & Chat'],
            ['🤝', '7. Offline Trade'],
            ['⭐', '8. Verified Review'],
          ].map(([ico, step]) => (
            <View key={step} style={st.stepNode}>
              <View style={st.stepCircle}>
                <Text style={st.stepCircleIcon}>{ico}</Text>
              </View>
              <Text style={st.stepNodeText}>{step}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 3. Built for agricultural business growth — Exact 3 items matching Web Mobile View */}
      <View style={st.sectionCardWhite}>
        <Text style={st.sectionTitle}>Built for agricultural business growth</Text>
        <View style={st.scaleGrid}>
          {[
            {
              kind: 'cube',
              val: '4',
              label: 'Product areas',
              note: 'Agricultural, organic, raw materials, and value-added products.',
            },
            {
              kind: 'store',
              val: `₹${unitPrice}`,
              label: 'Seller subscription',
              note: 'Per year for 1 category to showcase eligible products on the platform.',
            },
            {
              kind: 'cat',
              val: '1',
              label: '1 Category',
              note: `₹${unitPrice} unlocks 1 product category for 365 days on the platform.`,
            },
          ].map((item) => (
            <View key={item.label} style={st.scaleCard}>
              <View style={st.scaleOutlineIcon}>
                {item.kind === 'cube' && (
                  <View style={st.cubeBox}>
                    <View style={st.cubeInnerLine} />
                  </View>
                )}
                {item.kind === 'store' && (
                  <View style={st.storeBox}>
                    <View style={st.storeRoof} />
                    <View style={st.storeDoor} />
                  </View>
                )}
                {item.kind === 'cat' && (
                  <View style={st.catBoxGrid}>
                    <View style={st.catMiniSq} />
                    <View style={st.catMiniSq} />
                    <View style={st.catMiniSq} />
                    <Text style={st.catMiniPlus}>+</Text>
                  </View>
                )}
              </View>
              <Text style={st.scaleValue}>{item.val}</Text>
              <Text style={st.scaleLabel}>{item.label}</Text>
              <Text style={st.scaleNote}>{item.note}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 4. Why sell on Ulavan Mart? */}
      <View style={st.sectionCard}>
        <Text style={st.sectionTitle}>Why sell on Ulavan Mart?</Text>
        {[
          {
            title: 'Help buyers discover what you sell',
            desc: 'Ulavan Mart helps buyers find products by name, category, origin and other useful details — making it easier to reach the right buyers.',
            cta: 'Explore & Reach Buyers →',
            img: 'seller-home-4.png',
            tab: 'products',
          },
          {
            title: 'Showcase your full product range',
            desc: 'List your produce, input and other products with detailed descriptions, images and quantity options.',
            cta: 'List Your Products →',
            img: 'seller-home-5.png',
            tab: 'addProduct',
          },
          {
            title: 'Give buyers the details they need',
            desc: 'Add product photos, origin, quality, and certifications to build trust and drive sales.',
            cta: 'Add Product Details →',
            img: 'seller-home-6.png',
            tab: 'addProduct',
          },
          {
            title: 'Connect with buyers who show interest',
            desc: 'Ulavan Mart connects you with genuine buyers through inquiries, allowing you to respond and grow your business faster.',
            cta: 'Get Buyer Inquiries →',
            img: 'seller-home-7.png',
            tab: 'enquiries',
          },
          {
            title: 'Grow your business',
            desc: 'Reach more buyers, expand your market and increase your sales with Ulavan Mart.',
            cta: 'Start Selling Today →',
            img: 'seller-home-8.png',
            tab: 'addProduct',
          },
        ].map((card) => (
          <View key={card.title} style={st.benefitCard}>
            <View style={st.benefitBody}>
              <Text style={st.benefitTitle}>{card.title}</Text>
              <Text style={st.benefitDesc}>{card.desc}</Text>
              <TouchableOpacity
                style={st.benefitBtn}
                onPress={() => onNavigate?.(card.tab)}
                activeOpacity={0.85}
              >
                <Text style={st.benefitBtnText}>{card.cta}</Text>
              </TouchableOpacity>
            </View>
            <Image
              source={{ uri: imgUri(card.img) }}
              style={st.benefitImg}
              resizeMode="contain"
            />
          </View>
        ))}
      </View>

      {/* 5. Auto-Scrolling Pan India Agricultural Network Marquee */}
      <View style={st.marqueeBand}>
        <Animated.View
          style={[
            st.marqueeTrack,
            { transform: [{ translateX: marqueeTranslateX }] },
          ]}
        >
          {[0, 1].map((dup) => (
            <View key={dup} style={st.marqueeGroup}>
              {[
                ['Pan India', 'Network'],
                ['70,000+', 'Total Registered Users'],
                ['9,000+', 'Monthly Active Users'],
                ['65%', 'Repeat Customer'],
                ['17,000+', 'Average Order Value'],
              ].map(([val, lbl]) => (
                <View key={`${dup}-${lbl}`} style={st.marqueeItem}>
                  <Text style={st.marqueeVal}>{val}</Text>
                  <Text style={st.marqueeLbl}>{lbl}</Text>
                </View>
              ))}
            </View>
          ))}
        </Animated.View>
      </View>

      {/* 6. Simple tools for your agri-business — Vertical Left-Rail Timeline + Stacked Tablet Preview */}
      <View style={[st.sectionCardWhite, { backgroundColor: '#F3FAF1' }]}>
        <Text style={st.sectionTitle}>Simple tools for your agri-business</Text>
        <View style={st.toolsRailWrap}>
          {TOOLS_TABS.map((t) => {
            const active = t.key === activeToolKey;
            const iconGlyph = t.key === 'catalog' ? '▤' : t.key === 'enquiries' ? '🔍' : '₹';
            return (
              <TouchableOpacity
                key={t.key}
                style={[st.toolsRailItem, active && st.toolsRailItemActive]}
                onPress={() => setActiveToolKey(t.key)}
                activeOpacity={0.85}
              >
                <View style={[st.toolsRailBar, active && st.toolsRailBarActive]} />
                <Text style={[st.toolsRailIcon, active && st.toolsRailIconActive]}>
                  {iconGlyph}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={[st.toolsRailTitle, active && st.toolsRailTitleActive]}>
                    {t.label}
                  </Text>
                  {active && <Text style={st.toolsRailSub}>{t.sub}</Text>}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={st.toolPreviewBox}>
          <View style={st.toolPreviewHead}>
            <View style={{ flex: 1 }}>
              <Text style={st.toolPreviewTitle}>{activeTool.title}</Text>
              <Text style={st.toolPreviewSub}>{activeTool.subtitle}</Text>
            </View>
            <TouchableOpacity
              style={st.toolPreviewBtn}
              onPress={() => onNavigate?.(activeTool.targetTab)}
            >
              <Text style={st.toolPreviewBtnText}>{activeTool.button}</Text>
            </TouchableOpacity>
          </View>

          <View style={st.toolStatsStack}>
            {activeTool.stats.map((sItem) => (
              <View key={sItem[0]} style={st.toolStatStackCell}>
                <Text style={st.toolStatSmall}>{sItem[0]}</Text>
                <Text style={st.toolStatStrong}>{sItem[1]}</Text>
                <Text style={st.toolStatEm}>{sItem[2]}</Text>
              </View>
            ))}
          </View>

          <View style={st.toolRowsCard}>
            <View style={st.toolRowsHeadRow}>
              <Text style={st.toolRowsHeading}>{activeTool.heading}</Text>
              <View style={st.toolRowsPill}>
                <Text style={st.toolRowsPillTxt}>Product listings</Text>
              </View>
            </View>
            {activeTool.rows.map((r) => (
              <View key={r[1]} style={st.toolRow}>
                <Text style={st.toolRowThumb}>{r[0]}</Text>
                <Text style={st.toolRowTitle}>{r[1]}</Text>
                <Text style={st.toolRowMeta}>{r[2]}</Text>
                <Text style={st.toolRowStatus}>● {r[3]}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* 7. Help when you need it — Exact 4 curved bright-green wave cards */}
      <View style={st.sectionCardWhite}>
        <Text style={st.sectionTitle}>Help when you need it</Text>
        <View style={st.helpCardsWrap}>
          {[
            {
              key: 'guide',
              title: 'Seller guides',
              desc: 'Step-by-step help for registering, getting approved and listing your products.',
              btn: 'Read the guides',
              onPress: () => setOpenFaqIdx(0),
            },
            {
              key: 'support',
              title: 'Talk to us',
              desc: 'Ask about your account, listings or payments and get a reply within response time.',
              btn: 'Raise a request',
              onPress: () => onNavigate?.('enquiries'),
            },
            {
              key: 'plan',
              title: 'Plans and payments',
              desc: 'See what’s included, how to renew and where to find receipts.',
              btn: 'View plan details',
              onPress: () => onNavigate?.('subscription'),
            },
            {
              key: 'sales',
              title: 'Grow your sales',
              desc: 'Learn what a complete listing looks like and how to get quick replies with buyer enquiries.',
              btn: 'Get selling tips',
              onPress: () => onNavigate?.('dashboard'),
            },
          ].map((card) => (
            <View key={card.title} style={st.helpCard}>
              {/* Layered Light-Green to Dark-Green Top-Right Wave Matching Screenshot */}
              <View style={st.helpWaveOuter} />
              <View style={st.helpWaveMid} />
              <View style={st.helpWaveBright} />

              <View style={st.helpIconRow}>
                {card.key === 'guide' && (
                  <View style={st.outlineIconFrame}>
                    <View style={st.outlinePlayTri} />
                  </View>
                )}
                {card.key === 'support' && (
                  <View style={st.outlineHeadset}>
                    <View style={st.outlineHeadsetCupL} />
                    <View style={st.outlineHeadsetCupR} />
                  </View>
                )}
                {card.key === 'plan' && (
                  <View style={st.outlineCardFrame}>
                    <View style={st.outlineCardBar} />
                    <View style={st.outlineCardChip} />
                  </View>
                )}
                {card.key === 'sales' && (
                  <View style={st.outlineChartWrap}>
                    <View style={[st.outlineChartBar, { height: 10 }]} />
                    <View style={[st.outlineChartBar, { height: 16 }]} />
                    <View style={[st.outlineChartBar, { height: 13 }]} />
                    <View style={[st.outlineChartBar, { height: 22 }]} />
                  </View>
                )}
              </View>
              <Text style={st.helpCardTitle}>{card.title}</Text>
              <Text style={st.helpCardDesc}>{card.desc}</Text>
              <TouchableOpacity
                style={st.helpLimeBtn}
                onPress={card.onPress}
                activeOpacity={0.85}
              >
                <Text style={st.helpLimeBtnText}>{card.btn}</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </View>

      {/* 8. Frequently Asked Questions */}
      <View style={st.sectionCard}>
        <Text style={st.sectionTitle}>Frequently Asked Questions</Text>
        {visibleFaqs.map((item, idx) => {
          const isOpen = openFaqIdx === idx;
          return (
            <TouchableOpacity
              key={item.q}
              style={st.faqItem}
              onPress={() => setOpenFaqIdx(isOpen ? -1 : idx)}
              activeOpacity={0.85}
            >
              <View style={st.faqHead}>
                <Text style={st.faqQ}>{item.q}</Text>
                <Text style={st.faqToggle}>{isOpen ? '−' : '+'}</Text>
              </View>
              {isOpen && <Text style={st.faqA}>{item.a}</Text>}
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          style={st.faqViewAllBtn}
          onPress={() => setShowAllFaq((p) => !p)}
        >
          <Text style={st.faqViewAllText}>
            {showAllFaq ? 'Show less ↑' : 'View all →'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* 9. Closing CTA + 3-Row Continuous Moving Category Background + Phone Mockup */}
      <View style={st.closingShowcase}>
        <Text style={st.closingDarkTitle}>One App. Endless Opportunities.</Text>
        <Text style={st.closingSubStrong}>Download our app</Text>
        <Text style={st.closingDarkSub}>
          Fast, Simple &amp; Delightful — Built for {profile?.businessName || 'your agri-business'}.
        </Text>
        <TouchableOpacity
          style={st.closingGreenBtn}
          onPress={() => onNavigate?.('addProduct')}
          activeOpacity={0.85}
        >
          <Text style={st.closingGreenBtnText}>Start selling →</Text>
        </TouchableOpacity>

        {/* 3 staggered horizontally scrolling rows behind the foreground phone frame */}
        <View style={st.closingMockupStage}>
          <View style={st.bgStripClip}>
            {[
              { anim: row0TranslateX, items: [
                ['Rice', 'https://images.pexels.com/photos/36346840/pexels-photo-36346840.jpeg?auto=compress&cs=tinysrgb&w=480'],
                ['Tomatoes', 'https://images.pexels.com/photos/11881466/pexels-photo-11881466.jpeg?auto=compress&cs=tinysrgb&w=480'],
                ['Spices', imgUri('seller-home-58.jpg')],
                ['Pulses', imgUri('seller-home-59.jpg')],
                ['Onions', imgUri('seller-home-60.jpg')],
                ['Fresh crops', imgUri('seller-home-61.jpg')],
              ] },
              { anim: row1TranslateX, items: [
                ['Pulses', imgUri('seller-home-59.jpg')],
                ['Onions', imgUri('seller-home-60.jpg')],
                ['Tomatoes', 'https://images.pexels.com/photos/11881466/pexels-photo-11881466.jpeg?auto=compress&cs=tinysrgb&w=480'],
                ['Rice', 'https://images.pexels.com/photos/36346840/pexels-photo-36346840.jpeg?auto=compress&cs=tinysrgb&w=480'],
                ['Fresh crops', imgUri('seller-home-61.jpg')],
                ['Spices', imgUri('seller-home-58.jpg')],
              ] },
              { anim: row2TranslateX, items: [
                ['Spices', imgUri('seller-home-58.jpg')],
                ['Fresh crops', imgUri('seller-home-61.jpg')],
                ['Rice', 'https://images.pexels.com/photos/36346840/pexels-photo-36346840.jpeg?auto=compress&cs=tinysrgb&w=480'],
                ['Pulses', imgUri('seller-home-59.jpg')],
                ['Tomatoes', 'https://images.pexels.com/photos/11881466/pexels-photo-11881466.jpeg?auto=compress&cs=tinysrgb&w=480'],
                ['Onions', imgUri('seller-home-60.jpg')],
              ] },
            ].map((lane, rowIdx) => (
              <Animated.View
                key={`bg-lane-${rowIdx}`}
                style={[
                  st.bgStripRow,
                  { transform: [{ translateX: lane.anim }] },
                ]}
              >
                {[0, 1].map((dup) =>
                  lane.items.map(([label, uri], i) => (
                    <View key={`${rowIdx}-${dup}-${i}`} style={st.bgStripCard}>
                      <Image
                        source={{ uri }}
                        style={st.bgStripImg}
                        resizeMode="cover"
                      />
                      <Text style={st.bgStripLbl} numberOfLines={1}>{label}</Text>
                    </View>
                  ))
                )}
              </Animated.View>
            ))}
          </View>

          <View style={st.phoneFrame}>
            <View style={st.phoneNotch} />
            <View style={st.phoneTopBar}>
              <Text style={st.phoneBrand}>☰ Home</Text>
              <View style={st.phoneToggle}>
                <Text style={st.phoneToggleActive}>Buyer</Text>
                <Text style={st.phoneToggleIdle}>Seller</Text>
              </View>
              <Text style={st.phoneCart}>🛒</Text>
            </View>
            <View style={st.phoneSearchBox}>
              <Text style={st.phoneSearchTxt}>Search unlimited products here</Text>
              <Text style={{ color: '#166534', fontWeight: '800' }}>➤</Text>
            </View>
            <Text style={st.phoneExploreTitle}>Explore categories</Text>
            <View style={st.phoneCatGrid}>
              {[
                ['Tomatoes', 'https://images.pexels.com/photos/11881466/pexels-photo-11881466.jpeg?auto=compress&cs=tinysrgb&w=480'],
                ['Spices', imgUri('seller-home-58.jpg')],
                ['Pulses', imgUri('seller-home-59.jpg')],
                ['Onions', imgUri('seller-home-60.jpg')],
                ['Fresh crops', imgUri('seller-home-61.jpg')],
                ['Rice', 'https://images.pexels.com/photos/36346840/pexels-photo-36346840.jpeg?auto=compress&cs=tinysrgb&w=480'],
              ].map(([label, uri]) => (
                <View key={label} style={st.phoneCatItem}>
                  <Image
                    source={{ uri }}
                    style={st.phoneCatImg}
                    resizeMode="cover"
                  />
                  <Text style={st.phoneCatLabel}>{label}</Text>
                </View>
              ))}
            </View>
            <View style={st.phoneBottomNav}>
              <Text style={[st.phoneNavItem, { color: '#166534', fontWeight: '800' }]}>🏠 Home</Text>
              <Text style={st.phoneNavItem}>⏱ Dashboard</Text>
              <Text style={st.phoneNavItem}>💬 Enquiry</Text>
              <Text style={st.phoneNavItem}>👤 Profile</Text>
            </View>
          </View>
        </View>
      </View>

      {/* 10. Clean White Seller Footer matching Screenshot 4 */}
      <View style={st.sellerFooter}>
        <Text style={st.footerBrandTitle}>Ulavan Mart</Text>
        <Text style={st.footerBrandSub}>
          Showcase what you grow, produce or manufacture and reach the right buyers on Ulavan Mart.
        </Text>
        <TouchableOpacity
          style={st.footerStartBtn}
          onPress={() => onNavigate?.('addProduct')}
          activeOpacity={0.85}
        >
          <Text style={st.footerStartBtnText}>Start Selling</Text>
        </TouchableOpacity>

        <Text style={st.footerColHeading}>Sell on Ulavan Mart</Text>
        {[
          ['How to sell', () => onNavigate?.('dashboard')],
          ['Seller features', () => onNavigate?.('products')],
          ['Seller workspace', () => onNavigate?.('dashboard')],
          ['Pricing & subscription', () => onNavigate?.('subscription')],
          ['Seller guidance', () => setOpenFaqIdx(0)],
          ['How it works', () => onNavigate?.('dashboard')],
          ['Marketplace overview', () => onNavigate?.('home')],
        ].map(([linkText, action]) => (
          <TouchableOpacity key={linkText} style={st.footerLinkRow} onPress={action}>
            <Text style={st.footerLinkText}>{linkText}</Text>
          </TouchableOpacity>
        ))}

        <Text style={st.footerColHeading}>Contact Us</Text>
        {[
          ['Seller Support', () => onNavigate?.('enquiries')],
          ['Frequently Asked Questions', () => setOpenFaqIdx(0)],
          ['Start selling with us', () => onNavigate?.('addProduct')],
        ].map(([linkText, action]) => (
          <TouchableOpacity key={linkText} style={st.footerLinkRow} onPress={action}>
            <Text style={st.footerLinkText}>{linkText}</Text>
          </TouchableOpacity>
        ))}

        <View style={st.footerBottomBar}>
          <Text style={st.footerCopyTxt}>© 2026 Ulavan Mart. All Rights Reserved.</Text>
          <Text style={st.footerCopySub}>Built to connect the agricultural value chain.</Text>
        </View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { gap: 0, paddingBottom: 12, backgroundColor: '#FFFFFF' },
  marketHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  marketHeading: { fontSize: 16, fontWeight: '800', color: '#102E23' },
  marketCountText: { fontSize: 11, color: '#647169', fontWeight: '600' },
  clearFilterPill: {
    backgroundColor: '#EDF7EE',
    borderWidth: 1,
    borderColor: '#174B35',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  clearFilterText: { fontSize: 11, fontWeight: '700', color: '#174B35' },
  manageLink: { fontSize: 11, fontWeight: '700', color: '#174B35' },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catTile: {
    width: '31%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EDE3',
    borderRadius: 14,
    padding: 8,
    alignItems: 'center',
  },
  catTileActive: {
    borderColor: '#174B35',
    backgroundColor: '#F3FAF4',
  },
  catCircleImg: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#F2F7F1',
    marginBottom: 6,
  },
  catTileLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#17221D',
    textAlign: 'center',
  },
  prodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  prodCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EDE3',
    borderRadius: 14,
    overflow: 'hidden',
  },
  prodImg: { width: '100%', height: 118, backgroundColor: '#F1F5F1' },
  prodBody: { padding: 9, gap: 4 },
  prodTitle: { fontSize: 12, fontWeight: '700', color: '#111827', minHeight: 32 },
  sellerPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDF7EE',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  sellerPillText: { fontSize: 10, fontWeight: '700', color: '#174B35' },
  prodPrice: { fontSize: 14, fontWeight: '800', color: '#111827', marginTop: 2 },
  prodMoq: { fontSize: 10, color: '#647169' },
  prodFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F1',
  },
  verifiedTxt: { fontSize: 10, fontWeight: '700', color: '#1D7A47' },
  ratingBadge: {
    backgroundColor: '#174B35',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  ratingTxt: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  heroSection: {
    backgroundColor: '#EEF7E8',
    paddingTop: 6,
    paddingBottom: 22,
    paddingHorizontal: 16,
  },
  heroTreeImg: { width: '100%', height: 300, marginBottom: 8 },
  heroCopy: { alignItems: 'flex-start', width: '100%' },
  heroTitle: {
    fontSize: 27,
    fontWeight: '800',
    color: '#102E23',
    textAlign: 'left',
    lineHeight: 32,
  },
  heroHighlightPill: {
    backgroundColor: '#D6F579',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: 10,
    marginBottom: 10,
  },
  heroHighlight: {
    fontSize: 22,
    fontWeight: '800',
    color: '#102E23',
  },
  heroSub: {
    fontSize: 13.5,
    color: '#3F4D48',
    textAlign: 'left',
    lineHeight: 20,
    marginBottom: 14,
  },
  heroSwoosh: {
    width: '68%',
    height: 3.5,
    borderRadius: 999,
    backgroundColor: '#78A91C',
    alignSelf: 'center',
    marginBottom: 18,
  },
  heroFeatureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  heroFeatureItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  heroFeatureCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E5F4D7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  heroFeatureEmoji: { fontSize: 18 },
  heroFeatureTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#17221D',
    textAlign: 'center',
    lineHeight: 15,
  },
  sectionCard: {
    backgroundColor: '#F5F8F5',
    paddingHorizontal: 16,
    paddingVertical: 22,
  },
  sectionCardWhite: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 22,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#102E23',
    textAlign: 'center',
    marginBottom: 14,
  },
  connectActors: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
  },
  actorPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
  actorPillText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  actorCard: { alignItems: 'center', gap: 5 },
  actorCardCenter: {
    backgroundColor: '#FBFAEF',
    borderWidth: 1,
    borderColor: '#CFE4C8',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  actorImg: { width: 58, height: 58, borderRadius: 14 },
  actorCardLabel: { fontSize: 11, fontWeight: '800', color: '#075323' },
  handshakeBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 42 },
  handEmoji: { fontSize: 22 },
  actorArrow: { fontSize: 16, fontWeight: '800', color: '#299B48' },
  stepsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  stepNode: {
    width: '22%',
    alignItems: 'center',
    gap: 5,
  },
  stepCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1E822B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    elevation: 2,
  },
  stepCircleIcon: { fontSize: 15 },
  stepNodeText: { fontSize: 9.5, fontWeight: '700', color: '#1F3428', textAlign: 'center', lineHeight: 12 },
  scaleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
  },
  scaleCard: {
    width: '47%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
  },
  scaleOutlineIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  cubeBox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: '#165D3B',
    borderRadius: 4,
    transform: [{ rotate: '45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
  },
  cubeInnerLine: {
    width: 14,
    height: 2,
    backgroundColor: '#165D3B',
  },
  storeBox: {
    width: 26,
    height: 24,
    borderWidth: 2,
    borderColor: '#165D3B',
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  storeRoof: {
    width: 28,
    height: 5,
    borderBottomWidth: 2,
    borderColor: '#165D3B',
  },
  storeDoor: {
    width: 9,
    height: 8,
    borderWidth: 1.8,
    borderBottomWidth: 0,
    borderColor: '#165D3B',
  },
  catBoxGrid: {
    width: 26,
    height: 26,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catMiniSq: {
    width: 9,
    height: 9,
    borderWidth: 2,
    borderColor: '#165D3B',
    borderRadius: 2,
  },
  catMiniPlus: {
    width: 10,
    fontSize: 12,
    lineHeight: 11,
    fontWeight: '900',
    color: '#165D3B',
    textAlign: 'center',
  },
  scaleValue: { fontSize: 24, fontWeight: '800', color: '#111820' },
  scaleLabel: { fontSize: 13, fontWeight: '800', color: '#102E23', marginTop: 4, textAlign: 'center' },
  scaleNote: { fontSize: 11, color: '#4B5E54', marginTop: 4, textAlign: 'center', lineHeight: 16 },
  benefitCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E5EFE2',
    shadowColor: '#0E3B24',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    gap: 12,
  },
  benefitBody: { width: '100%' },
  benefitTitle: { fontSize: 17, fontWeight: '800', color: '#102E23', marginBottom: 6 },
  benefitDesc: { fontSize: 13, color: '#4B5E54', lineHeight: 19, marginBottom: 12 },
  benefitBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#91D626',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  benefitBtnText: { color: '#0B2818', fontSize: 12.5, fontWeight: '800' },
  benefitImg: { width: '100%', height: 150, alignSelf: 'center' },
  marqueeBand: {
    backgroundColor: '#1E7A2B',
    paddingVertical: 14,
    overflow: 'hidden',
  },
  marqueeTrack: {
    flexDirection: 'row',
  },
  marqueeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  marqueeItem: {
    paddingHorizontal: 18,
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.2)',
  },
  marqueeVal: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  marqueeLbl: {
    color: '#E2FF9B',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 2,
  },
  helpCardsWrap: {
    gap: 16,
  },
  helpCard: {
    backgroundColor: '#063C06',
    borderRadius: 26,
    paddingTop: 108,
    paddingBottom: 28,
    paddingHorizontal: 22,
    minHeight: 295,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    position: 'relative',
  },
  helpWaveOuter: {
    position: 'absolute',
    top: -120,
    right: -70,
    width: 340,
    height: 255,
    borderBottomLeftRadius: 240,
    backgroundColor: '#1A7D0A',
    transform: [{ rotate: '-14deg' }],
  },
  helpWaveMid: {
    position: 'absolute',
    top: -135,
    right: -80,
    width: 310,
    height: 230,
    borderBottomLeftRadius: 220,
    backgroundColor: '#45B216',
    transform: [{ rotate: '-12deg' }],
  },
  helpWaveBright: {
    position: 'absolute',
    top: -148,
    right: -95,
    width: 260,
    height: 195,
    borderBottomLeftRadius: 195,
    backgroundColor: '#9AF047',
    transform: [{ rotate: '-10deg' }],
  },
  helpIconRow: {
    position: 'absolute',
    top: 24,
    right: 24,
    zIndex: 3,
  },
  outlineIconFrame: {
    width: 38,
    height: 28,
    borderRadius: 7,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlinePlayTri: {
    width: 0,
    height: 0,
    borderTopWidth: 6,
    borderBottomWidth: 6,
    borderLeftWidth: 10,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: '#FFFFFF',
    marginLeft: 2,
  },
  outlineHeadset: {
    width: 34,
    height: 30,
    borderTopLeftRadius: 17,
    borderTopRightRadius: 17,
    borderWidth: 2.8,
    borderBottomWidth: 0,
    borderColor: '#FFFFFF',
    position: 'relative',
  },
  outlineHeadsetCupL: {
    position: 'absolute',
    left: -3,
    bottom: -4,
    width: 8,
    height: 12,
    borderRadius: 4,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  outlineHeadsetCupR: {
    position: 'absolute',
    right: -3,
    bottom: -4,
    width: 8,
    height: 12,
    borderRadius: 4,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  outlineCardFrame: {
    width: 38,
    height: 28,
    borderRadius: 5,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    justifyContent: 'space-around',
    paddingVertical: 4,
  },
  outlineCardBar: {
    width: '100%',
    height: 3,
    backgroundColor: '#FFFFFF',
  },
  outlineCardChip: {
    width: 11,
    height: 3,
    backgroundColor: '#FFFFFF',
    marginLeft: 5,
    borderRadius: 1.5,
  },
  outlineChartWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 28,
  },
  outlineChartBar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  helpCardTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 10,
    textAlign: 'center',
    zIndex: 2,
  },
  helpCardDesc: {
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.94)',
    textAlign: 'center',
    lineHeight: 19.5,
    marginBottom: 22,
    zIndex: 2,
  },
  helpLimeBtn: {
    backgroundColor: '#D5F87B',
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 999,
    zIndex: 2,
  },
  helpLimeBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#063C06',
  },
  closingShowcase: {
    backgroundColor: '#EAF7E6',
    paddingTop: 28,
    paddingBottom: 32,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  closingDarkTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#102E23',
    textAlign: 'center',
  },
  closingSubStrong: {
    fontSize: 17,
    fontWeight: '800',
    color: '#103B29',
    marginTop: 10,
  },
  closingDarkSub: {
    fontSize: 12.5,
    color: '#4E5B54',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  closingGreenBtn: {
    backgroundColor: '#1E822B',
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 10,
    marginBottom: 20,
  },
  closingGreenBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  closingMockupStage: {
    width: '100%',
    minHeight: 335,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    paddingVertical: 10,
    overflow: 'hidden',
  },
  bgStripClip: {
    position: 'absolute',
    left: -20,
    right: -20,
    top: 22,
    bottom: 22,
    justifyContent: 'space-between',
    gap: 10,
    overflow: 'hidden',
    opacity: 0.42,
  },
  bgStripRow: {
    flexDirection: 'row',
    gap: 10,
  },
  bgStripCard: {
    width: 82,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 5,
    alignItems: 'center',
  },
  bgStripImg: {
    width: '100%',
    height: 54,
    borderRadius: 6,
  },
  bgStripLbl: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#31503A',
    marginTop: 3,
  },
  phoneNotch: {
    width: 62,
    height: 10,
    borderRadius: 99,
    backgroundColor: '#202923',
    alignSelf: 'center',
    marginBottom: 10,
  },
  sellerFooter: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderTopColor: '#E5EDE3',
  },
  footerBrandTitle: {
    fontSize: 25,
    fontWeight: '900',
    color: '#0D5C3B',
    marginBottom: 10,
  },
  footerBrandSub: {
    fontSize: 13.5,
    color: '#4B5E54',
    lineHeight: 20,
    marginBottom: 16,
  },
  footerStartBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#279D35',
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
    marginBottom: 22,
  },
  footerStartBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  footerColHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
    marginTop: 14,
    marginBottom: 10,
  },
  footerLinkRow: {
    paddingVertical: 6,
  },
  footerLinkText: {
    fontSize: 13.5,
    color: '#374151',
    fontWeight: '500',
  },
  footerBottomBar: {
    marginTop: 22,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 4,
  },
  footerCopyTxt: {
    fontSize: 12,
    color: '#6B7280',
  },
  footerCopySub: {
    fontSize: 12,
    color: '#6B7280',
  },
  phoneFrame: {
    zIndex: 2,
    width: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 5,
    borderColor: '#1E293B',
    padding: 12,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  phoneTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  phoneBrand: {
    fontSize: 12,
    fontWeight: '800',
    color: '#102E23',
  },
  phoneToggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 2,
    gap: 4,
    alignItems: 'center',
  },
  phoneToggleActive: {
    backgroundColor: '#166534',
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
  },
  phoneToggleIdle: {
    color: '#374151',
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 6,
  },
  phoneCart: {
    fontSize: 14,
  },
  phoneSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 10,
  },
  phoneSearchTxt: {
    fontSize: 10.5,
    color: '#6B7280',
  },
  phoneExploreTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 8,
  },
  phoneCatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  phoneCatItem: {
    width: '48%',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 5,
    alignItems: 'center',
  },
  phoneCatImg: {
    width: '100%',
    height: 46,
    borderRadius: 7,
    marginBottom: 4,
  },
  phoneCatLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#111827',
  },
  phoneBottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    marginTop: 10,
    paddingTop: 8,
  },
  phoneNavItem: {
    fontSize: 9.5,
    color: '#6B7280',
    fontWeight: '600',
  },
  toolsRailWrap: {
    marginBottom: 16,
    gap: 10,
  },
  toolsRailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingRight: 8,
  },
  toolsRailItemActive: {},
  toolsRailBar: {
    width: 3,
    height: '100%',
    minHeight: 24,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
  },
  toolsRailBarActive: {
    backgroundColor: '#1E822B',
  },
  toolsRailIcon: {
    fontSize: 16,
    color: '#111827',
    width: 22,
    textAlign: 'center',
    fontWeight: '800',
  },
  toolsRailIconActive: {
    color: '#1E822B',
  },
  toolsRailTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },
  toolsRailTitleActive: {
    color: '#1E822B',
  },
  toolsRailSub: {
    fontSize: 12.5,
    color: '#374151',
    marginTop: 3,
    lineHeight: 17,
  },
  toolStatsStack: {
    gap: 8,
    marginBottom: 12,
  },
  toolStatStackCell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5EDE3',
  },
  toolRowsHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  toolRowsPill: {
    backgroundColor: '#EBF8E1',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  toolRowsPillTxt: {
    fontSize: 10,
    fontWeight: '700',
    color: '#166534',
  },
  toolPreviewBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 14,
    borderWidth: 5,
    borderColor: '#1E293B',
  },
  toolPreviewHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  toolPreviewTitle: { fontSize: 15, fontWeight: '800', color: '#102E23' },
  toolPreviewSub: { fontSize: 11, color: '#5A6860' },
  toolPreviewBtn: {
    backgroundColor: '#279D35',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  toolPreviewBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  toolStatsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  toolStatCell: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E5EDE3',
  },
  toolStatSmall: { fontSize: 10, color: '#647169' },
  toolStatStrong: { fontSize: 14, fontWeight: '800', color: '#102E23', marginVertical: 2 },
  toolStatEm: { fontSize: 10, color: '#279D35', fontWeight: '600' },
  toolRowsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5EDE3',
  },
  toolRowsHeading: { fontSize: 12, fontWeight: '800', color: '#102E23', marginBottom: 8 },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F1',
    gap: 8,
  },
  toolRowThumb: { fontSize: 13, color: '#279D35', fontWeight: '800', width: 22 },
  toolRowTitle: { flex: 1, fontSize: 12, fontWeight: '700', color: '#17221D' },
  toolRowMeta: { fontSize: 11, color: '#647169' },
  toolRowStatus: { fontSize: 11, color: '#15803D', fontWeight: '700' },
  faqItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E3ECE1',
  },
  faqHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  faqQ: { flex: 1, fontSize: 13, fontWeight: '800', color: '#17221D' },
  faqToggle: { fontSize: 18, fontWeight: '800', color: SELLER_GREEN },
  faqA: { fontSize: 12, color: '#4E5B54', marginTop: 8, lineHeight: 18 },
  faqViewAllBtn: {
    alignSelf: 'center',
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#245C3A',
    backgroundColor: '#FFFFFF',
  },
  faqViewAllText: { fontSize: 12, fontWeight: '700', color: '#174B32' },
  closingCard: {
    backgroundColor: '#0E3B24',
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
  },
  closingTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  closingSub: { fontSize: 12, color: 'rgba(255,255,255,0.85)', textAlign: 'center', marginTop: 6, marginBottom: 14 },
  closingBtn: {
    backgroundColor: '#C5F340',
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
  },
  closingBtnText: { color: SELLER_DARK_GREEN, fontSize: 13, fontWeight: '800' },
});

