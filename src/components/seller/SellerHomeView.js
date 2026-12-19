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

const TOOLS_TABS = [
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
      ['Seller plan', '₹365', 'Per month'],
      ['Access', 'Seller', 'Product showcase'],
      ['Payments', 'Track', 'Payment records'],
    ],
    heading: 'Subscription information',
    rows: [
      ['✓', 'Seller subscription', '₹365 / month', 'Initial plan'],
      ['✓', 'Product showcase', 'Eligible products', 'Platform access'],
      ['✓', 'Payment record', 'Transaction details', 'Maintained'],
    ],
  },
];

const FAQ_ITEMS = [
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
    a: 'The initial seller subscription is ₹365 per month, providing eligible product showcasing and platform access privileges.',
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

export default function SellerHomeView({ profile, onNavigate }) {
  const [activeToolKey, setActiveToolKey] = useState('catalog');
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [showAllFaq, setShowAllFaq] = useState(false);
  const handPulse = useRef(new Animated.Value(0)).current;
  const heroFloat = useRef(new Animated.Value(0)).current;
  const marqueeAnim = useRef(new Animated.Value(0)).current;
  const catStripAnim = useRef(new Animated.Value(0)).current;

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
    const stripLoop = Animated.loop(
      Animated.timing(catStripAnim, {
        toValue: 1,
        duration: 16000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    handLoop.start();
    floatLoop.start();
    marqueeLoop.start();
    stripLoop.start();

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
      stripLoop.stop();
      clearInterval(toolTimer);
    };
  }, [handPulse, heroFloat, marqueeAnim, catStripAnim]);

  const leftHandShift = handPulse.interpolate({ inputRange: [0, 1], outputRange: [-3, 3] });
  const rightHandShift = handPulse.interpolate({ inputRange: [0, 1], outputRange: [3, -3] });
  const heroFloatY = heroFloat.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const marqueeTranslateX = marqueeAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -520] });
  const catStripTranslateX = catStripAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -480] });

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
            ['🛡️', '2. KYC & ₹365 Plan'],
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

      {/* 3. Built for agricultural business growth */}
      <View style={st.sectionCardWhite}>
        <Text style={st.sectionTitle}>Built for agricultural business growth</Text>
        <View style={st.scaleGrid}>
          {[
            { icon: '📦', val: '4', label: 'Product areas', note: 'Agricultural, organic, raw materials, and value-added products.' },
            { icon: '🏪', val: '₹365', label: 'Seller subscription', note: 'Per month to showcase eligible products on the platform.' },
            { icon: '👥', val: '10', label: 'Sellers in initial buyer access', note: 'Initial ₹365 buyer access lets buyers view up to 10 sellers.' },
            { icon: '⏱', val: '₹10', label: 'Additional seller access', note: 'For every additional 10 sellers viewed by a buyer.' },
          ].map((item) => (
            <View key={item.label} style={st.scaleCard}>
              <Text style={st.scaleIcon}>{item.icon}</Text>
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
              icon: '▶',
              title: 'Seller guides',
              desc: 'Step-by-step help for registering, getting approved and listing your products.',
              btn: 'Read the guides',
              onPress: () => setOpenFaqIdx(0),
            },
            {
              icon: '🎧',
              title: 'Talk to us',
              desc: 'Ask about your account, listings or payments and get a reply within response time.',
              btn: 'Raise a request',
              onPress: () => onNavigate?.('enquiries'),
            },
            {
              icon: '💳',
              title: 'Plans and payments',
              desc: 'See what’s included, how to renew and where to find receipts.',
              btn: 'View plan details',
              onPress: () => onNavigate?.('subscription'),
            },
            {
              icon: '📈',
              title: 'Grow your sales',
              desc: 'Learn what a complete listing looks like and how to get quick replies with buyer enquiries.',
              btn: 'Get selling tips',
              onPress: () => onNavigate?.('dashboard'),
            },
          ].map((card) => (
            <View key={card.title} style={st.helpCard}>
              <View style={st.helpWaveTopRight} />
              <View style={st.helpIconRow}>
                <Text style={st.helpBigIcon}>{card.icon}</Text>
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

      {/* 9. Closing CTA + Auto-Scrolling Category Strip + Phone Mockup */}
      <View style={st.closingShowcase}>
        <Text style={st.closingDarkTitle}>One App. Endless Opportunities.</Text>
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

        {/* Auto-scrolling background category strip + foreground phone frame */}
        <View style={st.closingMockupStage}>
          <View style={st.bgStripClip}>
            <Animated.View
              style={[
                st.bgStripRow,
                { transform: [{ translateX: catStripTranslateX }] },
              ]}
            >
              {[0, 1].map((dup) =>
                [
                  'https://images.pexels.com/photos/11881466/pexels-photo-11881466.jpeg?auto=compress&cs=tinysrgb&w=480',
                  imgUri('seller-home-58.jpg'),
                  imgUri('seller-home-59.jpg'),
                  imgUri('seller-home-60.jpg'),
                  imgUri('seller-home-61.jpg'),
                  'https://images.pexels.com/photos/36346840/pexels-photo-36346840.jpeg?auto=compress&cs=tinysrgb&w=480',
                ].map((uri, i) => (
                  <View key={`${dup}-${i}`} style={st.bgStripCard}>
                    <Image
                      source={{ uri }}
                      style={st.bgStripImg}
                      resizeMode="cover"
                    />
                  </View>
                ))
              )}
            </Animated.View>
          </View>

          <View style={st.phoneFrame}>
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
  scaleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  scaleCard: {
    width: '47%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
  },
  scaleIcon: { fontSize: 24, marginBottom: 4 },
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
    backgroundColor: '#0A4612',
    borderRadius: 24,
    paddingVertical: 30,
    paddingHorizontal: 22,
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  helpWaveTopRight: {
    position: 'absolute',
    top: -45,
    right: -45,
    width: 220,
    height: 155,
    borderBottomLeftRadius: 180,
    backgroundColor: '#4CAE1A',
    transform: [{ rotate: '-10deg' }],
  },
  helpIconRow: {
    width: '100%',
    alignItems: 'flex-end',
    marginBottom: 18,
    zIndex: 2,
  },
  helpBigIcon: {
    fontSize: 32,
    color: '#FFFFFF',
  },
  helpCardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 8,
    textAlign: 'center',
    zIndex: 2,
  },
  helpCardDesc: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
    zIndex: 2,
  },
  helpLimeBtn: {
    backgroundColor: '#D9F976',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 999,
    zIndex: 2,
  },
  helpLimeBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0B311E',
  },
  closingShowcase: {
    backgroundColor: '#EAF7E6',
    paddingTop: 24,
    paddingBottom: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  closingDarkTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#102E23',
    textAlign: 'center',
  },
  closingDarkSub: {
    fontSize: 12.5,
    color: '#4E5B54',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 14,
  },
  closingGreenBtn: {
    backgroundColor: '#1E822B',
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 10,
    marginBottom: 18,
  },
  closingGreenBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  closingMockupStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    paddingVertical: 8,
  },
  bgStripClip: {
    position: 'absolute',
    left: -16,
    right: -16,
    top: 70,
    height: 110,
    overflow: 'hidden',
    opacity: 0.35,
  },
  bgStripRow: {
    flexDirection: 'row',
    gap: 10,
  },
  bgStripCard: {
    width: 96,
    height: 96,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  bgStripImg: {
    width: '100%',
    height: '100%',
  },
  phoneFrame: {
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

