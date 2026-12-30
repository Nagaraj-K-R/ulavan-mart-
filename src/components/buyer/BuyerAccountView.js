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
import { downloadPaymentReceiptPdf } from '../../utils/receiptPdf';
import {
  INDIAN_STATES,
  getDistrictOptions,
  findStateForDistrict,
} from '../../utils/indiaLocations';

function getPaymentAmountInr(p) {
  if (p?.amountInr !== undefined && p?.amountInr !== null && !Number.isNaN(Number(p.amountInr))) {
    return Number(p.amountInr);
  }
  const raw = Number(p?.amount || 0);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  if (raw >= 10000 && raw % 100 === 0) {
    return raw / 100;
  }
  return raw;
}

const DEFAULT_FALLBACK_BUYER_TYPES = [];

const TERMS_ITEMS = [
  {
    title: 'Platform purpose.',
    body: 'Ulavan Santhai is an agricultural product discovery and buyer-seller connection platform.',
  },
  {
    title: 'Buyer account.',
    body: 'Provide accurate account and business details.',
  },
  {
    title: 'Product information.',
    body: 'Descriptions, availability, prices, quality and specifications are provided by sellers.',
  },
  {
    title: 'Enquiries.',
    body: 'An enquiry is a request for information or supply discussion. It is not an order, purchase commitment or delivery booking.',
  },
  {
    title: 'Seller communication.',
    body: 'Confirm price, quantity, quality, packaging, availability and commercial terms directly with the seller.',
  },
  {
    title: 'Buyer access payment.',
    body: '₹365 gives access to enquire with up to 10 unique sellers. Only the first successful enquiry to a seller uses a credit. Additional access (₹10 per 10 sellers) applies only where enabled.',
  },
  {
    title: 'No delivery guarantee.',
    body: 'The platform does not promise dispatch, transport or delivery in this enquiry-only release.',
  },
  {
    title: 'Certifications.',
    body: 'Submitted certifications are not independently verified unless the platform states so.',
  },
  {
    title: 'Privacy.',
    body: 'Personal contact details and private documents follow the Privacy Policy and access rules.',
  },
  {
    title: 'Misuse.',
    body: 'Fraudulent, misleading or abusive activity may lead to account restrictions.',
  },
  {
    title: 'Changes to terms.',
    body: 'Updates will be communicated in-app and by email.',
  },
  {
    title: 'Support and disputes.',
    body: 'Raise concerns through the official support channel.',
  },
];

const HELP_FAQS = [
  {
    q: 'How do I find a product?',
    a: 'Use the Home or Discover tab to browse categories, search by crop or seller name, or filter by location, grade, organic status, and MOQ.',
  },
  {
    q: 'How can I contact a seller?',
    a: 'Open any product and tap "Seller · Connect & Chat" to send an enquiry, or tap "Contact Seller" to view direct phone and email details.',
  },
  {
    q: 'What does MOQ mean?',
    a: 'MOQ stands for Minimum Order Quantity — the smallest batch size a seller accepts for a wholesale enquiry.',
  },
  {
    q: 'What does Grade A / B / C mean?',
    a: 'Sellers tag produce by quality grade (Grade A export/premium, Grade B standard commercial, Grade C processing grade) to help you compare.',
  },
  {
    q: 'How does buyer access work?',
    a: 'Your annual buyer plan unlocks browsing and enquiry access to verified sellers for 365 days.',
  },
  {
    q: 'When is a credit used?',
    a: 'A seller slot is used only the first time you contact or enquire with a new unique seller.',
  },
  {
    q: 'Do repeat enquiries use another credit?',
    a: 'No. Follow-up chats, new enquiries, or viewing contact details for a seller you have already contacted are completely free.',
  },
  {
    q: 'Does an enquiry confirm an order?',
    a: 'No. An enquiry starts a direct negotiation with the seller; pricing, payment, and delivery are confirmed directly between buyer and seller.',
  },
  {
    q: 'Where do I see seller replies?',
    a: 'Open the Enquiries tab in the bottom bar to view all active threads and seller responses.',
  },
  {
    q: 'How do I report wrong product information?',
    a: 'Contact support through the official Ulavan Mart support channel with the product title and seller name.',
  },
];

export default function BuyerAccountView({
  user,
  buyerProfile,
  buyerCategories = [],
  planPrices = { buyerAnnual: 365, buyerTopup10: 2 },
  sellersUsedCount = 0,
  slotsLimit = 10,
  daysRemaining = 365,
  isExpired = false,
  planExpiresAt = null,
  paymentHistory = [],
  refreshing = false,
  onRefresh,
  onBack,
  onOpenSaved,
  onSaveProfile,
  onPressAddSellers,
  onPressRenewPlan,
  onOpenNotifications,
  onOpenServerConfig,
  onSwitchToSeller,
  onLogout,
  requestedSection,
}) {
  const [subTab, setSubTab] = useState('details'); // 'details' | 'plan' | 'terms' | 'help'
  const [openFaqIdx, setOpenFaqIdx] = useState(null);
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
    if (!requestedSection) return;
    if (requestedSection.subTab) {
      setSubTab(requestedSection.subTab);
    }
    if (requestedSection.infoModal !== undefined) {
      setInfoModal(requestedSection.infoModal);
    }
  }, [requestedSection]);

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
  const liveBuyerTypes = React.useMemo(() => {
    const out = [];
    const seen = new Set();
    const addType = (raw) => {
      if (!raw) return;
      if (Array.isArray(raw)) {
        raw.forEach(addType);
        return;
      }
      String(raw)
        .split(',')
        .forEach((part) => {
          const val = String(part || '').trim();
          const norm = val.toLowerCase();
          if (!val || seen.has(norm)) return;
          seen.add(norm);
          out.push(val);
        });
    };
    // Show ONLY the classification(s) this buyer actually registered/unlocked
    const pCat = buyerProfile?.categoryDetails || {};
    addType(buyerType);
    addType(buyerProfile?.buyerType);
    addType(buyerProfile?.buyerTypes);
    addType(buyerProfile?.unlockedCategories);
    addType(pCat.buyerCategoryName);
    addType(pCat.buyerTypes);
    addType(pCat.unlockedCategories);
    addType(user?.buyerData?.buyerType);
    addType(user?.buyerTypes);
    addType(user?.unlockedCategories);
    return out.length > 0 ? out : buyerType ? [buyerType] : ['Individual'];
  }, [buyerProfile, buyerType, user]);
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
  const sellersLeft = Math.max(0, slotsLimit - sellersUsedCount);
  const buyerAnnual = Number(planPrices?.buyerAnnual || 365);
  const buyerTopup10 = Number(planPrices?.buyerTopup10 || 2);
  const extraPacksCount = Math.max(0, Math.round((slotsLimit - 10) / 2));
  const totalPaidAmount = paymentHistory.reduce((sum, p) => {
    const st = String(p?.status || '').toUpperCase();
    if (st && st !== 'CONFIRMED' && st !== 'SUCCESS' && st !== 'PAID') return sum;
    const amt = getPaymentAmountInr(p);
    return sum + (Number.isFinite(amt) ? amt : 0);
  }, 0);
  const expiryDisplay = planExpiresAt
    ? formatDateShort(planExpiresAt)
    : (() => {
        const dt = new Date(Date.now() + Math.max(0, daysRemaining) * 86400000);
        return formatDateShort(dt.toISOString());
      })();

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
        {(subTab === 'details' || subTab === 'plan') && (
          <TouchableOpacity
            style={styles.backRow}
            onPress={() => {
              if (subTab === 'plan') {
                setSubTab('details');
              } else {
                onBack?.();
              }
            }}
            activeOpacity={0.75}
          >
            <View style={styles.backCircle}>
              <Text style={styles.backArrow}>←</Text>
            </View>
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
        )}

        {subTab === 'details' && (
          <>
            {/* Dark Green Profile Hero (img3) */}
            <View style={styles.heroCardDark}>
              <View style={styles.heroTopRow}>
                <View style={styles.avatarDark}>
                  <Text style={styles.avatarTextDark}>{initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.heroNameDark} numberOfLines={1}>
                      {displayName}
                    </Text>
                    <View style={styles.statusPillLight}>
                      <Text style={styles.statusPillTextLight}>
                        {user?.buyerOnboarded ? '✓ APPROVED BUYER' : 'PENDING APPROVAL'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.heroMetaDark} numberOfLines={1}>
                    {user?.email || ''}
                    {user?.mobile ? ` · ${user.mobile}` : ''}
                  </Text>
                </View>
              </View>

              <View style={styles.heroDividerDark} />

              <View style={styles.heroQuickRow}>
                <TouchableOpacity
                  style={styles.heroQuickBtn}
                  onPress={() => setSubTab('plan')}
                  activeOpacity={0.85}
                >
                  <Text style={styles.heroQuickText}>Plan &amp;{'\n'}Payments</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.heroQuickBtn}
                  onPress={() => onOpenSaved?.()}
                  activeOpacity={0.85}
                >
                  <Text style={styles.heroQuickText}>Saved{'\n'}Products</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.heroQuickBtn}
                  onPress={() => onOpenNotifications?.()}
                  activeOpacity={0.85}
                >
                  <Text style={styles.heroQuickText}>Notifications</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Profile & Business Details (img3 & img4) */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Profile &amp; Business Details</Text>

              <Text style={styles.label}>Buyer / business name</Text>
              <TextInput
                style={styles.input}
                value={businessName}
                onChangeText={setBusinessName}
              />

              <Text style={styles.label}>Buyer classification</Text>
              {liveBuyerTypes.length <= 1 ? (
                <TextInput
                  style={[styles.input, styles.inputReadonly]}
                  value={liveBuyerTypes[0] || buyerType}
                  editable={false}
                />
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.typeChipsRow}
                >
                  {liveBuyerTypes.map((t) => {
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
              )}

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

              <Text style={styles.label}>City / town</Text>
              <TextInput style={styles.input} value={city} onChangeText={setCity} />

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

              <Text style={styles.label}>PIN code</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                maxLength={6}
                value={pinCode}
                onChangeText={(txt) => setPinCode(String(txt || '').replace(/\D/g, '').slice(0, 6))}
              />

              {buyerType !== 'Individual' && (
                <>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.label}>GSTIN (business only)</Text>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: gstin.length === 15 ? '#15803D' : '#6B7280' }}>
                      {gstin.length}/15
                    </Text>
                  </View>
                  <TextInput
                    style={styles.input}
                    placeholder="33XXXXX0000X1Z5"
                    placeholderTextColor={BUYER_THEME.textMuted}
                    autoCapitalize="characters"
                    maxLength={15}
                    value={gstin}
                    onChangeText={(txt) =>
                      setGstin(String(txt || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15))
                    }
                  />
                </>
              )}

              <Text style={styles.classificationHint}>
                Only your registered / approved buyer classification is shown here.
              </Text>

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

            {/* Monthly Buyer Plan Card (img4 & img5) */}
            <View style={styles.card}>
              <View style={styles.planHead}>
                <Text style={styles.cardTitleNoBorder}>Monthly Buyer Plan</Text>
                <View style={[styles.daysPill, isExpired && styles.daysPillExpired]}>
                  <Text
                    style={[
                      styles.daysPillText,
                      isExpired && styles.daysPillTextExpired,
                    ]}
                  >
                    {isExpired ? 'EXPIRED' : `${daysRemaining}D LEFT`}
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
                onPress={() => setSubTab('plan')}
                activeOpacity={0.85}
              >
                <Text style={styles.saveBtnText}>Manage Plan &amp; Top-Up →</Text>
              </TouchableOpacity>
            </View>

            {/* Account Settings Card (img5) */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Account Settings</Text>

              <View style={styles.settingRow}>
                <Text style={styles.settingLabel}>Email Verification</Text>
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedBadgeText}>VERIFIED</Text>
                </View>
              </View>

              <View style={styles.settingsBtnGrid}>
                <TouchableOpacity
                  style={styles.settingsSoftBtn}
                  onPress={() => setSubTab('terms')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.settingsSoftBtnText}>Terms &amp; Conditions</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.settingsSoftBtn}
                  onPress={() => setSubTab('help')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.settingsSoftBtnText}>Help &amp; FAQs</Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.settingsBtnGrid, { marginTop: 10 }]}>
                {onSwitchToSeller && (
                  <TouchableOpacity
                    style={styles.settingsDarkBtn}
                    onPress={onSwitchToSeller}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.settingsDarkBtnText}>Switch to Seller View</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.settingsLogoutBtn}
                  onPress={onLogout}
                  activeOpacity={0.85}
                >
                  <Text style={styles.settingsLogoutBtnText}>Log out</Text>
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}

        {subTab === 'plan' && (
          <View>
            <Text style={styles.pageHeroTitle}>Plan &amp; payments</Text>
            <Text style={styles.pageHeroSub}>
              Your seller enquiry allowance · Expires on {expiryDisplay} ({daysRemaining} days left)
            </Text>

            <View style={styles.card}>
              <Text style={styles.planLabelMuted}>Sellers contacted</Text>
              <View style={styles.planCountActionRow}>
                <Text style={styles.planBigCount}>
                  {sellersUsedCount}{' '}
                  <Text style={styles.planBigSlash}>/ {slotsLimit}</Text>
                </Text>
                <TouchableOpacity
                  style={styles.planAddPillBtn}
                  onPress={isExpired ? onPressRenewPlan : onPressAddSellers}
                  activeOpacity={0.85}
                >
                  <Text style={styles.planAddPillText}>
                    {isExpired
                      ? `Renew Plan · ₹${buyerAnnual}`
                      : `Add 2 more sellers · ₹${buyerTopup10}`}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.progressTrack, { marginVertical: 12 }]}>
                <View style={[styles.progressFill, { width: `${pctUsed}%` }]} />
              </View>

              <Text style={styles.planFootNote}>
                {sellersLeft} {sellersLeft === 1 ? 'seller' : 'sellers'} left. Repeat enquiries to
                sellers you've already contacted are free.
              </Text>
            </View>

            {/* 2x2 KPI Grid (img6) */}
            <View style={styles.kpiGrid}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Base plan</Text>
                <Text style={styles.kpiVal}>₹{buyerAnnual}</Text>
                <View style={[styles.kpiActivePill, isExpired && styles.daysPillExpired]}>
                  <Text
                    style={[
                      styles.kpiActiveText,
                      isExpired && styles.daysPillTextExpired,
                    ]}
                  >
                    {isExpired ? 'Expired' : 'Active'}
                  </Text>
                </View>
              </View>

              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Extra packs</Text>
                <Text style={styles.kpiVal}>{extraPacksCount}</Text>
              </View>

              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Total paid</Text>
                <Text style={styles.kpiVal}>₹{totalPaidAmount || buyerAnnual}</Text>
              </View>

              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Sellers left</Text>
                <Text style={styles.kpiVal}>{sellersLeft}</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.howTitle}>How it works</Text>
              <Text style={styles.howBody}>
                ₹{buyerAnnual} includes 10 sellers. After that, every ₹{buyerTopup10} adds 2 more
                sellers. Browsing and saving are always free.
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.howTitle}>Payment history</Text>
              {paymentHistory.length === 0 ? (
                <Text style={styles.emptyPayText}>No payment records found yet.</Text>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.payTable}>
                    <View style={styles.payTableHead}>
                      <Text style={[styles.payTh, { width: 78 }]}>Date</Text>
                      <Text style={[styles.payTh, { width: 102 }]}>Description</Text>
                      <Text style={[styles.payTh, { width: 64 }]}>Amount</Text>
                      <Text style={[styles.payTh, { width: 78 }]}>Status</Text>
                      <Text style={[styles.payTh, { width: 96 }]}>Receipt</Text>
                    </View>
                    {paymentHistory.map((p, idx) => {
                      const amtVal = getPaymentAmountInr(p);
                      const amt = Number.isInteger(amtVal) ? String(amtVal) : amtVal.toFixed(2);
                      const statusRaw = String(p.status || 'Success');
                      const isOk = /success|confirmed|paid/i.test(statusRaw);
                      const desc =
                        p.planId === 'BUYER_TOPUP_10'
                          ? 'Top-up slots'
                          : p.planName || 'Buyer access';
                      const dateStr = formatDateShort(p.createdAt || p.paidAt);
                      const txnId = p.razorpayPaymentId || p.paymentId || p.id || '-';
                      return (
                        <View key={p.id || idx} style={styles.payTableRow}>
                          <Text style={[styles.payTd, { width: 78 }]}>
                            {dateStr}
                          </Text>
                          <Text style={[styles.payTd, { width: 102 }]} numberOfLines={2}>
                            {desc}
                          </Text>
                          <Text style={[styles.payTdBold, { width: 64 }]}>₹{amt}</Text>
                          <View style={{ width: 78, justifyContent: 'center' }}>
                            <View style={[styles.payStatusPill, !isOk && styles.daysPillExpired]}>
                              <Text style={[styles.payStatusText, !isOk && styles.daysPillTextExpired]}>
                                {isOk ? 'Success' : statusRaw}
                              </Text>
                            </View>
                          </View>
                          <View style={{ width: 96, justifyContent: 'center' }}>
                            <TouchableOpacity
                              style={styles.receiptDownloadBtn}
                              activeOpacity={0.8}
                              onPress={() =>
                                downloadPaymentReceiptPdf(
                                  {
                                    id: p.id,
                                    date: dateStr,
                                    amount: `₹${amt}`,
                                    paymentType: p.paymentMethod || 'Online',
                                    status: isOk ? 'Success' : statusRaw,
                                    subscriptionDetails: desc,
                                    transactionId: txnId,
                                  },
                                  displayName
                                )
                              }
                            >
                              <Text style={styles.receiptDownloadText}>⬇ Download</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>
              )}
            </View>
          </View>
        )}

        {subTab === 'terms' && (
          <View>
            <Text style={styles.pageHeroTitle}>Terms &amp; conditions</Text>
            <Text style={styles.pageHeroSub}>Draft for legal review before launch</Text>

            <View style={styles.card}>
              {TERMS_ITEMS.map((item, idx) => (
                <View
                  key={item.title}
                  style={[
                    styles.termsItemRow,
                    idx === TERMS_ITEMS.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 },
                  ]}
                >
                  <Text style={styles.termsBullet}>•</Text>
                  <Text style={styles.termsBodyText}>
                    <Text style={styles.termsBold}>{item.title} </Text>
                    {item.body}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {subTab === 'help' && (
          <View>
            <Text style={styles.pageHeroTitle}>Help and FAQs</Text>

            <View style={[styles.card, { paddingVertical: 6 }]}>
              {HELP_FAQS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <TouchableOpacity
                    key={item.q}
                    style={[
                      styles.faqRow,
                      idx === HELP_FAQS.length - 1 && { borderBottomWidth: 0 },
                    ]}
                    onPress={() => setOpenFaqIdx(isOpen ? null : idx)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.faqHeadRow}>
                      <Text style={styles.faqArrow}>{isOpen ? '▾' : '▸'}</Text>
                      <Text style={styles.faqQuestion}>{item.q}</Text>
                    </View>
                    {isOpen && <Text style={styles.faqAnswer}>{item.a}</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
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
    backgroundColor: '#174B35',
    borderRadius: 12,
    paddingVertical: 13,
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
    backgroundColor: '#EFF8EA',
    borderWidth: 1,
    borderColor: '#A7D49A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  daysPillExpired: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FECACA',
  },
  daysPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#174B35',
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
    backgroundColor: '#EFF8EA',
    borderWidth: 1,
    borderColor: '#A7D49A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  verifiedBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#174B35',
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
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  backCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEBD4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: {
    fontSize: 15,
    fontWeight: '700',
    color: '#174B35',
  },
  backText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#174B35',
  },
  heroCardDark: {
    backgroundColor: '#174B35',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarDark: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTextDark: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  heroNameDark: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  statusPillLight: {
    backgroundColor: '#EBF8E1',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusPillTextLight: {
    color: '#174B35',
    fontSize: 10.5,
    fontWeight: '800',
  },
  heroMetaDark: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12.5,
    marginTop: 4,
  },
  heroDividerDark: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginVertical: 14,
  },
  heroQuickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  heroQuickBtn: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroQuickText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 16,
  },
  classificationHint: {
    fontSize: 12,
    color: '#5A6B5E',
    marginTop: 10,
    lineHeight: 17,
  },
  cardTitleNoBorder: {
    fontSize: 16,
    fontWeight: '800',
    color: '#113322',
  },
  settingsBtnGrid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  settingsSoftBtn: {
    flex: 1,
    backgroundColor: '#F5FAF1',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsSoftBtnText: {
    color: '#174B35',
    fontSize: 13,
    fontWeight: '700',
  },
  settingsDarkBtn: {
    flex: 1,
    backgroundColor: '#174B35',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsDarkBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  settingsLogoutBtn: {
    flex: 1,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsLogoutBtnText: {
    color: '#C81E3A',
    fontSize: 13,
    fontWeight: '700',
  },
  pageHeroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 4,
  },
  pageHeroSub: {
    fontSize: 13,
    color: '#5A6B5E',
    marginBottom: 14,
  },
  planLabelMuted: {
    fontSize: 13,
    color: '#5A6B5E',
    fontWeight: '500',
    marginBottom: 6,
  },
  planCountActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  planBigCount: {
    fontSize: 32,
    fontWeight: '800',
    color: '#113322',
  },
  planBigSlash: {
    fontSize: 18,
    fontWeight: '600',
    color: '#5A6B5E',
  },
  planAddPillBtn: {
    backgroundColor: '#174B35',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  planAddPillText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  planFootNote: {
    fontSize: 12.5,
    color: '#5A6B5E',
    lineHeight: 18,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    width: '48.3%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCEBD4',
    padding: 14,
  },
  kpiLabel: {
    fontSize: 12.5,
    color: '#5A6B5E',
    fontWeight: '500',
    marginBottom: 6,
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: '800',
    color: '#113322',
  },
  kpiActivePill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: '#E9F5E1',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  kpiActiveText: {
    color: '#174B35',
    fontSize: 11.5,
    fontWeight: '700',
  },
  howTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 6,
  },
  howBody: {
    fontSize: 13.5,
    color: '#4B5E52',
    lineHeight: 20,
  },
  payTable: {
    minWidth: 460,
  },
  payTableHead: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5EFE0',
  },
  payTh: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#4B5E52',
  },
  payTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F6EC',
  },
  payTd: {
    fontSize: 12.5,
    color: '#1F3B2B',
  },
  payTdBold: {
    fontSize: 13,
    fontWeight: '700',
    color: '#113322',
  },
  payStatusPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#E9F5E1',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  payStatusText: {
    color: '#174B35',
    fontSize: 11.5,
    fontWeight: '700',
  },
  payTdRef: {
    fontSize: 12,
    color: '#4B5E52',
  },
  receiptDownloadBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#F3FAEC',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  receiptDownloadText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#174B35',
  },
  termsItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  termsBullet: {
    fontSize: 15,
    color: '#113322',
    lineHeight: 20,
  },
  termsBodyText: {
    flex: 1,
    fontSize: 13.5,
    color: '#4B5E52',
    lineHeight: 20,
  },
  termsBold: {
    fontWeight: '800',
    color: '#113322',
  },
  faqRow: {
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  faqHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  faqArrow: {
    fontSize: 12,
    color: '#113322',
    width: 14,
  },
  faqQuestion: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: '#113322',
  },
  faqAnswer: {
    fontSize: 13.5,
    color: '#4B5E52',
    lineHeight: 20,
    marginTop: 8,
    paddingLeft: 22,
  },
});

