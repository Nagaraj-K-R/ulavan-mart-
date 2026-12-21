import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BUYER_THEME, formatDateShort } from './buyerHelpers';
import {
  INDIAN_STATES,
  getDistrictOptions,
  findStateForDistrict,
} from '../../utils/indiaLocations';

const BUYER_TYPES = ['Individual', 'Business', 'Manufacturer', 'Reseller', 'Other'];

export default function BuyerAccountView({
  user,
  buyerProfile,
  planPrices = { buyerAnnual: 365, buyerTopup10: 2 },
  sellersUsedCount = 0,
  slotsLimit = 10,
  daysRemaining = 365,
  isExpired = false,
  paymentHistory = [],
  refreshing = false,
  onRefresh,
  onSaveProfile,
  onPressAddSellers,
  onPressRenewPlan,
  onOpenNotifications,
  onOpenServerConfig,
  onSwitchToSeller,
  onLogout,
}) {
  const [subTab, setSubTab] = useState('details'); // 'details' | 'plan' | 'settings'
  const [businessName, setBusinessName] = useState('');
  const [buyerType, setBuyerType] = useState('Individual');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [gstin, setGstin] = useState('');
  const [saving, setSaving] = useState(false);
  const [infoModal, setInfoModal] = useState(null); // 'help' | 'terms' | null
  const [locPicker, setLocPicker] = useState(null); // 'state' | 'district' | null
  const [locSearch, setLocSearch] = useState('');

  useEffect(() => {
    const nextDist = buyerProfile?.district || user?.buyerData?.district || '';
    const nextState =
      buyerProfile?.state ||
      user?.buyerData?.state ||
      findStateForDistrict(nextDist) ||
      '';
    setBusinessName(buyerProfile?.businessName || user?.name || '');
    setBuyerType(buyerProfile?.buyerType || user?.buyerData?.buyerType || 'Individual');
    setCity(buyerProfile?.city || user?.buyerData?.city || '');
    setStateName(nextState);
    setDistrict(nextDist);
    setPinCode(buyerProfile?.pinCode || user?.buyerData?.pinCode || '');
    setGstin(buyerProfile?.gstin || '');
  }, [buyerProfile, user]);

  const displayName = buyerProfile?.businessName || user?.name || 'Buyer Account';
  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] || '')
      .join('')
      .toUpperCase() || 'B';
  const pctUsed =
    slotsLimit > 0 ? Math.min(100, Math.round((sellersUsedCount / slotsLimit) * 100)) : 0;

  const handleSave = async () => {
    setSaving(true);
    const ok = await onSaveProfile?.({
      businessName: businessName.trim(),
      buyerType,
      city: city.trim(),
      state: stateName.trim(),
      district: district.trim(),
      pinCode: pinCode.trim(),
      ...(buyerType !== 'Individual' ? { gstin: gstin.trim() } : {}),
    });
    setSaving(false);
    if (ok) {
      Alert.alert('Saved', 'Your buyer profile has been updated.');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Hero */}
        <View style={styles.heroCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.nameRow}>
              <Text style={styles.heroName} numberOfLines={1}>
                {displayName}
              </Text>
              <View style={styles.statusPill}>
                <Text style={styles.statusPillText}>
                  {user?.buyerOnboarded ? '✓ Approved Buyer' : 'Pending Approval'}
                </Text>
              </View>
            </View>
            <Text style={styles.heroMeta} numberOfLines={1}>
              {user?.email || ''}
              {user?.mobile ? ` · ${user.mobile}` : ''}
            </Text>
          </View>
        </View>

        {/* Segmented Tabs */}
        <View style={styles.segBar}>
          {[
            { key: 'details', label: 'Details' },
            { key: 'plan', label: 'My Plan' },
            { key: 'settings', label: 'Settings' },
          ].map((t) => {
            const on = subTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.segBtn, on && styles.segBtnOn]}
                onPress={() => setSubTab(t.key)}
              >
                <Text style={[styles.segText, on && styles.segTextOn]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {subTab === 'details' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Profile & Business Details</Text>

            <Text style={styles.label}>Buyer / Business Name</Text>
            <TextInput
              style={styles.input}
              value={businessName}
              onChangeText={setBusinessName}
            />

            <Text style={styles.label}>Buyer Classification</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.typeChipsRow}
            >
              {BUYER_TYPES.map((t) => {
                const on = buyerType === t;
                return (
                  <TouchableOpacity
                    key={t}
                    style={[styles.typeChip, on && styles.typeChipOn]}
                    onPress={() => setBuyerType(t)}
                  >
                    <Text style={[styles.typeChipText, on && styles.typeChipTextOn]}>
                      {t}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.label}>Email</Text>
            <TextInput
              style={[styles.input, styles.inputReadonly]}
              value={user?.email || ''}
              editable={false}
            />

            <Text style={styles.label}>Mobile</Text>
            <TextInput
              style={[styles.input, styles.inputReadonly]}
              value={user?.mobile || ''}
              editable={false}
            />

            <Text style={styles.label}>State</Text>
            <TouchableOpacity
              style={styles.selectInput}
              onPress={() => {
                setLocSearch('');
                setLocPicker('state');
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.selectText, !stateName && styles.selectPlaceholder]}>
                {stateName || 'Select State'}
              </Text>
              <Text style={styles.selectChevron}>⌄</Text>
            </TouchableOpacity>

            <Text style={styles.label}>District</Text>
            <TouchableOpacity
              style={[styles.selectInput, !stateName && styles.inputReadonly]}
              onPress={() => {
                setLocSearch('');
                setLocPicker(stateName ? 'district' : 'state');
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.selectText, !district && styles.selectPlaceholder]}>
                {district || (stateName ? 'Select District' : 'Select State first')}
              </Text>
              <Text style={styles.selectChevron}>⌄</Text>
            </TouchableOpacity>

            <Text style={styles.label}>City / Town</Text>
            <TextInput style={styles.input} value={city} onChangeText={setCity} />

            <Text style={styles.label}>PIN Code</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              maxLength={6}
              value={pinCode}
              onChangeText={(txt) => setPinCode(String(txt || '').replace(/\D/g, '').slice(0, 6))}
            />

            {buyerType !== 'Individual' && (
              <>
                <Text style={styles.label}>GSTIN (Business Only)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="33XXXXX0000X1Z5"
                  placeholderTextColor={BUYER_THEME.textMuted}
                  value={gstin}
                  onChangeText={setGstin}
                />
              </>
            )}

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={styles.saveBtnText}>
                {saving ? 'Saving...' : 'Save Profile Changes →'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {subTab === 'plan' && (
          <View>
            <View style={styles.card}>
              <View style={styles.planHead}>
                <Text style={styles.cardTitle}>Annual Buyer Plan</Text>
                <View style={[styles.daysPill, isExpired && styles.daysPillExpired]}>
                  <Text
                    style={[
                      styles.daysPillText,
                      isExpired && styles.daysPillTextExpired,
                    ]}
                  >
                    {isExpired ? 'Expired' : `${daysRemaining}d left`}
                  </Text>
                </View>
              </View>

              <View style={styles.slotMeterBox}>
                <View style={styles.slotMeterRow}>
                  <Text style={styles.slotMeterLabel}>Seller Slots Used</Text>
                  <Text style={styles.slotMeterVal}>
                    {sellersUsedCount} of {slotsLimit}
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${pctUsed}%` }]} />
                </View>
              </View>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={isExpired ? onPressRenewPlan : onPressAddSellers}
              >
                <Text style={styles.saveBtnText}>
                  {isExpired
                    ? `Renew Annual Plan (₹${Number(planPrices?.buyerAnnual || 365)}) →`
                    : `+ Add 2 More Sellers (₹${Number(planPrices?.buyerTopup10 || 2)}) →`}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Payment History</Text>
              {paymentHistory.length === 0 ? (
                <Text style={styles.emptyPayText}>No payment records found yet.</Text>
              ) : (
                paymentHistory.map((p, idx) => (
                  <View key={p.id || idx} style={styles.payRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.payTitle}>
                        {p.planId || p.planName || 'Buyer Plan'}
                      </Text>
                      <Text style={styles.payDate}>
                        {formatDateShort(p.createdAt || p.paidAt)} ·{' '}
                        {p.status || 'PAID'}
                      </Text>
                    </View>
                    <Text style={styles.payAmount}>
                      ₹{Number(p.amountInr ?? (Number(p.amount || 0) / 100)).toFixed(0)}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </View>
        )}

        {subTab === 'settings' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Account Settings</Text>

            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Email Verification</Text>
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedBadgeText}>✓ Verified</Text>
              </View>
            </View>

            <TouchableOpacity style={styles.menuRow} onPress={onOpenNotifications}>
              <Text style={styles.menuRowText}>🔔 Notifications</Text>
              <Text style={styles.menuChevron}>›</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => setInfoModal('help')}
            >
              <Text style={styles.menuRowText}>❓ Help & FAQs</Text>
              <Text style={styles.menuChevron}>›</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => setInfoModal('terms')}
            >
              <Text style={styles.menuRowText}>📄 Terms & Conditions</Text>
              <Text style={styles.menuChevron}>›</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuRow} onPress={onOpenServerConfig}>
              <Text style={styles.menuRowText}>⚙ Server Configuration</Text>
              <Text style={styles.menuChevron}>›</Text>
            </TouchableOpacity>

            {onSwitchToSeller && (
              <TouchableOpacity style={styles.sellerBtn} onPress={onSwitchToSeller}>
                <Text style={styles.sellerBtnText}>Switch to Seller View</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
              <Text style={styles.logoutBtnText}>Log out</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Help / Terms Modal */}
      <Modal
        visible={Boolean(infoModal)}
        animationType="slide"
        onRequestClose={() => setInfoModal(null)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {infoModal === 'help' ? 'Help & FAQs' : 'Terms & Conditions'}
            </Text>
            <TouchableOpacity onPress={() => setInfoModal(null)}>
              <Text style={styles.closeX}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16 }}>
            {infoModal === 'help' ? (
              <View style={{ gap: 12 }}>
                <Text style={styles.faqQ}>How does Ulavan Mart Buyer Portal work?</Text>
                <Text style={styles.faqA}>
                  Browse verified agricultural products, check quality grade, origin, and
                  MOQ for free. Use your Buyer Access Plan slots to connect and chat
                  directly with verified sellers.
                </Text>
                <Text style={styles.faqQ}>How do Seller Slots work?</Text>
                <Text style={styles.faqA}>
                  Your ₹{Number(planPrices?.buyerAnnual || 365)} Annual Buyer Plan includes 10 Seller slots valid for 365 days.
                  Messaging the same seller again does not consume another slot. You can
                  add 2 more slots anytime for ₹{Number(planPrices?.buyerTopup10 || 2)}.
                </Text>
                <Text style={styles.faqQ}>When can I write a product review?</Text>
                <Text style={styles.faqA}>
                  Verified buyer reviews and photo uploads unlock automatically once the
                  seller confirms delivery on your enquiry thread.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                <Text style={styles.faqQ}>Enquiry-Only Marketplace Policy</Text>
                <Text style={styles.faqA}>
                  Ulavan Mart is a B2B & direct-sourcing agricultural enquiry platform.
                  Price negotiation, logistics, packaging, and payment settlement are
                  agreed directly between Buyer and Seller.
                </Text>
                <Text style={styles.faqQ}>Buyer Access Plan & Renewals</Text>
                <Text style={styles.faqA}>
                  Annual plan fees and ₹{Number(planPrices?.buyerTopup10 || 2)} slot expansions are processed securely via
                  Razorpay and reflected immediately in your account.
                </Text>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* State / District Picker Modal */}
      <Modal
        visible={!!locPicker}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setLocSearch('');
          setLocPicker(null);
        }}
      >
        <View style={styles.locShade}>
          <View style={styles.locSheet}>
            <View style={styles.locSheetHead}>
              <Text style={styles.locSheetTitle}>
                {locPicker === 'state'
                  ? 'Select State'
                  : stateName
                    ? `Select District (${stateName})`
                    : 'Select District'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setLocSearch('');
                  setLocPicker(null);
                }}
              >
                <Text style={styles.closeX}>✕</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              placeholder={locPicker === 'state' ? 'Search state...' : 'Search district...'}
              placeholderTextColor={BUYER_THEME.textMuted}
              value={locSearch}
              onChangeText={setLocSearch}
            />
            <ScrollView style={{ maxHeight: 340 }} keyboardShouldPersistTaps="handled">
              {(locPicker === 'state'
                ? INDIAN_STATES
                : getDistrictOptions(stateName, district)
              )
                .filter(
                  (opt) =>
                    !locSearch.trim() ||
                    opt.toLowerCase().includes(locSearch.trim().toLowerCase())
                )
                .map((opt) => {
                  const isSel = locPicker === 'state' ? stateName === opt : district === opt;
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[styles.locOptionRow, isSel && styles.locOptionRowActive]}
                      onPress={() => {
                        if (locPicker === 'state') {
                          const nextOpts = getDistrictOptions(opt);
                          setStateName(opt);
                          if (!nextOpts.includes(district)) setDistrict('');
                        } else {
                          setDistrict(opt);
                        }
                        setLocSearch('');
                        setLocPicker(null);
                      }}
                    >
                      <Text style={[styles.locOptionText, isSel && styles.locOptionTextActive]}>
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BUYER_THEME.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 14,
    paddingBottom: 28,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    marginBottom: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: BUYER_THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  heroName: {
    fontSize: 17,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  statusPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  heroMeta: {
    fontSize: 12,
    color: BUYER_THEME.textMuted,
    marginTop: 2,
  },
  segBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    marginBottom: 12,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  segBtnOn: {
    backgroundColor: BUYER_THEME.primary,
  },
  segText: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_THEME.textMuted,
  },
  segTextOn: {
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: BUYER_THEME.text,
    backgroundColor: '#FAFDFA',
    marginBottom: 10,
  },
  inputReadonly: {
    backgroundColor: '#F3F4F6',
    color: '#6B7280',
  },
  selectInput: {
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FAFDFA',
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectText: {
    fontSize: 13.5,
    color: BUYER_THEME.text,
    fontWeight: '600',
    flex: 1,
  },
  selectPlaceholder: {
    color: BUYER_THEME.textMuted,
    fontWeight: '400',
  },
  selectChevron: {
    fontSize: 15,
    color: BUYER_THEME.primaryDark,
    marginLeft: 8,
  },
  locShade: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  locSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    maxHeight: '80%',
  },
  locSheetHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  locSheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  locOptionRow: {
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  locOptionRowActive: {
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
  },
  locOptionText: {
    fontSize: 14,
    color: BUYER_THEME.text,
  },
  locOptionTextActive: {
    color: BUYER_THEME.primary,
    fontWeight: '800',
  },
  typeChipsRow: {
    gap: 8,
    marginBottom: 10,
  },
  typeChip: {
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FAFDFA',
  },
  typeChipOn: {
    backgroundColor: BUYER_THEME.primary,
    borderColor: BUYER_THEME.primary,
  },
  typeChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  typeChipTextOn: {
    color: '#FFFFFF',
  },
  saveBtn: {
    backgroundColor: '#3C931B',
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  planHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  daysPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  daysPillExpired: {
    backgroundColor: '#FEE2E2',
  },
  daysPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#15803D',
  },
  daysPillTextExpired: {
    color: '#DC2626',
  },
  slotMeterBox: {
    backgroundColor: '#F4FAF0',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  slotMeterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  slotMeterLabel: {
    fontSize: 12.5,
    color: BUYER_THEME.textMuted,
    fontWeight: '600',
  },
  slotMeterVal: {
    fontSize: 13,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#DCF2CB',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3C931B',
  },
  emptyPayText: {
    fontSize: 13,
    color: BUYER_THEME.textMuted,
  },
  payRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF5EA',
  },
  payTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  payDate: {
    fontSize: 11.5,
    color: BUYER_THEME.textMuted,
    marginTop: 2,
  },
  payAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_THEME.primary,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  settingLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: BUYER_THEME.text,
  },
  verifiedBadge: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  verifiedBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#15803D',
  },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  menuRowText: {
    fontSize: 14,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  menuChevron: {
    fontSize: 18,
    color: BUYER_THEME.textMuted,
  },
  sellerBtn: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#4F9E1E',
    backgroundColor: '#EBF8E1',
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
  },
  sellerBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: BUYER_THEME.primary,
  },
  logoutBtn: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
  },
  logoutBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#B91C1C',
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
    fontSize: 17,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  closeX: {
    fontSize: 18,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  faqQ: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  faqA: {
    fontSize: 13.5,
    color: '#374151',
    lineHeight: 20,
  },
});

