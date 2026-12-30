import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import BuyerCheckout from '../BuyerCheckout';
import DocumentUploader from '../DocumentUploader';
import {
  formatDocumentTypeLabel,
  resolveComplianceFieldRule,
  sanitizeComplianceValue,
} from '../../services/categorySyncService';
import {
  createSellerCategoryUnlockRequest,
  createSellerPlanOrder,
  fetchSellerCategoryUnlockRequests,
  submitSellerCategoryUnlockDetails,
  verifySellerPlanPayment,
} from '../../services/sellerPortalApi';

const STAGE_META = {
  PENDING_ADMIN_CATEGORY_SETUP: {
    label: 'Waiting for Admin Setup',
    bg: '#FEF3C7',
    border: '#FDE68A',
    color: '#92400E',
    hint: 'Admin is creating your custom category and choosing required fields & documents.',
  },
  AWAITING_SELLER_DETAILS: {
    label: 'Action Needed · Upload Docs',
    bg: '#DBEAFE',
    border: '#93C5FD',
    color: '#1E40AF',
    hint: 'Admin has set up the category. Complete the required fields & documents below.',
  },
  AWAITING_FINAL_ADMIN_APPROVAL: {
    label: 'Pending Final Admin Approval',
    bg: '#FEF3C7',
    border: '#FDE68A',
    color: '#92400E',
    hint: 'Your details & documents are under Admin review. Payment unlocks after approval.',
  },
  APPROVED_FOR_PAYMENT: {
    label: 'Approved · Ready to Pay',
    bg: '#DCFCE7',
    border: '#86EFAC',
    color: '#166534',
    hint: 'Admin approved your request! Complete payment to activate this category.',
  },
  PAID: {
    label: 'Unlocked & Active',
    bg: '#DCFCE7',
    border: '#86EFAC',
    color: '#166534',
    hint: 'Payment confirmed and category unlocked on your Seller account.',
  },
  REJECTED: {
    label: 'Changes Requested / Rejected',
    bg: '#FEE2E2',
    border: '#FCA5A5',
    color: '#991B1B',
    hint: 'Please review Admin notes, update your details/documents, and resubmit.',
  },
};

function findCategoryForRequest(req, categories = []) {
  const ctx = req?.businessContext || {};
  const targetId = String(req?.resolvedCategoryId || ctx?.targetCategoryId || ctx?.categoryId || '').trim().toLowerCase();
  const targetName = String(req?.resolvedCategoryName || ctx?.targetCategoryName || ctx?.categoryName || req?.requestedName || '').trim().toLowerCase();
  return (
    categories.find((c) => targetId && String(c.id || '').trim().toLowerCase() === targetId) ||
    categories.find((c) => targetName && String(c.name || '').trim().toLowerCase() === targetName) ||
    categories.find((c) => targetName && String(c.code || '').trim().toLowerCase() === targetName) ||
    null
  );
}

export default function SellerCategoryUnlockPanel({
  token,
  sellerId,
  planPrice = 365,
  categories = [],
  autoOpenOtherForm = false,
  onClearAutoOpenOther,
  onUnlocked,
}) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showOtherForm, setShowOtherForm] = useState(Boolean(autoOpenOtherForm));
  const [otherName, setOtherName] = useState('');
  const [otherDesc, setOtherDesc] = useState('');
  const [submittingOther, setSubmittingOther] = useState(false);
  const [notice, setNotice] = useState('');
  const [isErr, setIsErr] = useState(false);

  const [expandedReqId, setExpandedReqId] = useState(null);
  const [complianceMap, setComplianceMap] = useState({});
  const [docsMap, setDocsMap] = useState({});
  const [uploadingMap, setUploadingMap] = useState({});
  const [submittingReqId, setSubmittingReqId] = useState(null);
  const [checkoutState, setCheckoutState] = useState(null);

  useEffect(() => {
    if (autoOpenOtherForm) {
      setShowOtherForm(true);
      onClearAutoOpenOther?.();
    }
  }, [autoOpenOtherForm, onClearAutoOpenOther]);

  const loadRequests = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const res = await fetchSellerCategoryUnlockRequests(token, sellerId).catch(() => null);
    setLoading(false);
    if (res?.success && Array.isArray(res.requests)) {
      setRequests(res.requests);
      setExpandedReqId((cur) => {
        if (cur) return cur;
        const actionable = res.requests.find((r) => {
          const st = String(r?.businessContext?.stage || '').toUpperCase();
          return ['AWAITING_SELLER_DETAILS', 'REJECTED'].includes(st);
        });
        return actionable?.id || null;
      });
    }
  }, [token, sellerId]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const showMsg = (msg, err = false) => {
    setNotice(msg);
    setIsErr(Boolean(err));
  };

  const handleSubmitOtherRequest = async () => {
    const cleanName = otherName.trim();
    if (cleanName.length < 2) {
      showMsg('Please enter a category name (at least 2 characters).', true);
      return;
    }
    setSubmittingOther(true);
    showMsg('');
    const res = await createSellerCategoryUnlockRequest(
      {
        isOther: true,
        categoryName: cleanName,
        description: otherDesc.trim(),
      },
      token,
      sellerId
    );
    setSubmittingOther(false);
    if (!res?.success) {
      showMsg(res?.error || 'Could not submit category request.', true);
      return;
    }
    setOtherName('');
    setOtherDesc('');
    setShowOtherForm(false);
    showMsg(res?.raw?.message || `Request for "${cleanName}" sent to Admin for setup.`, false);
    await loadRequests();
  };

  const getSchemaFields = (req) => {
    const ctxSchema = Array.isArray(req?.businessContext?.onboardingSchema)
      ? req.businessContext.onboardingSchema
      : [];
    const cat = findCategoryForRequest(req, categories);
    const catSchema = Array.isArray(cat?.complianceFields) ? cat.complianceFields : [];
    const raw = ctxSchema.length > 0 ? ctxSchema : catSchema;
    return raw.filter((f) => f && String(f.label || f.question || f.key || '').trim());
  };

  const getRequiredDocs = (req) => {
    const ctxDocs = Array.isArray(req?.businessContext?.requiredDocuments)
      ? req.businessContext.requiredDocuments
      : [];
    const cat = findCategoryForRequest(req, categories);
    const catDocs = Array.isArray(cat?.requiredDocuments) ? cat.requiredDocuments : [];
    const raw = ctxDocs.length > 0 ? ctxDocs : catDocs;
    return raw
      .map((item) => {
        const code = String(
          typeof item === 'string'
            ? item
            : item?.type || item?.documentType || item?.code || item?.title || ''
        )
          .trim()
          .toUpperCase();
        if (!code) return null;
        return {
          code,
          label: formatDocumentTypeLabel(item),
          required: typeof item === 'object' && item?.required !== undefined ? Boolean(item.required) : true,
          description:
            (typeof item === 'object' && item?.description) ||
            `Upload valid ${formatDocumentTypeLabel(item)} for verification.`,
        };
      })
      .filter(Boolean);
  };

  const handleSubmitDetails = async (req) => {
    const reqId = req.id;
    const fields = getSchemaFields(req);
    const docs = getRequiredDocs(req);
    const compValues = { ...(req?.businessContext?.complianceDetails || {}), ...(complianceMap[reqId] || {}) };
    const upDocs = { ...(req?.businessContext?.uploadedDocs || {}), ...(docsMap[reqId] || {}) };

    // Client-side exact-length & required validation matching backend seller.controller.js
    for (const f of fields) {
      const fKey = f.key || f.id;
      const fType = String(f.type || '').toLowerCase();
      if (fType === 'yesno' || fType === 'yes / no' || fType === 'yes/no') {
        const ans = String(compValues[fKey] || 'No');
        if (ans === 'Yes' && f.followUpKey) {
          const rule = resolveComplianceFieldRule(f, true);
          const val = sanitizeComplianceValue(compValues[f.followUpKey] || '', rule);
          if (f.required && !val) {
            showMsg(`${f.followUpLabel || f.label || f.question} is required.`, true);
            return;
          }
          if (val && rule.exactLength && val.length !== rule.exactLength) {
            showMsg(
              `${f.followUpLabel || f.label || f.question} must be exactly ${rule.exactLength} ${rule.unitLabel}.`,
              true
            );
            return;
          }
          compValues[f.followUpKey] = val;
        }
      } else if (fType !== 'date' && fType !== 'select') {
        const rule = resolveComplianceFieldRule(f, false);
        const val = sanitizeComplianceValue(compValues[fKey] || '', rule);
        if (f.required && !val) {
          showMsg(`${f.label || f.question || fKey} is required.`, true);
          return;
        }
        if (val && rule.exactLength && val.length !== rule.exactLength) {
          showMsg(
            `${f.label || f.question || fKey} must be exactly ${rule.exactLength} ${rule.unitLabel}.`,
            true
          );
          return;
        }
        compValues[fKey] = val;
      }
    }

    for (const doc of docs) {
      if (doc.required && !upDocs[doc.code]?.documentId && !upDocs[doc.code]?.url) {
        showMsg(`Please upload ${doc.label} before submitting.`, true);
        return;
      }
    }

    setSubmittingReqId(reqId);
    showMsg('');
    const res = await submitSellerCategoryUnlockDetails(
      reqId,
      { complianceDetails: compValues, uploadedDocs: upDocs },
      token,
      sellerId
    );
    setSubmittingReqId(null);
    if (!res?.success) {
      showMsg(res?.error || 'Could not submit details for Admin approval.', true);
      return;
    }
    showMsg('Submitted! Payment will unlock once Admin approves your details.', false);
    setExpandedReqId(null);
    await loadRequests();
  };

  const handlePayApproved = async (req) => {
    const targetName =
      req?.resolvedCategoryName ||
      req?.businessContext?.targetCategoryName ||
      req?.requestedName;
    if (!targetName) return;
    showMsg('Opening secure payment checkout...', false);
    const created = await createSellerPlanOrder(
      {
        planId: 'SELLER_ANNUAL',
        role: 'SELLER',
        mode: 'unlock',
        isUnlock: true,
        categories: [targetName],
        unlockRequestId: req.id,
      },
      token
    );
    if (created.success && created.raw?.orderId && created.raw?.keyId) {
      showMsg('');
      setCheckoutState({ order: created.raw, req, targetName });
      return;
    }
    showMsg(created.error || 'Could not create payment order.', true);
  };

  const handleVerified = async (receipt) => {
    const ctx = checkoutState;
    setCheckoutState(null);
    if (!ctx) return;
    showMsg('Verifying payment with server...', false);
    const verified = await verifySellerPlanPayment(
      {
        ...receipt,
        role: 'SELLER',
        mode: 'unlock',
        isUnlock: true,
        categories: [ctx.targetName],
        unlockRequestId: ctx.req.id,
      },
      token
    );
    if (!verified?.success) {
      showMsg(verified?.error || 'Payment verification failed.', true);
      return;
    }
    showMsg(`✓ "${ctx.targetName}" unlocked and active!`, false);
    await loadRequests();
    onUnlocked?.(receipt);
  };

  const unitPrice = Number(planPrice) > 0 ? Number(planPrice) : 365;

  return (
    <View style={s.wrap}>
      {/* Request New Category (Other) Card */}
      <View style={s.card}>
        <View style={s.headRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>+ Other · Request New Category</Text>
            <Text style={s.sub}>
              Can't find your category? Ask Admin to create it. Payment opens only after Admin approves your documents.
            </Text>
          </View>
          <TouchableOpacity
            style={s.toggleBtn}
            onPress={() => setShowOtherForm((v) => !v)}
            activeOpacity={0.85}
          >
            <Text style={s.toggleBtnTxt}>{showOtherForm ? 'Close' : '+ Request'}</Text>
          </TouchableOpacity>
        </View>

        {showOtherForm && (
          <View style={s.formBox}>
            <Text style={s.label}>Category Name *</Text>
            <TextInput
              style={s.input}
              placeholder="e.g. Organic Honey / Microgreens"
              placeholderTextColor="#8B9B91"
              value={otherName}
              onChangeText={setOtherName}
            />
            <Text style={s.label}>Short Description</Text>
            <TextInput
              style={[s.input, { minHeight: 68, textAlignVertical: 'top' }]}
              placeholder="Describe the products you plan to sell..."
              placeholderTextColor="#8B9B91"
              multiline
              value={otherDesc}
              onChangeText={setOtherDesc}
            />
            <TouchableOpacity
              style={[s.submitBtn, submittingOther && { opacity: 0.6 }]}
              disabled={submittingOther}
              onPress={handleSubmitOtherRequest}
              activeOpacity={0.85}
            >
              <Text style={s.submitBtnTxt}>
                {submittingOther ? 'Sending Request...' : 'Send Request to Admin →'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {!!notice && (
          <View style={[s.noticeBox, isErr && s.noticeBoxErr]}>
            <Text style={[s.noticeTxt, isErr && s.noticeTxtErr]}>{notice}</Text>
          </View>
        )}
      </View>

      {/* Active / Past Unlock Requests */}
      {(loading || requests.length > 0) && (
        <View style={s.card}>
          <View style={s.headRow}>
            <Text style={s.title}>My Category Requests ({requests.length})</Text>
            <TouchableOpacity onPress={loadRequests} style={s.refreshBtn}>
              <Text style={s.refreshTxt}>↻ Refresh</Text>
            </TouchableOpacity>
          </View>

          {loading && requests.length === 0 ? (
            <ActivityIndicator size="small" color="#174B35" style={{ marginVertical: 12 }} />
          ) : (
            <View style={{ gap: 10 }}>
              {requests.map((req) => {
                const stageKey = String(req?.businessContext?.stage || 'PENDING_ADMIN_CATEGORY_SETUP').toUpperCase();
                const meta = STAGE_META[stageKey] || STAGE_META.PENDING_ADMIN_CATEGORY_SETUP;
                const reqTitle =
                  req?.resolvedCategoryName ||
                  req?.businessContext?.targetCategoryName ||
                  req?.requestedName ||
                  'Custom Category';
                const canFillDocs = ['AWAITING_SELLER_DETAILS', 'REJECTED'].includes(stageKey);
                const canPay = stageKey === 'APPROVED_FOR_PAYMENT';
                const isExpanded = expandedReqId === req.id;
                const fields = getSchemaFields(req);
                const docs = getRequiredDocs(req);
                const compValues = {
                  ...(req?.businessContext?.complianceDetails || {}),
                  ...(complianceMap[req.id] || {}),
                };
                const upDocs = {
                  ...(req?.businessContext?.uploadedDocs || {}),
                  ...(docsMap[req.id] || {}),
                };

                return (
                  <View key={req.id} style={s.reqCard}>
                    <View style={s.reqTopRow}>
                      <Text style={s.reqTitle} numberOfLines={2}>
                        {reqTitle}
                      </Text>
                      <View
                        style={[
                          s.stagePill,
                          { backgroundColor: meta.bg, borderColor: meta.border },
                        ]}
                      >
                        <Text style={[s.stagePillTxt, { color: meta.color }]}>
                          {meta.label}
                        </Text>
                      </View>
                    </View>
                    <Text style={s.reqHint}>{req?.adminNotes || meta.hint}</Text>

                    {canFillDocs && (
                      <TouchableOpacity
                        style={s.actionBtnOutline}
                        onPress={() => setExpandedReqId(isExpanded ? null : req.id)}
                        activeOpacity={0.85}
                      >
                        <Text style={s.actionBtnOutlineTxt}>
                          {isExpanded ? 'Hide Details Form' : 'Complete Required Fields & Docs →'}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {canFillDocs && isExpanded && (
                      <View style={s.expandBox}>
                        {fields.map((f, fIdx) => {
                          const fKey = f.key || f.id || `fld_${fIdx}`;
                          const fType = String(f.type || 'text').toLowerCase();
                          const label = String(f.label || f.question || fKey);
                          const isYesNo =
                            fType === 'yesno' || fType === 'yes / no' || fType === 'yes/no';

                          if (isYesNo) {
                            const ans = String(compValues[fKey] || 'No');
                            const followRule = resolveComplianceFieldRule(f, true);
                            const followVal = String(compValues[f.followUpKey] || '');
                            return (
                              <View key={fKey} style={{ gap: 6 }}>
                                <Text style={s.label}>
                                  {label}
                                  {f.required ? ' *' : ''}
                                </Text>
                                <View style={s.yesNoRow}>
                                  {['Yes', 'No'].map((opt) => (
                                    <TouchableOpacity
                                      key={opt}
                                      style={[s.yesNoBtn, ans === opt && s.yesNoBtnActive]}
                                      onPress={() =>
                                        setComplianceMap((prev) => ({
                                          ...prev,
                                          [req.id]: { ...(prev[req.id] || {}), [fKey]: opt },
                                        }))
                                      }
                                    >
                                      <Text
                                        style={[
                                          s.yesNoTxt,
                                          ans === opt && s.yesNoTxtActive,
                                        ]}
                                      >
                                        {opt}
                                      </Text>
                                    </TouchableOpacity>
                                  ))}
                                </View>
                                {ans === 'Yes' && !!f.followUpKey && (
                                  <View>
                                    <View style={s.labelRow}>
                                      <Text style={s.label}>
                                        {f.followUpLabel || 'Reference Number'}
                                        {f.required ? ' *' : ''}
                                      </Text>
                                      {followRule.exactLength && (
                                        <Text
                                          style={[
                                            s.counterTxt,
                                            followVal.length === followRule.exactLength &&
                                              s.counterTxtOk,
                                          ]}
                                        >
                                          {followVal.length}/{followRule.exactLength}
                                        </Text>
                                      )}
                                    </View>
                                    <TextInput
                                      style={s.input}
                                      keyboardType={followRule.keyboardType}
                                      maxLength={followRule.exactLength || undefined}
                                      value={followVal}
                                      placeholder={`Enter ${f.followUpLabel || 'number'}`}
                                      placeholderTextColor="#8B9B91"
                                      onChangeText={(txt) =>
                                        setComplianceMap((prev) => ({
                                          ...prev,
                                          [req.id]: {
                                            ...(prev[req.id] || {}),
                                            [f.followUpKey]: sanitizeComplianceValue(txt, followRule),
                                          },
                                        }))
                                      }
                                    />
                                  </View>
                                )}
                              </View>
                            );
                          }

                          const rule = resolveComplianceFieldRule(f, false);
                          const val = String(compValues[fKey] || '');
                          return (
                            <View key={fKey}>
                              <View style={s.labelRow}>
                                <Text style={s.label}>
                                  {label}
                                  {f.required ? ' *' : ''}
                                </Text>
                                {rule.exactLength && (
                                  <Text
                                    style={[
                                      s.counterTxt,
                                      val.length === rule.exactLength && s.counterTxtOk,
                                    ]}
                                  >
                                    {val.length}/{rule.exactLength}
                                  </Text>
                                )}
                              </View>
                              <TextInput
                                style={s.input}
                                keyboardType={rule.keyboardType}
                                maxLength={rule.exactLength || undefined}
                                value={val}
                                placeholder={`Enter ${label}`}
                                placeholderTextColor="#8B9B91"
                                onChangeText={(txt) =>
                                  setComplianceMap((prev) => ({
                                    ...prev,
                                    [req.id]: {
                                      ...(prev[req.id] || {}),
                                      [fKey]: sanitizeComplianceValue(txt, rule),
                                    },
                                  }))
                                }
                              />
                            </View>
                          );
                        })}

                        {docs.map((doc) => (
                          <DocumentUploader
                            key={doc.code}
                            title={doc.label}
                            description={doc.description}
                            documentType={doc.code}
                            required={doc.required}
                            token={token}
                            uploadedDoc={upDocs[doc.code] || null}
                            onUploadStart={() =>
                              setUploadingMap((prev) => ({
                                ...prev,
                                [`${req.id}_${doc.code}`]: true,
                              }))
                            }
                            onUploadEnd={() =>
                              setUploadingMap((prev) => ({
                                ...prev,
                                [`${req.id}_${doc.code}`]: false,
                              }))
                            }
                            onUploadSuccess={(info) =>
                              setDocsMap((prev) => ({
                                ...prev,
                                [req.id]: { ...(prev[req.id] || {}), [doc.code]: info },
                              }))
                            }
                            onRemove={() =>
                              setDocsMap((prev) => {
                                const next = { ...(prev[req.id] || {}) };
                                delete next[doc.code];
                                return { ...prev, [req.id]: next };
                              })
                            }
                          />
                        ))}

                        <TouchableOpacity
                          style={[
                            s.submitBtn,
                            (submittingReqId === req.id ||
                              Object.keys(uploadingMap).some(
                                (k) => k.startsWith(`${req.id}_`) && uploadingMap[k]
                              )) && { opacity: 0.6 },
                          ]}
                          disabled={
                            submittingReqId === req.id ||
                            Object.keys(uploadingMap).some(
                              (k) => k.startsWith(`${req.id}_`) && uploadingMap[k]
                            )
                          }
                          onPress={() => handleSubmitDetails(req)}
                        >
                          <Text style={s.submitBtnTxt}>
                            {submittingReqId === req.id
                              ? 'Submitting...'
                              : 'Submit for Final Admin Approval →'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {canPay && (
                      <TouchableOpacity
                        style={s.payBtn}
                        onPress={() => handlePayApproved(req)}
                        activeOpacity={0.85}
                      >
                        <Text style={s.payBtnTxt}>Pay ₹{unitPrice} &amp; Unlock Now →</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      )}

      {checkoutState?.order && (
        <BuyerCheckout
          order={checkoutState.order}
          planName={`${checkoutState.targetName} Unlock`}
          onResult={handleVerified}
          onCancel={(msg) => {
            setCheckoutState(null);
            if (msg) showMsg(msg, true);
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    gap: 10,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0B311E',
  },
  sub: {
    fontSize: 12,
    color: '#586B5E',
    marginTop: 2,
    lineHeight: 17,
  },
  toggleBtn: {
    backgroundColor: '#174B35',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  toggleBtnTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  formBox: {
    backgroundColor: '#F6FBF2',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D5E5C7',
    padding: 12,
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#174B35',
    marginBottom: 2,
  },
  counterTxt: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
  },
  counterTxtOk: {
    color: '#15803D',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CDE0C0',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13,
    color: '#152B1E',
  },
  submitBtn: {
    backgroundColor: '#174B35',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  submitBtnTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  noticeBox: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    padding: 9,
  },
  noticeBoxErr: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  noticeTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  noticeTxtErr: {
    color: '#991B1B',
  },
  refreshBtn: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D5E5C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#F3F9EE',
  },
  refreshTxt: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#174B35',
  },
  reqCard: {
    borderWidth: 1,
    borderColor: '#DCE8D2',
    backgroundColor: '#FAFDFA',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  reqTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  reqTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0B311E',
    flex: 1,
  },
  stagePill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  stagePillTxt: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  reqHint: {
    fontSize: 12,
    color: '#586B5E',
    lineHeight: 17,
  },
  actionBtnOutline: {
    borderWidth: 1.5,
    borderColor: '#174B35',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  actionBtnOutlineTxt: {
    color: '#174B35',
    fontSize: 12.5,
    fontWeight: '800',
  },
  expandBox: {
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#E1EED8',
  },
  yesNoRow: {
    flexDirection: 'row',
    gap: 8,
  },
  yesNoBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CDE0C0',
    borderRadius: 9,
    paddingVertical: 7,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  yesNoBtnActive: {
    backgroundColor: '#174B35',
    borderColor: '#174B35',
  },
  yesNoTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#174B35',
  },
  yesNoTxtActive: {
    color: '#FFFFFF',
  },
  payBtn: {
    backgroundColor: '#4F9E1E',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  payBtnTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});

