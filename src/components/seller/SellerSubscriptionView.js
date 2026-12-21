import React, { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import BuyerCheckout from '../BuyerCheckout';
import DocumentUploader from '../DocumentUploader';
import { SellerIcon, StatusPill } from './SellerUiKit';
import { resolveSellerVerificationDocuments } from '../../services/categorySyncService';
import {
  createSellerPlanOrder,
  saveSellerUploadedDocsCache,
  verifySellerPlanPayment,
} from '../../services/sellerPortalApi';

function KpiCardIcon({ type }) {
  if (type === 'checkCircle') {
    return (
      <View style={s.kpiBadge}>
        <View style={s.kpiCheckCircle}>
          <View style={s.kpiCheckMark} />
        </View>
      </View>
    );
  }
  if (type === 'calendarClock') {
    return (
      <View style={s.kpiBadge}>
        <View style={s.kpiCalWrap}>
          <View style={s.kpiCalPinsRow}>
            <View style={s.kpiCalPin} />
            <View style={s.kpiCalPin} />
          </View>
          <View style={s.kpiCalBox}>
            <View style={s.kpiCalBar} />
          </View>
          <View style={s.kpiClockCircle}>
            <View style={s.kpiClockHandV} />
            <View style={s.kpiClockHandH} />
          </View>
        </View>
      </View>
    );
  }
  return (
    <View style={s.kpiBadge}>
      <View style={s.kpiReceiptBox}>
        <Text style={s.kpiReceiptGlyph}>$</Text>
      </View>
    </View>
  );
}

function BillNoteIcon() {
  return (
    <View style={s.billIconBox}>
      <Text style={s.billIconText}>$</Text>
    </View>
  );
}

function SubscriptionPageHeader({ title, subtitle, actionLabel, onAction, isBillingAction = false }) {
  return (
    <View style={s.subHeaderStack}>
      <View style={s.header}>
        <Text style={s.pageTitle}>{title}</Text>
        <Text style={s.pageSubtitle}>{subtitle}</Text>
      </View>
      {typeof onAction === 'function' && (
        <TouchableOpacity
          style={isBillingAction ? s.fullClaimNewBtn : s.fullBillingBtn}
          onPress={onAction}
          activeOpacity={0.85}
        >
          {!isBillingAction && <BillNoteIcon />}
          <Text style={isBillingAction ? s.claimNewBtnText : s.fullBillingBtnText}>
            {actionLabel}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export default function SellerSubscriptionView({
  mode = 'billing', // 'subscription' | 'billing'
  planPrice = 365,
  initialUnlockCategory = null,
  profile,
  paymentHistory = [],
  categories = [],
  token,
  onScrollToHistory,
  onUnlockClassification,
  onAddProductForCategory,
  onBackToAddProduct,
  onSwitchTab,
  onPaymentCompleted,
}) {
  const [processing, setProcessing] = useState(false);
  const [notice, setNotice] = useState('');
  const [checkoutOrder, setCheckoutOrder] = useState(null);
  const [selectedUnlockCategory, setSelectedUnlockCategory] = useState(
    initialUnlockCategory || null
  );
  const [unlockDocs, setUnlockDocs] = useState({});
  const [uploadingDocMap, setUploadingDocMap] = useState({});
  const [activeBillingPanel, setActiveBillingPanel] = useState(null); // null | 'renew' | 'history'
  const historyY = useRef(0);
  const pendingScrollTarget = useRef(null);

  const openOrToggleBillingPanel = (panel, { toggle = true } = {}) => {
    const next = toggle && activeBillingPanel === panel ? null : panel;
    if (next !== activeBillingPanel) {
      setActiveBillingPanel(next);
    }
    if (next === panel) {
      if (panel === 'history' && activeBillingPanel === 'history' && historyY.current > 0) {
        onScrollToHistory?.(historyY.current);
      } else {
        pendingScrollTarget.current = panel;
      }
    } else if (pendingScrollTarget.current === panel) {
      pendingScrollTarget.current = null;
    }
  };

  useEffect(() => {
    if (initialUnlockCategory) {
      setSelectedUnlockCategory(initialUnlockCategory);
      setUnlockDocs({});
      setNotice('');
    }
  }, [initialUnlockCategory]);

  const rawUnlockedList = Array.isArray(profile?.unlockedCategories) && profile.unlockedCategories.length > 0
    ? profile.unlockedCategories
    : Array.isArray(profile?.sellerTypes) && profile.sellerTypes.length > 0
      ? profile.sellerTypes
      : [];
  const catByKey = new Map();
  for (const c of (Array.isArray(categories) ? categories : [])) {
    if (!c) continue;
    const display = String(c.name || c.code || '').trim();
    if (!display) continue;
    if (c.id) catByKey.set(String(c.id).trim().toLowerCase(), display);
    if (c.code) catByKey.set(String(c.code).trim().toLowerCase(), display);
    if (c.name) catByKey.set(String(c.name).trim().toLowerCase(), display);
  }
  const unlockedList = [];
  const unlockedSeen = new Set();
  for (const rawItem of rawUnlockedList) {
    const clean = String(rawItem || '').trim();
    if (!clean) continue;
    const resolved = catByKey.get(clean.toLowerCase()) || clean;
    const norm = resolved.toLowerCase();
    if (!unlockedSeen.has(norm)) {
      unlockedSeen.add(norm);
      unlockedList.push(resolved);
    }
  }
  const unlockedSet = new Set([
    ...rawUnlockedList.map((c) => String(c || '').trim().toLowerCase()).filter(Boolean),
    ...unlockedList.map((c) => String(c || '').trim().toLowerCase()).filter(Boolean),
  ]);
  const lockedCategoryObjects = (Array.isArray(categories) ? categories : [])
    .filter((c) => c && c.status !== 'Inactive')
    .filter((c) => {
      const name = String(c.name || c.code || '').trim().toLowerCase();
      const code = String(c.code || '').trim().toLowerCase();
      return name && !unlockedSet.has(name) && (!code || !unlockedSet.has(code));
    });

  const unitPlanPrice = Number(planPrice) > 0 ? Number(planPrice) : 365;
  const sub = profile?.subscription || {
    status: 'Active',
    plan: 'Seller plan',
    price: `₹${unitPlanPrice} / year`,
    totalAmount: unitPlanPrice,
    duration: '1 year',
    startDate: 'Active',
    expiryDate: '365 days from activation',
    daysRemaining: 365,
  };

  const priceDisplay = `₹${unitPlanPrice}`;

  const handlePay = async () => {
    if (processing) return;
    setProcessing(true);
    setNotice('Connecting securely to payment gateway...');

    const created = await createSellerPlanOrder('SELLER_ANNUAL', token);
    if (created.success && created.raw?.orderId && created.raw?.keyId) {
      setProcessing(false);
      setNotice('');
      setCheckoutOrder(created.raw);
      return;
    }

    if (created.raw?.code === 'MEMBERSHIP_ALREADY_ACTIVE') {
      setProcessing(false);
      setNotice('Your Seller membership is already verified and active for this period.');
      return;
    }

    setProcessing(false);
    setNotice(created.error || 'Could not initialize payment order. Please try again.');
  };

  const handleCheckoutResult = async (receipt) => {
    setCheckoutOrder(null);
    setProcessing(true);
    setNotice('Verifying payment with backend...');
    const verified = await verifySellerPlanPayment(receipt, token);
    setProcessing(false);

    if (verified.success) {
      setNotice('Payment confirmed and subscription updated.');
      setSelectedUnlockCategory(null);
      setUnlockDocs({});
      onPaymentCompleted?.(receipt);
    } else {
      setNotice(verified.error || 'Payment verification completed.');
    }
  };

  const requiredUnlockDocs = selectedUnlockCategory
    ? resolveSellerVerificationDocuments({
        sellerTypes: [selectedUnlockCategory],
        categories,
      })
    : [];

  const allUnlockDocsUploaded = requiredUnlockDocs.every(
    ([title, , , required = true]) => required === false || Boolean(unlockDocs[title]?.documentId)
  );

  const handlePayUnlock = async () => {
    if (processing || !selectedUnlockCategory) return;
    if (!allUnlockDocsUploaded) {
      setNotice('Please upload all required verification documents first.');
      return;
    }
    setProcessing(true);
    setNotice('Initializing payment for ' + selectedUnlockCategory + '...');

    const created = await createSellerPlanOrder(
      {
        planId: 'SELLER_ANNUAL',
        categories: [selectedUnlockCategory],
        mode: 'unlock',
        isUnlock: true,
      },
      token
    );
    if (created.success && created.raw?.orderId && created.raw?.keyId) {
      setProcessing(false);
      setNotice('');
      setCheckoutOrder(created.raw);
      return;
    }
    setProcessing(false);
    setNotice(created.error || 'Could not initialize payment order. Please try again.');
  };

  const handleUnlockCheckoutResult = async (receipt) => {
    setCheckoutOrder(null);
    setProcessing(true);
    setNotice('Verifying unlock payment...');
    const verified = await verifySellerPlanPayment(
      {
        ...receipt,
        role: 'SELLER',
        mode: 'unlock',
        isUnlock: true,
        categories: selectedUnlockCategory ? [selectedUnlockCategory] : [],
      },
      token
    );
    setProcessing(false);
    if (verified.success) {
      const unlockedName = selectedUnlockCategory;
      await saveSellerUploadedDocsCache(unlockDocs, profile).catch(() => {});
      setSelectedUnlockCategory(null);
      setUnlockDocs({});
      setNotice(`✓ "${unlockedName}" unlocked and active on your account!`);
      onPaymentCompleted?.(receipt);
    } else {
      setNotice(verified.error || 'Payment verification completed.');
    }
  };

  if (mode === 'subscription') {
    if (selectedUnlockCategory) {
      return (
        <View style={s.container}>
          <SubscriptionPageHeader
            title="Subscription · Unlock categories"
            subtitle={`Complete verification details and pay ₹${unitPlanPrice} to unlock ${selectedUnlockCategory}`}
            actionLabel="Billing & Active Plans"
            onAction={onSwitchTab ? () => onSwitchTab('billing') : null}
          />

          <View style={s.card}>
            <View style={s.cardHead}>
              <Text style={s.cardTitle}>Unlock Classification</Text>
              <View style={s.availCountPill}>
                <Text style={s.availCountText}>
                  {allUnlockDocsUploaded ? 'Step 2 · Ready to Pay' : 'Step 1 · Upload Docs'}
                </Text>
              </View>
            </View>

            <View style={s.navChipsRow}>
              {onBackToAddProduct && (
                <TouchableOpacity
                  style={s.navChipBtn}
                  onPress={onBackToAddProduct}
                  activeOpacity={0.8}
                >
                  <Text style={s.navChipText}>← Add Product</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={s.navChipBtn}
                onPress={() => {
                  setSelectedUnlockCategory(null);
                  setUnlockDocs({});
                  setNotice('');
                }}
                activeOpacity={0.8}
              >
                <Text style={s.navChipText}>All Categories</Text>
              </TouchableOpacity>
            </View>

            <View style={s.stepGridRow}>
              <View
                style={[
                  s.stepCardBox,
                  allUnlockDocsUploaded ? s.stepCardDone : s.stepCardActive,
                ]}
              >
                <View style={s.stepCardHead}>
                  <View
                    style={[
                      s.stepNumCircle,
                      (allUnlockDocsUploaded || !allUnlockDocsUploaded) && s.stepNumCircleActive,
                    ]}
                  >
                    <Text style={s.stepNumText}>
                      {allUnlockDocsUploaded ? '✓' : '1'}
                    </Text>
                  </View>
                  <Text style={s.stepCardTitle}>Upload Docs</Text>
                </View>
                <Text
                  style={[
                    s.stepCardSub,
                    allUnlockDocsUploaded && { color: '#15803D', fontWeight: '700' },
                  ]}
                >
                  {allUnlockDocsUploaded ? 'Requirements met' : 'Upload required'}
                </Text>
              </View>

              <View
                style={[
                  s.stepCardBox,
                  allUnlockDocsUploaded && s.stepCardActive,
                ]}
              >
                <View style={s.stepCardHead}>
                  <View
                    style={[
                      s.stepNumCircle,
                      allUnlockDocsUploaded && s.stepNumCircleActive,
                    ]}
                  >
                    <Text
                      style={[
                        s.stepNumText,
                        !allUnlockDocsUploaded && { color: '#6B7280' },
                      ]}
                    >
                      2
                    </Text>
                  </View>
                  <Text style={s.stepCardTitle}>Pay &amp; Unlock</Text>
                </View>
                <Text
                  style={[
                    s.stepCardSub,
                    allUnlockDocsUploaded && { color: '#0B3C26', fontWeight: '700' },
                  ]}
                >
                  {allUnlockDocsUploaded ? `Ready to pay ₹${unitPlanPrice}` : 'Pending docs'}
                </Text>
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={s.sectionMicroLabel}>Category to unlock</Text>
              <View style={s.unlockTargetBox}>
                <View style={s.unlockTargetLeft}>
                  <View style={s.unlockTargetIconBox}>
                    <Text style={s.unlockTargetIconText}>🔓</Text>
                  </View>
                  <Text style={s.unlockTargetName} numberOfLines={2}>
                    {selectedUnlockCategory}
                  </Text>
                </View>
                <View style={s.unlockPriceTag}>
                  <Text style={s.unlockPriceTagText}>₹{unitPlanPrice} / yr</Text>
                </View>
              </View>
            </View>

            {unlockedList.length > 0 && (
              <View style={{ gap: 6 }}>
                <Text style={s.sectionMicroLabel}>Already active classifications</Text>
                <View style={s.activePillsWrap}>
                  {unlockedList.map((cat) => (
                    <View key={cat} style={s.activeCatPill}>
                      <Text style={s.activeCatPillText}>✓ {cat}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {requiredUnlockDocs.length === 0 ? (
              <View style={s.unlockReadyBox}>
                <View style={s.unlockReadyIcon}>
                  <Text style={s.unlockReadyIconText}>✓</Text>
                </View>
                <Text style={s.unlockReadyText}>
                  All requirements met for "{selectedUnlockCategory}". Tap{' '}
                  <Text style={{ fontWeight: '800', color: '#0B3C26' }}>
                    Pay ₹{unitPlanPrice} &amp; Unlock
                  </Text>{' '}
                  below to activate.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {requiredUnlockDocs.map(([title, desc, docCode, required = true]) => (
                  <DocumentUploader
                    key={title}
                    title={title}
                    description={desc}
                    documentType={docCode}
                    required={required}
                    token={token}
                    uploadedDoc={unlockDocs[title] || null}
                    onUploadStart={() =>
                      setUploadingDocMap((prev) => ({ ...prev, [title]: true }))
                    }
                    onUploadEnd={() =>
                      setUploadingDocMap((prev) => ({ ...prev, [title]: false }))
                    }
                    onUploadSuccess={(docInfo) =>
                      setUnlockDocs((prev) => ({ ...prev, [title]: docInfo }))
                    }
                    onRemove={() =>
                      setUnlockDocs((prev) => {
                        const next = { ...prev };
                        delete next[title];
                        return next;
                      })
                    }
                  />
                ))}
              </View>
            )}
          </View>

          <View style={s.card}>
            <View style={s.cardHead}>
              <Text style={s.cardTitle}>Step 2 · Pay &amp; unlock category</Text>
              <View style={s.availCountPill}>
                <Text style={s.availCountText}>
                  {allUnlockDocsUploaded ? 'Ready to pay' : 'Upload docs first'}
                </Text>
              </View>
            </View>

            <View style={s.planOption}>
              <View style={s.planLeft}>
                <View style={s.radioOuter}>
                  <View style={s.radioInner} />
                </View>
                <Text style={s.planName}>{selectedUnlockCategory} • 1 year</Text>
              </View>
              <Text style={s.planPrice}>₹{unitPlanPrice}</Text>
            </View>

            <View style={s.breakdown}>
              <View style={s.rowBetween}>
                <Text style={s.muted}>Subtotal</Text>
                <Text style={s.muted}>₹{unitPlanPrice}</Text>
              </View>
              <View style={[s.rowBetween, s.totalRow]}>
                <Text style={s.totalLabel}>Total payable</Text>
                <Text style={s.totalLabel}>₹{unitPlanPrice}</Text>
              </View>
            </View>

            {!!notice && (
              <View style={s.noticeBox}>
                <Text style={s.noticeText}>{notice}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[
                s.claimBtn,
                (processing || !allUnlockDocsUploaded || Object.values(uploadingDocMap).some(Boolean)) && {
                  opacity: 0.55,
                },
              ]}
              disabled={processing || !allUnlockDocsUploaded || Object.values(uploadingDocMap).some(Boolean)}
              onPress={handlePayUnlock}
            >
              <Text style={s.claimBtnText}>
                {processing ? 'Processing...' : `Pay ₹${unitPlanPrice} & Unlock`}
              </Text>
            </TouchableOpacity>
          </View>

          {checkoutOrder && (
            <BuyerCheckout
              order={checkoutOrder}
              planName={`${selectedUnlockCategory} Unlock`}
              onResult={handleUnlockCheckoutResult}
              onCancel={(msg) => {
                setCheckoutOrder(null);
                setNotice(msg || 'Payment was cancelled.');
              }}
            />
          )}
        </View>
      );
    }

    return (
      <View style={s.container}>
        <SubscriptionPageHeader
          title="Subscription · Unlock categories"
          subtitle="Choose a locked category to claim and unlock it for your Seller storefront"
          actionLabel="Billing & Active Plans"
          onAction={onSwitchTab ? () => onSwitchTab('billing') : null}
        />

        <View style={s.card}>
          <View style={s.activeCardHead}>
            <Text
              style={s.cardTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              ✓ Already Active on Your Account ({unlockedList.length})
            </Text>
            {onSwitchTab && (
              <TouchableOpacity
                style={s.manageLinkBtn}
                onPress={() => onSwitchTab('billing')}
                activeOpacity={0.75}
              >
                <Text style={s.manageLink}>Manage expiry &amp; billing →</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={s.activePillsCol}>
            {unlockedList.length > 0 ? (
              unlockedList.map((cat) => (
                <View key={cat} style={s.activeCatPill}>
                  <Text style={s.activeCatPillText} numberOfLines={1}>
                    ✓ {cat}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={s.helperNote}>No active categories yet.</Text>
            )}
          </View>
        </View>

        <View style={s.card}>
          <View style={s.cardHead}>
            <View style={{ flex: 1, minWidth: 180 }}>
              <Text style={s.cardTitle}>Available Categories to Claim</Text>
              <Text style={s.helperNote}>
                Select a category to view its verification requirements and unlock access
              </Text>
            </View>
            <View style={s.availCountPill}>
              <Text style={s.availCountText}>{lockedCategoryObjects.length} available</Text>
            </View>
          </View>

          {lockedCategoryObjects.length === 0 ? (
            <View style={s.emptyHistory}>
              <Text style={s.emptyHistoryText}>
                All active marketplace categories are unlocked on your account!
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {lockedCategoryObjects.map((cat) => {
                const catName = cat.name || cat.code;
                const docCount = Array.isArray(cat.requiredDocuments)
                  ? cat.requiredDocuments.length
                  : 0;
                return (
                  <View key={cat.id || catName} style={s.claimCard}>
                    <View style={s.rowBetween}>
                      <Text style={s.claimTitle}>{catName}</Text>
                      <View style={s.pricePill}>
                        <Text style={s.pricePillText}>₹{unitPlanPrice}</Text>
                      </View>
                    </View>
                    <Text style={s.claimDesc}>
                      {cat.description ||
                        'Unlock this category for 1 year to publish listings under it.'}
                    </Text>
                    <Text style={s.claimDocNote}>
                      {docCount > 0
                        ? `📄 ${docCount} verification document${docCount > 1 ? 's' : ''} required`
                        : '📄 No extra documents required'}
                    </Text>
                    <TouchableOpacity
                      style={s.claimBtn}
                      onPress={() => {
                        setSelectedUnlockCategory(catName);
                        setUnlockDocs({});
                        setNotice('');
                      }}
                      activeOpacity={0.85}
                    >
                      <Text style={s.claimBtnText}>🔒 Claim &amp; Unlock →</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={s.container}>
      <SubscriptionPageHeader
        title="Billing & active plans"
        subtitle="Track your already claimed categories, expiry dates, and payment history"
        actionLabel="🔒 Unlock New Category"
        onAction={onSwitchTab ? () => onSwitchTab('subscription') : null}
        isBillingAction
      />

      {/* 3 KPI Summary Cards */}
      <View style={s.kpiRow}>
        {[
          {
            key: 'categories',
            icon: 'checkCircle',
            label: 'Active Categories',
            value: String(unlockedList.length),
          },
          {
            key: 'expiry',
            icon: 'calendarClock',
            label: 'Next Plan Expiry',
            value: `${sub.daysRemaining ?? 365} days left`,
          },
          {
            key: 'payments',
            icon: 'receipt',
            label: 'Total Payments',
            value: String(paymentHistory.length),
          },
        ].map((item) => (
          <View key={item.key} style={s.kpiCard}>
            <KpiCardIcon type={item.icon} />
            <View style={s.kpiTextCol}>
              <Text style={s.kpiLabel}>{item.label}</Text>
              <Text style={s.kpiValue} numberOfLines={1}>
                {item.value}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* Claimed Categories & Active Plans */}
      {unlockedList.length > 0 && (
        <View style={s.card}>
          <View style={s.claimedCardHead}>
            <Text style={s.cardTitle}>Claimed Categories &amp; Active Plans</Text>
            <Text style={s.helperNote}>
              Categories you have already unlocked and their annual validity status
            </Text>
            <View style={s.claimedStatusPill}>
              <Text style={s.claimedStatusText}>{sub.status || 'Active'}</Text>
            </View>
          </View>

          <View style={{ gap: 12 }}>
            {unlockedList.map((catName) => (
              <View key={catName} style={s.claimedPlanCard}>
                <View style={s.claimedPlanTopRow}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.claimTitle}>{catName}</Text>
                    <Text style={s.claimedSubMeta}>
                      Verified Seller Annual Membership · ₹{unitPlanPrice} / year
                    </Text>
                  </View>
                  <View style={s.activePlanBadge}>
                    <Text style={s.activePlanBadgeText}>
                      {sub.status || 'Active'} · {sub.daysRemaining ?? 365}d left
                    </Text>
                  </View>
                </View>

                <View style={s.claimedDatesRow}>
                  <View style={s.claimedDateBox}>
                    <Text style={s.cellLabel}>Activated</Text>
                    <Text style={s.cellValue}>{sub.startDate || 'Active'}</Text>
                  </View>
                  <View style={s.claimedDateBox}>
                    <Text style={s.cellLabel}>Expires on</Text>
                    <Text style={s.cellValue}>{sub.expiryDate || '1 year'}</Text>
                  </View>
                </View>

                {onAddProductForCategory && (
                  <View style={s.claimedActionRow}>
                    <TouchableOpacity
                      style={s.addProdCatBtn}
                      onPress={() => onAddProductForCategory(catName)}
                      activeOpacity={0.8}
                    >
                      <SellerIcon name="box" color="#1D6A35" size={14} />
                      <Text style={s.addProdCatBtnText}>Add Product</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))}
          </View>

          <View style={s.claimedFooterRow}>
            <Text style={s.claimedFooterNote}>
              Plan pricing and annual duration are managed from Admin configuration.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {onSwitchTab && (
                <TouchableOpacity
                  style={s.claimNewBtn}
                  onPress={() => onSwitchTab('subscription')}
                >
                  <Text style={s.claimNewBtnText}>🔒 Claim New Category</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={s.switchTabBtn}
                onPress={() => openOrToggleBillingPanel('history', { toggle: false })}
              >
                <Text style={s.switchTabBtnText}>Payment History</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Current Subscription Card */}
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Current subscription</Text>
          <StatusPill status={sub.status} compact />
        </View>

        <View style={s.grid}>
          <View style={s.cell}>
            <Text style={s.cellLabel}>Plan</Text>
            <Text style={s.cellValue}>{sub.plan}</Text>
          </View>
          <View style={s.cell}>
            <Text style={s.cellLabel}>Price</Text>
            <Text style={s.cellValue}>{sub.price}</Text>
          </View>
          <View style={s.cell}>
            <Text style={s.cellLabel}>Duration</Text>
            <Text style={s.cellValue}>{sub.duration}</Text>
          </View>
          <View style={s.cell} />
          <View style={s.cell}>
            <Text style={s.cellLabel}>Start date</Text>
            <Text style={s.cellValue}>{sub.startDate}</Text>
          </View>
          <View style={s.cell}>
            <Text style={s.cellLabel}>Expiry date</Text>
            <Text style={s.cellValue}>{sub.expiryDate}</Text>
          </View>
          <View style={[s.cell, { width: '100%' }]}>
            <Text style={s.cellLabel}>Days remaining</Text>
            <Text style={s.cellValue}>{sub.daysRemaining} days</Text>
          </View>
        </View>

        <View style={s.infoBox}>
          <Text style={s.infoText}>
            Your plan lets you showcase eligible products on the platform, subject to platform rules and account status. Price and duration are set by the Admin and read from configuration.
          </Text>
        </View>

        <TouchableOpacity
          style={s.primaryBtn}
          onPress={() => openOrToggleBillingPanel('renew')}
        >
          <Text style={s.primaryBtnText}>
            {activeBillingPanel === 'renew' ? 'Hide renew subscription' : 'Renew subscription'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.secondaryBtn}
          onPress={() => openOrToggleBillingPanel('history')}
        >
          <Text style={s.secondaryBtnText}>
            {activeBillingPanel === 'history' ? 'Hide payment history' : 'View payment history'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Renew or Buy Plan Card (shown only after clicking Renew subscription) */}
      {activeBillingPanel === 'renew' && (
        <View
          style={s.card}
          onLayout={(e) => {
            if (pendingScrollTarget.current === 'renew') {
              pendingScrollTarget.current = null;
              onScrollToHistory?.(e.nativeEvent.layout.y);
            }
          }}
        >
          <View style={s.cardHead}>
            <Text style={s.cardTitle}>Renew or buy plan</Text>
          </View>

          <View style={s.planOption}>
            <View style={s.planLeft}>
              <View style={s.radioOuter}>
                <View style={s.radioInner} />
              </View>
              <Text style={s.planName}>Seller plan · {sub.duration}</Text>
            </View>
            <Text style={s.planPrice}>{priceDisplay}</Text>
          </View>

          <View style={s.breakdown}>
            <View style={s.rowBetween}>
              <Text style={s.muted}>Subtotal</Text>
              <Text style={s.muted}>{priceDisplay}</Text>
            </View>
            <View style={[s.rowBetween, s.totalRow]}>
              <Text style={s.totalLabel}>Total payable</Text>
              <Text style={s.totalLabel}>{priceDisplay}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[s.primaryBtn, processing && { opacity: 0.65 }]}
            disabled={processing}
            onPress={handlePay}
          >
            <Text style={s.primaryBtnText}>
              {processing ? 'Processing...' : `Pay ${priceDisplay}`}
            </Text>
          </TouchableOpacity>

          {!!notice && (
            <View style={s.noticeBox}>
              <Text style={s.noticeText}>{notice}</Text>
            </View>
          )}

          <Text style={s.helperNote}>
            You will be taken to the secure payment gateway. Your subscription activates after payment is confirmed.
          </Text>
        </View>
      )}

      {/* Payment History Table (shown only after clicking View payment history) */}
      {activeBillingPanel === 'history' && (
        <View
          style={s.card}
          onLayout={(e) => {
            historyY.current = e.nativeEvent.layout.y;
            if (pendingScrollTarget.current === 'history') {
              pendingScrollTarget.current = null;
              onScrollToHistory?.(e.nativeEvent.layout.y);
            }
          }}
        >
          <View style={s.cardHead}>
            <Text style={s.cardTitle}>Payment history</Text>
            <Text style={s.headTag}>Invoices &amp; Records</Text>
          </View>

          {paymentHistory.length === 0 ? (
            <View style={s.emptyHistory}>
              <Text style={s.emptyHistoryText}>No payment records found yet.</Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {paymentHistory.map((item) => (
                <View key={item.id} style={s.historyCard}>
                  <View style={s.rowBetween}>
                    <View>
                      <Text style={s.historyAmount}>{item.amount}</Text>
                      <Text style={s.historyMeta}>
                        {item.date} · {item.paymentType}
                      </Text>
                    </View>
                    <StatusPill status={item.status} compact />
                  </View>
                  <View style={s.historySubBox}>
                    <Text style={s.historyDetails}>{item.subscriptionDetails}</Text>
                    <View style={s.rowBetween}>
                      <Text style={[s.historyTxn, { flex: 1 }]}>TXN: {item.transactionId}</Text>
                      <TouchableOpacity
                        onPress={() => {
                          Share.share({
                            title: 'Ulavan Mart Payment Receipt',
                            message:
                              `Ulavan Mart — Payment Receipt\n` +
                              `Seller: ${profile?.businessName || 'Seller'}\n` +
                              `Date: ${item.date}\n` +
                              `Amount: ${item.amount}\n` +
                              `Payment Type: ${item.paymentType}\n` +
                              `Status: ${item.status}\n` +
                              `Transaction ID: ${item.transactionId}\n` +
                              `Details: ${item.subscriptionDetails}`,
                          }).catch(() => {});
                        }}
                      >
                        <Text style={s.downloadReceiptLink}>Download receipt</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {checkoutOrder && (
        <BuyerCheckout
          planName={sub.plan || 'Seller Platform Membership'}
          order={checkoutOrder}
          onResult={handleCheckoutResult}
          onCancel={(msg) => {
            setCheckoutOrder(null);
            if (msg) setNotice(msg);
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { gap: 16 },
  header: { gap: 6 },
  pageTitle: { fontSize: 27, fontWeight: '900', color: '#0B3C26', lineHeight: 33, letterSpacing: -0.4 },
  pageSubtitle: { fontSize: 13.5, color: '#526458', fontWeight: '500', lineHeight: 20 },
  subHeaderStack: { gap: 12 },
  fullBillingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE4DA',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  fullBillingBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0B3C26',
  },
  fullClaimNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#C5F340',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  billIconBox: {
    width: 16,
    height: 12,
    borderWidth: 1.4,
    borderColor: '#2E7D32',
    borderRadius: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  billIconText: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#2E7D32',
    lineHeight: 10,
  },

  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  cardHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0ECE4',
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#1F2922' },
  headTag: { fontSize: 12, color: '#526458', fontWeight: '600' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  cell: { width: '46%', gap: 2 },
  cellLabel: { fontSize: 11.5, color: '#78857C', fontWeight: '500' },
  cellValue: { fontSize: 13.5, fontWeight: '800', color: '#1F2922' },

  infoBox: {
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: '#EAE5DC',
    borderRadius: 12,
    padding: 12,
  },
  infoText: { fontSize: 12.5, color: '#526056', lineHeight: 19 },
  primaryBtn: {
    backgroundColor: '#24583B',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D5CEC0',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#38463D', fontSize: 13.5, fontWeight: '700' },

  planOption: {
    borderWidth: 1.5,
    borderColor: '#174B35',
    backgroundColor: '#F4F9F2',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  planLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#0B3C26',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  radioInner: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#0B3C26' },
  planName: { fontSize: 13.5, fontWeight: '800', color: '#0B3C26', flexShrink: 1 },
  planPrice: { fontSize: 14.5, fontWeight: '900', color: '#174B35' },

  breakdown: { gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  muted: { fontSize: 13, color: '#68766D' },
  totalRow: { paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F0ECE4' },
  totalLabel: { fontSize: 13.5, fontWeight: '800', color: '#1F2922' },
  noticeBox: {
    backgroundColor: '#EBF6EE',
    borderRadius: 10,
    padding: 10,
  },
  noticeText: { fontSize: 12.5, fontWeight: '700', color: '#24583B', textAlign: 'center' },
  helperNote: { fontSize: 12, color: '#7A877E', lineHeight: 18 },

  emptyHistory: { paddingVertical: 20, alignItems: 'center' },
  emptyHistoryText: { fontSize: 13, color: '#6B7280' },
  historyCard: {
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  historyAmount: { fontSize: 15, fontWeight: '800', color: '#1F2922' },
  historyMeta: { fontSize: 11.5, color: '#58665E' },
  historySubBox: {
    backgroundColor: '#FAF8F5',
    borderRadius: 8,
    padding: 8,
    gap: 3,
  },
  historyDetails: { fontSize: 12, color: '#3D4C42', fontWeight: '600' },
  historyTxn: { fontSize: 11.5, color: '#58665E' },

  subTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  switchTabBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6D9D4',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  switchTabBtnText: { fontSize: 11.5, fontWeight: '700', color: '#1F2922' },
  activeCardHead: {
    alignItems: 'flex-start',
    gap: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0ECE4',
  },
  manageLinkBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  manageLink: { fontSize: 12.5, fontWeight: '700', color: '#174B35' },
  activePillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  activePillsCol: { flexDirection: 'column', alignItems: 'flex-start', gap: 8 },
  activeCatPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#F2FAE3',
    borderWidth: 1,
    borderColor: '#CBE69A',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  activeCatPillText: { fontSize: 12, fontWeight: '700', color: '#0B3C26' },
  navChipsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  navChipBtn: {
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: '#DDE4DA',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  navChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0B3C26',
  },
  stepGridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  stepCardBox: {
    flex: 1,
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: '#E5EAE2',
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  stepCardDone: {
    backgroundColor: '#F3FAF1',
    borderColor: '#BEE3C8',
  },
  stepCardActive: {
    backgroundColor: '#EFF9D8',
    borderColor: '#9ED654',
  },
  stepCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  stepNumCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#E5EAE2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumCircleActive: {
    backgroundColor: '#0B3C26',
  },
  stepNumText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  stepCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0B3C26',
    flexShrink: 1,
  },
  stepCardSub: {
    fontSize: 11.5,
    color: '#5C6A61',
    fontWeight: '500',
  },
  sectionMicroLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#526458',
  },
  unlockTargetBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F4FAEC',
    borderWidth: 1.5,
    borderColor: '#B8E074',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  unlockTargetLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  unlockTargetIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#C5F340',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockTargetIconText: {
    fontSize: 13,
  },
  unlockTargetName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0B3C26',
    flexShrink: 1,
  },
  unlockPriceTag: {
    backgroundColor: '#0B3C26',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  unlockPriceTagText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#C5F340',
  },
  unlockReadyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#EAF5EC',
    borderWidth: 1,
    borderColor: '#BEE3C8',
    borderRadius: 12,
    padding: 12,
  },
  unlockReadyIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#15803D',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  unlockReadyIconText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  unlockReadyText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#174B35',
    fontWeight: '600',
  },
  availCountPill: {
    backgroundColor: '#ECF9C4',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  availCountText: { fontSize: 11, fontWeight: '800', color: '#0B3C26' },
  claimCard: {
    borderWidth: 1,
    borderColor: '#E5E2DA',
    borderRadius: 14,
    backgroundColor: '#FCFBF8',
    padding: 14,
    gap: 8,
  },
  claimTitle: { fontSize: 14.5, fontWeight: '800', color: '#0B3C26', flex: 1 },
  pricePill: {
    backgroundColor: '#EAF5EC',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pricePillText: { fontSize: 11.5, fontWeight: '800', color: '#1D7446' },
  claimDesc: { fontSize: 12, color: '#4A594E', lineHeight: 17 },
  claimDocNote: { fontSize: 11.5, color: '#6E7D72', fontWeight: '600' },
  claimBtn: {
    marginTop: 4,
    backgroundColor: '#C5F340',
    borderRadius: 12,
    minHeight: 46,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimBtnText: { fontSize: 14, fontWeight: '800', color: '#0B3C26' },
  claimNewBtn: {
    backgroundColor: '#C5F340',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  claimNewBtnText: { fontSize: 12, fontWeight: '800', color: '#0B3C26' },
  claimedCardHead: {
    gap: 6,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1EC',
  },
  claimedStatusPill: {
    alignSelf: 'flex-start',
    marginTop: 2,
    backgroundColor: '#EAF5EC',
    borderWidth: 1,
    borderColor: '#C5E3CD',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  claimedStatusText: { fontSize: 11.5, fontWeight: '700', color: '#1D7446' },
  claimedPlanCard: {
    borderWidth: 1,
    borderColor: '#E5E8DC',
    borderRadius: 16,
    backgroundColor: '#F8FAF4',
    padding: 15,
    gap: 12,
  },
  claimedPlanTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  claimedSubMeta: {
    fontSize: 12,
    color: '#526458',
    lineHeight: 17,
    marginTop: 3,
    fontWeight: '500',
  },
  activePlanBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#ECF9C4',
    borderWidth: 1,
    borderColor: '#B8DE6F',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  activePlanBadgeText: { fontSize: 11.5, fontWeight: '700', color: '#0B3C26' },
  claimedDatesRow: { flexDirection: 'row', gap: 10 },
  claimedDateBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAECE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  claimedActionRow: {
    borderTopWidth: 1,
    borderTopColor: '#E8ECE2',
    paddingTop: 12,
    alignItems: 'flex-end',
  },
  addProdCatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#ECF9C4',
    borderWidth: 1,
    borderColor: '#B8DE6F',
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  addProdCatBtnText: { fontSize: 12.5, fontWeight: '700', color: '#0B3C26' },
  kpiRow: { gap: 12 },
  kpiCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  kpiBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#ECF9CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiCheckCircle: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 1.7,
    borderColor: '#1D6A35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiCheckMark: {
    width: 9,
    height: 5,
    borderLeftWidth: 1.8,
    borderBottomWidth: 1.8,
    borderColor: '#1D6A35',
    transform: [{ rotate: '-45deg' }, { translateY: -1 }],
  },
  kpiCalWrap: {
    width: 22,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  kpiCalPinsRow: {
    position: 'absolute',
    top: 1,
    left: 5,
    right: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  kpiCalPin: {
    width: 1.8,
    height: 4,
    borderRadius: 1,
    backgroundColor: '#1D6A35',
  },
  kpiCalBox: {
    width: 17,
    height: 15,
    borderRadius: 3.5,
    borderWidth: 1.6,
    borderColor: '#1D6A35',
    marginTop: 2,
    alignItems: 'center',
  },
  kpiCalBar: {
    width: '100%',
    height: 1.5,
    backgroundColor: '#1D6A35',
    marginTop: 4,
  },
  kpiClockCircle: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#ECF9CC',
    borderWidth: 1.5,
    borderColor: '#1D6A35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiClockHandV: {
    width: 1.4,
    height: 3,
    backgroundColor: '#1D6A35',
    position: 'absolute',
    top: 2,
    left: 4,
  },
  kpiClockHandH: {
    width: 2.5,
    height: 1.4,
    backgroundColor: '#1D6A35',
    position: 'absolute',
    top: 4,
    left: 4,
  },
  kpiReceiptBox: {
    width: 16,
    height: 20,
    borderRadius: 3,
    borderWidth: 1.6,
    borderColor: '#1D6A35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiReceiptGlyph: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#1D6A35',
    lineHeight: 13,
  },
  kpiTextCol: { flex: 1, gap: 3 },
  kpiLabel: { fontSize: 13, fontWeight: '500', color: '#58685E' },
  kpiValue: { fontSize: 20, fontWeight: '800', color: '#0B3C26' },
  claimedFooterRow: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0ECE4',
    gap: 8,
  },
  claimedFooterNote: { fontSize: 11.5, color: '#6E7D72' },
  downloadReceiptLink: { fontSize: 12, fontWeight: '700', color: '#174B35' },
});

