import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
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

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(handPulse, { toValue: 1, duration: 950, useNativeDriver: true }),
        Animated.timing(handPulse, { toValue: 0, duration: 950, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [handPulse]);

  const leftHandShift = handPulse.interpolate({ inputRange: [0, 1], outputRange: [-3, 3] });
  const rightHandShift = handPulse.interpolate({ inputRange: [0, 1], outputRange: [3, -3] });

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
        <Image
          source={{ uri: imgUri('seller-home-2.png') }}
          style={st.heroTreeImg}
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
            '1. Sign Up & Profile',
            '2. KYC & ₹365 Plan',
            '3. Admin Approval',
            '4. Product Listing',
            '5. Search & Discover',
            '6. Enquiry & Chat',
            '7. Offline Trade & Delivery',
            '8. Verified Review',
          ].map((step) => (
            <View key={step} style={st.stepChip}>
              <Text style={st.stepChipText}>{step}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 3. Built for agricultural business growth */}
      <View style={st.sectionCardWhite}>
        <Text style={st.sectionTitle}>Built for agricultural business growth</Text>
        <View style={st.scaleGrid}>
          {[
            { val: '4', label: 'Product areas', note: 'Agri, organic, raw materials & value-added.' },
            { val: '₹365', label: 'Seller subscription', note: 'Per month to showcase eligible products.' },
            { val: '10', label: 'Initial buyer access', note: 'Buyers can view up to 10 sellers initially.' },
            { val: '₹10', label: 'Additional access', note: 'For every additional 10 sellers viewed.' },
          ].map((item) => (
            <View key={item.label} style={st.scaleCard}>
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
            desc: 'Reach buyers searching by name, category, origin and grade.',
            cta: 'Explore & Reach Buyers →',
            img: 'seller-home-4.png',
            tab: 'products',
          },
          {
            title: 'List Your Products',
            desc: 'Showcase fresh produce, spices, grains and value-added goods.',
            cta: 'List Your Products →',
            img: 'seller-home-5.png',
            tab: 'addProduct',
          },
          {
            title: 'Get Buyer Inquiries',
            desc: 'Connect directly with verified bulk buyers in your district and beyond.',
            cta: 'Get Buyer Inquiries →',
            img: 'seller-home-7.png',
            tab: 'enquiries',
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

      {/* 5. Marketplace Statistics Banner */}
      <View style={st.statsBanner}>
        <Text style={st.statsBannerTitle}>Pan India Agricultural Network</Text>
        <View style={st.statsBannerGrid}>
          {[
            ['70,000+', 'Registered Users'],
            ['9,000+', 'Monthly Active'],
            ['65%', 'Repeat Buyers'],
            ['17,000+', 'Avg Order Value'],
          ].map(([num, lbl]) => (
            <View key={lbl} style={st.statsBannerItem}>
              <Text style={st.statsBannerVal}>{num}</Text>
              <Text style={st.statsBannerLbl}>{lbl}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 6. Simple tools for your agri-business */}
      <View style={st.sectionCardWhite}>
        <Text style={st.sectionTitle}>Simple tools for your agri-business</Text>
        <View style={st.toolsTabRow}>
          {TOOLS_TABS.map((t) => {
            const active = t.key === activeToolKey;
            return (
              <TouchableOpacity
                key={t.key}
                style={[st.toolTab, active && st.toolTabActive]}
                onPress={() => setActiveToolKey(t.key)}
                activeOpacity={0.85}
              >
                <Text style={[st.toolTabText, active && st.toolTabTextActive]}>
                  {t.label}
                </Text>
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

          <View style={st.toolStatsRow}>
            {activeTool.stats.map((sItem) => (
              <View key={sItem[0]} style={st.toolStatCell}>
                <Text style={st.toolStatSmall}>{sItem[0]}</Text>
                <Text style={st.toolStatStrong}>{sItem[1]}</Text>
                <Text style={st.toolStatEm}>{sItem[2]}</Text>
              </View>
            ))}
          </View>

          <View style={st.toolRowsCard}>
            <Text style={st.toolRowsHeading}>{activeTool.heading}</Text>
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

      {/* 7. Frequently Asked Questions */}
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

      {/* 8. Closing CTA */}
      <View style={st.closingCard}>
        <Text style={st.closingTitle}>One App. Endless Opportunities.</Text>
        <Text style={st.closingSub}>
          Fast, Simple &amp; Delightful — Built for {profile?.businessName || 'your agri-business'}.
        </Text>
        <TouchableOpacity
          style={st.closingBtn}
          onPress={() => onNavigate?.('addProduct')}
          activeOpacity={0.85}
        >
          <Text style={st.closingBtnText}>Start selling →</Text>
        </TouchableOpacity>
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
  stepsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  stepChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E5D4',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  stepChipText: { fontSize: 11, fontWeight: '700', color: '#23382C' },
  scaleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  scaleCard: {
    width: '48%',
    backgroundColor: '#F8FBF7',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3EEE2',
    alignItems: 'center',
  },
  scaleValue: { fontSize: 24, fontWeight: '800', color: '#111820' },
  scaleLabel: { fontSize: 12, fontWeight: '700', color: '#086344', marginTop: 4, textAlign: 'center' },
  scaleNote: { fontSize: 11, color: '#6E7A73', marginTop: 4, textAlign: 'center' },
  benefitCard: {
    backgroundColor: '#075B3D',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  benefitBody: { flex: 1 },
  benefitTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', marginBottom: 6 },
  benefitDesc: { fontSize: 12, color: 'rgba(255,255,255,0.88)', lineHeight: 17, marginBottom: 10 },
  benefitBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#6EA821',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  benefitBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  benefitImg: { width: 92, height: 92 },
  statsBanner: {
    backgroundColor: '#176C24',
    borderRadius: 20,
    padding: 18,
  },
  statsBannerTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', textAlign: 'center', marginBottom: 12 },
  statsBannerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statsBannerItem: {
    width: '48%',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
  },
  statsBannerVal: { color: '#E2FF9B', fontSize: 20, fontWeight: '800' },
  statsBannerLbl: { color: '#FFFFFF', fontSize: 11, fontWeight: '600', marginTop: 2 },
  toolsTabRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  toolTab: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F2',
    alignItems: 'center',
  },
  toolTabActive: { backgroundColor: SELLER_GREEN },
  toolTabText: { fontSize: 11, fontWeight: '700', color: '#334139', textAlign: 'center' },
  toolTabTextActive: { color: '#FFFFFF' },
  toolPreviewBox: {
    backgroundColor: '#F8FBF6',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCE8DA',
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

