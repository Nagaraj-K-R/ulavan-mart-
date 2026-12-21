import React, { useState } from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export default function BuyerFooter({
  preOnboardOnly = false,
  onOpenDiscover,
  onOpenEnquiries,
  onOpenPlan,
  onPressStartOnboarding,
}) {
  const [openSection, setOpenSection] = useState('about'); // 'about' | 'help' | 'policies' | null
  const [infoModal, setInfoModal] = useState(null); // 'help' | 'terms' | null

  const toggle = (key) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  const guardNav = (cb) => {
    if (preOnboardOnly) {
      onPressStartOnboarding?.();
      return;
    }
    cb?.();
  };

  return (
    <View style={styles.footer}>
      <View style={styles.inner}>
        {/* About */}
        <View style={styles.accGroup}>
          <TouchableOpacity
            style={styles.accHead}
            onPress={() => toggle('about')}
            activeOpacity={0.75}
          >
            <Text style={styles.accTitle}>About</Text>
            <Text style={styles.accIcon}>{openSection === 'about' ? '−' : '+'}</Text>
          </TouchableOpacity>
          {openSection === 'about' && (
            <View style={styles.accLinks}>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setInfoModal('help')}
              >
                <Text style={styles.linkText}>How it works</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => guardNav(onOpenDiscover)}
              >
                <Text style={styles.linkText}>Discover products</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => guardNav(onOpenEnquiries)}
              >
                <Text style={styles.linkText}>My enquiries</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Help */}
        <View style={styles.accGroup}>
          <TouchableOpacity
            style={styles.accHead}
            onPress={() => toggle('help')}
            activeOpacity={0.75}
          >
            <Text style={styles.accTitle}>Help</Text>
            <Text style={styles.accIcon}>{openSection === 'help' ? '−' : '+'}</Text>
          </TouchableOpacity>
          {openSection === 'help' && (
            <View style={styles.accLinks}>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setInfoModal('help')}
              >
                <Text style={styles.linkText}>Help and FAQs</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => guardNav(onOpenPlan)}
              >
                <Text style={styles.linkText}>Plan &amp; payments</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => guardNav(onOpenPlan)}
              >
                <Text style={styles.linkText}>Payments</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Policies */}
        <View style={styles.accGroup}>
          <TouchableOpacity
            style={styles.accHead}
            onPress={() => toggle('policies')}
            activeOpacity={0.75}
          >
            <Text style={styles.accTitle}>Policies</Text>
            <Text style={styles.accIcon}>{openSection === 'policies' ? '−' : '+'}</Text>
          </TouchableOpacity>
          {openSection === 'policies' && (
            <View style={styles.accLinks}>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setInfoModal('terms')}
              >
                <Text style={styles.linkText}>Terms &amp; conditions</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setInfoModal('terms')}
              >
                <Text style={styles.linkText}>Privacy policy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setInfoModal('terms')}
              >
                <Text style={styles.linkText}>Enquiry policy</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Brand Summary */}
        <View style={styles.brandBlock}>
          <Text style={styles.brandTitle}>Ulavan Santhai</Text>
          <Text style={styles.brandSub}>
            Agricultural sourcing marketplace.{'\n'}
            Enquiry-only: no cart, no checkout, no delivery promise.
          </Text>
        </View>
      </View>

      <View style={styles.copyBar}>
        <Text style={styles.copyText}>© 2026 Ulavan Santhai. All rights reserved.</Text>
      </View>

      {/* Help & Policies Modal */}
      <Modal
        visible={Boolean(infoModal)}
        animationType="slide"
        onRequestClose={() => setInfoModal(null)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {infoModal === 'help' ? 'How It Works · Help & FAQs' : 'Terms, Privacy & Enquiry Policy'}
            </Text>
            <TouchableOpacity onPress={() => setInfoModal(null)}>
              <Text style={styles.closeX}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            {infoModal === 'help' ? (
              <View style={styles.modalStack}>
                <Text style={styles.infoQ}>1. Direct Buyer-Seller Sourcing</Text>
                <Text style={styles.infoA}>
                  Ulavan Santhai connects verified wholesale and retail buyers directly with farmers,
                  FPOs, and agricultural manufacturers with zero middleman margin.
                </Text>
                <Text style={styles.infoQ}>2. Enquiries &amp; Contact Slots</Text>
                <Text style={styles.infoA}>
                  Unlock direct phone/email and chat with 10 verified sellers under the Annual Buyer Plan.
                  Follow-up messages with the same seller do not consume extra slots.
                </Text>
                <Text style={styles.infoQ}>3. Verified Buyer Reviews</Text>
                <Text style={styles.infoA}>
                  Once the seller marks your enquired order as delivered, you can submit star ratings,
                  photos, and review comments on that product.
                </Text>
              </View>
            ) : (
              <View style={styles.modalStack}>
                <Text style={styles.infoQ}>Terms &amp; Enquiry Policy</Text>
                <Text style={styles.infoA}>
                  Ulavan Santhai operates strictly as a B2B agricultural discovery and enquiry
                  marketplace. Price negotiation, quality checks, packaging, and delivery logistics
                  are coordinated directly between verified buyers and sellers.
                </Text>
                <Text style={styles.infoQ}>Privacy Policy</Text>
                <Text style={styles.infoA}>
                  Your onboarding verification records (such as Aadhaar and address details) are
                  stored securely for platform compliance and are never sold to third parties.
                </Text>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    backgroundColor: '#103A29',
    borderRadius: 18,
    marginTop: 14,
    overflow: 'hidden',
  },
  inner: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
  },
  accGroup: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.14)',
    paddingVertical: 6,
  },
  accHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  accTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  accIcon: {
    fontSize: 18,
    fontWeight: '700',
    color: '#9FE034',
  },
  accLinks: {
    paddingBottom: 8,
    gap: 6,
  },
  linkBtn: {
    paddingVertical: 3,
  },
  linkText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '500',
  },
  brandBlock: {
    paddingTop: 14,
  },
  brandTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  brandSub: {
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.8)',
  },
  copyBar: {
    backgroundColor: '#0A271B',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  copyText: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.72)',
    textAlign: 'center',
  },
  modalSafe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E1EEDB',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0B311E',
    flex: 1,
    marginRight: 10,
  },
  closeX: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0B311E',
  },
  modalBody: {
    padding: 16,
  },
  modalStack: {
    gap: 12,
  },
  infoQ: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0B311E',
  },
  infoA: {
    fontSize: 13.5,
    color: '#374151',
    lineHeight: 20,
  },
});

