import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { fetchLiveMembershipPlans } from '../../services/sellerPortalApi';

const BUYER_PLAN_ICON = require('../../../assets/images/buyer-plan-icon.png');
const SELLER_PLAN_ICON = require('../../../assets/images/seller-plan-icon.png');

export default function PlansSection({ onNavigateToRegister }) {
  const [livePlans, setLivePlans] = useState({
    buyerAnnual: 365,
    sellerAnnual: 365,
    buyerTopup10: 2,
    buyerPlan: null,
    sellerPlan: null,
  });

  useEffect(() => {
    fetchLiveMembershipPlans()
      .then((res) => {
        if (res?.success) {
          setLivePlans({
            buyerAnnual: res.buyerAnnual || 365,
            sellerAnnual: res.sellerAnnual || 365,
            buyerTopup10: res.buyerTopup10 || 2,
            buyerPlan: res.buyerAnnualPlan || null,
            sellerPlan: res.sellerPlan || null,
          });
        }
      })
      .catch(() => {});
  }, []);

  const buyerFeatures =
    Array.isArray(livePlans.buyerPlan?.features) && livePlans.buyerPlan.features.length > 0
      ? livePlans.buyerPlan.features
      : [
          'Access to 10 sellers',
          'Discover agricultural products',
          'Send enquiries directly to sellers',
        ];
  const sellerFeatures =
    Array.isArray(livePlans.sellerPlan?.features) && livePlans.sellerPlan.features.length > 0
      ? livePlans.sellerPlan.features.map((f) =>
          String(f).replace(/₹\d+/g, `₹${livePlans.sellerAnnual}`)
        )
      : [
          `You can select multiple classifications. A ₹${livePlans.sellerAnnual} fee applies to each selected classification.`,
          'Create your seller profile',
          'Submit products for approval',
          'Be discovered by potential buyers',
        ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.heading}>Clear plans. A simple start.</Text>
        <Text style={styles.subheading}>
          Choose the access that fits your journey.
        </Text>
      </View>

      {/* Plan Cards */}
      <View style={styles.plansStack}>
        {/* Plan 1: Buyer Access */}
        <View style={[styles.planCard, styles.buyerCard]}>
          <View style={styles.planTop}>
            <View style={[styles.planIconWrapper, styles.buyerIconBg]}>
              <Image
                source={BUYER_PLAN_ICON}
                style={styles.planIconImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.planTitle}>
              {livePlans.buyerPlan?.name || 'Buyer access'}
            </Text>
          </View>

          <Text style={styles.planDesc}>
            {livePlans.buyerPlan?.description ||
              'Find produce and connect with agricultural suppliers.'}
          </Text>

          <View style={styles.priceRow}>
            <Text style={styles.priceSymbol}>₹</Text>
            <Text style={styles.priceValue}>{livePlans.buyerAnnual}</Text>
          </View>

          {/* Benefits */}
          <View style={styles.benefitsList}>
            {buyerFeatures.map((feat) => (
              <View key={feat} style={styles.benefitRow}>
                <View style={[styles.checkCircle, styles.buyerCheck]}>
                  <Text style={styles.checkText}>✓</Text>
                </View>
                <Text style={styles.benefitText}>{feat}</Text>
              </View>
            ))}
          </View>

          {/* Extra Box */}
          <View style={[styles.extraBox, styles.buyerExtra]}>
            <Text style={styles.extraTitle}>Need more connections?</Text>
            <Text style={styles.extraDesc}>
              ₹{livePlans.buyerTopup10} adds access to another 2 sellers.
            </Text>
          </View>

          {/* Action CTA */}
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => onNavigateToRegister('BUYER')}
            activeOpacity={0.85}
          >
            <Text style={styles.actionBtnText}>Join as a buyer ↗</Text>
          </TouchableOpacity>
        </View>

        {/* Plan 2: Seller Plan */}
        <View style={[styles.planCard, styles.sellerCard]}>
          <View style={styles.planTop}>
            <View style={[styles.planIconWrapper, styles.sellerIconBg]}>
              <Image
                source={SELLER_PLAN_ICON}
                style={styles.planIconImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.planTitle}>
              {livePlans.sellerPlan?.name || 'Seller plan'}
            </Text>
          </View>

          <Text style={[styles.planDesc, styles.sellerDesc]}>
            {livePlans.sellerPlan?.description ||
              'Showcase your products and reach interested buyers.'}
          </Text>

          <View style={styles.priceRow}>
            <Text style={styles.priceSymbol}>₹</Text>
            <Text style={styles.priceValue}>{livePlans.sellerAnnual}</Text>
            <Text style={styles.pricePeriod}>/ year</Text>
          </View>

          {/* Benefits */}
          <View style={styles.benefitsList}>
            {sellerFeatures.map((feat) => (
              <View key={feat} style={styles.benefitRow}>
                <View style={[styles.checkCircle, styles.sellerCheck]}>
                  <Text style={styles.sellerCheckText}>✓</Text>
                </View>
                <Text style={[styles.benefitText, styles.sellerBenefitText]}>
                  {feat}
                </Text>
              </View>
            ))}
          </View>

          {/* Extra Box */}
          <View style={[styles.extraBox, styles.sellerExtra]}>
            <Text style={styles.extraTitle}>Ready to showcase your produce?</Text>
            <Text style={styles.extraDesc}>
              Seller profiles and product listings are reviewed before going live.
            </Text>
          </View>

          {/* Action CTA */}
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => onNavigateToRegister('SELLER')}
            activeOpacity={0.85}
          >
            <Text style={styles.actionBtnText}>Join as a seller ↗</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Note below */}
      <Text style={styles.plansNote}>
        Payment is reviewed by an administrator before access is activated.
        Seller profiles and product listings require additional approval. The
        platform connects buyers and sellers through discovery and enquiries.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F5F5EB',
    paddingHorizontal: 18,
    paddingTop: 32,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8DE',
  },
  header: {
    marginBottom: 24,
    alignItems: 'center',
    textAlign: 'center',
  },
  heading: {
    fontSize: 30,
    fontWeight: '900',
    color: '#174B35',
    lineHeight: 38,
    letterSpacing: -0.6,
    textAlign: 'center',
    marginBottom: 8,
  },
  subheading: {
    fontSize: 16,
    lineHeight: 24,
    color: '#68746A',
    textAlign: 'center',
  },
  plansStack: {
    gap: 20,
    marginBottom: 12,
  },
  planCard: {
    padding: 20,
    borderRadius: 26,
    borderWidth: 1.5,
    shadowColor: '#174B35',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  buyerCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DAE1D2',
  },
  sellerCard: {
    backgroundColor: '#D0F447',
    borderColor: '#C4E83C',
  },
  planTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 10,
  },
  planIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyerIconBg: {
    backgroundColor: '#EDF3E7',
  },
  sellerIconBg: {
    backgroundColor: '#174B35',
  },
  planIconImage: {
    width: 28,
    height: 28,
  },
  planTitle: {
    flex: 1,
    flexShrink: 1,
    fontSize: 25,
    fontWeight: '800',
    color: '#174B35',
    letterSpacing: -0.5,
  },
  planDesc: {
    fontSize: 14.5,
    lineHeight: 20,
    color: '#526456',
    marginBottom: 12,
  },
  sellerDesc: {
    color: '#294A28',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 14,
  },
  priceSymbol: {
    fontSize: 30,
    fontWeight: '800',
    color: '#174B35',
    marginRight: 4,
  },
  priceValue: {
    fontSize: 44,
    fontWeight: '900',
    color: '#174B35',
    letterSpacing: -1.5,
  },
  pricePeriod: {
    fontSize: 16,
    fontWeight: '700',
    color: '#174B35',
    marginLeft: 8,
  },
  benefitsList: {
    gap: 10,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(23, 75, 53, 0.16)',
    paddingTop: 14,
    marginBottom: 14,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyerCheck: {
    backgroundColor: '#EAF1E2',
  },
  sellerCheck: {
    backgroundColor: '#174B35',
  },
  checkText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#174B35',
  },
  sellerCheckText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#D0F447',
  },
  benefitText: {
    fontSize: 14.5,
    color: '#263329',
    flex: 1,
    lineHeight: 20,
  },
  sellerBenefitText: {
    color: '#15220D',
  },
  extraBox: {
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  buyerExtra: {
    backgroundColor: '#F3F6EF',
  },
  sellerExtra: {
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  extraTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#174B35',
    marginBottom: 4,
  },
  extraDesc: {
    fontSize: 13,
    color: '#526456',
    lineHeight: 18,
  },
  actionBtn: {
    backgroundColor: '#174B35',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 2,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  plansNote: {
    fontSize: 9.5,
    lineHeight: 13.5,
    color: '#68746A',
    textAlign: 'center',
  },
});
