import React, { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Colors from '../theme/colors';
import { BrandLogo } from '../components/landing/LandingNavbar';
import { fetchLiveUser, getSessionCache } from '../services/authService';
import { resolveRoleApproval } from '../services/approvalStatus';
import { fetchLiveMembershipPlans } from '../services/sellerPortalApi';

/**
 * Ulavan Santhai / Ulavan Mart - Get Started / Marketplace Role Selection Screen
 * Mobile Adaptation of frontend `app/get-started/page.js`
 */
export default function GetStartedScreen({
  user: initialUser = null,
  token = null,
  onNavigateToLanding,
  onNavigateToLogin,
  onNavigateToRegister,
  onSelectRole,
  onNavigateToOnboarding,
  onUserUpdated,
  onLogout,
}) {
  const [liveUser, setLiveUser] = useState(null);
  const [approvalNotice, setApprovalNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [sellerPlanPrice, setSellerPlanPrice] = useState(365);

  useEffect(() => {
    fetchLiveMembershipPlans(token)
      .then((res) => {
        if (res?.success && res.sellerAnnual) setSellerPlanPrice(res.sellerAnnual);
      })
      .catch(() => {});
  }, [token]);

  const syncLiveStatus = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const session = getSessionCache();
      const activeToken = token || session?.token;
      if (!activeToken) return null;

      const result = await fetchLiveUser(activeToken);
      if (result.success && result.data) {
        setLiveUser(result.data);
        onUserUpdated?.(result.data);
        return result.data;
      }
      return null;
    } catch (err) {
      console.warn('[GetStarted] Live status check skipped, using session state:', err.message);
      return null;
    } finally {
      if (showSpinner) setRefreshing(false);
    }
  }, [token, onUserUpdated]);

  // Query GET /api/v1/user/me live on mount and whenever app returns to foreground
  useEffect(() => {
    syncLiveStatus(false);

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncLiveStatus(false);
      }
    });

    return () => {
      sub?.remove?.();
    };
  }, [syncLiveStatus]);

  // Priority order: liveUser from backend > initialUser prop > session cache user
  const sessionUser = initialUser || getSessionCache().user;
  const activeUser = {
    ...(sessionUser || {}),
    ...(liveUser || {}),
  };
  const buyerApproval = resolveRoleApproval(activeUser, 'buyer');
  const sellerApproval = resolveRoleApproval(activeUser, 'seller');

  const userName =
    liveUser?.name ||
    (sessionUser?.name && sessionUser.name !== 'Farmer Ramesh Kumar'
      ? sessionUser.name
      : '');

  // Role Selection Redirection Handler (matches frontend app/get-started/page.js)
  const handleSelectRole = (role, forceEdit = false) => {
    setApprovalNotice('');
    try {
      const roleCapitalized = role === 'buyer' ? 'Buyer' : 'Seller';
      const updatedUser = {
        ...activeUser,
        activeRole: role,
        role: roleCapitalized,
      };

      if (role === 'seller') {
        if (sellerApproval.isRejected || sellerApproval.isSuspended) {
          setApprovalNotice(sellerApproval.noticeMessage);
          return;
        }
        if (forceEdit) {
          onNavigateToOnboarding?.('seller', 1);
          return;
        }
        if (sellerApproval.paid && sellerApproval.approved) {
          onSelectRole?.('seller', updatedUser);
        } else {
          // Pre-onboarding / pending / payment-requested Seller -> Seller Home showcase
          onSelectRole?.('seller', { ...updatedUser, redirectTo: 'seller-home' });
        }
        return;
      }

      // Buyer
      if (buyerApproval.isRejected || buyerApproval.isSuspended) {
        setApprovalNotice(buyerApproval.noticeMessage);
        return;
      }
      if (buyerApproval.paid && !forceEdit) {
        onSelectRole?.('buyer', updatedUser);
      } else if (forceEdit) {
        onNavigateToOnboarding?.('buyer', buyerApproval.onboarded ? 4 : 1);
      } else {
        onSelectRole?.('buyer', { ...updatedUser, redirectTo: 'buyer-explore' });
      }
    } catch {
      if (onNavigateToOnboarding) {
        onNavigateToOnboarding(role, 1);
      } else if (onNavigateToRegister) {
        onNavigateToRegister(role.toUpperCase());
      }
    }
  };

  const isBuyerPaid = Boolean(activeUser?.buyerPaid);
  const isBuyerPaymentPending =
    !isBuyerPaid && Boolean(activeUser?.hasBuyerDraft || activeUser?.buyerOnboarded);
  const isSellerActive = Boolean(sellerApproval.paid && sellerApproval.approved);
  const isSellerPaymentRequested = Boolean(sellerApproval.approved && !sellerApproval.paid);

  const cards = [
    {
      role: 'buyer',
      title: 'Buyer',
      tagline:
        'For commercial traders, retailers, restaurants, food processors, and wholesale buyers.',
      badge: 'Sourcing & Procurement',
      approval: {
        ...buyerApproval,
        badgeText: isBuyerPaid
          ? 'Verified Plan Active'
          : isBuyerPaymentPending
            ? 'Payment Pending'
            : 'Step 1 to 5 Required',
        badgeBg: isBuyerPaid ? '#059669' : '#174B35',
        buttonText: isBuyerPaid
          ? 'Explore Marketplace'
          : isBuyerPaymentPending
            ? 'Continue Onboarding & Pay'
            : 'Complete Buyer Form (5 Steps)',
        buttonBg: '#174B35',
      },
      image: require('../../assets/images/get-started/buyer-wholesale.jpg'),
      alt: 'Wholesale APMC agriculture mandi with buyers inspecting crates of fresh produce',
      benefits: [
        'Find verified agricultural products.',
        'Discover direct farm producers.',
        'Connect directly with suppliers.',
      ],
    },
    {
      role: 'seller',
      title: 'Seller',
      tagline:
        'For farmers, FPOs, organic producers, plantation growers, and agri-processors.',
      badge: 'Producers & Farmers',
      approval: {
        ...sellerApproval,
        badgeText: sellerApproval.onboarded
          ? isSellerActive
            ? 'Verified Plan Active'
            : sellerApproval.isRejected
              ? 'Verification Declined'
              : sellerApproval.isSuspended
                ? 'Account Suspended'
                : isSellerPaymentRequested
                  ? 'Payment Requested'
                  : 'Under Admin Verification'
          : 'Step 1 to 5 Verification',
        badgeBg: sellerApproval.onboarded
          ? isSellerActive
            ? '#059669'
            : sellerApproval.isRejected || sellerApproval.isSuspended
              ? '#DC2626'
              : isSellerPaymentRequested
                ? '#059669'
                : '#D97706'
          : '#174B35',
        buttonText: sellerApproval.onboarded
          ? isSellerActive
            ? 'Open Seller Dashboard'
            : isSellerPaymentRequested
              ? 'Pay Membership to Activate'
              : sellerApproval.isRejected
                ? 'Verification Declined'
                : sellerApproval.isSuspended
                  ? 'Account Suspended'
                  : 'Under Admin Verification'
          : 'Complete Seller Form (5 Steps)',
        buttonBg:
          sellerApproval.onboarded && !sellerApproval.approved
            ? sellerApproval.isRejected || sellerApproval.isSuspended
              ? '#DC2626'
              : '#D97706'
            : '#174B35',
      },
      image: require('../../assets/images/get-started/seller-farmer.jpg'),
      alt: 'Smiling Indian farmer in paddy field holding freshly harvested crops',
      benefits: [
        `You can select multiple classifications. A ₹${sellerPlanPrice} fee applies to each selected classification.`,
        'Showcase your agricultural crops & harvest.',
        'Connect directly with bulk verified buyers.',
        'Receive direct farm-gate payments.',
      ],
    },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Top Brand Bar */}
      <View style={styles.header}>
        {/* Ulavan Mart Brand Logo */}
        <TouchableOpacity
          style={styles.brandRow}
          onPress={onNavigateToLanding}
          activeOpacity={0.8}
        >
          <BrandLogo style={styles.brandLogo} />
        </TouchableOpacity>

        {/* Quick Links: Home & Logout */}
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.navPillBtn}
            onPress={onNavigateToLanding}
            activeOpacity={0.75}
          >
            <Text style={styles.navPillIcon}>⌂</Text>
            <Text style={styles.navPillText}>Home</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navPillBtn}
            onPress={onLogout || onNavigateToLogin}
            activeOpacity={0.75}
          >
            <Text style={styles.navPillIcon}>↪</Text>
            <Text style={styles.navPillText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Content Scrollable Area */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => syncLiveStatus(true)} />
        }
      >
        {/* Page Title & Subtitle Section */}
        <View style={styles.titleSection}>
          <Text style={styles.pageTitle}>
            {userName ? (
              <>
                <Text style={styles.welcomeText}>Welcome back,</Text>
                {'\n'}
                <Text style={styles.userNameText}>{userName}!</Text>
              </>
            ) : (
              <Text style={styles.welcomeText}>Welcome to Ulavan Santhai!</Text>
            )}
          </Text>

          <Text style={styles.pageSubtitle}>
            Switch between your Buyer and Seller workspaces anytime, or complete
            your tailored profile to start trading with zero middleman margin.
          </Text>

          {/* Role Pill placed BELOW the subtitle */}
          <View style={styles.stepBadgeRow}>
            <View style={styles.stepBadge}>
              <View style={styles.stepBadgeDot} />
              <Text style={styles.stepBadgeText}>
                CHOOSE YOUR MARKETPLACE ROLE
              </Text>
            </View>
            {(buyerApproval.blocked || sellerApproval.blocked) ? (
              <TouchableOpacity
                style={styles.refreshStatusPill}
                onPress={() => syncLiveStatus(true)}
                activeOpacity={0.75}
              >
                <Text style={styles.refreshStatusText}>
                  {refreshing ? 'Checking...' : '↻ Refresh Status'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {approvalNotice ? (
            <View style={styles.approvalNoticeCard}>
              <Text style={styles.approvalNoticeText}>{approvalNotice}</Text>
              <TouchableOpacity
                onPress={() => syncLiveStatus(true)}
                style={styles.approvalNoticeAction}
                activeOpacity={0.75}
              >
                <Text style={styles.approvalNoticeActionText}>
                  {refreshing ? 'Checking Admin status...' : '↻ Check Admin Approval Status'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {/* 2 Large Image Cards Stack: Buyer and Seller */}
        <View style={styles.cardsContainer}>
          {cards.map((card) => (
            <View key={card.role} style={styles.cardWrapper}>
              <TouchableOpacity
                style={styles.card}
                onPress={() => handleSelectRole(card.role)}
                activeOpacity={0.92}
              >
                {/* Image Header with Top-Right Status Badge matching Website Mobile View */}
                <View style={styles.imageHeader}>
                  <Image
                    source={card.image}
                    style={styles.cardImage}
                    resizeMode="cover"
                  />
                  <View style={styles.imageOverlayGradient} />

                  <View
                    style={[
                      styles.imageTopBadge,
                      { backgroundColor: card.approval.badgeBg },
                    ]}
                  >
                    {card.approval.onboarded ? <View style={styles.activePlanDot} /> : null}
                    <Text style={styles.activePlanText} numberOfLines={1}>
                      {card.approval.badgeText}
                    </Text>
                  </View>

                  <View style={styles.imageCaption}>
                    <Text style={styles.cardCategoryBadge}>{card.badge}</Text>
                    <Text style={styles.cardMainTitle}>{card.title}</Text>
                  </View>
                </View>

                {/* Content Body */}
                <View style={styles.cardBody}>
                  <Text style={styles.cardTagline}>{card.tagline}</Text>

                  {/* Benefits List */}
                  <View style={styles.benefitsContainer}>
                    {card.benefits.map((benefit, idx) => (
                      <View key={idx} style={styles.benefitRow}>
                        <View style={styles.benefitCheckCircle}>
                          <Text style={styles.benefitCheckIcon}>✓</Text>
                        </View>
                        <Text style={styles.benefitText}>{benefit}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Action Button */}
                  <View style={styles.actionSection}>
                    <TouchableOpacity
                      style={[
                        styles.primaryActionBtn,
                        { backgroundColor: card.approval.buttonBg },
                      ]}
                      onPress={() => handleSelectRole(card.role)}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.primaryActionBtnText}>
                        {card.approval.buttonText}
                      </Text>
                      <Text style={styles.primaryActionArrow}>→</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5EB', // Warm organic parchment
  },
  header: {
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLogo: {
    width: 145,
    height: 44,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F0E3',
    borderWidth: 1,
    borderColor: 'rgba(114, 155, 89, 0.45)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 5,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 2,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  navPillIcon: {
    fontSize: 14,
    color: '#174B35',
    fontWeight: '800',
  },
  navPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#174B35',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 42,
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  pageTitle: {
    textAlign: 'center',
    marginBottom: 12,
  },
  welcomeText: {
    fontSize: 32,
    fontWeight: '900',
    color: '#174B35',
    letterSpacing: -0.5,
    lineHeight: 40,
  },
  userNameText: {
    fontSize: 32,
    fontWeight: '900',
    color: '#174B35',
    letterSpacing: -0.5,
    lineHeight: 40,
  },
  pageSubtitle: {
    fontSize: 14.5,
    lineHeight: 22,
    color: '#4B5563',
    textAlign: 'center',
    maxWidth: 380,
    marginBottom: 18,
  },
  stepBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F0E3',
    borderWidth: 1,
    borderColor: 'rgba(114, 155, 89, 0.35)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 7,
    gap: 8,
  },
  stepBadgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#729B59',
  },
  stepBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#174B35',
    letterSpacing: 0.8,
  },
  cardsContainer: {
    paddingHorizontal: 4,
    gap: 20,
  },
  cardWrapper: {
    marginBottom: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    overflow: 'hidden',
    position: 'relative',
    ...Platform.select({
      ios: {
        shadowColor: '#103e20',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  imageHeader: {
    width: '100%',
    height: 236,
    backgroundColor: '#E5E7EB',
    position: 'relative',
    overflow: 'hidden',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  imageOverlayGradient: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  imageCaption: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    right: 16,
  },
  cardCategoryBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#A7F3D0', // emerald-200
    letterSpacing: 1.2,
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  cardMainTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },
  cardBody: {
    padding: 20,
  },
  mobileBadgeBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  roleTagPill: {
    backgroundColor: '#E8F0E3',
    borderWidth: 1,
    borderColor: 'rgba(114, 155, 89, 0.3)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    maxWidth: '100%',
    flexShrink: 1,
  },
  roleTagPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#174B35',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusBarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 5,
    maxWidth: '100%',
    flexShrink: 1,
  },
  activePlanPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#059669',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 6,
    marginBottom: 10,
  },
  imageTopBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
    gap: 6,
    maxWidth: '68%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
  stepBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  refreshStatusPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C5D9C0',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  refreshStatusText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#174B35',
  },
  approvalNoticeCard: {
    marginTop: 14,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 16,
    padding: 14,
    width: '100%',
    gap: 8,
  },
  approvalNoticeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#92400E',
    lineHeight: 18,
    textAlign: 'center',
  },
  approvalNoticeAction: {
    alignSelf: 'center',
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  approvalNoticeActionText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  activePlanDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  activePlanText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cardTagline: {
    fontSize: 13.5,
    color: '#4B5563',
    lineHeight: 20,
    marginBottom: 16,
  },
  benefitsContainer: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 16,
    marginBottom: 18,
    gap: 12,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  benefitCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E8F0E3',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  benefitCheckIcon: {
    fontSize: 12,
    fontWeight: '900',
    color: '#174B35',
  },
  benefitText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1F2937',
    flex: 1,
    lineHeight: 19,
  },
  actionSection: {
    paddingTop: 4,
  },
  primaryActionBtn: {
    height: 52,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#174B35',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  primaryActionBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
    marginRight: 8,
  },
  primaryActionArrow: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
  },
});
