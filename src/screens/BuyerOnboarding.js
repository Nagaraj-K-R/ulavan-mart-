import { buyerClassifications } from './classificationFields';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BrandLogo } from '../components/landing/LandingNavbar';
import BuyerCheckout from '../components/BuyerCheckout';
import DocumentUploader from '../components/DocumentUploader';
import SellerOnboardingStep1 from '../components/onboarding/SellerOnboardingStep1';
import { getBaseUrl } from '../config/api';
import { fetchLiveUser, getSessionCache } from '../services/authService';
import { resolveRoleApproval } from '../services/approvalStatus';
import {
  DEFAULT_BUYER_CLASSIFICATIONS,
  DEFAULT_SELLER_CLASSIFICATIONS,
  fetchLiveClassifications,
  findClassificationObject,
  formatDocumentTypeLabel,
  getSelectedComplianceQuestions,
  normalizeClassificationItem,
  resolveBuyerVerificationDocuments,
  resolveComplianceFieldRule,
  resolveSellerVerificationDocuments,
  sanitizeComplianceValue,
} from '../services/categorySyncService';
import { sellerPlan } from '../services/sellerOnboarding';
import {
  fetchLiveMembershipPlans,
  saveSellerUploadedDocsCache,
} from '../services/sellerPortalApi';
import {
  INDIAN_STATES,
  getDistrictOptions,
  findStateForDistrict,
} from '../utils/indiaLocations';

const STEP_ICONS = [
  require('../../assets/images/onboarding-step-1.png'),
  require('../../assets/images/onboarding-step-2.png'),
  require('../../assets/images/onboarding-step-3.png'),
  require('../../assets/images/onboarding-step-4.png'),
  require('../../assets/images/onboarding-step-4.png'),
];

const steps = ['Profile', 'Documents', 'Review', 'Approval', 'Payment'];
const types = ['Individual', 'Business', 'Manufacturer', 'Reseller', 'Other'];
const proofs = [
  ['Identity Proof (Aadhaar Card / Voter ID / PAN)', 'Government identity proof of the account owner or registered business.', 'ID_PROOF'],
];
const individualBuyerProofs = [
  ['Aadhaar Card', 'Upload your Aadhaar Card (Front & Back) or valid Government ID proof.', 'AADHAAR_CARD'],
  ['PAN Card', 'Upload your PAN Card proof document.', 'PAN_CARD'],
];
const benefits = [
  '100% Verified Buyer & Procurement Badge',
  'Direct phone & WhatsApp contact with farmers',
  'Direct access to farmer harvest produce listings',
  'Create procurement requests & bulk RFQs',
  'Zero middleman brokerage & trade commission'
];
const titles = ['Buyer profile', 'Verification Documents', 'Review & Submit', 'Admin Approval', 'Buyer Verified Plan'];
const subtitles = [
  'Choose your type, then enter your details.',
  'Upload required verification documents (PDF, JPG, PNG up to 5 MB).',
  'Verify your tailored profile details before submitting for Admin verification.',
  'Your onboarding details are under Admin verification. Once approved, Stage 5 Payment will unlock.',
  'Full 1-year verified access to connect directly with certified agricultural producers.'
];
const green = '#174B35';

function Action({ children, onPress, secondary, disabled }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[secondary ? s.link : s.button, disabled && { opacity: 0.5 }]}
    >
      <Text style={secondary ? s.linkText : s.buttonText}>{children}</Text>
    </Pressable>
  );
}

function getUploadedDocForProof(filesMap, name, code) {
  if (!filesMap || typeof filesMap !== 'object') return null;
  if (name && filesMap[name]?.documentId) return filesMap[name];
  const upperCode = String(code || '').trim().toUpperCase();
  if (upperCode && filesMap[upperCode]?.documentId) return filesMap[upperCode];
  const matched = Object.values(filesMap).find((doc) => {
    if (!doc || !doc.documentId) return false;
    const dt = String(doc.documentType || '').trim().toUpperCase();
    return Boolean(upperCode && dt === upperCode);
  });
  return matched || null;
}

function mergeRemoteDocuments(rawDocsMap, verifiedDocsList = []) {
  const out = {};
  if (Array.isArray(verifiedDocsList)) {
    for (const d of verifiedDocsList) {
      if (!d || (!d.id && !d.documentId)) continue;
      const docId = d.documentId || d.id;
      const docType = String(d.documentType || d.type || 'UPLOADED_DOCUMENT').trim().toUpperCase();
      out[docType] = {
        documentId: docId,
        documentType: docType,
        fileName: d.fileName || d.name || docType,
        fileSize: Number(d.fileSize || 0),
        mimeType: d.mimeType || '',
        url: d.url || d.fileUrl || d.previewUrl || '',
        status: d.status || 'UPLOADED',
      };
    }
  }
  if (rawDocsMap && typeof rawDocsMap === 'object' && !Array.isArray(rawDocsMap)) {
    for (const [k, v] of Object.entries(rawDocsMap)) {
      if (!v || typeof v !== 'object') continue;
      const docId = v.documentId || v.id;
      if (!docId) continue;
      const docType = String(v.documentType || v.type || k || 'UPLOADED_DOCUMENT').trim().toUpperCase();
      out[k] = {
        ...v,
        documentId: docId,
        documentType: docType,
        fileName: v.fileName || v.name || k,
        fileSize: Number(v.fileSize || 0),
        mimeType: v.mimeType || '',
        url: v.url || v.fileUrl || v.previewUrl || '',
      };
    }
  }
  return out;
}

function computeTwoStageOtherState({ approvalInfo, isSeller, isApproved, isDeclined }) {
  const catReq = approvalInfo?.categoryRequest || null;
  const mapping = approvalInfo?.resolvedCategoryMapping || null;
  const catReqStatus = String(catReq?.status || '').trim().toUpperCase();
  const mappingStage = String(mapping?.stage || '').trim().toUpperCase();
  const statusNorm = String(approvalInfo?.status || '').trim().toLowerCase();
  const resolvedName = String(
    mapping?.resolvedCategoryName || catReq?.resolvedCategoryName || ''
  ).trim();
  const resolvedCategoryId = String(
    mapping?.resolvedCategoryId || catReq?.resolvedCategoryId || ''
  ).trim();
  const expectedAwaitingStage = isSeller ? 'AWAITING_SELLER_DETAILS' : 'AWAITING_BUYER_DETAILS';
  const isStage1OtherPending =
    !isApproved && !isDeclined && Boolean(catReq) && catReqStatus === 'PENDING' && !resolvedName;
  const isAwaitingStage2 =
    !isApproved &&
    !isDeclined &&
    Boolean(resolvedName) &&
    (mappingStage === expectedAwaitingStage ||
      statusNorm === 'details required' ||
      (['APPROVED_NEW', 'MAPPED_EXISTING'].includes(catReqStatus) &&
        mappingStage !== 'STAGE_2_SUBMITTED' &&
        mappingStage !== 'FINAL_APPROVED'));
  const isStage2WaitingFinal =
    !isApproved && !isDeclined && mappingStage === 'STAGE_2_SUBMITTED';

  return {
    resolvedName,
    resolvedCategoryId,
    catReqStatus,
    mappingStage,
    isStage1OtherPending,
    isAwaitingStage2,
    isStage2WaitingFinal,
  };
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  numeric,
  maxLength,
  required,
  select,
  autoCapitalize,
  helperText,
  helperValid,
}) {
  return (
    <View style={s.field}>
      <Text style={s.label}>
        {label}
        {required && <Text style={{ color: '#dc2838' }}> *</Text>}
      </Text>
      {select ? (
        <Pressable style={[s.input, s.row]} accessibilityRole="button" accessibilityLabel={label} onPress={select}>
          <Text style={[s.value, !value && { color: '#85909c' }]}>
            {value || placeholder || 'Select an option'}
          </Text>
          <Text style={s.chevron}>⌄</Text>
        </Pressable>
      ) : (
        <TextInput
          style={s.input}
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          placeholderTextColor="#85909c"
          placeholder={placeholder}
          keyboardType={numeric ? 'number-pad' : 'default'}
          autoCapitalize={autoCapitalize}
          maxLength={maxLength ?? (numeric ? 6 : undefined)}
        />
      )}
      {helperText ? (
        <Text style={[s.ruleHint, helperValid && s.ruleHintValid]}>{helperText}</Text>
      ) : null}
    </View>
  );
}

function ReviewIcon({ name, color = green }) {
  if (name === 'card') {
    return (
      <View style={[ri.cardBox, { borderColor: color }]}>
        <View style={[ri.cardStripe, { backgroundColor: color }]} />
        <View style={ri.cardDots}>
          <View style={[ri.cardDot, { backgroundColor: color }]} />
          <View style={[ri.cardDot, { backgroundColor: color }]} />
        </View>
      </View>
    );
  }
  if (name === 'building') {
    return (
      <View style={[ri.building, { borderColor: color }]}>
        <View style={ri.winRow}>
          <View style={[ri.win, { backgroundColor: color }]} />
          <View style={[ri.win, { backgroundColor: color }]} />
        </View>
        <View style={ri.winRow}>
          <View style={[ri.win, { backgroundColor: color }]} />
          <View style={[ri.win, { backgroundColor: color }]} />
        </View>
        <View style={[ri.door, { borderColor: color }]} />
      </View>
    );
  }
  if (name === 'shield') {
    return (
      <View style={[ri.shield, { borderColor: color }]}>
        <Text style={[ri.shieldTick, { color }]}>✓</Text>
      </View>
    );
  }
  if (name === 'pin') {
    return (
      <View style={ri.pinWrap}>
        <View style={[ri.pinCircle, { borderColor: color }]}>
          <View style={[ri.pinDot, { borderColor: color }]} />
        </View>
        <View style={[ri.pinTip, { borderColor: color }]} />
      </View>
    );
  }
  if (name === 'mail') {
    return (
      <View style={[ri.mailBox, { borderColor: color }]}>
        <View style={[ri.mailFlap, { borderColor: color }]} />
      </View>
    );
  }
  if (name === 'phone') {
    return (
      <View style={[ri.phoneBox, { borderColor: color }]}>
        <View style={[ri.phoneBtn, { backgroundColor: color }]} />
      </View>
    );
  }
  if (name === 'user') {
    return (
      <View style={ri.userWrap}>
        <View style={[ri.userHead, { borderColor: color }]} />
        <View style={[ri.userBody, { borderColor: color }]} />
      </View>
    );
  }
  if (name === 'home') {
    return (
      <View style={ri.homeWrap}>
        <View style={[ri.homeRoof, { borderColor: color }]} />
        <View style={[ri.homeBase, { borderColor: color }]} />
      </View>
    );
  }
  return (
    <View style={[ri.docBox, { borderColor: color }]}>
      <View style={[ri.docLine, { backgroundColor: color }]} />
      <View style={[ri.docLine, { width: 7, backgroundColor: color }]} />
    </View>
  );
}

function Detail({ label, value, icon }) {
  return (
    <View style={s.detail}>
      {Boolean(icon) && (
        <View style={s.detailIconBox}>
          <ReviewIcon name={icon} />
        </View>
      )}
      <View style={s.detailTextCol}>
        <Text style={s.detailLabel}>{label}</Text>
        <Text style={s.detailValue}>{value || '—'}</Text>
      </View>
    </View>
  );
}

function getClassificationReviewRows({
  isSeller,
  profile,
  sellerTypes = [],
  fieldValues,
  businessName = '',
  complianceQuestions = [],
  answers = {},
}) {
  const locationLabel = isSeller ? 'Farm / Unit Location' : 'Operating Location';
  const locationValue = [profile.district, profile.state].filter(Boolean).join(', ') || '—';
  const addressParts = [profile.address, profile.city, profile.pinCode].filter(Boolean);
  const rows = [];

  if (!isSeller) {
    if (businessName) {
      rows.push({ label: 'Business / Organization / Shop Name', value: businessName, icon: 'building' });
    }
    for (const q of complianceQuestions) {
      const val = String(answers[q.answerKey] || '').trim();
      const followUp = String(answers[`${q.answerKey}_followUp`] || '').trim();
      if (val) {
        rows.push({
          label: q.question,
          value: val === 'Yes' && followUp ? `${val} (${followUp})` : val,
          icon: 'doc',
        });
      }
    }
  } else {
    const activeRoles = sellerTypes.length > 0 ? sellerTypes : (profile.sellerType ? [profile.sellerType] : []);
    rows.push({
      label: 'Business / Farm / Enterprise',
      value: businessName || fieldValues.otherSellerName || fieldValues.farmerFarmName || '—',
      icon: 'building',
    });
    rows.push({
      label: 'Selected Classifications',
      value: activeRoles.length > 0 ? activeRoles.join(', ') : '—',
      icon: 'shield',
    });
    for (const q of complianceQuestions) {
      const val = String(answers[q.answerKey] || '').trim();
      const followUp = String(answers[`${q.answerKey}_followUp`] || '').trim();
      if (val) {
        rows.push({
          label: q.question,
          value: val === 'Yes' && followUp ? `${val} (${followUp})` : val,
          icon: 'doc',
        });
      }
    }
  }

  rows.push({
    label: 'Aadhaar Number',
    value: profile.aadhaarNumber || '—',
    icon: 'card',
  });
  rows.push({ label: locationLabel, value: locationValue, icon: 'pin' });
  if (addressParts.length > 0) {
    rows.push({ label: 'Street Address', value: addressParts.join(', '), icon: 'home' });
  }
  return rows;
}

export default function BuyerOnboarding({
  user,
  token,
  isSeller = false,
  initialStep = 1,
  unlockCategory = null,
  isUnlockMode = false,
  onChangeRole,
  onSwitchRole,
  onLogout,
  onComplete,
}) {
  const initialApproved = !isUnlockMode && Boolean(isSeller ? user?.sellerApproved : user?.buyerApproved);
  const initialOnboarded = !isUnlockMode && Boolean(isSeller ? user?.sellerOnboarded : user?.buyerOnboarded);
  const resolvedStartStep = (() => {
    const reqStep = Number(initialStep || 1);
    if (reqStep >= 1 && reqStep <= 5 && reqStep > 1) {
      return Math.min(4, Math.max(0, reqStep - 1));
    }
    if (initialApproved) return 4;
    if (initialOnboarded) return 3;
    return 0;
  })();
  const [step, setStep] = useState(resolvedStartStep);
  const [livePlanPrices, setLivePlanPrices] = useState({ sellerAnnual: 365, buyerAnnual: 365 });
  const [approvalInfo, setApprovalInfo] = useState({
    onboarded: Boolean(isSeller ? user?.sellerOnboarded : user?.buyerOnboarded),
    approved: Boolean(isSeller ? user?.sellerApproved : user?.buyerApproved),
    paid: !isUnlockMode && Boolean(isSeller ? user?.sellerPaid : user?.buyerPaid),
    status: (isSeller ? user?.sellerStatus : user?.buyerStatus) || 'Pending Review',
    comments: '',
    applicationId: '',
    categoryRequest: null,
    resolvedCategoryMapping: null,
    connectedCategories: [],
    refreshing: false,
  });
  const initialDistrict =
    (isSeller ? user?.sellerData?.district : user?.buyerData?.district) || '';
  const initialState =
    (isSeller ? user?.sellerData?.state : user?.buyerData?.state) ||
    findStateForDistrict(initialDistrict) ||
    '';
  const [profile, setProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    mobile: user?.mobile || '',
    aadhaarNumber:
      (isSeller ? user?.sellerData?.aadhaarNumber : user?.buyerData?.aadhaarNumber) ||
      user?.aadhaarNumber ||
      '',
    buyerType: user?.buyerData?.buyerType || 'Individual',
    sellerType: user?.sellerData?.sellerType || '',
    address:
      (isSeller ? user?.sellerData?.farmAddress : user?.buyerData?.address) || '',
    state: initialState,
    district: initialDistrict,
    city:
      (isSeller ? user?.sellerData?.village : user?.buyerData?.city) || '',
    pinCode:
      (isSeller ? user?.sellerData?.pinCode : user?.buyerData?.pinCode) || '',
  });
  const [sellerBusinessName, setSellerBusinessName] = useState(
    user?.sellerData?.farmerFarmName ||
    user?.sellerData?.otherSellerName ||
    user?.sellerData?.businessName ||
    ''
  );
  const [sellerTypes, setSellerTypes] = useState(() => {
    const existing = Array.isArray(user?.unlockedCategories) && user.unlockedCategories.length > 0
      ? user.unlockedCategories
      : Array.isArray(user?.sellerTypes) && user.sellerTypes.length > 0
        ? user.sellerTypes
        : Array.isArray(user?.sellerData?.sellerTypes) && user.sellerData.sellerTypes.length > 0
          ? user.sellerData.sellerTypes
          : [];
    if (isUnlockMode && unlockCategory) {
      return existing.includes(unlockCategory) ? existing : [...existing, unlockCategory];
    }
    return existing;
  });
  const [liveSellerCategories, setLiveSellerCategories] = useState(DEFAULT_SELLER_CLASSIFICATIONS);
  const [liveBuyerCategories, setLiveBuyerCategories] = useState(DEFAULT_BUYER_CLASSIFICATIONS);
  const [isSyncingCategories, setIsSyncingCategories] = useState(false);
  const [categorySyncSource, setCategorySyncSource] = useState('default');
  const [showMultiRoleModal, setShowMultiRoleModal] = useState(false);
  const [answers, setAnswers] = useState({});
  const [files, setFiles] = useState({});
  const [uploadingDocs, setUploadingDocs] = useState({});
  const [certified, setCertified] = useState(false);
  const [selector, setSelector] = useState(null);
  const [selectorSearch, setSelectorSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [verifiedLiveUser, setVerifiedLiveUser] = useState(null);
  const [hydratingDraft, setHydratingDraft] = useState(true);
  const draftHydratedRef = useRef(false);
  const lock = useRef(false);
  const scroller = useRef(null);

  const activeToken = token || getSessionCache()?.token || null;

  useEffect(() => {
    fetchLiveMembershipPlans(activeToken)
      .then((res) => {
        if (res?.success) {
          setLivePlanPrices({
            sellerAnnual: res.sellerAnnual || 365,
            buyerAnnual: res.buyerAnnual || 365,
          });
        }
      })
      .catch(() => { });
  }, [activeToken]);
  const draftStorageKey = `@ulavan_onboarding_draft_v1_${isSeller ? 'seller' : 'buyer'}_${String(
    user?.id || user?.email || 'guest'
  ).toLowerCase()}`;

  const syncAdminCategories = useCallback(async () => {
    setIsSyncingCategories(true);
    try {
      const targetRole = isSeller ? 'seller' : 'buyer';
      const result = await fetchLiveClassifications({
        role: targetRole,
        token: activeToken,
      });
      if (result.success) {
        if (isSeller) {
          setLiveSellerCategories(result.allCategories);
          if (Array.isArray(result.activeCategories) && result.activeCategories.length > 0) {
            const activeSet = new Set();
            for (const c of result.activeCategories) {
              if (c.name) activeSet.add(String(c.name).trim().toLowerCase());
              if (c.code) activeSet.add(String(c.code).trim().toLowerCase());
              if (c.id) activeSet.add(String(c.id).trim().toLowerCase());
            }
            setSellerTypes((prev) =>
              prev.filter(
                (selected) =>
                  String(selected || '').trim().toLowerCase() === 'other' ||
                  activeSet.has(String(selected).trim().toLowerCase())
              )
            );
          }
        } else {
          setLiveBuyerCategories(result.allCategories);
          if (Array.isArray(result.activeCategories) && result.activeCategories.length > 0) {
            setProfile((prev) => {
              if (String(prev.buyerType || '').trim().toLowerCase() === 'other') {
                return prev; // Preserve virtual "Other" selection across live category refreshes
              }
              const match = findClassificationObject(prev.buyerType, result.activeCategories);
              if (match) return prev;
              const first = result.activeCategories[0];
              return { ...prev, buyerType: first.code || first.name || 'Individual' };
            });
          }
        }
        setCategorySyncSource(result.source || 'default');
        return result;
      }
      return null;
    } finally {
      setIsSyncingCategories(false);
    }
  }, [isSeller, activeToken]);

  useEffect(() => {
    syncAdminCategories();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncAdminCategories();
      }
    });
    return () => {
      sub?.remove?.();
    };
  }, [syncAdminCategories]);

  // Hydrate previously filled onboarding details & live 2-stage approval status strictly from PostgreSQL
  useEffect(() => {
    let active = true;
    async function hydrateSavedOnboarding() {
      setHydratingDraft(true);
      try {
        const roleKey = isSeller ? 'seller' : 'buyer';
        const authHeaders = {
          Authorization: `Bearer ${activeToken}`,
          'Content-Type': 'application/json',
        };
        const [liveRes, roleProfileRes, onboardingStatusRes] = await Promise.all([
          activeToken ? fetchLiveUser(activeToken).catch(() => null) : Promise.resolve(null),
          activeToken
            ? fetch(`${getBaseUrl()}/api/v1/${roleKey}/profile?_t=${Date.now()}`, { headers: authHeaders })
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null)
            : Promise.resolve(null),
          activeToken
            ? fetch(`${getBaseUrl()}/api/v1/onboarding/draft?role=${roleKey}&_t=${Date.now()}`, { headers: authHeaders })
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null)
            : Promise.resolve(null),
        ]);

        if (!active) return;

        const remoteUser = liveRes?.success ? liveRes.data : null;
        const draftData = onboardingStatusRes?.data || null;
        const appId = draftData?.applicationId || '';
        let appData = null;
        if (activeToken) {
          const appQuery = appId
            ? `applicationId=${encodeURIComponent(appId)}&_t=${Date.now()}`
            : `_t=${Date.now()}`;
          const appRes = await fetch(
            `${getBaseUrl()}/api/v1/applications/status?${appQuery}`,
            { headers: authHeaders }
          )
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null);
          appData = appRes?.data || appRes?.application || null;
        }
        if (!active) return;

        const remoteDraftRoleData = isSeller ? draftData?.sellerData : draftData?.buyerData;
        const remoteRoleData = {
          ...(remoteDraftRoleData && typeof remoteDraftRoleData === 'object' ? remoteDraftRoleData : {}),
          ...((isSeller ? remoteUser?.sellerData : remoteUser?.buyerData) || {}),
          ...(roleProfileRes?.data?.profile || roleProfileRes?.data || {}),
        };

        const resolvedCatMapping =
          appData?.resolvedCategoryMapping ||
          draftData?.resolvedCategoryMapping ||
          (isSeller ? remoteUser?.sellerResolvedCategoryMapping : remoteUser?.buyerResolvedCategoryMapping) ||
          null;
        const resolvedCatReq =
          appData?.categoryRequest ||
          draftData?.categoryRequest ||
          null;
        const resolvedConnectedCats = Array.isArray(appData?.connectedCategories)
          ? appData.connectedCategories
          : Array.isArray(remoteDraftRoleData?.connectedCategories)
            ? remoteDraftRoleData.connectedCategories
            : [];

        const hasRemoteData = Boolean(
          appId ||
          resolvedCatReq ||
          resolvedCatMapping ||
          remoteRoleData.businessName ||
          remoteRoleData.farmerFarmName ||
          remoteRoleData.district ||
          (Array.isArray(remoteRoleData.sellerTypes) && remoteRoleData.sellerTypes.length > 0) ||
          (Array.isArray(draftData?.selectedSellerTypes) && draftData.selectedSellerTypes.length > 0)
        );

        if (hasRemoteData) {
          const restoredDistrict =
            remoteRoleData?.district && remoteRoleData.district !== 'Not specified'
              ? remoteRoleData.district
              : profile.district;
          const restoredState =
            remoteRoleData?.state ||
            findStateForDistrict(restoredDistrict) ||
            profile.state;
          const restoredBuyerType =
            (!isSeller &&
              (resolvedCatMapping?.resolvedCategoryName ||
                draftData?.buyerType ||
                remoteRoleData?.buyerType ||
                appData?.buyerType)) ||
            profile.buyerType;
          const mergedProfile = {
            name: remoteUser?.name || profile.name,
            email: remoteUser?.email || profile.email,
            mobile: remoteUser?.mobile || profile.mobile,
            aadhaarNumber: String(
              remoteRoleData?.aadhaarNumber ||
              remoteUser?.aadhaarNumber ||
              profile.aadhaarNumber ||
              ''
            )
              .replace(/\D/g, '')
              .slice(0, 12),
            buyerType: restoredBuyerType,
            sellerType:
              (isSeller &&
                (resolvedCatMapping?.resolvedCategoryName ||
                  remoteRoleData?.sellerType)) ||
              profile.sellerType,
            address:
              remoteRoleData?.farmAddress ||
              remoteRoleData?.address ||
              profile.address,
            state: restoredState,
            district: restoredDistrict,
            city:
              remoteRoleData?.village ||
              remoteRoleData?.city ||
              profile.city,
            pinCode: remoteRoleData?.pinCode || profile.pinCode,
          };
          setProfile(mergedProfile);

          const restoredBiz =
            remoteRoleData?.businessName ||
            remoteRoleData?.farmerFarmName ||
            remoteRoleData?.otherSellerName ||
            '';
          if (restoredBiz) setSellerBusinessName(restoredBiz);

          if (isSeller && !isUnlockMode) {
            const rawTypes =
              Array.isArray(draftData?.selectedSellerTypes) && draftData.selectedSellerTypes.length > 0
                ? draftData.selectedSellerTypes
                : Array.isArray(remoteRoleData?.sellerTypes) && remoteRoleData.sellerTypes.length > 0
                  ? remoteRoleData.sellerTypes
                  : [];
            let normalizedTypes = rawTypes.filter(Boolean);
            if (resolvedCatMapping?.resolvedCategoryName) {
              normalizedTypes = normalizedTypes.filter(
                (t) => String(t || '').trim().toLowerCase() !== 'other'
              );
              const resolvedName = String(resolvedCatMapping.resolvedCategoryName).trim();
              if (
                !normalizedTypes.some(
                  (t) => String(t || '').trim().toLowerCase() === resolvedName.toLowerCase()
                )
              ) {
                normalizedTypes.push(resolvedName);
              }
            }
            if (normalizedTypes.length > 0) setSellerTypes(normalizedTypes);
          }

          const hydratedAnswers = {
            ...(remoteDraftRoleData && typeof remoteDraftRoleData === 'object' ? remoteDraftRoleData : {}),
            ...(remoteRoleData?.onboardingDetails && typeof remoteRoleData.onboardingDetails === 'object'
              ? remoteRoleData.onboardingDetails
              : {}),
            ...(remoteRoleData?.complianceAnswers && typeof remoteRoleData.complianceAnswers === 'object'
              ? remoteRoleData.complianceAnswers
              : {}),
            ...(resolvedCatReq?.requestedName
              ? {
                  otherCategoryName: resolvedCatReq.requestedName,
                  otherCategory: resolvedCatReq.requestedName,
                }
              : {}),
            ...(resolvedCatReq?.description
              ? {
                  otherCategoryDescription: resolvedCatReq.description,
                  otherPurpose: resolvedCatReq.description,
                }
              : {}),
          };
          if (Object.keys(hydratedAnswers).length > 0) {
            setAnswers((prev) => ({ ...hydratedAnswers, ...prev }));
          }

          const hydratedDocs = mergeRemoteDocuments(
            draftData?.documents,
            appData?.verifiedDocuments
          );
          if (Object.keys(hydratedDocs).length > 0) {
            setFiles((prev) => ({ ...hydratedDocs, ...prev }));
          }

          const remoteOnboarded = Boolean(
            isSeller
              ? remoteUser?.sellerOnboarded || appData?.overallStatus && appData.overallStatus !== 'PAYMENT_PENDING'
              : remoteUser?.buyerOnboarded || appData?.overallStatus && appData.overallStatus !== 'PAYMENT_PENDING'
          );
          const remoteApproved = Boolean(
            isSeller
              ? (remoteUser?.sellerApproved || appData?.sellerApproved)
              : (remoteUser?.buyerApproved || appData?.buyerApproved)
          );
          const remotePaid = Boolean(
            isSeller
              ? (remoteUser?.sellerPaid || appData?.sellerPaid)
              : (remoteUser?.buyerPaid || appData?.buyerPaid)
          );
          const remoteStatus =
            (isSeller
              ? (appData?.sellerStatus || remoteUser?.sellerStatus)
              : (appData?.buyerStatus || remoteUser?.buyerStatus)) ||
            (resolvedCatMapping &&
            ['AWAITING_SELLER_DETAILS', 'AWAITING_BUYER_DETAILS'].includes(
              String(resolvedCatMapping.stage || '').toUpperCase()
            )
              ? 'Details Required'
              : '') ||
            'Pending Review';
          const isOnboarded =
            !isUnlockMode &&
            Boolean(
              remoteOnboarded ||
                resolvedCatMapping ||
                (isSeller ? user?.sellerOnboarded : user?.buyerOnboarded)
            );

          setApprovalInfo((prev) => ({
            ...prev,
            onboarded: isOnboarded || prev.onboarded,
            approved: Boolean(remoteApproved),
            paid: !isUnlockMode && Boolean(remotePaid),
            status: remoteStatus || prev.status || 'Pending Review',
            comments: appData?.adminComments || resolvedCatReq?.adminNotes || prev.comments,
            applicationId: appId || prev.applicationId,
            categoryRequest: resolvedCatReq || prev.categoryRequest,
            resolvedCategoryMapping: resolvedCatMapping || prev.resolvedCategoryMapping,
            connectedCategories:
              resolvedConnectedCats.length > 0 ? resolvedConnectedCats : prev.connectedCategories,
            refreshing: false,
          }));

          // If PostgreSQL already confirms BOTH Approved & Paid, go straight to active dashboard
          if (!isUnlockMode && remotePaid && remoteApproved) {
            const { redirectTo: _cRedir, ...cleanCacheUser } = getSessionCache()?.user || {};
            const { redirectTo: _uRedir, ...cleanPropUser } = user || {};
            const { redirectTo: _rRedir, ...cleanRemoteUser } = remoteUser || {};
            const activePayload = {
              ...cleanCacheUser,
              ...cleanPropUser,
              ...cleanRemoteUser,
              ...(isSeller
                ? { sellerOnboarded: true, sellerApproved: true, sellerPaid: true, sellerStatus: remoteStatus || 'Approved' }
                : { buyerOnboarded: true, buyerApproved: true, buyerPaid: true, buyerStatus: remoteStatus || 'Approved' }),
            };
            const cache = getSessionCache();
            if (cache?.user) cache.user = { ...cache.user, ...activePayload };
            if (onComplete) {
              onComplete(activePayload);
              return;
            }
          }

          if (
            resolvedCatMapping ||
            ['APPROVED_NEW', 'MAPPED_EXISTING'].includes(
              String(resolvedCatReq?.status || '').toUpperCase()
            )
          ) {
            syncAdminCategories().catch(() => null);
          }

          if (!isUnlockMode && (isOnboarded || remoteApproved)) {
            const reqStep = Number(initialStep || 1);
            if (reqStep === 5 && remoteApproved) {
              setStep(4);
            } else {
              setStep(3);
            }
          }
        }
      } finally {
        if (active) {
          draftHydratedRef.current = true;
          setHydratingDraft(false);
        }
      }
    }

    hydrateSavedOnboarding();
    return () => {
      active = false;
    };
  }, [draftStorageKey, activeToken, isSeller, isUnlockMode]);

  // Onboarding state is stored strictly in PostgreSQL via backend APIs (no local draft persistence).

  const isUploadingAny = Object.keys(uploadingDocs).length > 0;
  const activeBuyerCategories = liveBuyerCategories.filter((c) => c && c.status !== 'Inactive');
  const buyerCategoryPickerItems = activeBuyerCategories.some(
    (c) =>
      String(c.name || c.code || '').trim().toLowerCase() === 'other' ||
      String(c.id || '').trim().toUpperCase() === 'OTHER'
  )
    ? activeBuyerCategories
    : [
        ...activeBuyerCategories,
        {
          id: 'OTHER',
          name: 'Other',
          code: 'Other',
          description: 'Request a custom buyer classification (Admin review before payment)',
          subcategories: [],
          requiresBusinessName: true,
          status: 'Active',
        },
      ];
  const isOtherBuyerSelected =
    !isSeller && String(profile.buyerType || '').trim().toLowerCase() === 'other';
  const selectedBuyerCategoryObj = !isSeller
    ? isOtherBuyerSelected
      ? null
      : findClassificationObject(profile.buyerType, activeBuyerCategories) || activeBuyerCategories[0] || null
    : null;
  const selectedBuyerDisplayLabel = isOtherBuyerSelected
    ? 'Other'
    : selectedBuyerCategoryObj
      ? selectedBuyerCategoryObj.name || selectedBuyerCategoryObj.code
      : profile.buyerType;
  const showBuyerBusinessNameField =
    !isSeller &&
    (isOtherBuyerSelected ||
      Boolean(selectedBuyerCategoryObj && selectedBuyerCategoryObj.requiresBusinessName !== false));
  const dynamicBuyerOptions = buyerCategoryPickerItems.map((c) => c.code || c.name);
  const selectedRoles = isSeller ? sellerTypes : [selectedBuyerDisplayLabel || profile.buyerType];
  const baseSellerRoleOptions = liveSellerCategories
    .filter((c) => c.status !== 'Inactive')
    .map((c) => c.code || c.name);
  const roleOptions = isSeller
    ? baseSellerRoleOptions.some((n) => String(n || '').trim().toLowerCase() === 'other')
      ? baseSellerRoleOptions
      : [...baseSellerRoleOptions, 'Other']
    : dynamicBuyerOptions;
  const complianceQuestions = isSeller
    ? getSelectedComplianceQuestions(sellerTypes, liveSellerCategories)
    : selectedBuyerCategoryObj
      ? getSelectedComplianceQuestions(
          [selectedBuyerCategoryObj.name || selectedBuyerCategoryObj.code],
          activeBuyerCategories
        )
      : [];

  // Map unpacked DB keys (q.key / q.followUpKey) into UI answerKey fields once live categories & DB draft hydrate
  const complianceQuestionsSig = complianceQuestions.map((q) => q.answerKey).join('|');
  useEffect(() => {
    if (!Array.isArray(complianceQuestions) || complianceQuestions.length === 0) return;
    setAnswers((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const q of complianceQuestions) {
        if (
          q.key &&
          prev[q.key] !== undefined &&
          prev[q.key] !== '' &&
          (prev[q.answerKey] === undefined || prev[q.answerKey] === '')
        ) {
          next[q.answerKey] = String(prev[q.key]);
          changed = true;
        }
        const followAnswerKey = `${q.answerKey}_followUp`;
        if (
          q.followUpKey &&
          prev[q.followUpKey] !== undefined &&
          prev[q.followUpKey] !== '' &&
          (prev[followAnswerKey] === undefined || prev[followAnswerKey] === '')
        ) {
          next[followAnswerKey] = String(prev[q.followUpKey]);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [complianceQuestionsSig, hydratingDraft]);
  const activeRoleForms = [];
  const activeFormsList = [];
  const visibleFields = [];
  const fieldValues = {};
  const selectedComplianceSelect =
    complianceQuestions.find((q) => q.answerKey === selector) || null;
  const selectedField = selectedComplianceSelect
    ? { label: selectedComplianceSelect.question, options: selectedComplianceSelect.options }
    : null;
  const districtOptions = getDistrictOptions(profile.state, profile.district);
  const options =
    selectedField?.options ||
    (selector === 'state'
      ? INDIAN_STATES
      : selector === 'district'
        ? districtOptions
        : roleOptions);
  const buyerProofs = !isSeller
    ? resolveBuyerVerificationDocuments({
      buyerType: selectedBuyerCategoryObj?.name || selectedBuyerCategoryObj?.code || profile.buyerType,
      categories: liveBuyerCategories,
    })
    : [];

  const isOtherStage2Flow = Boolean(approvalInfo?.resolvedCategoryMapping);
  const activeProofs = isSeller
    ? resolveSellerVerificationDocuments({
      sellerTypes,
      categories: liveSellerCategories,
      answers,
      isOtherStage2Flow,
    })
    : buyerProofs;
  const hasAnyRequiredDoc = activeProofs.some(([, , , isDocReq = true]) => isDocReq !== false);
  const showStage2InlineForm = Boolean(isOtherStage2Flow && complianceQuestions.length > 0);
  const stage2CategoryLabel = String(
    approvalInfo?.resolvedCategoryMapping?.resolvedCategoryName ||
      approvalInfo?.categoryRequest?.resolvedCategoryName ||
      ''
  ).trim();
  const showDocsStep = activeProofs.length > 0 || showStage2InlineForm;
  const visibleStepIndexes = showDocsStep ? [0, 1, 2, 3, 4] : [0, 2, 3, 4];
  const rawDisplayStepPos = visibleStepIndexes.indexOf(step);
  const displayStepPos = rawDisplayStepPos >= 0 ? rawDisplayStepPos : 0;
  const totalVisibleSteps = visibleStepIndexes.length;
  const paymentStageLabel = `Stage ${totalVisibleSteps}`;

  useEffect(() => {
    if (!hydratingDraft && step === 1 && !showDocsStep) {
      setStep(2);
    }
  }, [hydratingDraft, step, showDocsStep]);
  const existingUnlockedCategories = isUnlockMode
    ? (Array.isArray(user?.unlockedCategories)
      ? user.unlockedCategories
      : Array.isArray(user?.sellerTypes)
        ? user.sellerTypes
        : Array.isArray(user?.sellerData?.unlockedCategories)
          ? user.sellerData.unlockedCategories
          : [])
    : [];
  const existingUnlockedNorm = new Set(
    existingUnlockedCategories.map((c) => String(c || '').trim().toLowerCase()).filter(Boolean)
  );
  const payableSellerCategories = isUnlockMode
    ? sellerTypes.filter((c) => !existingUnlockedNorm.has(String(c || '').trim().toLowerCase()))
    : sellerTypes;
  const effectivePayableSellerCategories =
    payableSellerCategories.length > 0
      ? payableSellerCategories
      : isUnlockMode && unlockCategory
        ? [unlockCategory]
        : sellerTypes;

  const unitPlanPrice = isSeller
    ? livePlanPrices.sellerAnnual || 365
    : livePlanPrices.buyerAnnual || 365;
  const roleCount = isSeller ? Math.max(1, effectivePayableSellerCategories.length) : 1;
  const totalAmount = roleCount * unitPlanPrice;
  const planName = isSeller ? sellerPlan.name : titles[4];
  const classification = isSeller ? 'Seller Classification' : 'Buyer Classification';
  const docStepHeading = showStage2InlineForm
    ? 'Category Details & Verification'
    : activeProofs.length === 0
      ? 'Verification Documents (Not Required)'
      : hasAnyRequiredDoc
        ? 'Required Verification Documents'
        : 'Verification Documents (Optional)';
  const activeRoleSummaryLabel = isSeller
    ? sellerTypes.join(', ') || 'your selected category'
    : selectedBuyerDisplayLabel || profile.buyerType;
  const docStepDesc = showStage2InlineForm
    ? `Complete the Admin-requested fields${activeProofs.length > 0 ? ' and upload required documents' : ''} for "${stage2CategoryLabel || activeRoleSummaryLabel}" to request final Admin approval.`
    : activeProofs.length === 0
      ? `No verification documents are required for ${activeRoleSummaryLabel}. You can review and continue.`
      : `Upload verification proofs configured for your selected classification (${activeRoleSummaryLabel}). Allowed formats: PDF, JPG, PNG up to 5MB.`;
  const heading = isSeller
    ? ['Seller profile', docStepHeading, titles[2], 'Admin Approval', planName]
    : [titles[0], docStepHeading, titles[2], titles[3], titles[4]];
  const descriptions = isSeller
    ? [
      subtitles[0],
      docStepDesc,
      subtitles[2],
      subtitles[3],
      'Activate your producer workspace for 1 full year to showcase crops & receive direct commercial buyer orders.',
    ]
    : [subtitles[0], docStepDesc, subtitles[2], subtitles[3], subtitles[4]];

  function go(next) {
    setError('');
    setStep(next);
    scroller.current?.scrollTo({ y: 0, animated: false });
  }

  function edit(key, value) {
    const changingType = (key === 'sellerType' || key === 'buyerType') && value !== profile[key];
    if (changingType) {
      setFiles({});
      setAnswers({});
    }
    setProfile(previous => ({ ...previous, [key]: value }));
    setCertified(false);
    setError('');
  }

  function editAnswer(key, value) {
    setAnswers(previous => ({ ...previous, [key]: value }));
    setCertified(false);
    setError('');
  }

  function handleSellerRoleTap(role) {
    const isAlreadySelected = sellerTypes.includes(role);
    const nextRoles = isAlreadySelected
      ? sellerTypes.filter((r) => r !== role)
      : [...sellerTypes, role];

    setSellerTypes(nextRoles);
    setProfile((previous) => ({ ...previous, sellerType: nextRoles[0] || '' }));
    if (nextRoles.length > 0) {
      setShowMultiRoleModal(true);
    }
    setFiles({});
    setCertified(false);
    setError('');
  }

  function back() {
    if (busy || receipt) return;
    if (step === 0) onChangeRole ? onChangeRole() : null;
    else if (step === 1 && isOtherStage2Flow) go(3);
    else if (step === 2 && !isUnlockMode && !showDocsStep) go(0);
    else go(step - 1);
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => subscription.remove();
  }, [step, busy, receipt, onChangeRole]);

  async function post(path, data) {
    const response = await fetch(getBaseUrl() + '/api/v1/' + path, {
      method: 'POST',
      headers: {
        Authorization: activeToken ? 'Bearer ' + activeToken : '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.success) {
      throw new Error(result?.message || 'Could not complete this request. Please try again.');
    }
    return result;
  }

  async function run(task) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError(e.message || 'Please try again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function continueProfile() {
    if (!user) {
      if (!profile.name?.trim()) return setError('Enter your full name.');
      if (!profile.email?.trim() || !profile.email.includes('@')) return setError('Enter a valid email address.');
      if (!profile.mobile?.trim() || profile.mobile.replace(/\D/g, '').length < 10) return setError('Enter a valid 10-digit mobile number.');
    }
    if (isSeller) {
      if (!sellerBusinessName.trim()) {
        return setError('Please enter your Business / Farm / Enterprise Name.');
      }
      if (sellerTypes.length === 0) {
        return setError('Please select at least one Seller Classification / Category.');
      }
      if (sellerTypes.some((t) => String(t || '').trim().toLowerCase() === 'other')) {
        if (!String(answers.otherCategoryName || '').trim()) {
          return setError("Please enter your Proposed Classification Name for 'Other'.");
        }
        if (!String(answers.otherCategoryDescription || answers.otherActivity || '').trim()) {
          return setError('Please describe your products or business activity.');
        }
      }
      for (const q of complianceQuestions) {
        const val = String(answers[q.answerKey] || (q.type === 'Yes / No' ? 'No' : '')).trim();
        if (q.required && !val) {
          return setError(`Please answer: ${q.question}`);
        }
        if (q.type !== 'Yes / No' && q.type !== 'Select' && val) {
          const rule = resolveComplianceFieldRule(q, false);
          if (rule.exactLength && val.length !== rule.exactLength) {
            return setError(
              `${q.question} must be exactly ${rule.exactLength} ${rule.unitLabel} (entered ${val.length}).`
            );
          }
        }
        if (q.type === 'Yes / No' && val === 'Yes' && (q.followUpLabel || q.followUpKey)) {
          const followVal = String(answers[`${q.answerKey}_followUp`] || '').trim();
          const followLabel = q.followUpLabel || 'the registration number';
          if (!followVal) {
            return setError(`Please enter ${followLabel}.`);
          }
          const followRule = resolveComplianceFieldRule(q, true);
          if (followRule.exactLength && followVal.length !== followRule.exactLength) {
            return setError(
              `${followLabel} must be exactly ${followRule.exactLength} ${followRule.unitLabel} (entered ${followVal.length}).`
            );
          }
        }
      }
    } else {
      if (!selectedBuyerCategoryObj && !profile.buyerType) {
        return setError('Please select an active Buyer Classification.');
      }
      if (showBuyerBusinessNameField && !String(answers.businessName || '').trim()) {
        return setError('Please enter your Business / Organization / Shop Name.');
      }
      for (const q of complianceQuestions) {
        const val = String(answers[q.answerKey] || (q.type === 'Yes / No' ? 'No' : '')).trim();
        if (q.required && !val) {
          return setError(`Please fill in required field: ${q.question}.`);
        }
        if (q.type !== 'Yes / No' && q.type !== 'Select' && val) {
          const rule = resolveComplianceFieldRule(q, false);
          if (rule.exactLength && val.length !== rule.exactLength) {
            return setError(
              `${q.question} must be exactly ${rule.exactLength} ${rule.unitLabel} (entered ${val.length}).`
            );
          }
        }
        if (q.type === 'Yes / No' && val === 'Yes' && (q.followUpLabel || q.followUpKey)) {
          const followVal = String(answers[`${q.answerKey}_followUp`] || '').trim();
          const followLabel = q.followUpLabel || 'the follow-up detail';
          if (q.required && !followVal) {
            return setError(`Please provide ${followLabel}.`);
          }
          if (followVal) {
            const followRule = resolveComplianceFieldRule(q, true);
            if (followRule.exactLength && followVal.length !== followRule.exactLength) {
              return setError(
                `${followLabel} must be exactly ${followRule.exactLength} ${followRule.unitLabel} (entered ${followVal.length}).`
              );
            }
          }
        }
      }
      if (
        String(profile.buyerType || '').trim().toLowerCase() === 'other' &&
        complianceQuestions.length === 0
      ) {
        if (!String(answers.otherCategoryName || answers.otherCategory || '').trim()) {
          return setError("Please enter your Proposed Buyer Classification Name for 'Other'.");
        }
        if (!String(answers.otherCategoryDescription || answers.otherPurpose || '').trim()) {
          return setError('Please describe your buying / sourcing activity for Admin verification.');
        }
      }
    }
    if (!/^\d{12}$/.test(String(profile.aadhaarNumber || '').replace(/\D/g, ''))) {
      return setError('Please enter a valid 12-digit Aadhaar Number.');
    }
    if (!String(profile.address || '').trim()) {
      return setError('Please enter your street address.');
    }
    if (!String(profile.state || '').trim()) {
      return setError('Please select your state.');
    }
    if (!String(profile.district || '').trim()) {
      return setError(isSeller ? 'Please select your farm/operating district.' : 'Please select your operating district.');
    }
    if (profile.pinCode && !/^[1-9][0-9]{5}$/.test(String(profile.pinCode).trim())) {
      return setError('Enter a valid six-digit PIN code.');
    }
    if (activeToken) {
      const buyerOnboardingDetails = { ...answers };
      for (const q of complianceQuestions) {
        if (q.key && answers[q.answerKey] !== undefined) {
          buyerOnboardingDetails[q.key] = answers[q.answerKey];
        }
        if (q.followUpKey && answers[`${q.answerKey}_followUp`] !== undefined) {
          buyerOnboardingDetails[q.followUpKey] = answers[`${q.answerKey}_followUp`];
        }
      }
      const draftPayload = isSeller
        ? buildSellerDataPayload()
        : {
          ...profile,
          ...answers,
          aadhaarNumber: String(profile.aadhaarNumber || '').replace(/\D/g, '').slice(0, 12),
          businessName: showBuyerBusinessNameField
            ? String(answers.businessName || '').trim() || profile.name
            : profile.name,
          buyerTypes: [isOtherBuyerSelected ? 'Other' : (profile.buyerType || 'Individual')],
          buyerCategoryId: isOtherBuyerSelected ? 'OTHER' : (selectedBuyerCategoryObj?.id || undefined),
          onboardingDetails: buyerOnboardingDetails,
          complianceAnswers: answers,
        };
      post(isSeller ? 'onboarding/seller' : 'onboarding/buyer', draftPayload).catch(() => { });
    }
    go(activeProofs.length > 0 ? 1 : 2);
  }

  function continueDocuments() {
    if (Object.keys(uploadingDocs).length > 0) {
      return setError('Please wait for your document upload to finish.');
    }
    // Validate Admin-configured compliance fields inline during Stage 2
    if (showStage2InlineForm) {
      for (const q of complianceQuestions) {
        const val = String(answers[q.answerKey] || (q.type === 'Yes / No' ? 'No' : '')).trim();
        if (q.required && !val) {
          return setError(`Please fill in required field: ${q.question}`);
        }
        if (q.type !== 'Yes / No' && q.type !== 'Select' && val) {
          const rule = resolveComplianceFieldRule(q, false);
          if (rule.exactLength && val.length !== rule.exactLength) {
            return setError(
              `${q.question} must be exactly ${rule.exactLength} ${rule.unitLabel} (entered ${val.length}).`
            );
          }
        }
        if (q.type === 'Yes / No' && val === 'Yes' && (q.followUpLabel || q.followUpKey)) {
          const followVal = String(answers[`${q.answerKey}_followUp`] || '').trim();
          const followLabel = q.followUpLabel || 'the registration number';
          if (q.required && !followVal) {
            return setError(`Please enter ${followLabel}.`);
          }
          if (followVal) {
            const followRule = resolveComplianceFieldRule(q, true);
            if (followRule.exactLength && followVal.length !== followRule.exactLength) {
              return setError(
                `${followLabel} must be exactly ${followRule.exactLength} ${followRule.unitLabel} (entered ${followVal.length}).`
              );
            }
          }
        }
      }
    }
    const missing = activeProofs.find(
      ([name, , code, isDocReq = true]) =>
        isDocReq !== false && !getUploadedDocForProof(files, name, code)?.documentId
    );
    if (missing) return setError('Please upload your ' + missing[0] + ' to continue.');
    go(2);
  }

  function proceed() {
    if (!certified) return setError('Please certify your details before submitting.');
    run(async () => {
      const uploadedDocsList = Array.from(
        new Set(Object.values(files).map((file) => file?.documentId).filter(Boolean))
      );
      const isOtherNow = isSeller
        ? sellerTypes.some((t) => String(t).trim().toLowerCase() === 'other')
        : String(profile.buyerType || '').trim().toLowerCase() === 'other';
      const isStage2ResubmitNow =
        !isOtherNow && Boolean(approvalInfo.resolvedCategoryMapping);
      const resolvedBuyerCategoryId = isOtherBuyerSelected
        ? 'OTHER'
        : selectedBuyerCategoryObj?.id ||
          approvalInfo.resolvedCategoryMapping?.resolvedCategoryId ||
          undefined;

      let submitRes = null;
      if (isSeller) {
        const sellerPayload = {
          ...buildSellerDataPayload(),
          subType: sellerTypes.join(', '),
          documents: uploadedDocsList,
          ...(isStage2ResubmitNow ? { isStage2Resubmit: true } : {}),
        };
        await post('onboarding/seller', sellerPayload);
        submitRes = await post('applications/submit', {
          role: 'SELLER',
          subType: sellerTypes[0] || profile.sellerType || 'Farmer',
          profile: {
            ...sellerPayload,
            complianceAnswers: answers,
          },
          documents: files,
          account: { activeRole: 'seller' },
        });
      } else {
        const { sellerType, ...buyerProfile } = profile;
        const buyerOnboardingDetails = { ...answers };
        for (const q of complianceQuestions) {
          if (q.key && answers[q.answerKey] !== undefined) {
            buyerOnboardingDetails[q.key] = answers[q.answerKey];
          }
          if (q.followUpKey && answers[`${q.answerKey}_followUp`] !== undefined) {
            buyerOnboardingDetails[q.followUpKey] = answers[`${q.answerKey}_followUp`];
          }
        }
        const buyerPayload = {
          ...buyerProfile,
          ...answers,
          aadhaarNumber: String(profile.aadhaarNumber || '').replace(/\D/g, '').slice(0, 12),
          businessName: showBuyerBusinessNameField
            ? String(answers.businessName || '').trim() || user?.name || profile.name
            : user?.name || profile.name,
          buyerTypes: [isOtherBuyerSelected ? 'Other' : (profile.buyerType || 'Individual')],
          buyerCategoryId: resolvedBuyerCategoryId,
          onboardingDetails: buyerOnboardingDetails,
          complianceAnswers: answers,
          userName: user?.name || profile.name,
          documents: uploadedDocsList,
          ...(isStage2ResubmitNow ? { isStage2Resubmit: true } : {}),
        };
        await post('onboarding/buyer', buyerPayload);
        submitRes = await post('applications/submit', {
          role: 'BUYER',
          subType: isOtherBuyerSelected ? 'Other' : (profile.buyerType || 'Individual'),
          profile: buyerPayload,
          documents: files,
          account: { activeRole: 'buyer' },
        });
      }

      const appId = submitRes?.applicationId || submitRes?.data?.applicationId || approvalInfo.applicationId || '';
      const serverOverall = String(submitRes?.data?.overallStatus || '').toUpperCase();
      const isAutoApproved = serverOverall === 'APPROVED';

      setApprovalInfo((prev) => ({
        ...prev,
        onboarded: true,
        approved: isAutoApproved,
        status: isAutoApproved ? 'Approved' : 'Pending Review',
        comments: isAutoApproved
          ? `Profile verified by Admin. You can proceed to ${paymentStageLabel} Payment.`
          : isOtherNow
            ? `Custom classification "${answers.otherCategoryName || 'Other'}" submitted. Waiting for Admin review before payment.`
            : isStage2ResubmitNow
              ? 'Category compliance details and documents submitted. Waiting for final Admin approval before payment.'
              : 'Application submitted. Waiting for Admin verification before payment request.',
        applicationId: appId,
        categoryRequest: isOtherNow
          ? {
              requestedName: answers.otherCategoryName || answers.otherCategory || 'Other',
              description: answers.otherCategoryDescription || answers.otherPurpose || '',
              status: 'PENDING',
            }
          : prev.categoryRequest,
        resolvedCategoryMapping: prev.resolvedCategoryMapping
          ? {
              ...prev.resolvedCategoryMapping,
              stage: isAutoApproved ? 'FINAL_APPROVED' : 'STAGE_2_SUBMITTED',
            }
          : null,
        refreshing: false,
      }));

      const cache = getSessionCache();
      if (cache?.user) {
        cache.user = {
          ...cache.user,
          ...(isSeller
            ? {
                sellerOnboarded: true,
                sellerApproved: isAutoApproved,
                sellerStatus: isAutoApproved ? 'Approved' : 'Pending Review',
              }
            : {
                buyerOnboarded: true,
                buyerApproved: isAutoApproved,
                buyerStatus: isAutoApproved ? 'Approved' : 'Pending Review',
              }),
        };
      }
      go(3);
    });
  }

  async function refreshApprovalStatus() {
    setApprovalInfo((prev) => ({ ...prev, refreshing: true }));
    try {
      const roleKey = isSeller ? 'seller' : 'buyer';
      const authHeaders = activeToken
        ? {
            Authorization: `Bearer ${activeToken}`,
          }
        : {};
      const [liveRes, statusRes] = await Promise.all([
        activeToken ? fetchLiveUser(activeToken).catch(() => null) : Promise.resolve(null),
        activeToken
          ? fetch(`${getBaseUrl()}/api/v1/onboarding/draft?role=${roleKey}&_t=${Date.now()}`, {
              headers: authHeaders,
            })
              .then((resp) => (resp.ok ? resp.json() : null))
              .catch(() => null)
          : Promise.resolve(null),
      ]);
      const u = liveRes?.success && liveRes.data ? liveRes.data : null;
      const draftData = statusRes?.data || null;
      const appId = approvalInfo.applicationId || draftData?.applicationId || '';
      let appData = null;
      if (activeToken) {
        const appQuery = appId
          ? `applicationId=${encodeURIComponent(appId)}&_t=${Date.now()}`
          : `_t=${Date.now()}`;
        const r = await fetch(`${getBaseUrl()}/api/v1/applications/status?${appQuery}`, {
          headers: authHeaders,
        })
          .then((resp) => (resp.ok ? resp.json() : null))
          .catch(() => null);
        appData = r?.data || r?.application || null;
      }

      const nextCatReq = appData?.categoryRequest ?? draftData?.categoryRequest ?? approvalInfo.categoryRequest;
      const nextMapping =
        appData?.resolvedCategoryMapping ??
        draftData?.resolvedCategoryMapping ??
        approvalInfo.resolvedCategoryMapping ??
        null;
      const nextConnected = Array.isArray(appData?.connectedCategories)
        ? appData.connectedCategories
        : approvalInfo.connectedCategories || [];

      const nextApproved = Boolean(
        isSeller
          ? (u?.sellerApproved || appData?.sellerApproved)
          : (u?.buyerApproved || appData?.buyerApproved)
      );
      const nextPaid = Boolean(
        isSeller
          ? (u?.sellerPaid || appData?.sellerPaid)
          : (u?.buyerPaid || appData?.buyerPaid)
      );
      const isAwaitingMapping =
        Boolean(nextMapping) &&
        ['AWAITING_SELLER_DETAILS', 'AWAITING_BUYER_DETAILS'].includes(
          String(nextMapping.stage || '').toUpperCase()
        );
      const nextStatus = isSeller
        ? (appData?.sellerStatus || u?.sellerStatus || (isAwaitingMapping ? 'Details Required' : '') || approvalInfo.status || 'Pending Review')
        : (appData?.buyerStatus || u?.buyerStatus || (isAwaitingMapping ? 'Details Required' : '') || approvalInfo.status || 'Pending Review');

      const hydratedDocs = mergeRemoteDocuments(draftData?.documents, appData?.verifiedDocuments);
      if (Object.keys(hydratedDocs).length > 0) {
        setFiles((prev) => ({ ...hydratedDocs, ...prev }));
      }

      if (
        nextMapping ||
        ['APPROVED_NEW', 'MAPPED_EXISTING'].includes(String(nextCatReq?.status || '').toUpperCase())
      ) {
        syncAdminCategories().catch(() => null);
      }

      if (!isSeller && nextMapping?.resolvedCategoryName) {
        setProfile((prev) => ({
          ...prev,
          buyerType: String(nextMapping.resolvedCategoryName).trim(),
        }));
      }

      setApprovalInfo((prev) => ({
        ...prev,
        onboarded: true,
        approved: nextApproved,
        paid: !isUnlockMode && nextPaid,
        status: nextStatus,
        applicationId: appId || prev.applicationId,
        comments: appData?.adminComments || nextCatReq?.adminNotes || prev.comments,
        categoryRequest: nextCatReq,
        resolvedCategoryMapping: nextMapping,
        connectedCategories: nextConnected,
        refreshing: false,
      }));

      // Navigate directly into active Dashboard once DB confirms both Approved & Paid
      if (!isUnlockMode && nextPaid && nextApproved && onComplete) {
        const activePayload = {
          ...(getSessionCache()?.user || {}),
          ...(user || {}),
          ...(u || {}),
          ...(isSeller
            ? { sellerOnboarded: true, sellerApproved: true, sellerPaid: true, sellerStatus: nextStatus || 'Approved' }
            : { buyerOnboarded: true, buyerApproved: true, buyerPaid: true, buyerStatus: nextStatus || 'Approved' }),
        };
        const cache = getSessionCache();
        if (cache?.user) cache.user = { ...cache.user, ...activePayload };
        onComplete(activePayload);
      }
    } catch {
      setApprovalInfo((prev) => ({ ...prev, refreshing: false }));
    }
  }

  // Buyer-only auto-poll on Approval screen so Admin Approval #1 & #2 appear live without manual retries
  useEffect(() => {
    if (isSeller || step !== 3 || isUnlockMode || approvalInfo.paid || approvalInfo.approved) {
      return;
    }
    const statusNorm = String(approvalInfo.status || '').trim().toLowerCase();
    const mappingStage = String(approvalInfo.resolvedCategoryMapping?.stage || '').trim().toUpperCase();
    if (statusNorm === 'rejected' || statusNorm === 'suspended' || mappingStage === 'AWAITING_BUYER_DETAILS') {
      return;
    }
    const timer = setInterval(() => {
      refreshApprovalStatus();
    }, 6000);
    return () => clearInterval(timer);
  }, [
    isSeller,
    step,
    isUnlockMode,
    approvalInfo.paid,
    approvalInfo.approved,
    approvalInfo.status,
    approvalInfo.resolvedCategoryMapping?.stage,
    activeToken,
  ]);

  function getBuyerStage2Requirements() {
    const mapping = approvalInfo.resolvedCategoryMapping || {};
    const catReq = approvalInfo.categoryRequest || {};
    const resolvedName = String(
      mapping.resolvedCategoryName || catReq.resolvedCategoryName || profile.buyerType || ''
    ).trim();
    const resolvedCatId = String(
      mapping.resolvedCategoryId || catReq.resolvedCategoryId || ''
    ).trim();
    const normalizedConnected = (Array.isArray(approvalInfo.connectedCategories)
      ? approvalInfo.connectedCategories
      : []
    )
      .map((c) => normalizeClassificationItem(c, 'buyer'))
      .filter(Boolean);
    const mergedBuyerCats = [...normalizedConnected, ...liveBuyerCategories];
    const targetCat =
      (resolvedCatId && findClassificationObject(resolvedCatId, mergedBuyerCats)) ||
      (resolvedName && findClassificationObject(resolvedName, mergedBuyerCats)) ||
      normalizedConnected[0] ||
      null;
    const catKey = targetCat?.name || targetCat?.code || resolvedName;
    const stage2Questions = targetCat
      ? getSelectedComplianceQuestions([catKey], [targetCat])
      : resolvedName
        ? getSelectedComplianceQuestions([resolvedName], mergedBuyerCats)
        : [];
    const stage2Proofs = targetCat
      ? resolveBuyerVerificationDocuments({ buyerType: catKey, categories: [targetCat] })
      : resolvedName
        ? resolveBuyerVerificationDocuments({ buyerType: resolvedName, categories: mergedBuyerCats })
        : [];
    return {
      resolvedName: catKey || resolvedName,
      resolvedCatId: targetCat?.id || resolvedCatId,
      stage2Questions,
      stage2Proofs,
    };
  }

  function handleSubmitBuyerStage2Inline() {
    if (Object.keys(uploadingDocs).length > 0) {
      return setError('Please wait for your document upload to finish.');
    }
    const { resolvedName, resolvedCatId, stage2Questions, stage2Proofs } =
      getBuyerStage2Requirements();

    for (const q of stage2Questions) {
      const val = String(answers[q.answerKey] || (q.type === 'Yes / No' ? 'No' : '')).trim();
      if (q.required && !val) {
        return setError(`Please fill in required field: ${q.question}`);
      }
      if (q.type !== 'Yes / No' && q.type !== 'Select' && val) {
        const rule = resolveComplianceFieldRule(q, false);
        if (rule.exactLength && val.length !== rule.exactLength) {
          return setError(
            `${q.question} must be exactly ${rule.exactLength} ${rule.unitLabel} (entered ${val.length}).`
          );
        }
      }
      if (q.type === 'Yes / No' && val === 'Yes' && (q.followUpLabel || q.followUpKey)) {
        const followVal = String(answers[`${q.answerKey}_followUp`] || '').trim();
        const followLabel = q.followUpLabel || 'the registration number';
        if (q.required && !followVal) {
          return setError(`Please enter ${followLabel}.`);
        }
        if (followVal) {
          const followRule = resolveComplianceFieldRule(q, true);
          if (followRule.exactLength && followVal.length !== followRule.exactLength) {
            return setError(
              `${followLabel} must be exactly ${followRule.exactLength} ${followRule.unitLabel} (entered ${followVal.length}).`
            );
          }
        }
      }
    }

    const missingDoc = stage2Proofs.find(
      ([name, , code, isDocReq = true]) =>
        isDocReq !== false && !getUploadedDocForProof(files, name, code)?.documentId
    );
    if (missingDoc) {
      return setError(`Please upload your ${missingDoc[0]} to continue.`);
    }

    run(async () => {
      const { sellerType, ...buyerProfile } = profile;
      const buyerOnboardingDetails = { ...answers };
      for (const q of stage2Questions) {
        if (q.key && answers[q.answerKey] !== undefined) {
          buyerOnboardingDetails[q.key] = answers[q.answerKey];
        }
        if (q.followUpKey && answers[`${q.answerKey}_followUp`] !== undefined) {
          buyerOnboardingDetails[q.followUpKey] = answers[`${q.answerKey}_followUp`];
        }
      }
      const uploadedDocsList = Array.from(
        new Set(Object.values(files).map((file) => file?.documentId).filter(Boolean))
      );
      const buyerPayload = {
        ...buyerProfile,
        ...answers,
        buyerType: resolvedName || profile.buyerType,
        aadhaarNumber: String(profile.aadhaarNumber || '').replace(/\D/g, '').slice(0, 12),
        businessName:
          String(answers.businessName || '').trim() || user?.name || profile.name,
        buyerTypes: [resolvedName || profile.buyerType],
        buyerCategoryId: resolvedCatId || undefined,
        onboardingDetails: buyerOnboardingDetails,
        complianceAnswers: answers,
        userName: user?.name || profile.name,
        documents: uploadedDocsList,
        isStage2Resubmit: true,
      };
      await post('onboarding/buyer', buyerPayload);
      const submitRes = await post('applications/submit', {
        role: 'BUYER',
        subType: resolvedName || profile.buyerType,
        profile: buyerPayload,
        documents: files,
        account: { activeRole: 'buyer' },
      });

      const appId =
        submitRes?.applicationId || submitRes?.data?.applicationId || approvalInfo.applicationId || '';
      const serverOverall = String(submitRes?.data?.overallStatus || '').toUpperCase();
      const isAutoApproved = serverOverall === 'APPROVED';

      setProfile((prev) => ({
        ...prev,
        buyerType: resolvedName || prev.buyerType,
      }));
      setApprovalInfo((prev) => ({
        ...prev,
        onboarded: true,
        approved: isAutoApproved,
        status: isAutoApproved ? 'Approved' : 'Pending Review',
        applicationId: appId,
        comments: isAutoApproved
          ? `Profile verified by Admin. You can proceed to ${paymentStageLabel} Payment.`
          : 'Category compliance details and documents submitted. Waiting for final Admin approval before payment.',
        resolvedCategoryMapping: prev.resolvedCategoryMapping
          ? {
              ...prev.resolvedCategoryMapping,
              stage: isAutoApproved ? 'FINAL_APPROVED' : 'STAGE_2_SUBMITTED',
            }
          : null,
        refreshing: false,
      }));
    });
  }

  async function handleCompleteStage2() {
    setError('');
    setBusy(true);
    try {
      const mapping = approvalInfo.resolvedCategoryMapping || {};
      const catReq = approvalInfo.categoryRequest || {};
      const resolvedName = String(
        mapping.resolvedCategoryName || catReq.resolvedCategoryName || ''
      ).trim();
      const resolvedCatId = String(
        mapping.resolvedCategoryId || catReq.resolvedCategoryId || ''
      ).trim();

      const synced = await syncAdminCategories();
      const freshCats = Array.isArray(synced?.allCategories)
        ? synced.allCategories
        : isSeller
          ? liveSellerCategories
          : liveBuyerCategories;

      const resolvedCatObj =
        (resolvedCatId && findClassificationObject(resolvedCatId, freshCats)) ||
        (resolvedName && findClassificationObject(resolvedName, freshCats)) ||
        null;
      const targetName = resolvedCatObj?.name || resolvedCatObj?.code || resolvedName;

      let nextSellerTypes = sellerTypes;
      if (isSeller) {
        const withoutOther = sellerTypes.filter(
          (t) => String(t || '').trim().toLowerCase() !== 'other'
        );
        nextSellerTypes = targetName
          ? Array.from(new Set([...withoutOther, targetName]))
          : withoutOther;
        setSellerTypes(nextSellerTypes);
        setProfile((prev) => ({ ...prev, sellerType: nextSellerTypes[0] || targetName }));
      } else if (targetName) {
        setProfile((prev) => ({ ...prev, buyerType: targetName }));
      }

      const freshQuestions = getSelectedComplianceQuestions(
        isSeller ? nextSellerTypes : [targetName],
        freshCats
      );
      const freshProofs = isSeller
        ? resolveSellerVerificationDocuments({
            sellerTypes: nextSellerTypes,
            categories: freshCats,
            answers,
            isOtherStage2Flow: true,
          })
        : resolveBuyerVerificationDocuments({
            buyerType: targetName,
            categories: freshCats,
          });

      setCertified(false);
      // Stay inside Stage 2 flow (never jump back to Profile step 0)
      if (freshQuestions.length > 0 || freshProofs.length > 0) {
        go(1);
      } else {
        go(2);
      }
    } finally {
      setBusy(false);
    }
  }

  function buildSellerDataPayload() {
    const cleanBusinessName = sellerBusinessName.trim();
    const onboardingDetails = {};
    for (const q of complianceQuestions) {
      const k = q.key || q.id;
      const val = answers[q.answerKey] || (q.type === 'Yes / No' ? 'No' : '');
      if (k) {
        onboardingDetails[k] = val;
      }
      if (
        q.followUpKey &&
        (q.type !== 'Yes / No' || val === 'Yes') &&
        answers[`${q.answerKey}_followUp`]
      ) {
        onboardingDetails[q.followUpKey] = String(answers[`${q.answerKey}_followUp`]).trim();
      }
    }
    return {
      sellerType: sellerTypes[0] || profile.sellerType,
      sellerTypes,
      unlockedCategories: sellerTypes,
      roleCount,
      totalAmount,
      aadhaarNumber: String(profile.aadhaarNumber || '').replace(/\D/g, '').slice(0, 12),
      state: profile.state,
      district: profile.district,
      village: profile.city,
      farmAddress: profile.address,
      pinCode: profile.pinCode,
      farmerFarmName: cleanBusinessName,
      otherSellerName: cleanBusinessName,
      businessName: cleanBusinessName,
      onboardingDetails: {
        ...onboardingDetails,
        ...(Object.keys(files).length > 0 ? { verificationDocuments: files } : {}),
      },
      ...(Object.keys(files).length > 0 ? { verificationDocuments: Object.values(files) } : {}),
      ...fieldValues,
      ...answers,
    };
  }

  function pay() {
    run(async () => {
      try {
        const expectedPaise = totalAmount * 100;
        const created = await post('payments/create-order', {
          categories: isSeller ? effectivePayableSellerCategories : [profile.buyerType || 'Individual'],
          planId: isSeller ? 'SELLER_ANNUAL' : 'BUYER_ANNUAL',
          role: isSeller ? 'SELLER' : 'BUYER',
          mode: isUnlockMode ? 'unlock' : 'initial',
          isUnlock: Boolean(isUnlockMode),
          roleCount,
          amount: totalAmount,
        });
        if (!created.orderId || !created.keyId) {
          throw new Error('Server returned an incomplete payment order.');
        }
        setOrder({
          ...created,
          amount: Number(created.amount) || expectedPaise,
          currency: created.currency || 'INR',
        });
      } catch (e) {
        const msg = String(e?.message || '');
        if (/already unlocked/i.test(msg)) {
          if (activeToken) {
            const liveRes = await fetchLiveUser(activeToken).catch(() => null);
            if (liveRes?.success && liveRes.data) {
              setVerifiedLiveUser(liveRes.data);
            }
          }
          setError('');
          setReceipt({
            razorpay_payment_id: user?.latestPayment?.razorpay_payment_id || 'ACTIVE-' + Date.now(),
          });
          return;
        }
        // SECURITY: Never fall back to a demo/offline payment order — require a verified server-issued Razorpay order.
        throw e;
      }
    });
  }

  function buildCompletionPayload(proof, syncedLiveUser = null) {
    const cache = getSessionCache();
    const baseUser = {
      ...(cache?.user || {}),
      ...(user || {}),
      ...(syncedLiveUser || {}),
    };
    if (isSeller) {
      const sellerNorm = String(syncedLiveUser?.sellerStatus || baseUser?.sellerStatus || '').toLowerCase();
      const sellerApproved =
        syncedLiveUser?.sellerApproved === true ||
        baseUser?.sellerApproved === true ||
        ['approved', 'active'].includes(sellerNorm);
      const uploadedDocsRecords = Object.values(files).filter(Boolean);
      const mergedDocsList =
        uploadedDocsRecords.length > 0
          ? uploadedDocsRecords
          : Array.isArray(baseUser?.documents) && baseUser.documents.length > 0
            ? baseUser.documents
            : Array.isArray(baseUser?.sellerData?.documents)
              ? baseUser.sellerData.documents
              : [];
      return {
        ...baseUser,
        sellerOnboarded: true,
        sellerPaid: true,
        sellerApproved,
        sellerStatus: syncedLiveUser?.sellerStatus || (sellerApproved ? 'Approved' : 'Pending Review'),
        latestPayment: proof,
        ...(mergedDocsList.length > 0 ? { documents: mergedDocsList } : {}),
        sellerTypes: Array.from(new Set([...(Array.isArray(syncedLiveUser?.sellerTypes) ? syncedLiveUser.sellerTypes : []), ...existingUnlockedCategories, ...sellerTypes])),
        unlockedCategories: Array.from(new Set([...(Array.isArray(syncedLiveUser?.unlockedCategories) ? syncedLiveUser.unlockedCategories : []), ...existingUnlockedCategories, ...sellerTypes])),
        sellerData: {
          ...(baseUser?.sellerData || {}),
          ...buildSellerDataPayload(),
          ...(mergedDocsList.length > 0 ? { documents: mergedDocsList } : {}),
        },
      };
    }

    const buyerNorm = String(syncedLiveUser?.buyerStatus || baseUser?.buyerStatus || '').toLowerCase();
    const buyerApproved =
      syncedLiveUser?.buyerApproved === true ||
      baseUser?.buyerApproved === true ||
      ['approved', 'active'].includes(buyerNorm);
    return {
      ...baseUser,
      buyerOnboarded: true,
      buyerPaid: true,
      buyerApproved,
      buyerStatus: syncedLiveUser?.buyerStatus || (buyerApproved ? 'Approved' : 'Pending Review'),
      latestPayment: proof,
    };
  }

  function verify(proof) {
    setOrder(null);
    setReceipt(proof);
    const cache = getSessionCache();
    const initialCompletion = buildCompletionPayload(proof, verifiedLiveUser);
    if (cache?.user) {
      cache.user = { ...cache.user, ...initialCompletion };
    }
    run(async () => {
      let latestLive = null;
      try {
        if (activeToken) {
          const verifyRes = await post('payments/verify', {
            ...proof,
            role: isSeller ? 'SELLER' : 'BUYER',
            mode: isUnlockMode ? 'unlock' : 'initial',
            isUnlock: Boolean(isUnlockMode),
            categories: isSeller ? effectivePayableSellerCategories : [profile.buyerType || 'Individual'],
          });
          if (verifyRes?.user) {
            latestLive = verifyRes.user;
          }
          const liveRes = await fetchLiveUser(activeToken);
          if (liveRes.success && liveRes.data) {
            latestLive = { ...(latestLive || {}), ...liveRes.data };
          }
          if (latestLive) {
            setVerifiedLiveUser(latestLive);
          }
        }
      } catch (err) {
        console.warn('Payment verify notice:', err.message);
      }
      const nextCompletion = buildCompletionPayload(proof, latestLive);
      if (isSeller && Object.keys(files).length > 0) {
        await saveSellerUploadedDocsCache(files, nextCompletion).catch(() => { });
      }
      if (cache?.user) {
        cache.user = { ...cache.user, ...nextCompletion };
      }
      const serverConfirmedPaid = Boolean(
        isSeller ? latestLive?.sellerPaid : latestLive?.buyerPaid
      );
      if (serverConfirmedPaid && !isUnlockMode) {
        setApprovalInfo((prev) => ({
          ...prev,
          paid: true,
          approved: Boolean(isSeller ? latestLive?.sellerApproved : latestLive?.buyerApproved),
        }));
      }
      setReceipt(proof);
    });
  }

  const effectiveName = user?.name || profile.name || 'Trader';
  const effectiveEmail = user?.email || profile.email || 'trader@ulavansanthai.in';
  const effectiveMobile = user?.mobile || profile.mobile || '9876543210';
  const initials = effectiveName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();

  return (
    <View style={s.screen}>
      {/* Sticky Top Header */}
      <View style={s.header}>
        <View style={s.row}>
          <BrandLogo style={{ width: 148, height: 46 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {onChangeRole && (
              <Pressable
                accessibilityRole="button"
                style={s.headerPillBtn}
                onPress={onChangeRole}
              >
                <Text style={s.headerPillText}>⌂ Home</Text>
              </Pressable>
            )}
            {onLogout && (
              <Pressable
                accessibilityRole="button"
                style={s.headerPillBtn}
                onPress={onLogout}
              >
                <Text style={s.headerPillText}>↪ Logout</Text>
              </Pressable>
            )}
          </View>
        </View>
        <View style={s.row}>
          <Text style={s.headerTitle}>Create your account</Text>
          <Text style={s.muted}>Step {displayStepPos + 1} of {totalVisibleSteps}</Text>
        </View>
        {/* Dynamic Step Navigation Tabs (hides Documents tab when no documents are required) */}
        <View style={s.tabs}>
          {visibleStepIndexes.map((i, pos) => {
            const name = steps[i];
            return (
            <Pressable
              key={name}
              style={s.tab}
              onPress={() => {
                if (busy || receipt || i === step) return;
                const normStatus = String(approvalInfo.status || '').trim().toLowerCase();
                const isDeclined = normStatus === 'rejected' || normStatus === 'suspended';
                if (i === 4) {
                  if (approvalInfo.approved) go(4);
                  return;
                }
                if (i === 3) {
                  if (approvalInfo.onboarded) go(3);
                  return;
                }
                if (approvalInfo.onboarded && !isDeclined && i < 3) {
                  const tabNormSt = String(approvalInfo.status || '').trim().toLowerCase();
                  const tabApproved = Boolean(
                    approvalInfo.approved || tabNormSt === 'approved' || tabNormSt === 'verified'
                  );
                  const { isAwaitingStage2: tabStage2 } = computeTwoStageOtherState({
                    approvalInfo,
                    isSeller,
                    isApproved: tabApproved,
                    isDeclined,
                  });
                  if (!tabStage2) return;
                }
                if (i < step) {
                  go(i);
                } else if (step === 0) {
                  if (i === 1) continueProfile();
                  else if (i === 2 && !showDocsStep) continueProfile();
                  else setError('Please complete Profile Details and Document Upload first.');
                } else if (step === 1 && i === 2) {
                  continueDocuments();
                } else if (step === 2 && i === 3) {
                  proceed();
                }
              }}
            >
              <View style={[s.track, pos <= displayStepPos && { backgroundColor: green }]} />
              <Text style={[s.tabText, i === step && s.selected]}>{name}</Text>
            </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        ref={scroller}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 104 }}
      >
        {/* Content Body */}
        <View style={s.content} key={step}>
          {/* Heading Section */}
          <View style={s.intro}>
            <View style={s.icon}>
              {step === 3 ? (
                <View style={{ transform: [{ scale: 1.35 }] }}>
                  <ReviewIcon name="shield" color="#FFFFFF" />
                </View>
              ) : (
                <Image source={STEP_ICONS[step]} style={s.stepHeaderIcon} resizeMode="contain" />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.title}>{heading[step]}</Text>
              <Text style={s.subtitle}>
                {step === 3
                  ? (() => {
                      const hdrApproved =
                        approvalInfo.approved ||
                        ['approved', 'verified'].includes(String(approvalInfo.status || '').trim().toLowerCase());
                      const hdrPaid = Boolean(!isUnlockMode && approvalInfo.paid && hdrApproved);
                      if (hdrPaid) {
                        return `Your ${isSeller ? 'Seller' : 'Buyer'} account is verified, paid & active.`;
                      }
                      if (hdrApproved) {
                        return `Your ${isSeller ? 'Seller' : 'Buyer'} profile${showDocsStep ? ' and documents have' : ' has'} been verified. Proceed to ${paymentStageLabel} Payment to activate.`;
                      }
                      if (['rejected', 'suspended'].includes(String(approvalInfo.status || '').trim().toLowerCase())) {
                        return 'Your submission was not approved by Admin. Edit and resubmit your details.';
                      }
                      return `Your onboarding details are under Admin verification. Once approved, ${paymentStageLabel} Payment will unlock.`;
                    })()
                  : descriptions[step]}
              </Text>
            </View>
          </View>

          {/* ==================================================== */}
          {/* STEP 1: PROFILE DETAILS                              */}
          {/* ==================================================== */}
          {step === 0 && (
            <>
              {!user && (
                <View style={s.card}>
                  <Text style={s.cardTitle}>Contact Details</Text>
                  <Field
                    label="Full Name"
                    required
                    value={profile.name}
                    placeholder="e.g. Nithish Kumar"
                    onChangeText={v => edit('name', v)}
                  />
                  <Field
                    label="Email Address"
                    required
                    value={profile.email}
                    placeholder="e.g. nithish@example.com"
                    onChangeText={v => edit('email', v)}
                  />
                  <Field
                    label="Mobile Number"
                    required
                    value={profile.mobile}
                    placeholder="e.g. 9876543210"
                    numeric
                    onChangeText={v => edit('mobile', v)}
                  />
                </View>
              )}

              {isSeller ? (
                <SellerOnboardingStep1
                  businessName={sellerBusinessName}
                  onBusinessNameChange={(val) => {
                    setSellerBusinessName(val);
                    setCertified(false);
                    setError('');
                  }}
                  categories={liveSellerCategories}
                  selectedTypes={sellerTypes}
                  onToggleType={handleSellerRoleTap}
                  complianceQuestions={complianceQuestions}
                  answers={answers}
                  onAnswerChange={editAnswer}
                  farmAddress={profile.address}
                  aadhaarNumber={profile.aadhaarNumber || ''}
                  state={profile.state}
                  district={profile.district}
                  village={profile.city}
                  pinCode={profile.pinCode}
                  onLocationChange={(locField, val) => {
                    if (locField === 'farmAddress') edit('address', val);
                    else if (locField === 'village') edit('city', val);
                    else if (locField === 'pinCode') edit('pinCode', val);
                    else edit(locField, val);
                  }}
                  onOpenStatePicker={() => {
                    setSelectorSearch('');
                    setSelector('state');
                  }}
                  onOpenDistrictPicker={() => {
                    setSelectorSearch('');
                    if (!profile.state) {
                      setError('Please select your State first.');
                      setSelector('state');
                    } else {
                      setSelector('district');
                    }
                  }}
                  onOpenPricingModal={() => setShowMultiRoleModal(true)}
                  isSyncingCategories={isSyncingCategories}
                  categorySyncSource={categorySyncSource}
                  planPricePerCategory={unitPlanPrice}
                  onRefreshCategories={syncAdminCategories}
                />
              ) : (
                <>
                  <View style={s.field}>
                    <View style={s.buyerClassHeaderRow}>
                      <Text style={[s.label, { marginBottom: 0 }]}>
                        {classification}
                        <Text style={{ color: '#dc2838' }}> *</Text>
                      </Text>
                      <View style={s.buyerTypesBadge}>
                        <Text style={s.buyerTypesBadgeText}>
                          {activeBuyerCategories.length} types available
                        </Text>
                      </View>
                    </View>
                    <Pressable
                      style={[s.input, s.row]}
                      accessibilityRole="button"
                      accessibilityLabel={classification}
                      onPress={() => {
                        syncAdminCategories();
                        setSelector('buyerType');
                      }}
                    >
                      <Text style={s.value} numberOfLines={1}>
                        {selectedBuyerDisplayLabel || 'Select Buyer Classification'}
                      </Text>
                      <Text style={s.chevron}>⌄</Text>
                    </Pressable>
                    {Boolean(selectedBuyerDisplayLabel) && (
                      <View style={s.buyerActiveMetaRow}>
                        <View style={s.buyerSelectedChip}>
                          <Text style={s.buyerSelectedChipText}>✓ {selectedBuyerDisplayLabel}</Text>
                        </View>
                        {Boolean(selectedBuyerCategoryObj?.description) && (
                          <Text style={s.buyerDescText}>{selectedBuyerCategoryObj.description}</Text>
                        )}
                      </View>
                    )}
                  </View>

                  {showBuyerBusinessNameField && (
                    <Field
                      label="Business / Organization / Shop Name"
                      required
                      value={answers.businessName || ''}
                      placeholder={`e.g. Kongu ${selectedBuyerDisplayLabel} / Sri Murugan Traders`}
                      onChangeText={(v) => editAnswer('businessName', v)}
                    />
                  )}

                  {complianceQuestions.length > 0 && (
                    <View style={s.farmPanel}>
                      <View style={[s.row, { alignItems: 'flex-start', marginBottom: 12 }]}>
                        <Text style={[s.farmHeading, { flex: 1, flexShrink: 1, marginBottom: 0 }]}>
                          {selectedBuyerDisplayLabel} Details
                        </Text>
                        <Text style={[s.pill, { fontSize: 10.5, flexShrink: 0 }]}>Category Requirements</Text>
                      </View>
                      {complianceQuestions.map((q) => {
                        const val = answers[q.answerKey] ?? (q.type === 'Yes / No' ? 'No' : '');
                        const followUpVal = answers[`${q.answerKey}_followUp`] || '';
                        if (q.type === 'Yes / No') {
                          return (
                            <View key={q.answerKey} style={s.field}>
                              <Text style={s.label}>
                                {q.question}
                                {q.required && <Text style={{ color: '#dc2838' }}> *</Text>}
                              </Text>
                              <View style={s.radioRow}>
                                {['Yes', 'No'].map((option) => (
                                  <Pressable
                                    key={option}
                                    accessibilityRole="radio"
                                    accessibilityLabel={`${q.question} ${option}`}
                                    accessibilityState={{ checked: val === option }}
                                    style={s.radioOption}
                                    onPress={() => editAnswer(q.answerKey, option)}
                                  >
                                    <Text style={s.radioMark}>{val === option ? '◉' : '○'}</Text>
                                    <Text style={s.value}>{option}</Text>
                                  </Pressable>
                                ))}
                              </View>
                              {val === 'Yes' && Boolean(q.followUpKey || q.followUpLabel) && (() => {
                                const followRule = resolveComplianceFieldRule(q, true);
                                const followValid =
                                  Boolean(followRule.exactLength) &&
                                  String(followUpVal || '').length === followRule.exactLength;
                                return (
                                  <View style={{ marginTop: 8 }}>
                                    <Field
                                      label={q.followUpLabel || 'License / Registration Number'}
                                      required={q.required}
                                      placeholder={`Enter ${q.followUpLabel || 'number'}`}
                                      value={followUpVal}
                                      numeric={followRule.mode === 'digits'}
                                      autoCapitalize={followRule.mode === 'alnum_upper' ? 'characters' : 'none'}
                                      maxLength={followRule.exactLength || undefined}
                                      helperText={
                                        followRule.exactLength
                                          ? followValid
                                            ? `✓ Valid ${followRule.exactLength} ${followRule.unitLabel}`
                                            : `Exact ${followRule.exactLength} ${followRule.unitLabel} required (${String(followUpVal || '').length}/${followRule.exactLength})`
                                          : undefined
                                      }
                                      helperValid={followValid}
                                      onChangeText={(v) =>
                                        editAnswer(
                                          `${q.answerKey}_followUp`,
                                          sanitizeComplianceValue(v, followRule)
                                        )
                                      }
                                    />
                                  </View>
                                );
                              })()}
                            </View>
                          );
                        }
                        if (q.type === 'Select') {
                          return (
                            <Field
                              key={q.answerKey}
                              label={q.question}
                              required={q.required}
                              value={val}
                              select={() => setSelector(q.answerKey)}
                            />
                          );
                        }
                        const fieldRule = resolveComplianceFieldRule(q, false);
                        const fieldValid =
                          Boolean(fieldRule.exactLength) &&
                          String(val || '').length === fieldRule.exactLength;
                        return (
                          <Field
                            key={q.answerKey}
                            label={q.question}
                            required={q.required}
                            placeholder={`Enter ${q.question}`}
                            value={val}
                            numeric={fieldRule.mode === 'digits'}
                            autoCapitalize={fieldRule.mode === 'alnum_upper' ? 'characters' : 'none'}
                            maxLength={fieldRule.exactLength || undefined}
                            helperText={
                              fieldRule.exactLength
                                ? fieldValid
                                  ? `✓ Valid ${fieldRule.exactLength} ${fieldRule.unitLabel}`
                                  : `Exact ${fieldRule.exactLength} ${fieldRule.unitLabel} required (${String(val || '').length}/${fieldRule.exactLength})`
                                : undefined
                            }
                            helperValid={fieldValid}
                            onChangeText={(v) =>
                              editAnswer(q.answerKey, sanitizeComplianceValue(v, fieldRule))
                            }
                          />
                        );
                      })}
                    </View>
                  )}

                  {String(profile.buyerType || '').trim().toLowerCase() === 'other' &&
                    complianceQuestions.length === 0 && (
                      <View style={s.farmPanel}>
                        <View style={s.row}>
                          <Text style={s.farmHeading}>Custom Buyer Classification Request</Text>
                          <Text style={[s.pill, { fontSize: 10 }]}>Admin Review</Text>
                        </View>
                        <Text style={s.subtitle}>
                          Tell us your exact buying or sourcing classification. Admin will verify your request before payment opens.
                        </Text>
                        <Field
                          label="Proposed Classification Name"
                          required
                          placeholder="e.g. Export House / Institutional Caterer"
                          value={answers.otherCategoryName || answers.otherCategory || ''}
                          onChangeText={(v) => {
                            editAnswer('otherCategoryName', v);
                            editAnswer('otherCategory', v);
                          }}
                        />
                        <Field
                          label="Sourcing / Activity Description"
                          required
                          placeholder="e.g. Bulk procurement of millets and spices"
                          value={answers.otherCategoryDescription || answers.otherPurpose || ''}
                          onChangeText={(v) => {
                            editAnswer('otherCategoryDescription', v);
                            editAnswer('otherPurpose', v);
                          }}
                        />
                      </View>
                    )}

                  <Text style={s.section}>Identity &amp; Location</Text>
                  <Field
                    label="Aadhaar Number (12 Digits)"
                    required
                    numeric
                    maxLength={12}
                    placeholder="Enter 12-digit Aadhaar number"
                    value={profile.aadhaarNumber || ''}
                    onChangeText={v => edit('aadhaarNumber', String(v || '').replace(/\D/g, '').slice(0, 12))}
                  />
                  <Field
                    label="Street Address"
                    required
                    placeholder="e.g. Shop No. 12, Main Bazaar"
                    value={profile.address}
                    onChangeText={v => edit('address', v)}
                  />
                  <Field
                    label="State"
                    required
                    placeholder="Select State"
                    value={profile.state}
                    select={() => {
                      setSelectorSearch('');
                      setSelector('state');
                    }}
                  />
                  <Field
                    label="District"
                    required
                    placeholder={profile.state ? 'Select District' : 'Select State first'}
                    value={profile.district}
                    select={() => {
                      setSelectorSearch('');
                      if (!profile.state) {
                        setError('Please select your State first.');
                        setSelector('state');
                      } else {
                        setSelector('district');
                      }
                    }}
                  />
                  <Field
                    label="PIN Code"
                    placeholder="e.g. 642001"
                    numeric
                    maxLength={6}
                    value={profile.pinCode}
                    onChangeText={v => edit('pinCode', String(v || '').replace(/\D/g, '').slice(0, 6))}
                  />
                </>
              )}
            </>
          )}

          {/* ==================================================== */}
          {/* STEP 2: STAGE 2 DETAILS & DOCUMENTS UPLOAD           */}
          {/* ==================================================== */}
          {step === 1 && (
            <>
              {showStage2InlineForm && (
                <View style={s.farmPanel}>
                  <View style={[s.row, { alignItems: 'flex-start', marginBottom: 12 }]}>
                    <Text style={[s.farmHeading, { flex: 1, flexShrink: 1, marginBottom: 0 }]}>
                      {`${stage2CategoryLabel || activeRoleSummaryLabel} Details`}
                    </Text>
                    <Text style={[s.pill, { fontSize: 10.5, flexShrink: 0 }]}>
                      Admin Required
                    </Text>
                  </View>
                  {complianceQuestions.map((q) => {
                    const val = answers[q.answerKey] ?? (q.type === 'Yes / No' ? 'No' : '');
                    const followUpVal = answers[`${q.answerKey}_followUp`] || '';
                    if (q.type === 'Yes / No') {
                      return (
                        <View key={q.answerKey} style={s.field}>
                          <Text style={s.label}>
                            {q.question}
                            {q.required && <Text style={{ color: '#dc2838' }}> *</Text>}
                          </Text>
                          <View style={s.radioRow}>
                            {['Yes', 'No'].map((option) => (
                              <Pressable
                                key={option}
                                accessibilityRole="radio"
                                accessibilityLabel={`${q.question} ${option}`}
                                accessibilityState={{ checked: val === option }}
                                style={s.radioOption}
                                onPress={() => editAnswer(q.answerKey, option)}
                              >
                                <Text style={s.radioMark}>{val === option ? '◉' : '○'}</Text>
                                <Text style={s.value}>{option}</Text>
                              </Pressable>
                            ))}
                          </View>
                          {val === 'Yes' && Boolean(q.followUpKey || q.followUpLabel) && (() => {
                            const followRule = resolveComplianceFieldRule(q, true);
                            const followValid =
                              Boolean(followRule.exactLength) &&
                              String(followUpVal || '').length === followRule.exactLength;
                            return (
                              <View style={{ marginTop: 8 }}>
                                <Field
                                  label={q.followUpLabel || 'License / Registration Number'}
                                  required={q.required}
                                  placeholder={`Enter ${q.followUpLabel || 'number'}`}
                                  value={followUpVal}
                                  numeric={followRule.mode === 'digits'}
                                  autoCapitalize={followRule.mode === 'alnum_upper' ? 'characters' : 'none'}
                                  maxLength={followRule.exactLength || undefined}
                                  helperText={
                                    followRule.exactLength
                                      ? followValid
                                        ? `✓ Valid ${followRule.exactLength} ${followRule.unitLabel}`
                                        : `Exact ${followRule.exactLength} ${followRule.unitLabel} required (${String(followUpVal || '').length}/${followRule.exactLength})`
                                      : undefined
                                  }
                                  helperValid={followValid}
                                  onChangeText={(v) =>
                                    editAnswer(
                                      `${q.answerKey}_followUp`,
                                      sanitizeComplianceValue(v, followRule)
                                    )
                                  }
                                />
                              </View>
                            );
                          })()}
                        </View>
                      );
                    }
                    if (q.type === 'Select') {
                      return (
                        <Field
                          key={q.answerKey}
                          label={q.question}
                          required={q.required}
                          value={val}
                          select={() => setSelector(q.answerKey)}
                        />
                      );
                    }
                    const fieldRule = resolveComplianceFieldRule(q, false);
                    const fieldValid =
                      Boolean(fieldRule.exactLength) &&
                      String(val || '').length === fieldRule.exactLength;
                    return (
                      <Field
                        key={q.answerKey}
                        label={q.question}
                        required={q.required}
                        placeholder={`Enter ${q.question}`}
                        value={val}
                        numeric={fieldRule.mode === 'digits'}
                        autoCapitalize={fieldRule.mode === 'alnum_upper' ? 'characters' : 'none'}
                        maxLength={fieldRule.exactLength || undefined}
                        helperText={
                          fieldRule.exactLength
                            ? fieldValid
                              ? `✓ Valid ${fieldRule.exactLength} ${fieldRule.unitLabel}`
                              : `Exact ${fieldRule.exactLength} ${fieldRule.unitLabel} required (${String(val || '').length}/${fieldRule.exactLength})`
                            : undefined
                        }
                        helperValid={fieldValid}
                        onChangeText={(v) =>
                          editAnswer(q.answerKey, sanitizeComplianceValue(v, fieldRule))
                        }
                      />
                    );
                  })}
                </View>
              )}

              {activeProofs.length > 0 ? activeProofs.map(([name, description, code, isDocReq = true]) => (
                <DocumentUploader
                  key={`${isSeller ? 'seller' : 'buyer'}_${code || name}`}
                  documentType={code || name}
                  title={name}
                  description={description}
                  required={isDocReq !== false}
                  uploadedDoc={getUploadedDocForProof(files, name, code)}
                  token={activeToken}
                  disabled={busy}
                  onUploadStart={(docType) => {
                    setError('');
                    setUploadingDocs(prev => ({ ...prev, [docType]: true }));
                  }}
                  onUploadEnd={(docType) => {
                    setUploadingDocs(prev => {
                      const next = { ...prev };
                      delete next[docType];
                      return next;
                    });
                  }}
                  onUploadSuccess={(doc) => {
                    const docKey = String(code || '').trim().toUpperCase();
                    setFiles(prev => ({
                      ...prev,
                      [name]: doc,
                      ...(docKey ? { [docKey]: doc } : {}),
                    }));
                    setCertified(false);
                    setError('');
                  }}
                  onRemove={() => {
                    const docKey = String(code || '').trim().toUpperCase();
                    setFiles(prev => {
                      const next = { ...prev };
                      delete next[name];
                      if (docKey) delete next[docKey];
                      return next;
                    });
                    setCertified(false);
                  }}
                />
              )) : !showStage2InlineForm ? (
                <View style={s.card}>
                  <Text style={s.subtitle}>
                    No additional verification documents are required for the selected classification. You may proceed to Review.
                  </Text>
                </View>
              ) : null}
            </>
          )}

          {/* ==================================================== */}
          {/* STEP 3: REVIEW & FINALIZE                            */}
          {/* ==================================================== */}
          {step === 2 && (
            <>
              <View style={s.card}>
                <View style={s.row}>
                  <Text style={s.cardTitle}>Account Credentials</Text>
                  <Text style={s.muted}>Verified Account</Text>
                </View>
                <View style={s.identity}>
                  <View style={s.icon}>
                    <Text style={s.buttonText}>{initials || 'U'}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>{effectiveName}</Text>
                    <Text style={s.muted}>Full Name / Username</Text>
                  </View>
                </View>
                <Detail label="Email Address" value={effectiveEmail} icon="mail" />
                <Detail label="Mobile Number" value={`+91 ${effectiveMobile}`} icon="phone" />
              </View>

              <View style={s.card}>
                <View style={s.classificationHeader}>
                  <Text style={s.classificationTitle}>
                    {isSeller ? 'Seller classification' : 'Buyer classification'}
                  </Text>
                  <View style={s.classificationPillsWrap}>
                    {selectedRoles.map(role => (
                      <View key={role} style={s.classificationPill}>
                        <Text style={s.classificationPillText}>{role}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                {getClassificationReviewRows({
                  isSeller,
                  profile,
                  sellerTypes,
                  fieldValues,
                  businessName: isSeller
                    ? sellerBusinessName
                    : showBuyerBusinessNameField
                      ? answers.businessName || ''
                      : '',
                  complianceQuestions,
                  answers,
                }).map((row, index) => (
                  <Detail key={`${row.label}-${index}`} label={row.label} value={row.value} icon={row.icon} />
                ))}
              </View>

              {(showDocsStep || Object.keys(files).length > 0) && (
                <View style={s.card}>
                  <Text style={s.cardTitle}>
                    Verification Documents {hasAnyRequiredDoc ? '· Required' : '· Optional'}
                  </Text>
                  {Object.keys(files).length ? (
                    (() => {
                      const seenIds = new Set();
                      const dedupedDocs = [];
                      for (const [key, file] of Object.entries(files)) {
                        if (!file || typeof file !== 'object') continue;
                        const idKey = file.documentId || file.fileName || key;
                        if (seenIds.has(idKey)) continue;
                        seenIds.add(idKey);
                        dedupedDocs.push([
                          formatDocumentTypeLabel(file.documentType || key),
                          file,
                        ]);
                      }
                      return dedupedDocs.map(([label, file], idx) => (
                        <Detail
                          key={`${label}-${file.documentId || idx}`}
                          label={label}
                          value={`${file.fileName || file.name}${file.documentId ? ` (ID: ${file.documentId})` : ''}`}
                          icon="doc"
                        />
                      ));
                    })()
                  ) : (
                    <Text style={s.subtitle}>No verification documents attached</Text>
                  )}
                </View>
              )}

              <Pressable
                style={[s.card, s.inline]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: certified }}
                onPress={() => { setCertified(!certified); setError(''); }}
              >
                <Text style={[s.linkText, { fontSize: 20 }]}>{certified ? '☑' : '☐'}</Text>
                <Text style={[s.value, { flex: 1 }]}>
                  I certify that the information entered above is genuine and accurate. I agree to trade on Ulavan Santhai following direct agricultural trade practices with 0% middleman margin.
                </Text>
              </Pressable>
            </>
          )}

          {/* ==================================================== */}
          {/* STEP 4: ADMIN APPROVAL                               */}
          {/* ==================================================== */}
          {step === 3 && (() => {
            const normSt = String(approvalInfo.status || '').trim().toLowerCase();
            const isApproved = Boolean(approvalInfo.approved || normSt === 'approved' || normSt === 'verified');
            const isPaidActive = Boolean(!isUnlockMode && approvalInfo.paid && isApproved);
            const isDeclined = normSt === 'rejected' || normSt === 'suspended';
            const {
              resolvedName,
              catReqStatus,
              isStage1OtherPending,
              isAwaitingStage2,
              isStage2WaitingFinal,
            } = computeTwoStageOtherState({
              approvalInfo,
              isSeller,
              isApproved,
              isDeclined,
            });
            const businessDisplayName = isSeller
              ? (sellerBusinessName || fieldValues.otherSellerName || fieldValues.farmerFarmName || user?.sellerData?.businessName || profile.name || '—')
              : (answers.businessName || profile.name || user?.name || '—');
            const classificationDisplay = isSeller
              ? (sellerTypes.join(', ') || 'Seller')
              : (profile.buyerType || 'Buyer');
            const remarksText = isPaidActive
              ? `Payment verified and membership is active. You can now access the full ${isSeller ? 'Seller Dashboard' : 'marketplace'}.`
              : approvalInfo.comments ||
                (isAwaitingStage2
                  ? `Admin approved "${resolvedName}". Please complete its required details and documents, then resubmit for final Admin approval.`
                  : isStage2WaitingFinal
                    ? 'Category compliance details and documents submitted. Waiting for final Admin approval before payment.'
                    : 'Application submitted. Waiting for Admin verification before payment request.');

            const pillLabel = isApproved
              ? 'Admin Approved'
              : isDeclined
                ? (approvalInfo.status || 'Verification Declined')
                : isAwaitingStage2
                  ? 'Action Needed · Complete Details & Docs'
                  : isStage2WaitingFinal
                    ? 'Stage 2 · Pending Final Approval'
                    : isStage1OtherPending
                      ? 'Stage 1 · Pending Category Setup'
                      : 'Pending Admin Review';

            return (
              <>
                <View style={s.card}>
                  <Text style={s.approvalSectionLabel}>VERIFICATION DECISION</Text>
                  <View
                    style={[
                      s.approvalStatusPill,
                      isApproved
                        ? s.approvalStatusPillApproved
                        : isDeclined
                          ? s.approvalStatusPillDeclined
                          : s.approvalStatusPillPending,
                    ]}
                  >
                    <View
                      style={[
                        s.approvalStatusDot,
                        {
                          backgroundColor: isApproved
                            ? '#16A34A'
                            : isDeclined
                              ? '#DC2626'
                              : '#D97706',
                        },
                      ]}
                    />
                    <Text
                      style={[
                        s.approvalStatusText,
                        isApproved
                          ? s.approvalStatusTextApproved
                          : isDeclined
                            ? s.approvalStatusTextDeclined
                            : s.approvalStatusTextPending,
                      ]}
                    >
                      {pillLabel}
                    </Text>
                  </View>

                  {isAwaitingStage2 && !isSeller && (() => {
                    const {
                      resolvedName: bStage2Name,
                      stage2Questions: bStage2Questions,
                      stage2Proofs: bStage2Proofs,
                    } = getBuyerStage2Requirements();
                    return (
                      <View style={{ marginTop: 12, gap: 12 }}>
                        <View style={s.stage2Banner}>
                          <Text style={s.stage2BannerTitle}>
                            {`Approval #1 Complete: "${bStage2Name || resolvedName}" Ready`}
                          </Text>
                          <Text style={s.stage2BannerText}>
                            Complete the Admin-requested fields &amp; documents right here, then submit for final Admin Approval (#2) before payment.
                          </Text>
                        </View>

                        {bStage2Questions.length > 0 && (
                          <View style={s.farmPanel}>
                            <View style={[s.row, { alignItems: 'flex-start', marginBottom: 12 }]}>
                              <Text style={[s.farmHeading, { flex: 1, flexShrink: 1, marginBottom: 0 }]}>
                                {`${bStage2Name || resolvedName} Details`}
                              </Text>
                              <Text style={[s.pill, { fontSize: 10.5, flexShrink: 0 }]}>
                                Admin Required
                              </Text>
                            </View>
                            {bStage2Questions.map((q) => {
                              const val = answers[q.answerKey] ?? (q.type === 'Yes / No' ? 'No' : '');
                              const followUpVal = answers[`${q.answerKey}_followUp`] || '';
                              if (q.type === 'Yes / No') {
                                return (
                                  <View key={q.answerKey} style={s.field}>
                                    <Text style={s.label}>
                                      {q.question}
                                      {q.required && <Text style={{ color: '#dc2838' }}> *</Text>}
                                    </Text>
                                    <View style={s.radioRow}>
                                      {['Yes', 'No'].map((option) => (
                                        <Pressable
                                          key={option}
                                          accessibilityRole="radio"
                                          accessibilityState={{ checked: val === option }}
                                          style={s.radioOption}
                                          onPress={() => editAnswer(q.answerKey, option)}
                                        >
                                          <Text style={s.radioMark}>{val === option ? '◉' : '○'}</Text>
                                          <Text style={s.value}>{option}</Text>
                                        </Pressable>
                                      ))}
                                    </View>
                                    {val === 'Yes' && Boolean(q.followUpKey || q.followUpLabel) && (() => {
                                      const followRule = resolveComplianceFieldRule(q, true);
                                      const followValid =
                                        Boolean(followRule.exactLength) &&
                                        String(followUpVal || '').length === followRule.exactLength;
                                      return (
                                        <View style={{ marginTop: 8 }}>
                                          <Field
                                            label={q.followUpLabel || 'License / Registration Number'}
                                            required={q.required}
                                            placeholder={`Enter ${q.followUpLabel || 'number'}`}
                                            value={followUpVal}
                                            numeric={followRule.mode === 'digits'}
                                            autoCapitalize={followRule.mode === 'alnum_upper' ? 'characters' : 'none'}
                                            maxLength={followRule.exactLength || undefined}
                                            helperText={
                                              followRule.exactLength
                                                ? followValid
                                                  ? `✓ Valid ${followRule.exactLength} ${followRule.unitLabel}`
                                                  : `Exact ${followRule.exactLength} ${followRule.unitLabel} required (${String(followUpVal || '').length}/${followRule.exactLength})`
                                                : undefined
                                            }
                                            helperValid={followValid}
                                            onChangeText={(v) =>
                                              editAnswer(
                                                `${q.answerKey}_followUp`,
                                                sanitizeComplianceValue(v, followRule)
                                              )
                                            }
                                          />
                                        </View>
                                      );
                                    })()}
                                  </View>
                                );
                              }
                              if (q.type === 'Select') {
                                return (
                                  <Field
                                    key={q.answerKey}
                                    label={q.question}
                                    required={q.required}
                                    value={val}
                                    select={() => setSelector(q.answerKey)}
                                  />
                                );
                              }
                              const fieldRule = resolveComplianceFieldRule(q, false);
                              const fieldValid =
                                Boolean(fieldRule.exactLength) &&
                                String(val || '').length === fieldRule.exactLength;
                              return (
                                <Field
                                  key={q.answerKey}
                                  label={q.question}
                                  required={q.required}
                                  placeholder={`Enter ${q.question}`}
                                  value={val}
                                  numeric={fieldRule.mode === 'digits'}
                                  autoCapitalize={fieldRule.mode === 'alnum_upper' ? 'characters' : 'none'}
                                  maxLength={fieldRule.exactLength || undefined}
                                  helperText={
                                    fieldRule.exactLength
                                      ? fieldValid
                                        ? `✓ Valid ${fieldRule.exactLength} ${fieldRule.unitLabel}`
                                        : `Exact ${fieldRule.exactLength} ${fieldRule.unitLabel} required (${String(val || '').length}/${fieldRule.exactLength})`
                                      : undefined
                                  }
                                  helperValid={fieldValid}
                                  onChangeText={(v) =>
                                    editAnswer(q.answerKey, sanitizeComplianceValue(v, fieldRule))
                                  }
                                />
                              );
                            })}
                          </View>
                        )}

                        {bStage2Proofs.length > 0 && (
                          <View style={{ gap: 10 }}>
                            {bStage2Proofs.map(([name, description, code, isDocReq = true]) => (
                              <DocumentUploader
                                key={`buyer_stage2_${code || name}`}
                                documentType={code || name}
                                title={name}
                                description={description}
                                required={isDocReq !== false}
                                uploadedDoc={getUploadedDocForProof(files, name, code)}
                                token={activeToken}
                                disabled={busy}
                                onUploadStart={(docType) => {
                                  setError('');
                                  setUploadingDocs((prev) => ({ ...prev, [docType]: true }));
                                }}
                                onUploadEnd={(docType) => {
                                  setUploadingDocs((prev) => {
                                    const next = { ...prev };
                                    delete next[docType];
                                    return next;
                                  });
                                }}
                                onUploadSuccess={(doc) => {
                                  const docKey = String(code || '').trim().toUpperCase();
                                  setFiles((prev) => ({
                                    ...prev,
                                    [name]: doc,
                                    ...(docKey ? { [docKey]: doc } : {}),
                                  }));
                                  setError('');
                                }}
                                onRemove={() => {
                                  const docKey = String(code || '').trim().toUpperCase();
                                  setFiles((prev) => {
                                    const next = { ...prev };
                                    delete next[name];
                                    if (docKey) delete next[docKey];
                                    return next;
                                  });
                                }}
                              />
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })()}

                  {isAwaitingStage2 && isSeller && (
                    <View style={s.stage2Banner}>
                      <Text style={s.stage2BannerTitle}>
                        {`Approval #1 Complete: "${resolvedName}" Ready`}
                      </Text>
                      <Text style={s.stage2BannerText}>
                        Admin has assigned your category and configured its required fields &amp; documents. Tap below to complete them and submit for final Admin Approval (#2) before payment.
                      </Text>
                    </View>
                  )}

                  {isStage1OtherPending && (
                    <View style={s.stage2InfoBanner}>
                      <Text style={s.stage2InfoTitle}>2-Step Approval Process</Text>
                      <Text style={s.stage2InfoText}>
                        1) Admin reviews your custom &quot;Other&quot; category &amp; sets required fields/docs.{'\n'}
                        2) You fill those details &amp; upload docs for Final Approval, then Payment unlocks.
                      </Text>
                    </View>
                  )}

                  {isStage2WaitingFinal && (
                    <View style={s.stage2InfoBanner}>
                      <Text style={s.stage2InfoTitle}>Stage 2 Submitted · Waiting for Final Approval</Text>
                      <Text style={s.stage2InfoText}>
                        Your required details and documents for &quot;{resolvedName || classificationDisplay}&quot; are saved in the database. Once Admin gives final approval, {paymentStageLabel} Payment will unlock.
                      </Text>
                    </View>
                  )}

                  <Detail label="Business / Enterprise" value={businessDisplayName} />

                  <View style={s.detail}>
                    <View style={s.detailTextCol}>
                      <Text style={s.detailLabel}>Selected Classification(s)</Text>
                      <Text style={[s.detailValue, { color: green }]}>{classificationDisplay}</Text>
                    </View>
                  </View>

                  {approvalInfo.applicationId ? (
                    <Detail label="Application Reference" value={approvalInfo.applicationId} />
                  ) : null}

                  <View style={s.detail}>
                    <View style={s.detailTextCol}>
                      <Text style={s.detailLabel}>Membership Fee ({paymentStageLabel})</Text>
                      <Text style={s.detailValue}>
                        ₹{totalAmount}{' '}
                        <Text style={s.approvalFeeSub}>
                          {isPaidActive
                            ? '(Paid & Active)'
                            : isApproved
                              ? '(Ready to Pay)'
                              : '(After Final Approval)'}
                        </Text>
                      </Text>
                    </View>
                  </View>

                  {approvalInfo.categoryRequest && (
                    <Detail
                      label="Custom Category Request"
                      value={
                        catReqStatus === 'MAPPED_EXISTING'
                          ? `${approvalInfo.categoryRequest.requestedName} → Mapped to "${resolvedName}"`
                          : catReqStatus === 'APPROVED_NEW'
                            ? `${approvalInfo.categoryRequest.requestedName} → Created "${resolvedName}"`
                            : catReqStatus === 'REJECTED'
                              ? `${approvalInfo.categoryRequest.requestedName} (Declined)`
                              : `${approvalInfo.categoryRequest.requestedName} (Awaiting Admin Setup)`
                      }
                    />
                  )}

                  <View style={s.detail}>
                    <View style={s.detailTextCol}>
                      <Text style={s.approvalRemarksLabel}>ADMIN VERIFICATION REMARKS</Text>
                      <Text style={s.approvalRemarksValue}>{remarksText}</Text>
                    </View>
                  </View>
                </View>

                <View style={s.approvalFooter}>
                  {isPaidActive ? (
                    <Action
                      onPress={() => {
                        const { redirectTo: _cRedir, ...cleanCacheUser } = getSessionCache()?.user || {};
                        const { redirectTo: _uRedir, ...cleanPropUser } = user || {};
                        onComplete?.({
                          ...cleanCacheUser,
                          ...cleanPropUser,
                          ...(isSeller
                            ? { sellerOnboarded: true, sellerApproved: true, sellerPaid: true, sellerStatus: 'Approved' }
                            : { buyerOnboarded: true, buyerApproved: true, buyerPaid: true, buyerStatus: 'Approved' }),
                        });
                      }}
                    >
                      {isSeller ? 'Go to Seller Dashboard  →' : 'Explore Marketplace  →'}
                    </Action>
                  ) : isAwaitingStage2 && !isSeller ? (
                    <>
                      <Action disabled={busy || isUploadingAny} onPress={handleSubmitBuyerStage2Inline}>
                        {isUploadingAny
                          ? 'Uploading document…'
                          : busy
                            ? 'Submitting…'
                            : 'Submit Details for Final Approval  →'}
                      </Action>
                      <Action secondary disabled={approvalInfo.refreshing} onPress={refreshApprovalStatus}>
                        {approvalInfo.refreshing ? 'Checking Status…' : '↻  Refresh Approval Status'}
                      </Action>
                    </>
                  ) : isAwaitingStage2 ? (
                    <>
                      <Action disabled={busy} onPress={handleCompleteStage2}>
                        {busy
                          ? 'Loading Requirements…'
                          : `Complete "${resolvedName}" Details & Docs  →`}
                      </Action>
                      <Action secondary disabled={approvalInfo.refreshing} onPress={refreshApprovalStatus}>
                        {approvalInfo.refreshing ? 'Checking Status…' : '↻  Refresh Approval Status'}
                      </Action>
                    </>
                  ) : isApproved ? (
                    <Action onPress={() => go(4)}>
                      {`Proceed to Payment (${paymentStageLabel})  →`}
                    </Action>
                  ) : isDeclined ? (
                    <Action onPress={() => go(0)}>
                      Edit &amp; Resubmit Application  →
                    </Action>
                  ) : (
                    <Action disabled={approvalInfo.refreshing} onPress={refreshApprovalStatus}>
                      {approvalInfo.refreshing ? 'Checking Status…' : '↻  Refresh Approval Status'}
                    </Action>
                  )}

                  {onChangeRole ? (
                    <Action secondary disabled={approvalInfo.refreshing} onPress={onChangeRole}>
                      ←  Back to Role Switcher
                    </Action>
                  ) : null}
                </View>
              </>
            );
          })()}

          {/* ==================================================== */}
          {/* STEP 5: PAYMENT & PLAN ACTIVATION                   */}
          {/* ==================================================== */}
          {step === 4 && (
            receipt ? (() => {
              const postPayPayload = buildCompletionPayload(receipt, verifiedLiveUser);
              const postPayApproval = resolveRoleApproval(postPayPayload, isSeller ? 'seller' : 'buyer');
              return (
                <View style={s.card}>
                  <View style={{ alignItems: 'center', marginBottom: 18 }}>
                    <Text style={{ fontSize: 44 }}>
                      {postPayApproval.blocked ? '⏳' : '🎉'}
                    </Text>
                    <Text style={s.planTitle}>
                      {postPayApproval.blocked
                        ? 'Payment Verified & Submitted!'
                        : 'Membership Active!'}
                    </Text>
                    <Text style={s.subtitle}>
                      {postPayApproval.blocked
                        ? `Your ${isSeller ? 'Seller' : 'Buyer'} profile & payment are submitted and awaiting Admin approval.`
                        : 'Your 1-year platform access is confirmed.'}
                    </Text>
                  </View>
                  <Detail label="Invoice ID" value={receipt.razorpay_payment_id || 'INV-' + Date.now()} />
                  <Detail label="Plan" value={isSeller ? sellerPlan.name : 'Buyer Verified Plan'} />
                  {isSeller && <Detail label="Seller Classifications" value={sellerTypes.join(', ')} />}
                  <Detail label="Amount Paid" value={`₹${totalAmount}.00`} />
                  <Detail
                    label="Status"
                    value={postPayApproval.blocked ? (postPayApproval.status || 'Pending Review') : 'Verified & Active'}
                  />

                  <View style={{ marginTop: 24, gap: 10 }}>
                    {isSeller ? (
                      <>
                        <Action onPress={() => onComplete?.(postPayPayload)}>
                          Go to Seller Dashboard →
                        </Action>
                        <Action
                          secondary
                          onPress={() =>
                            onComplete?.({
                              ...postPayPayload,
                              redirectTo: 'get-started',
                            })
                          }
                        >
                          Role Switcher (Buyer / Seller)
                        </Action>
                      </>
                    ) : postPayApproval.blocked ? (
                      <>
                        <Action
                          onPress={() =>
                            onComplete?.({
                              ...postPayPayload,
                              redirectTo: 'get-started',
                            })
                          }
                        >
                          Check Approval Status (Role Selection) →
                        </Action>
                        <Action secondary onPress={() => onChangeRole?.()}>
                          Return to Marketplace Roles
                        </Action>
                      </>
                    ) : (
                      <>
                        <Action onPress={() => onComplete?.(postPayPayload)}>
                          Explore Marketplace →
                        </Action>
                        <Action
                          secondary
                          onPress={() =>
                            onComplete?.({
                              ...postPayPayload,
                              redirectTo: 'get-started',
                            })
                          }
                        >
                          Role Switcher (Buyer / Seller)
                        </Action>
                      </>
                    )}
                  </View>
                </View>
              );
            })() : !isUnlockMode && approvalInfo.paid && approvalInfo.approved ? (
              <View style={s.card}>
                <View style={{ alignItems: 'center', marginBottom: 18 }}>
                  <Text style={{ fontSize: 44 }}>🎉</Text>
                  <Text style={s.planTitle}>Membership Active!</Text>
                  <Text style={s.subtitle}>
                    {`Your ${isSeller ? 'Seller' : 'Buyer'} account is verified, paid & active.`}
                  </Text>
                </View>
                <Detail label="Plan" value={isSeller ? sellerPlan.name : 'Buyer Verified Plan'} />
                <Detail label="Amount Paid" value={`₹${totalAmount}.00`} />
                <Detail label="Status" value="Verified & Active" />
                <View style={{ marginTop: 24, gap: 10 }}>
                  <Action
                    onPress={() => {
                      const { redirectTo: _cRedir, ...cleanCacheUser } = getSessionCache()?.user || {};
                      const { redirectTo: _uRedir, ...cleanPropUser } = user || {};
                      onComplete?.({
                        ...cleanCacheUser,
                        ...cleanPropUser,
                        ...(isSeller
                          ? { sellerOnboarded: true, sellerApproved: true, sellerPaid: true, sellerStatus: 'Approved' }
                          : { buyerOnboarded: true, buyerApproved: true, buyerPaid: true, buyerStatus: 'Approved' }),
                      });
                    }}
                  >
                    {isSeller ? 'Go to Seller Dashboard →' : 'Explore Marketplace →'}
                  </Action>
                </View>
              </View>
            ) : (
              <>
                <View style={s.card}>
                  <View style={s.row}>
                    <Text style={s.pill}>{isSeller ? sellerPlan.badge : 'Buyer Membership'}</Text>
                    <Text style={s.price}>₹{totalAmount}</Text>
                  </View>
                  <Text style={[s.muted, { textAlign: 'right' }]}>
                    {isSeller && roleCount > 1
                      ? `/ Year (${roleCount} roles × ₹${unitPlanPrice})`
                      : `/ Year (₹${(totalAmount / 365).toFixed(2)}/day)`}
                  </Text>
                  <Text style={s.planTitle}>
                    {isSeller ? sellerPlan.title : 'Verified Buyer Platform Access'}
                  </Text>
                  <Text style={s.subtitle}>
                    {isSeller
                      ? sellerPlan.description
                      : 'Full 1-year verified access to connect with cultivators and procure agricultural produce.'}
                  </Text>
                  {(isSeller ? sellerPlan.benefits : benefits).map(item => (
                    <View key={item} style={s.benefit}>
                      <Text style={s.selected}>✔</Text>
                      <Text style={[s.value, { flex: 1 }]}>{item}</Text>
                    </View>
                  ))}
                </View>

                <View style={s.card}>
                  <Text style={s.cardTitle}>Payment Summary</Text>
                  <View style={s.summary}>
                    <Text style={s.muted}>
                      {isSeller ? `Seller Classifications (${roleCount} × ₹${unitPlanPrice})` : 'Annual Membership (365 Days)'}
                    </Text>
                    <Text style={s.label}>₹{totalAmount}</Text>
                  </View>
                  <View style={s.row}>
                    <Text style={s.muted}>Taxes &amp; Platform Fees</Text>
                    <Text style={s.label}>₹0</Text>
                  </View>
                  <View style={[s.row, s.total]}>
                    <Text style={s.label}>Total Payable</Text>
                    <Text style={s.price}>₹{totalAmount}</Text>
                  </View>
                  <Action disabled={busy || hydratingDraft} onPress={pay}>
                    {hydratingDraft
                      ? 'Syncing details…'
                      : busy
                        ? 'Please wait…'
                        : `Subscribe & Pay ₹${totalAmount}  →`}
                  </Action>
                  <Text style={s.center}>Official Gateway (UPI, Cards, NetBanking)</Text>
                </View>
              </>
            )
          )}

          {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}

          {/* Bottom Footer Actions */}
          {!receipt && step !== 3 && (
            <View style={s.footer}>
              {step < 3 && (
                <Action
                  disabled={busy || isUploadingAny || hydratingDraft}
                  onPress={[continueProfile, continueDocuments, proceed][step]}
                >
                  {hydratingDraft
                    ? 'Syncing saved data…'
                    : isUploadingAny
                      ? 'Uploading document…'
                      : [
                        showDocsStep ? 'Continue to documents' : 'Continue to review',
                        'Continue to review',
                        isOtherStage2Flow ? 'Submit Details for Final Approval' : 'Submit for Admin Approval',
                      ][step] + '  →'}
                </Action>
              )}
              <Action secondary disabled={busy} onPress={back}>
                ←  {[
                  'Change Role',
                  isOtherStage2Flow ? 'Back to Approval' : 'Back to profile',
                  showDocsStep
                    ? (showStage2InlineForm ? 'Back to Details & Docs' : 'Back to Documents')
                    : 'Back to profile',
                  'Back to Review',
                  'Back to Approval',
                ][step]}
              </Action>
              {step === 4 && <Text style={s.center}>🔒 Encrypted &amp; Secure Payment</Text>}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Selector Modal for State, District & Classification */}
      <Modal
        transparent
        visible={!!selector}
        animationType="fade"
        onRequestClose={() => {
          setSelectorSearch('');
          setSelector(null);
        }}
      >
        <View style={s.shade}>
          <View style={s.menu}>
            <Text style={s.cardTitle}>
              {selectedField?.label ||
                (selector === 'state'
                  ? 'Select State'
                  : selector === 'district'
                    ? profile.state
                      ? `Select District (${profile.state})`
                      : 'Select Operating District'
                    : classification)}
            </Text>
            {(selector === 'state' || selector === 'district') && (
              <TextInput
                style={[s.input, { marginBottom: 4 }]}
                placeholder={selector === 'state' ? 'Search state...' : 'Search district...'}
                placeholderTextColor="#85909c"
                value={selectorSearch}
                onChangeText={setSelectorSearch}
              />
            )}
            <ScrollView style={{ maxHeight: 350 }} keyboardShouldPersistTaps="handled">
              {selector === 'buyerType' ? (
                buyerCategoryPickerItems
                  .filter((cat) => {
                    const q = selectorSearch.trim().toLowerCase();
                    if (!q) return true;
                    if (
                      String(cat.id || '').toUpperCase() === 'OTHER' ||
                      String(cat.name || '').trim().toLowerCase() === 'other'
                    ) {
                      return true; // Always keep "Other" visible while searching
                    }
                    return (
                      String(cat.name || cat.code || '').toLowerCase().includes(q) ||
                      String(cat.description || '').toLowerCase().includes(q)
                    );
                  })
                  .map((cat, idx) => {
                  const optLabel = cat.name || cat.code;
                  const optVal = cat.name || cat.code;
                  const isOtherItem =
                    String(cat.id || '').toUpperCase() === 'OTHER' ||
                    String(optLabel || '').trim().toLowerCase() === 'other';
                  const isSel = isOtherItem
                    ? isOtherBuyerSelected
                    : selectedBuyerCategoryObj
                      ? (selectedBuyerCategoryObj.id && cat.id
                        ? String(selectedBuyerCategoryObj.id) === String(cat.id)
                        : String(selectedBuyerCategoryObj.name || selectedBuyerCategoryObj.code || '').trim().toLowerCase() ===
                        String(optLabel || '').trim().toLowerCase())
                      : String(profile.buyerType || '').trim().toLowerCase() ===
                      String(optVal || '').trim().toLowerCase();
                  return (
                    <Pressable
                      key={cat.id || `${optLabel}_${idx}`}
                      style={[
                        s.option,
                        isOtherItem && {
                          backgroundColor: '#F2F9EC',
                          borderTopWidth: 1,
                          borderTopColor: '#B7DB9E',
                          borderRadius: 10,
                          paddingHorizontal: 10,
                          marginTop: 6,
                        },
                        isSel && { backgroundColor: '#ECFDF5', borderRadius: 10, paddingHorizontal: 10 },
                      ]}
                      onPress={() => {
                        edit('buyerType', optVal);
                        setSelectorSearch('');
                        setSelector(null);
                      }}
                    >
                      <Text
                        style={[
                          s.value,
                          isOtherItem && { color: green, fontWeight: '800' },
                          isSel && { color: green, fontWeight: '700' },
                        ]}
                      >
                        {isOtherItem ? '+ Other (Request New Classification)' : optLabel}
                      </Text>
                      {Boolean(cat.description) && (
                        <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                          {cat.description}
                        </Text>
                      )}
                    </Pressable>
                  );
                })
              ) : (
                options
                  .filter((opt) =>
                    !selectorSearch.trim() ||
                    String(opt).toLowerCase().includes(selectorSearch.trim().toLowerCase())
                  )
                  .map(option => {
                    const isActiveOpt =
                      selector === 'state'
                        ? profile.state === option
                        : selector === 'district'
                          ? profile.district === option
                          : selectedField
                            ? answers[selector] === option
                            : false;
                    return (
                      <Pressable
                        key={option}
                        style={[
                          s.option,
                          isActiveOpt && { backgroundColor: '#ECFDF5', borderRadius: 10, paddingHorizontal: 10 },
                        ]}
                        onPress={() => {
                          if (selector === 'state') {
                            const nextOpts = getDistrictOptions(option);
                            setProfile(prev => ({
                              ...prev,
                              state: option,
                              district: nextOpts.includes(prev.district) ? prev.district : '',
                            }));
                            setError('');
                          } else if (selectedField) {
                            editAnswer(selector, option);
                          } else {
                            edit(selector, option);
                          }
                          setSelectorSearch('');
                          setSelector(null);
                        }}
                      >
                        <Text style={[s.value, isActiveOpt && { color: green, fontWeight: '700' }]}>
                          {option}
                        </Text>
                      </Pressable>
                    );
                  })
              )}
            </ScrollView>
            <Action
              secondary
              onPress={() => {
                setSelectorSearch('');
                setSelector(null);
              }}
            >
              Cancel
            </Action>
          </View>
        </View>
      </Modal>

      {/* Multiple Seller Roles Info Modal */}
      <Modal
        transparent
        visible={isSeller && showMultiRoleModal}
        animationType="fade"
        onRequestClose={() => setShowMultiRoleModal(false)}
      >
        <View style={s.multiModalOverlay}>
          <View style={s.multiModalCard}>
            <View style={s.multiModalBadge}>
              <Text style={s.multiModalBadgeText}>₹</Text>
            </View>
            <Text style={s.multiModalTitle}>Multiple Roles Supported</Text>
            <Text style={s.multiModalSubtitle}>
              You can select{' '}
              <Text style={s.multiModalSubtitleBold}>one or more</Text>{' '}
              Seller Classifications that match your business.
            </Text>
            <View style={s.multiModalPriceBox}>
              <Text style={s.multiModalPriceText}>₹{unitPlanPrice} per category / year</Text>
              <Text style={s.multiModalPriceSub}>
                {sellerTypes.length} {sellerTypes.length === 1 ? 'category' : 'categories'} selected • Total: ₹{(sellerTypes.length * unitPlanPrice).toLocaleString('en-IN')} / year
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              style={s.multiModalBtn}
              onPress={() => setShowMultiRoleModal(false)}
            >
              <Text style={s.multiModalBtnText}>Got it, Continue</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Razorpay Gateway Modal */}
      {order && (
        <BuyerCheckout
          planName={planName}
          order={order}
          onResult={verify}
          onCancel={message => {
            setOrder(null);
            if (message) setError(message);
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  syncBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EAF5EC',
    borderWidth: 1,
    borderColor: '#BEE3C8',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  syncBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#174B35',
  },
  ruleHint: {
    fontSize: 11.5,
    color: '#6B7280',
    fontWeight: '600',
    marginTop: 2,
  },
  ruleHintValid: {
    color: '#166534',
  },
  stage2Banner: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#6EE7B7',
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
    marginBottom: 4,
    gap: 4,
  },
  stage2BannerTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#065F46',
  },
  stage2BannerText: {
    fontSize: 12.5,
    color: '#047857',
    lineHeight: 18,
  },
  stage2InfoBanner: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
    marginBottom: 4,
    gap: 4,
  },
  stage2InfoTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  stage2InfoText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  buyerProofHeading: { alignItems: 'flex-start', gap: 8 },
  radioRow: { flexDirection: 'row', gap: 20 },
  radioOption: { flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 44 },
  radioMark: { color: green, fontSize: 22 },
  farmPanel: {
    padding: 18,
    borderRadius: 20,
    backgroundColor: '#f1f8ed',
    borderWidth: 1,
    borderColor: '#a7edc6',
    marginBottom: 16,
  },
  farmHeading: {
    color: green,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 14,
    fontSize: 13,
  },
  uploadConfirm: {
    marginTop: 14,
    gap: 10,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingTop: 16,
    marginTop: 14,
    borderTopWidth: 1,
    borderColor: '#e6e9ed',
  },
  screen: {
    flex: 1,
    backgroundColor: '#F5F7EC',
  },
  header: {
    backgroundColor: '#FBFCF8',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderColor: '#dbe2d3',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: green,
  },
  headerPillBtn: {
    backgroundColor: '#E8F0E3',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(114, 155, 89, 0.4)',
  },
  headerPillText: {
    color: green,
    fontSize: 12.5,
    fontWeight: '700',
  },
  tabs: {
    flexDirection: 'row',
    gap: 7,
  },
  tab: {
    flex: 1,
    gap: 6,
    paddingVertical: 2,
  },
  track: {
    height: 5,
    backgroundColor: '#dce4d4',
    borderRadius: 4,
  },
  tabText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
    textAlign: 'center',
  },
  selected: {
    color: green,
    fontWeight: '800',
  },
  content: {
    width: '100%',
    maxWidth: 580,
    alignSelf: 'center',
    padding: 18,
    paddingTop: 20,
  },
  intro: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 20,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: green,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepHeaderIcon: {
    width: 22,
    height: 22,
  },
  iconText: {
    color: 'white',
    fontSize: 20,
  },
  title: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '900',
    color: green,
  },
  subtitle: {
    color: '#526077',
    fontSize: 13.5,
    lineHeight: 19,
    marginTop: 2,
  },
  section: {
    borderTopWidth: 1,
    borderColor: '#dce2db',
    paddingTop: 14,
    marginVertical: 10,
    color: green,
    fontSize: 15.5,
    fontWeight: '800',
  },
  field: {
    marginBottom: 14,
    gap: 6,
  },
  label: {
    fontSize: 13.5,
    color: '#1F2937',
    fontWeight: '700',
  },
  value: {
    color: '#1F2937',
    fontSize: 14,
    lineHeight: 20,
  },
  chevron: {
    fontSize: 16,
    color: '#64748B',
    fontWeight: '700',
  },
  input: {
    paddingHorizontal: 14,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: 'white',
    fontSize: 14,
    color: '#111827',
  },
  button: {
    backgroundColor: green,
    minHeight: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '800',
    color: 'white',
  },
  link: {
    alignItems: 'center',
    padding: 12,
  },
  linkText: {
    fontWeight: '700',
    color: green,
    fontSize: 14,
  },
  footer: {
    borderTopWidth: 1,
    borderColor: '#e1e6dc',
    paddingTop: 16,
    gap: 8,
    marginTop: 12,
  },
  card: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#e0e5ec',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 16.5,
    color: '#182237',
    fontWeight: '800',
  },
  optional: {
    fontSize: 12,
    color: '#475569',
    backgroundColor: '#f2f4f6',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
  },
  drop: {
    marginTop: 16,
    padding: 20,
    minHeight: 140,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: '#ccd4df',
    borderStyle: 'dashed',
    borderRadius: 16,
    backgroundColor: '#fafbfc',
  },
  uploadIcon: {
    color: green,
    fontSize: 28,
  },
  center: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    color: '#626e82',
    marginTop: 4,
  },
  muted: {
    fontSize: 12.5,
    color: '#546176',
  },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    marginTop: 10,
  },
  detailIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  detailLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '700',
  },
  approvalSectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  approvalStatusPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 6,
  },
  approvalStatusPillPending: {
    backgroundColor: '#FEF3C7',
  },
  approvalStatusPillApproved: {
    backgroundColor: '#DCFCE7',
  },
  approvalStatusPillDeclined: {
    backgroundColor: '#FEE2E2',
  },
  approvalStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  approvalStatusText: {
    fontSize: 13,
    fontWeight: '700',
  },
  approvalStatusTextPending: {
    color: '#92400E',
  },
  approvalStatusTextApproved: {
    color: '#166534',
  },
  approvalStatusTextDeclined: {
    color: '#991B1B',
  },
  approvalFeeSub: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#6B7280',
  },
  approvalRemarksLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  approvalRemarksValue: {
    fontSize: 13.5,
    color: '#374151',
    fontWeight: '500',
    lineHeight: 19,
  },
  approvalFooter: {
    borderTopWidth: 1,
    borderColor: '#E5E7EB',
    paddingTop: 18,
    marginTop: 4,
    gap: 8,
  },
  pill: {
    color: 'white',
    backgroundColor: green,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: '700',
  },
  price: {
    fontSize: 24,
    fontWeight: '900',
    color: green,
  },
  planTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    marginTop: 14,
    color: '#182237',
  },
  benefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 11,
  },
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 10,
  },
  total: {
    marginVertical: 14,
    borderTopWidth: 1,
    borderColor: '#dce2db',
    paddingTop: 10,
  },
  error: {
    color: '#a12727',
    fontSize: 14,
    marginBottom: 8,
    fontWeight: '600',
  },
  shade: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  menu: {
    maxHeight: '80%',
    backgroundColor: 'white',
    padding: 18,
    borderRadius: 20,
    gap: 10,
  },
  option: {
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderColor: '#e7ebe5',
  },
  classificationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    gap: 8,
  },
  classificationTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    flexShrink: 1,
  },
  classificationPill: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  classificationPillText: {
    color: '#065F46',
    fontSize: 12,
    fontWeight: '700',
  },
  classificationPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'flex-end',
    flexShrink: 1,
  },
  multiHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 4,
  },
  multiHintPill: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  multiHintText: {
    color: '#065F46',
    fontSize: 11.5,
    fontWeight: '600',
  },
  roleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 40,
    justifyContent: 'center',
  },
  roleChipActive: {
    backgroundColor: green,
    borderColor: green,
  },
  roleChipText: {
    color: '#1E293B',
    fontSize: 13.5,
    fontWeight: '600',
  },
  roleChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  multiModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  multiModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  multiModalBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  multiModalBadgeText: {
    fontSize: 22,
    fontWeight: '800',
    color: green,
  },
  multiModalTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
  },
  multiModalSubtitle: {
    fontSize: 13.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  multiModalSubtitleBold: {
    fontWeight: '700',
    color: '#334155',
  },
  multiModalPriceBox: {
    width: '100%',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 18,
  },
  multiModalPriceText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#14532D',
    marginBottom: 4,
  },
  multiModalPriceSub: {
    fontSize: 12.5,
    color: '#166534',
    textAlign: 'center',
  },
  multiModalBtn: {
    width: '100%',
    backgroundColor: green,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  multiModalBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  buyerClassHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  buyerTypesBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  buyerTypesBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  buyerActiveMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  buyerSelectedChip: {
    backgroundColor: green,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  buyerSelectedChipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  buyerDescText: {
    fontSize: 12,
    color: '#64748B',
    flexShrink: 1,
  },
});

const ri = StyleSheet.create({
  cardBox: {
    width: 21,
    height: 15,
    borderWidth: 1.8,
    borderRadius: 3.5,
    justifyContent: 'space-between',
    paddingBottom: 2.5,
    overflow: 'hidden',
  },
  cardStripe: {
    width: '100%',
    height: 2,
    marginTop: 3,
  },
  cardDots: {
    flexDirection: 'row',
    gap: 2.5,
    paddingLeft: 3,
  },
  cardDot: {
    width: 2.5,
    height: 2.5,
    borderRadius: 1.5,
  },
  building: {
    width: 15,
    height: 17,
    borderWidth: 1.6,
    borderColor: green,
    borderRadius: 2,
    paddingTop: 2.5,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  winRow: {
    flexDirection: 'row',
    gap: 2.5,
  },
  win: {
    width: 2.5,
    height: 2.5,
    backgroundColor: green,
    borderRadius: 0.5,
  },
  door: {
    width: 4,
    height: 4,
    borderTopWidth: 1.4,
    borderLeftWidth: 1.4,
    borderRightWidth: 1.4,
    borderColor: green,
  },
  shield: {
    width: 15,
    height: 17,
    borderWidth: 1.7,
    borderColor: green,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldTick: {
    fontSize: 9.5,
    fontWeight: '900',
    color: green,
    lineHeight: 11,
  },
  pinWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinCircle: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    borderWidth: 1.7,
    borderColor: green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    borderWidth: 1.4,
    borderColor: green,
  },
  pinTip: {
    width: 4,
    height: 4,
    borderRightWidth: 1.7,
    borderBottomWidth: 1.7,
    borderColor: green,
    transform: [{ rotate: '45deg' }],
    marginTop: -2,
  },
  mailBox: {
    width: 17,
    height: 12,
    borderWidth: 1.7,
    borderColor: green,
    borderRadius: 2.5,
    alignItems: 'center',
    overflow: 'hidden',
  },
  mailFlap: {
    width: 11,
    height: 11,
    borderRightWidth: 1.6,
    borderBottomWidth: 1.6,
    borderColor: green,
    transform: [{ rotate: '45deg' }],
    marginTop: -6,
  },
  phoneBox: {
    width: 12,
    height: 17,
    borderWidth: 1.7,
    borderColor: green,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 2,
  },
  phoneBtn: {
    width: 3,
    height: 2,
    backgroundColor: green,
    borderRadius: 1,
  },
  userWrap: {
    alignItems: 'center',
    gap: 1.5,
  },
  userHead: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.6,
    borderColor: green,
  },
  userBody: {
    width: 13,
    height: 6,
    borderTopWidth: 1.6,
    borderLeftWidth: 1.6,
    borderRightWidth: 1.6,
    borderColor: green,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  homeWrap: {
    alignItems: 'center',
  },
  homeRoof: {
    width: 11,
    height: 11,
    borderTopWidth: 1.7,
    borderLeftWidth: 1.7,
    borderColor: green,
    transform: [{ rotate: '45deg' }],
    marginBottom: -5,
  },
  homeBase: {
    width: 13,
    height: 9,
    borderLeftWidth: 1.7,
    borderRightWidth: 1.7,
    borderBottomWidth: 1.7,
    borderColor: green,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  docBox: {
    width: 14,
    height: 17,
    borderWidth: 1.6,
    borderColor: green,
    borderRadius: 2.5,
    justifyContent: 'center',
    paddingHorizontal: 2.5,
    gap: 2.5,
  },
  docLine: {
    width: 8,
    height: 1.6,
    backgroundColor: green,
    borderRadius: 1,
  },
});
