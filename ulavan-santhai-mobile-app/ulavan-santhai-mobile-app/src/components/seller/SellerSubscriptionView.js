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
import { StatusPill } from './SellerUiKit';
import { resolveSellerVerificationDocuments } from '../../services/categorySyncService';
import {
  createSellerPlanOrder,
  verifySellerPlanPayment,
} from '../../services/sellerPortalApi';

const FLOW_STEPS = [
  'Select plan or service',
  'Payment initiation',
  'Payment gateway',
  'Payment confirmation',
  'Subscription activation',
];

const POSSIBLE_STATUSES = [
  'Active',
  'Pending Payment',
  'Expired',
  'Cancelled',
  'Suspended',
  'Failed Payment',
];

export default function SellerSubscriptionView({
  mode = 'billing', // 'subscription' | 'billing'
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
  const historyY = useRef(0);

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
  const lockedCategories = lockedCategoryObjects.map((c) => c.name || c.code);

  const sub = profile?.subscription || {
    status: 'Active',
    plan: 'Seller plan',
    price: '₹365 / year',
    totalAmount: 365,
    duration: '1 year',
    startDate: 'Active',
    expiryDate: '365 days from activation',
    daysRemaining: 365,
  };

  const priceDisplay = `₹${sub.totalAmount || 365}`;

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
          <View style={s.subTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.pageTitle}>Subscription · Unlock categories</Text>
              <Text style={s.pageSubtitle}>
                Complete verification details and pay ₹365 to unlock {selectedUnlockCategory}
              </Text>
            </View>
            {onSwitchTab && (
              <TouchableOpacity
                style={s.switchTabBtn}
                onPress={() => onSwitchTab('billing')}
              >
                <Text style={s.switchTabBtnText}>Billing &amp; Active Plans</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={s.card}>
            <View style={s.cardHead}>
              <Text style={s.cardTitle}>Unlock Classification</Text>
              <View style={s.availCountPill}>
                <Text style={s.availCountText}>Step 1 · Upload Documents</Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {onBackToAddProduct && (
                <TouchableOpacity
                  style={s.switchTabBtn}
                  onPress={onBackToAddProduct}
                >
                  <Text style={s.switchTabBtnText}>← Add Product</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={s.switchTabBtn}
                onPress={() => {
                  setSelectedUnlockCategory(null);
                  setUnlockDocs({});
                  setNotice('');
                }}
              >
                <Text style={s.switchTabBtnText}>All Categories</Text>
              </TouchableOpacity>
            </View>

            <View style={s.claimedDatesRow}>
              <View style={[s.claimedDateBox, { borderColor: '#C5E37A', backgroundColor: '#F5FAF6' }]}>
                <Text style={s.cellValue}>1. Upload Documents</Text>
                <Text style={s.cellLabel}>
                  {allUnlockDocsUploaded ? 'Requirements met' : 'Upload below'}
                </Text>
              </View>
              <View style={[s.claimedDateBox, allUnlockDocsUploaded && { borderColor: '#C5E37A', backgroundColor: '#ECF9C4' }]}>
                <Text style={s.cellValue}>2. Pay ₹365 &amp; Unlock</Text>
                <Text style={s.cellLabel}>
                  {allUnlockDocsUploaded ? 'Enabled on Pay card' : 'Pending docs'}
                </Text>
              </View>
            </View>

            <View>
              <Text style={[s.cellLabel, { marginBottom: 6 }]}>Category to unlock</Text>
              <View style={s.activeCatPill}>
                <Text style={s.activeCatPillText}>{selectedUnlockCategory}</Text>
              </View>
            </View>

            <View>
              <Text style={[s.cellLabel, { marginBottom: 6 }]}>Already active classifications</Text>
              <View style={s.activePillsWrap}>
                {unlockedList.map((cat) => (
                  <View key={cat} style={s.activeCatPill}>
                    <Text style={s.activeCatPillText}>✓ {cat}</Text>
                  </View>
                ))}
              </View>
            </View>

            {requiredUnlockDocs.length === 0 ? (
              <View style={[s.outcomeBox, { borderColor: '#C5E37A', backgroundColor: '#F5FAF6' }]}>
                <Text style={s.outcomeTitle}>
                  ✓ All requirements met for "{selectedUnlockCategory}". Click "Pay ₹365 &amp; Unlock" below to activate.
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
              <Text style={s.planPrice}>₹365</Text>
            </View>

            <View style={s.breakdown}>
              <View style={s.rowBetween}>
                <Text style={s.muted}>Subtotal</Text>
                <Text style={s.muted}>₹365</Text>
              </View>
              <View style={[s.rowBetween, s.totalRow]}>
                <Text style={s.totalLabel}>Total payable</Text>
                <Text style={s.totalLabel}>₹365</Text>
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
                {processing ? 'Processing...' : 'Pay ₹365 & Unlock'}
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
        <View style={s.subTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.pageTitle}>Subscription · Unlock categories</Text>
            <Text style={s.pageSubtitle}>
              Choose a locked category to claim and unlock it for your Seller storefront
            </Text>
          </View>
          {onSwitchTab && (
            <TouchableOpacity
              style={s.switchTabBtn}
              onPress={() => onSwitchTab('billing')}
            >
              <Text style={s.switchTabBtnText}>Billing &amp; Active Plans</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={s.card}>
          <View style={s.cardHead}>
            <Text style={[s.cardTitle, { flex: 1, minWidth: 180 }]}>
              ✓ Already Active on Your Account ({unlockedList.length})
            </Text>
            {onSwitchTab && (
              <TouchableOpacity onPress={() => onSwitchTab('billing')}>
                <Text style={s.manageLink}>Manage expiry &amp; billing →</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={s.activePillsWrap}>
            {unlockedList.length > 0 ? (
              unlockedList.map((cat) => (
                <View key={cat} style={s.activeCatPill}>
                  <Text style={s.activeCatPillText}>✓ {cat}</Text>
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
                        <Text style={s.pricePillText}>₹365</Text>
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
      <View style={s.subTopRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.pageTitle}>Billing &amp; active plans</Text>
          <Text style={s.pageSubtitle}>
            Track your already claimed categories, expiry dates, and payment history
          </Text>
        </View>
        {onSwitchTab && (
          <TouchableOpacity
            style={s.claimNewBtn}
            onPress={() => onSwitchTab('subscription')}
          >
            <Text style={s.claimNewBtnText}>🔒 Unlock New Category</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* 3 KPI Summary Cards */}
      <View style={s.kpiRow}>
        <View style={s.kpiCard}>
          <Text style={s.kpiLabel}>Active Categories</Text>
          <Text style={s.kpiValue}>{unlockedList.length}</Text>
        </View>
        <View style={s.kpiCard}>
          <Text style={s.kpiLabel}>Next Plan Expiry</Text>
          <Text style={s.kpiValue}>{sub.daysRemaining || 365} days left</Text>
        </View>
        <View style={s.kpiCard}>
          <Text style={s.kpiLabel}>Total Payments</Text>
          <Text style={s.kpiValue}>{paymentHistory.length}</Text>
        </View>
      </View>

      {/* Claimed Categories & Active Plans */}
      {unlockedList.length > 0 && (
        <View style={s.card}>
          <View style={s.cardHead}>
            <View style={{ flex: 1, minWidth: 180 }}>
              <Text style={s.cardTitle}>Claimed Categories &amp; Active Plans</Text>
              <Text style={s.helperNote}>
                Categories you have already unlocked and their annual validity status
              </Text>
            </View>
            <StatusPill status={sub.status} compact />
          </View>

          <View style={{ gap: 10 }}>
            {unlockedList.map((catName) => (
              <View key={catName} style={s.claimedPlanCard}>
                <View style={s.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.claimTitle}>{catName}</Text>
                    <Text style={s.claimDocNote}>
                      Verified Seller Annual Membership · ₹365 / year
                    </Text>
                  </View>
                  <View style={s.activePlanBadge}>
                    <Text style={s.activePlanBadgeText}>
                      Active · {sub.daysRemaining || 365}d left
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
                  <TouchableOpacity
                    style={s.addProdCatBtn}
                    onPress={() => onAddProductForCategory(catName)}
                  >
                    <Text style={s.addProdCatBtnText}>+ Add Product</Text>
                  </TouchableOpacity>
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
                onPress={() => onScrollToHistory?.(historyY.current)}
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
          onPress={handlePay}
          disabled={processing}
        >
          <Text style={s.primaryBtnText}>
            {processing ? 'Processing...' : 'Renew subscription'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.secondaryBtn}
          onPress={() => onScrollToHistory?.(historyY.current)}
        >
          <Text style={s.secondaryBtnText}>View payment history</Text>
        </TouchableOpacity>

        <View style={s.statusesBlock}>
          <Text style={s.statusesLabel}>Possible subscription statuses</Text>
          <View style={s.statusesWrap}>
            {POSSIBLE_STATUSES.map((item) => (
              <StatusPill key={item} status={item} compact />
            ))}
          </View>
        </View>
      </View>

      {/* Renew or Buy Plan Card */}
      <View style={s.card}>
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

      {/* Unlock Additional Classifications Card */}
      {lockedCategories.length > 0 && (
        <View style={s.card}>
          <View style={s.cardHead}>
            <Text style={s.cardTitle}>Unlock additional classifications</Text>
            <Text style={s.headTag}>₹365 / category</Text>
          </View>
          <Text style={s.helperNote}>
            Expand into new Admin-synced classifications. Already unlocked:{' '}
            {Array.from(unlockedSet).length > 0 ? (profile?.unlockedCategories || profile?.sellerTypes || []).join(', ') : 'None'}
          </Text>
          <View style={{ gap: 8, marginTop: 10 }}>
            {lockedCategories.map((catName) => (
              <TouchableOpacity
                key={catName}
                style={s.planOption}
                onPress={() => onUnlockClassification?.(catName)}
              >
                <View style={s.planLeft}>
                  <Text style={s.planName}>{catName}</Text>
                </View>
                <Text style={s.planPrice}>Unlock • ₹365 →</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Payment Flow Card */}
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Payment flow</Text>
          <Text style={s.headTag}>Standard Process</Text>
        </View>

        <View style={{ gap: 10 }}>
          {FLOW_STEPS.map((stepTitle, idx) => (
            <View key={stepTitle} style={s.flowRow}>
              <View style={s.flowBadge}>
                <Text style={s.flowNum}>{idx + 1}</Text>
              </View>
              <Text style={s.flowTitle}>{stepTitle}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Payment Result Screens */}
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Payment result screens</Text>
          <Text style={s.headTag}>Gateway Outcomes</Text>
        </View>

        <View style={[s.outcomeBox, { borderColor: '#BEE3C8', backgroundColor: '#F5FAF6' }]}>
          <StatusPill status="Success" compact />
          <Text style={s.outcomeTitle}>Payment successful</Text>
          <Text style={s.outcomeDesc}>
            Shows the transaction reference and confirms your subscription is active. A notification is sent.
          </Text>
          <Text style={s.outcomeMeta}>Status: Confirmed &amp; Active</Text>
        </View>

        <View style={[s.outcomeBox, { borderColor: '#FAC7C7', backgroundColor: '#FCF6F6' }]}>
          <StatusPill status="Failed" compact />
          <Text style={s.outcomeTitle}>Payment failed</Text>
          <Text style={s.outcomeDesc}>
            Access is not activated. The status is recorded and you are notified.
          </Text>
          <TouchableOpacity style={s.retryBtn} onPress={handlePay}>
            <Text style={s.retryBtnText}>Retry payment</Text>
          </TouchableOpacity>
        </View>

        <View style={[s.outcomeBox, { borderColor: '#FDE0B4', backgroundColor: '#FCF9F3' }]}>
          <StatusPill status="Pending" compact />
          <Text style={s.outcomeTitle}>Payment pending</Text>
          <Text style={s.outcomeDesc}>
            Waiting for the gateway to confirm. The subscription stays at Pending Payment until then.
          </Text>
        </View>

        <View style={[s.outcomeBox, { borderColor: '#DFE3E6', backgroundColor: '#FAFBFB' }]}>
          <StatusPill status="Cancelled" compact />
          <Text style={s.outcomeTitle}>Payment cancelled</Text>
          <Text style={s.outcomeDesc}>
            You left the gateway before paying. Nothing was charged and you can start again.
          </Text>
        </View>
      </View>

      {/* Payment History Table */}
      <View
        style={s.card}
        onLayout={(e) => {
          historyY.current = e.nativeEvent.layout.y;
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
  header: { gap: 4 },
  pageTitle: { fontSize: 26, fontWeight: '900', color: '#1F2922' },
  pageSubtitle: { fontSize: 13.5, color: '#526458', fontWeight: '500' },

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

  statusesBlock: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0ECE4',
    gap: 8,
  },
  statusesLabel: { fontSize: 12, fontWeight: '600', color: '#66756B' },
  statusesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  planOption: {
    borderWidth: 1,
    borderColor: '#24583B',
    backgroundColor: '#F5FAF6',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  radioInner: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#2563EB' },
  planName: { fontSize: 13.5, fontWeight: '800', color: '#1F2922' },
  planPrice: { fontSize: 13.5, fontWeight: '800', color: '#24583B' },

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

  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: '#EFECE5',
    borderRadius: 12,
    padding: 12,
  },
  flowBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#24583B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowNum: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  flowTitle: { fontSize: 13.5, fontWeight: '700', color: '#1F2922' },

  outcomeBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  outcomeTitle: { fontSize: 13.5, fontWeight: '800', color: '#1F2922' },
  outcomeDesc: { fontSize: 12.5, color: '#4A594E', lineHeight: 18 },
  outcomeMeta: { fontSize: 12, color: '#6E7D72', fontFamily: 'monospace' },
  retryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#24583B',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },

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
  manageLink: { fontSize: 12, fontWeight: '700', color: '#174B35' },
  activePillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  activeCatPill: {
    backgroundColor: '#ECF9C4',
    borderWidth: 1,
    borderColor: '#C5E37A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  activeCatPillText: { fontSize: 12, fontWeight: '800', color: '#0B3C26' },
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
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  claimBtnText: { fontSize: 13, fontWeight: '800', color: '#0B3C26' },
  claimNewBtn: {
    backgroundColor: '#C5F340',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  claimNewBtnText: { fontSize: 12, fontWeight: '800', color: '#0B3C26' },
  claimedPlanCard: {
    borderWidth: 1,
    borderColor: '#E5E2DA',
    borderRadius: 14,
    backgroundColor: '#FAF9F5',
    padding: 12,
    gap: 10,
  },
  activePlanBadge: {
    backgroundColor: '#EAF5EC',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  activePlanBadgeText: { fontSize: 11, fontWeight: '800', color: '#1D7446' },
  claimedDatesRow: { flexDirection: 'row', gap: 10 },
  claimedDateBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECE9E0',
    borderRadius: 10,
    padding: 8,
  },
  addProdCatBtn: {
    alignSelf: 'flex-end',
    backgroundColor: '#ECF9C4',
    borderWidth: 1,
    borderColor: '#C5E37A',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  addProdCatBtnText: { fontSize: 12, fontWeight: '800', color: '#0B3C26' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E4DB',
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  kpiLabel: { fontSize: 10.5, fontWeight: '600', color: '#6E7D72' },
  kpiValue: { fontSize: 13.5, fontWeight: '800', color: '#0B3C26' },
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

