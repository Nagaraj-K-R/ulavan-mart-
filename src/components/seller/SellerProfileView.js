import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { File as ExpoFile, Paths } from 'expo-file-system';
import { StorageAccessFramework, readAsStringAsync } from 'expo-file-system/legacy';
import { changeAccountPassword } from '../../services/authService';
import {
  SELLER_DARK_GREEN,
  SELLER_GREEN,
  SellerIcon,
  StatusPill,
} from './SellerUiKit';
import { getBaseUrl } from '../../config/api';
import {
  fetchDocumentRecordById,
  fetchLatestSellerDocs,
  loadSellerUploadedDocsCache,
  matchUploadedDocForRequirement,
  mergeDocumentCollections,
  resolveDocumentUri,
  sendSellerPhoneOtp,
  updateSellerProfileOnBackend,
  verifySellerPhoneOtp,
} from '../../services/sellerPortalApi';
import {
  getSelectedComplianceQuestions,
  resolveSellerVerificationDocuments,
} from '../../services/categorySyncService';

function formatMobileDisplay(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return '—';
  if (clean.startsWith('+')) return clean;
  const digits = clean.replace(/\D/g, '');
  if (!digits) return '—';
  return `+91 ${digits.slice(-10)}`;
}

function SettingsSlidersIcon() {
  return (
    <View style={s.slidersWrap}>
      <View style={s.sliderTrack}>
        <View style={[s.sliderKnob, { left: 2 }]} />
      </View>
      <View style={s.sliderTrack}>
        <View style={[s.sliderKnob, { right: 2 }]} />
      </View>
      <View style={s.sliderTrack}>
        <View style={[s.sliderKnob, { left: 5 }]} />
      </View>
    </View>
  );
}

function PrefToggleSwitch({ value, onToggle, accessibilityLabel }) {
  return (
    <TouchableOpacity
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: Boolean(value) }}
      activeOpacity={0.85}
      onPress={onToggle}
      style={[s.switchTrack, value ? s.switchTrackOn : s.switchTrackOff]}
    >
      <View style={[s.switchThumb, value ? s.switchThumbOn : s.switchThumbOff]} />
    </TouchableOpacity>
  );
}

function hydrateComplianceMap(questions, profile, user) {
  const details =
    profile?.onboardingDetails ||
    profile?.rawProfile?.onboardingDetails ||
    user?.sellerData?.onboardingDetails ||
    {};
  const savedAnswers =
    user?.sellerData?.complianceAnswers ||
    profile?.rawProfile?.complianceAnswers ||
    {};
  const gstin = profile?.gstin || user?.sellerData?.gstin || '';
  const fssai = profile?.fssaiNumber || user?.sellerData?.fssaiNumber || '';
  const out = { ...savedAnswers };

  for (const q of questions) {
    const k = q.key || q.id;
    const rawVal = out[q.answerKey] ?? (k ? details[k] : undefined) ?? (k ? user?.sellerData?.[k] : undefined);
    if (rawVal !== undefined && rawVal !== null && rawVal !== '') {
      out[q.answerKey] = String(rawVal);
    }
    const followKey = `${q.answerKey}_followUp`;
    let followVal =
      out[followKey] ??
      (q.followUpKey ? details[q.followUpKey] : undefined) ??
      (q.followUpKey ? user?.sellerData?.[q.followUpKey] : undefined);

    if (!followVal && /gst/i.test(q.question) && gstin) {
      followVal = gstin;
      if (!out[q.answerKey]) out[q.answerKey] = 'Yes';
    }
    if (!followVal && /(fssai|fassi)/i.test(q.question) && fssai) {
      followVal = fssai;
      if (!out[q.answerKey]) out[q.answerKey] = 'Yes';
    }
    if (followVal) {
      out[followKey] = String(followVal);
    }
  }
  return out;
}

export default function SellerProfileView({
  mode = 'profile', // 'profile' | 'settings'
  profile,
  products = [],
  user,
  token,
  verifyPhonePrompt = false,
  categories = [],
  categoriesLoading = false,
  categoriesError = '',
  onRetryCategories,
  onProfileSaved,
  onNavigateTab,
  onUnlockMore,
  onSwitchToBuyer,
  onLogout,
}) {
  const [form, setForm] = useState({
    businessName: profile?.businessName || '',
    sellerType: profile?.sellerType || 'Farmer',
    email: profile?.email || '',
    phone: profile?.phone || '',
    businessDetails: profile?.businessDetails || '',
    address: profile?.address || '',
    city: profile?.city || '',
    district: profile?.district || '',
    state: profile?.state || '',
    pinCode: profile?.pinCode || '',
    categories: Array.isArray(profile?.categories) ? profile.categories : [],
    licenseType: profile?.licenseType || '',
    licenseNumber: profile?.licenseNumber || '',
    gstRegistered: profile?.gstin ? 'Yes' : 'No',
    gstin: profile?.gstin || '',
    useAsBuyerToo: Boolean(profile?.useAsBuyerToo),
    showPhoneToBuyers:
      profile?.showPhoneToBuyers !== undefined ? Boolean(profile.showPhoneToBuyers) : true,
    notificationChannels: profile?.notificationChannels || {
      inApp: true,
      email: true,
      sms: false,
      push: true,
    },
  });

  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewImgLoading, setPreviewImgLoading] = useState(false);
  const [previewImgError, setPreviewImgError] = useState(false);
  const [useAltPreviewUri, setUseAltPreviewUri] = useState(false);
  const [cachedUploadedDocs, setCachedUploadedDocs] = useState([]);
  const [downloadingKey, setDownloadingKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [saveIsErr, setSaveIsErr] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [passwordNotice, setPasswordNotice] = useState('');
  const [passwordIsErr, setPasswordIsErr] = useState(false);
  const [infoModal, setInfoModal] = useState(null); // null | 'faq' | 'terms'

  const [showPhoneVerify, setShowPhoneVerify] = useState(Boolean(verifyPhonePrompt));
  const [verifyPhoneInput, setVerifyPhoneInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');
  const [otpError, setOtpError] = useState('');
  const [localVerifiedPhone, setLocalVerifiedPhone] = useState(false);
  const [editAccountOpen, setEditAccountOpen] = useState(false);
  const [accountDraft, setAccountDraft] = useState({
    ownerName: profile?.ownerName || user?.name || '',
    businessName: profile?.businessName || '',
    phone: String(profile?.phone || '').replace(/\D/g, '').slice(-10),
  });
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountNotice, setAccountNotice] = useState('');
  const [accountIsErr, setAccountIsErr] = useState(false);

  const [editLocationOpen, setEditLocationOpen] = useState(false);
  const [locationDraft, setLocationDraft] = useState({
    state: profile?.state || '',
    district: profile?.district || '',
    city: profile?.city || '',
    address: profile?.address || '',
    pinCode: profile?.pinCode || '',
  });
  const [locationSaving, setLocationSaving] = useState(false);
  const [locationNotice, setLocationNotice] = useState('');
  const [locationIsErr, setLocationIsErr] = useState(false);

  useEffect(() => {
    if (verifyPhonePrompt) {
      setVerifyPhoneInput(profile?.phone || form.phone || '');
      setShowPhoneVerify(true);
    }
  }, [verifyPhonePrompt, profile?.phone, form.phone]);

  const isPhoneVerified = Boolean(
    profile?.phoneVerified ||
      profile?.mobileVerified ||
      user?.phoneVerified ||
      user?.mobileVerified ||
      localVerifiedPhone
  );

  const handleSendPhoneOtp = async () => {
    const digits = String(verifyPhoneInput || form.phone || profile?.phone || '').replace(/\D/g, '');
    const phone10 = digits.slice(-10);
    if (phone10.length < 10) {
      setOtpError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setOtpLoading(true);
    setOtpError('');
    setOtpMessage('');
    try {
      const res = await sendSellerPhoneOtp(phone10, token);
      if (!res?.success) {
        setOtpError(res?.error || 'Failed to send OTP. Please try again.');
        return;
      }
      setOtpMessage(
        res.message || `Verification code sent to +91 ${phone10}. Enter OTP to verify.`
      );
      setOtpSent(true);
    } catch (err) {
      setOtpError(err?.message || 'Failed to send OTP. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleConfirmPhoneOtp = async () => {
    const code = otpCode.replace(/\D/g, '').trim();
    if (code.length !== 6) {
      setOtpError('Please enter the 6-digit verification code.');
      return;
    }
    const digits = String(verifyPhoneInput || form.phone || profile?.phone || '')
      .replace(/\D/g, '')
      .slice(-10);
    if (digits.length < 10) {
      setOtpError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setOtpLoading(true);
    setOtpError('');
    try {
      const res = await verifySellerPhoneOtp(digits, code, token);
      if (!res?.success) {
        setOtpError(res?.error || 'Invalid or expired OTP. Please try again.');
        return;
      }
      const oldDigits = String(form.phone || profile?.phone || '').replace(/\D/g, '').slice(-10);
      const nextPhone = digits && digits !== oldDigits ? `+91 ${digits}` : form.phone || `+91 ${digits}`;
      setForm((prev) => ({ ...prev, phone: nextPhone }));
      await updateSellerProfileOnBackend(
        {
          ...form,
          phone: nextPhone,
          phoneVerified: true,
          mobileVerified: true,
        },
        user,
        token
      ).catch(() => null);
      setLocalVerifiedPhone(true);
      setShowPhoneVerify(false);
      setOtpSent(false);
      setOtpCode('');
      setOtpMessage('Phone number verified!');
      await onProfileSaved?.({
        ...form,
        phone: nextPhone,
        phoneVerified: true,
      });
    } catch (err) {
      setOtpError(err?.message || 'Failed to verify OTP. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  const unlockedCategories = useMemo(
    () =>
      Array.isArray(profile?.unlockedCategories) && profile.unlockedCategories.length > 0
        ? profile.unlockedCategories
        : Array.isArray(profile?.sellerTypes) && profile.sellerTypes.length > 0
          ? profile.sellerTypes
          : profile?.sellerType
            ? [profile.sellerType]
            : [],
    [profile]
  );

  const complianceQuestions = useMemo(
    () => getSelectedComplianceQuestions(unlockedCategories, categories),
    [unlockedCategories, categories]
  );

  React.useEffect(() => {
    setForm((prev) => ({
      ...prev,
      businessName: profile?.businessName || prev.businessName,
      sellerType: profile?.sellerType || prev.sellerType,
      email: profile?.email || prev.email,
      phone: profile?.phone || prev.phone,
      businessDetails: profile?.businessDetails || prev.businessDetails,
      address: profile?.address || prev.address,
      city: profile?.city || prev.city,
      district: profile?.district || prev.district,
      state: profile?.state || prev.state,
      pinCode: profile?.pinCode || prev.pinCode,
      categories:
        Array.isArray(profile?.categories) && profile.categories.length > 0
          ? profile.categories
          : prev.categories,
      licenseType: profile?.licenseType || prev.licenseType,
      licenseNumber: profile?.licenseNumber || prev.licenseNumber,
      gstRegistered: profile?.gstin ? 'Yes' : prev.gstRegistered,
      gstin: profile?.gstin || prev.gstin,
      useAsBuyerToo: Boolean(profile?.useAsBuyerToo),
      showPhoneToBuyers:
        profile?.showPhoneToBuyers !== undefined
          ? Boolean(profile.showPhoneToBuyers)
          : prev.showPhoneToBuyers,
    }));
  }, [profile]);

  const complianceAnswers = useMemo(
    () => hydrateComplianceMap(complianceQuestions, profile, user),
    [complianceQuestions, profile, user]
  );

  useEffect(() => {
    let active = true;
    const identityTarget = { ...(user || {}), ...(profile || {}) };
    loadSellerUploadedDocsCache(identityTarget)
      .then((docs) => {
        if (active && Array.isArray(docs) && docs.length > 0) {
          setCachedUploadedDocs(docs);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [profile?.id, profile?.email, user?.id, user?.email]);

  const uploadedDocsList = useMemo(
    () =>
      mergeDocumentCollections(
        profile?.documents,
        profile?.onboardingDetails?.verificationDocuments,
        profile?.rawProfile?.documents,
        user?.documents,
        user?.sellerData?.documents,
        user?.sellerData?.onboardingDetails?.verificationDocuments,
        cachedUploadedDocs
      ),
    [
      profile?.documents,
      profile?.onboardingDetails?.verificationDocuments,
      profile?.rawProfile?.documents,
      user?.documents,
      user?.sellerData?.documents,
      user?.sellerData?.onboardingDetails?.verificationDocuments,
      cachedUploadedDocs,
    ]
  );

  const verificationDocs = useMemo(() => {
    const resolved = resolveSellerVerificationDocuments({
      sellerTypes: unlockedCategories,
      categories,
      answers: complianceAnswers,
      sellerData: user?.sellerData,
    });
    const matchedIds = new Set();
    const list = resolved.map(([title, description, code, required = true]) => {
      const upperCode = String(code || title).toUpperCase();
      const docRecord = matchUploadedDocForRequirement(upperCode, title, uploadedDocsList);
      if (docRecord) {
        matchedIds.add(docRecord.documentId || docRecord.url || docRecord.title);
      }
      return {
        key: upperCode,
        code: upperCode,
        title,
        description,
        required: required !== false,
        docRecord,
      };
    });
    const leftoverUntyped = [];
    const leftoverNamed = [];
    for (const rec of uploadedDocsList) {
      const recKey = rec.documentId || rec.url || rec.title;
      if (!recKey || matchedIds.has(recKey)) continue;
      const isGeneric =
        !rec.documentType && (!rec.title || rec.title === rec.documentId || rec.title === 'Uploaded document');
      if (isGeneric) {
        leftoverUntyped.push(rec);
      } else {
        leftoverNamed.push(rec);
      }
    }
    for (const item of list) {
      if (!item.docRecord && leftoverUntyped.length > 0) {
        const fallbackRec = leftoverUntyped.shift();
        const k = fallbackRec.documentId || fallbackRec.url || fallbackRec.title;
        if (k) matchedIds.add(k);
        item.docRecord = fallbackRec;
      }
    }
    for (const rec of [...leftoverUntyped, ...leftoverNamed]) {
      const recKey = rec.documentId || rec.url || rec.title;
      if (recKey && !matchedIds.has(recKey)) {
        matchedIds.add(recKey);
        list.push({
          key: rec.documentType || recKey,
          code: rec.documentType || recKey,
          title: rec.title || rec.fileName || rec.documentType || 'Uploaded document',
          description: '',
          required: false,
          docRecord: rec,
        });
      }
    }
    return list;
  }, [unlockedCategories, categories, complianceAnswers, user, uploadedDocsList]);

  const uploadedDocsCount = verificationDocs.filter((d) =>
    Boolean(d.docRecord?.documentId || d.docRecord?.url || d.docRecord?.uri)
  ).length;

  const openDocumentPreview = async (docRecord, docTitle, docCode = '') => {
    setPreviewImgError(false);
    setPreviewImgLoading(false);
    setUseAltPreviewUri(false);
    const initialDoc = docRecord
      ? {
          ...docRecord,
          title: docTitle || docRecord.title || docRecord.fileName || 'Document',
        }
      : {
          title: docTitle || 'Document',
          documentType: docCode,
          fileName: docTitle || 'Document',
        };
    setPreviewDoc(initialDoc);

    if (!docRecord) {
      setPreviewLoading(true);
      const latest = await fetchLatestSellerDocs(token, { ...(user || {}), ...(profile || {}) }).catch(
        () => []
      );
      if (latest.length > 0) {
        setCachedUploadedDocs((prev) => mergeDocumentCollections(prev, latest));
        const matched = matchUploadedDocForRequirement(docCode, docTitle, latest) || latest[0];
        if (matched) {
          setPreviewLoading(false);
          setPreviewDoc({
            ...matched,
            title: docTitle || matched.title || matched.fileName || 'Document',
          });
          return;
        }
      }
      setPreviewLoading(false);
      return;
    }

    const hasUri = Boolean(docRecord.url || docRecord.uri);
    if (!hasUri && docRecord.documentId && !/^DOC_/i.test(String(docRecord.documentId))) {
      setPreviewLoading(true);
      const fetched = await fetchDocumentRecordById(docRecord.documentId, token).catch(() => null);
      setPreviewLoading(false);
      if (fetched) {
        setPreviewDoc((prev) =>
          prev
            ? {
                ...prev,
                ...fetched,
                title: docTitle || prev.title || fetched.title || fetched.fileName,
              }
            : null
        );
      }
    } else {
      setPreviewLoading(false);
    }
  };

  const resolveDocDownloadInfo = async (docItem) => {
    let record = docItem?.docRecord || null;
    if (!record) {
      const latest = await fetchLatestSellerDocs(token, { ...(user || {}), ...(profile || {}) }).catch(
        () => []
      );
      if (latest.length > 0) {
        setCachedUploadedDocs((prev) => mergeDocumentCollections(prev, latest));
        record = matchUploadedDocForRequirement(docItem?.code, docItem?.title, latest);
      }
    }
    if (
      record &&
      !record.url &&
      !record.uri &&
      record.documentId &&
      !/^DOC_/i.test(String(record.documentId))
    ) {
      const fetched = await fetchDocumentRecordById(record.documentId, token).catch(() => null);
      if (fetched) {
        record = { ...record, ...fetched };
      }
    }
    const httpUrl =
      record?.url && /^https?:/i.test(record.url) ? resolveDocumentUri(record.url) : '';
    const localUri = resolveDocumentUri(record?.uri || record?.url || '');
    const docIdUrl =
      record?.documentId &&
      !/^DOC_|^(https?:|file:|content:|data:|blob:|\/)/i.test(String(record.documentId))
        ? `${getBaseUrl()}/api/v1/documents/${encodeURIComponent(record.documentId)}`
        : '';
    const activeUri = httpUrl || localUri || docIdUrl;
    const rawName = String(record?.fileName || docItem?.title || 'document').trim();
    const hasExt = /\.[a-z0-9]{2,5}$/i.test(rawName);
    const mimeType =
      record?.mimeType ||
      (/\.pdf(\?|$)/i.test(rawName || activeUri)
        ? 'application/pdf'
        : /\.png(\?|$)/i.test(rawName || activeUri)
          ? 'image/png'
          : 'image/jpeg');
    const inferredExt = mimeType.includes('pdf')
      ? '.pdf'
      : mimeType.includes('png')
        ? '.png'
        : '.jpg';
    const cleanBase = rawName.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'document';
    const fileName = hasExt ? cleanBase : `${cleanBase}${inferredExt}`;
    return { record, activeUri, fileName, mimeType };
  };

  const handleDownloadDocument = async (docItem) => {
    if (!docItem || downloadingKey) return;
    setDownloadingKey(docItem.key || docItem.title || 'doc');
    try {
      const { activeUri, fileName, mimeType } = await resolveDocDownloadInfo(docItem);
      if (!activeUri) {
        Alert.alert(
          'Document unavailable',
          `No downloadable file URL was returned by the server for "${docItem.title}".`
        );
        return;
      }

      const isRemote = /^https?:/i.test(activeUri);
      if (Platform.OS === 'web') {
        try {
          const resp = await fetch(activeUri, {
            headers: isRemote && token ? { Authorization: `Bearer ${token}` } : undefined,
          });
          if (!resp.ok) throw new Error('HTTP ' + resp.status);
          const blob = await resp.blob();
          const blobUrl = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
          return;
        } catch {
          await Linking.openURL(activeUri);
          return;
        }
      }

      const cachedTarget = new ExpoFile(Paths.cache, fileName);
      let downloadedFile = cachedTarget;
      if (isRemote) {
        downloadedFile = await ExpoFile.downloadFileAsync(activeUri, cachedTarget, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          idempotent: true,
        });
      } else {
        downloadedFile = new ExpoFile(activeUri);
      }

      if (Platform.OS === 'android') {
        try {
          const perm = await StorageAccessFramework.requestDirectoryPermissionsAsync(
            StorageAccessFramework.getUriForDirectoryInRoot('Download')
          );
          if (perm.granted && perm.directoryUri) {
            const base64Data = await readAsStringAsync(downloadedFile.uri, {
              encoding: 'base64',
            });
            const baseNoExt = fileName.replace(/\.[^.]+$/, '');
            const destUri = await StorageAccessFramework.createFileAsync(
              perm.directoryUri,
              baseNoExt,
              mimeType
            );
            await StorageAccessFramework.writeAsStringAsync(destUri, base64Data, {
              encoding: 'base64',
            });
            Alert.alert('Downloaded', `"${fileName}" saved successfully.`, [
              {
                text: 'Open',
                onPress: () =>
                  ExpoFile.preview(downloadedFile, {
                    title: docItem.title,
                    mimeType,
                  }).catch(() => {}),
              },
              { text: 'OK' },
            ]);
            return;
          }
        } catch {
          // Fall through to app document storage + native preview
        }
      }

      const savedFile = isRemote
        ? await ExpoFile.downloadFileAsync(
            activeUri,
            new ExpoFile(Paths.document, fileName),
            {
              headers: token ? { Authorization: `Bearer ${token}` } : undefined,
              idempotent: true,
            }
          ).catch(() => downloadedFile)
        : downloadedFile;

      await ExpoFile.preview(savedFile, {
        title: docItem.title,
        mimeType,
      }).catch(async () => {
        await Share.share({
          title: docItem.title,
          url: savedFile.uri,
          message: `${docItem.title}: ${savedFile.uri}`,
        }).catch(() => {});
      });
    } catch (err) {
      Alert.alert(
        'Download failed',
        err?.message || 'Unable to download this document. Please try again.'
      );
    } finally {
      setDownloadingKey('');
    }
  };

  const toggleChannel = (key) => {
    setForm((prev) => ({
      ...prev,
      notificationChannels: {
        ...prev.notificationChannels,
        [key]: !prev.notificationChannels[key],
      },
    }));
  };

  const handleOpenEditAccount = () => {
    setAccountNotice('');
    setAccountIsErr(false);
    setAccountDraft({
      ownerName: profile?.ownerName || user?.name || '',
      businessName: form.businessName || profile?.businessName || '',
      phone: String(form.phone || profile?.phone || '').replace(/\D/g, '').slice(-10),
    });
    setEditAccountOpen(true);
  };

  const handleSaveAccountDetails = async () => {
    const cleanName = String(accountDraft.ownerName || '').trim();
    const cleanBiz = String(accountDraft.businessName || '').trim();
    const cleanDigits = String(accountDraft.phone || '').replace(/\D/g, '');
    const cleanPhone10 =
      cleanDigits.length === 12 && cleanDigits.startsWith('91')
        ? cleanDigits.slice(2)
        : cleanDigits;

    if (cleanName && cleanName.length < 2) {
      setAccountIsErr(true);
      setAccountNotice('Owner / Full name must be at least 2 characters.');
      return;
    }
    if (!cleanBiz || cleanBiz.length < 2) {
      setAccountIsErr(true);
      setAccountNotice('Business / Farm name must be at least 2 characters.');
      return;
    }
    if (cleanPhone10 && !/^\d{10}$/.test(cleanPhone10)) {
      setAccountIsErr(true);
      setAccountNotice('Please enter a valid 10-digit mobile number.');
      return;
    }

    const oldPhone10 = String(form.phone || profile?.phone || '').replace(/\D/g, '').slice(-10);
    const phoneChanged = Boolean(cleanPhone10 && cleanPhone10 !== oldPhone10);
    const nextPhone = cleanPhone10 ? `+91 ${cleanPhone10}` : form.phone;
    const nextForm = {
      ...form,
      name: cleanName || profile?.ownerName || user?.name || '',
      ownerName: cleanName || profile?.ownerName || user?.name || '',
      businessName: cleanBiz,
      phone: nextPhone,
      ...(phoneChanged ? { phoneVerified: false, mobileVerified: false } : {}),
    };

    setAccountSaving(true);
    setAccountIsErr(false);
    setAccountNotice('');
    try {
      const res = await updateSellerProfileOnBackend(nextForm, user, token);
      if (!res?.success) {
        setAccountIsErr(true);
        setAccountNotice(res?.error || 'Could not update account details in database.');
        return;
      }
      const savedProfile = res?.data?.profile || res?.profile || null;
      const resolvedPhoneVerified =
        savedProfile?.phoneVerified !== undefined
          ? Boolean(savedProfile.phoneVerified)
          : !phoneChanged && isPhoneVerified;
      if (phoneChanged || savedProfile?.phoneVerified === false) {
        setLocalVerifiedPhone(false);
      }
      setForm((prev) => ({
        ...prev,
        businessName: savedProfile?.businessName || cleanBiz,
        phone: savedProfile?.mobile ? `+91 ${String(savedProfile.mobile).replace(/\D/g, '').slice(-10)}` : nextPhone,
      }));
      await onProfileSaved?.({
        ...nextForm,
        ...(savedProfile?.businessName ? { businessName: savedProfile.businessName } : {}),
        ...(savedProfile?.name ? { name: savedProfile.name, ownerName: savedProfile.name } : {}),
        ...(savedProfile?.mobile ? { phone: `+91 ${String(savedProfile.mobile).replace(/\D/g, '').slice(-10)}` } : {}),
        phoneVerified: resolvedPhoneVerified,
      });
      setEditAccountOpen(false);
      setAccountIsErr(false);
      setAccountNotice(
        phoneChanged
          ? 'Account details saved to database. Please re-verify your new mobile number.'
          : 'Account details updated successfully!'
      );
      setTimeout(() => setAccountNotice(''), 4000);
    } finally {
      setAccountSaving(false);
    }
  };

  const handleOpenEditLocation = () => {
    setLocationNotice('');
    setLocationIsErr(false);
    setLocationDraft({
      state: form.state || profile?.state || '',
      district: form.district || profile?.district || '',
      city: form.city || profile?.city || '',
      address: form.address || profile?.address || '',
      pinCode: form.pinCode || profile?.pinCode || '',
    });
    setEditLocationOpen(true);
  };

  const handleSaveLocationDetails = async () => {
    const cleanPin = String(locationDraft.pinCode || '').replace(/\D/g, '').slice(0, 6);
    if (cleanPin && cleanPin.length !== 6) {
      setLocationIsErr(true);
      setLocationNotice('PIN code must be 6 digits.');
      return;
    }
    const nextForm = {
      ...form,
      state: String(locationDraft.state || '').trim(),
      district: String(locationDraft.district || '').trim(),
      city: String(locationDraft.city || '').trim(),
      address: String(locationDraft.address || '').trim(),
      pinCode: cleanPin,
    };

    setLocationSaving(true);
    setLocationIsErr(false);
    setLocationNotice('');
    try {
      const res = await updateSellerProfileOnBackend(nextForm, user, token);
      if (!res?.success) {
        setLocationIsErr(true);
        setLocationNotice(res?.error || 'Could not update location in database.');
        return;
      }
      setForm((prev) => ({
        ...prev,
        state: nextForm.state,
        district: nextForm.district,
        city: nextForm.city,
        address: nextForm.address,
        pinCode: nextForm.pinCode,
      }));
      await onProfileSaved?.(nextForm);
      setEditLocationOpen(false);
      setLocationIsErr(false);
      setLocationNotice('Location updated successfully!');
      setTimeout(() => setLocationNotice(''), 3500);
    } finally {
      setLocationSaving(false);
    }
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    setSaveIsErr(false);
    setSaveNotice('');

    const res = await updateSellerProfileOnBackend(form, user, token);
    setSaving(false);

    if (res.success || !token) {
      setSaveIsErr(false);
      setSaveNotice('Settings updated successfully.');
      onProfileSaved?.(form);
    } else {
      setSaveIsErr(true);
      setSaveNotice(res.error || 'Could not update settings on backend.');
    }

    setTimeout(() => setSaveNotice(''), 3500);
  };

  const handleUpdatePassword = async () => {
    if (!currentPassword.trim()) {
      setPasswordIsErr(true);
      setPasswordNotice('Please enter your current password.');
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setPasswordIsErr(true);
      setPasswordNotice('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordIsErr(true);
      setPasswordNotice('New password must be different from your current password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordIsErr(true);
      setPasswordNotice('New password and confirm password do not match.');
      return;
    }
    setPasswordIsErr(false);
    setPasswordNotice('Updating password...');
    const res = await changeAccountPassword(
      { currentPassword, newPassword, confirmPassword },
      token
    );
    if (res.success) {
      setPasswordIsErr(false);
      setPasswordNotice(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswords({ current: false, next: false, confirm: false });
    } else {
      setPasswordIsErr(true);
      setPasswordNotice(res.message || 'Unable to update password.');
    }
    setTimeout(() => setPasswordNotice(''), 4000);
  };

  const togglePasswordVisibility = (fieldKey) => {
    setShowPasswords((prev) => ({ ...prev, [fieldKey]: !prev[fieldKey] }));
  };

  if (mode === 'settings') {
    return (
      <View style={s.container}>
        <View style={s.darkBanner}>
          <View style={s.bannerLeft}>
            <View style={s.bannerLimeBox}>
              <Text style={s.bannerLimeIcon}>⚙</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.bannerTitle}>Settings</Text>
              <Text style={s.bannerSub}>
                Password security, buyer access &amp; notifications
              </Text>
            </View>
          </View>
          {onNavigateTab && (
            <TouchableOpacity
              style={s.bannerBtn}
              onPress={() => onNavigateTab('profile')}
            >
              <Text style={s.bannerBtnText}>👤 View profile</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={s.card}>
          <View style={s.pwCardHead}>
            <View style={s.pwHeadLeft}>
              <View style={s.regIconBadge}>
                <SellerIcon name="lock" color={SELLER_DARK_GREEN} size={15} />
              </View>
              <Text style={s.regCardTitle}>Change password</Text>
            </View>
            <Text style={s.headTag}>Min. 8 chars</Text>
          </View>

          <View style={{ gap: 12 }}>
            {[
              {
                key: 'current',
                label: 'Current password',
                placeholder: 'Enter current password',
                value: currentPassword,
                onChangeText: setCurrentPassword,
              },
              {
                key: 'next',
                label: 'New password',
                placeholder: 'Min. 8 characters',
                value: newPassword,
                onChangeText: setNewPassword,
              },
              {
                key: 'confirm',
                label: 'Confirm password',
                placeholder: 'Re-enter password',
                value: confirmPassword,
                onChangeText: setConfirmPassword,
              },
            ].map((field) => {
              const isVisible = Boolean(showPasswords[field.key]);
              return (
                <View key={field.key} style={s.pwFieldBlock}>
                  <Text style={s.pwFieldLabel}>{field.label}</Text>
                  <View style={s.pwInputWrap}>
                    <TextInput
                      style={s.pwInput}
                      secureTextEntry={!isVisible}
                      placeholder={field.placeholder}
                      placeholderTextColor="#8B968E"
                      value={field.value}
                      onChangeText={field.onChangeText}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <TouchableOpacity
                      style={s.pwEyeBtn}
                      onPress={() => togglePasswordVisibility(field.key)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isVisible ? `Hide ${field.label}` : `Show ${field.label}`
                      }
                    >
                      <SellerIcon
                        name={isVisible ? 'eye-off' : 'eye'}
                        color="#526458"
                        size={16}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>

          {!!passwordNotice && (
            <View style={[s.noticeBox, passwordIsErr && { backgroundColor: '#FDECEC' }]}>
              <Text style={[s.noticeText, passwordIsErr && { color: '#C53030' }]}>
                {passwordNotice}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={s.pwSubmitBtn}
            onPress={handleUpdatePassword}
            activeOpacity={0.85}
          >
            <SellerIcon name="shield" color="#B7EC47" size={15} />
            <Text style={s.pwSubmitBtnText}>Update password</Text>
          </TouchableOpacity>
        </View>

        <View style={s.card}>
          <View style={s.prefHeaderBlock}>
            <View style={[s.prefTitleRow, { flex: 1, minWidth: 0 }]}>
              <View style={s.regIconBadge}>
                <SettingsSlidersIcon />
              </View>
              <Text style={[s.regCardTitle, { flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                Preferences &amp; notifications
              </Text>
            </View>
            {onSwitchToBuyer && (
              <TouchableOpacity
                style={s.switchRolePill}
                onPress={onSwitchToBuyer}
                activeOpacity={0.8}
              >
                <Text style={s.switchRoleText}>⇄  Switch role</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={s.prefToggleRow}>
            <View style={s.prefIconBox}>
              <SellerIcon name="phone" color={SELLER_DARK_GREEN} size={15} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.prefTitle}>Show phone number to verified buyers</Text>
              <Text style={s.prefSub}>Display contact number on product enquiries</Text>
            </View>
            <PrefToggleSwitch
              accessibilityLabel="Show phone number to verified buyers"
              value={form.showPhoneToBuyers}
              onToggle={async () => {
                if (saving) return;
                const prevVal = Boolean(form.showPhoneToBuyers);
                const nextForm = { ...form, showPhoneToBuyers: !prevVal };
                setForm(nextForm);
                setSaving(true);
                setSaveIsErr(false);
                setSaveNotice('');
                try {
                  const res = await updateSellerProfileOnBackend(nextForm, user, token);
                  if (res?.success || !token) {
                    setSaveIsErr(false);
                    setSaveNotice('Preference saved.');
                    onProfileSaved?.(nextForm);
                  } else {
                    setForm((p) => ({ ...p, showPhoneToBuyers: prevVal }));
                    setSaveIsErr(true);
                    setSaveNotice(res?.error || 'Could not save preference.');
                  }
                } finally {
                  setSaving(false);
                  setTimeout(() => setSaveNotice(''), 2500);
                }
              }}
            />
          </View>

          {!!saveNotice && (
            <View style={[s.noticeBox, saveIsErr && { backgroundColor: '#FDECEC' }]}>
              <Text style={[s.noticeText, saveIsErr && { color: '#C53030' }]}>
                {saveNotice}
              </Text>
            </View>
          )}
        </View>

        <View style={s.card}>
          <View style={s.supportPillsRow}>
            <TouchableOpacity
              style={s.supportPillBtn}
              onPress={() => setInfoModal('faq')}
              activeOpacity={0.8}
            >
              <View style={s.faqCircle}>
                <Text style={s.faqCircleText}>?</Text>
              </View>
              <Text style={s.supportPillText}>Help &amp; FAQs</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={s.supportPillBtn}
              onPress={() => setInfoModal('terms')}
              activeOpacity={0.8}
            >
              <SellerIcon name="doc" color="#1D6A35" size={14} />
              <Text style={s.supportPillText}>Terms &amp; Conditions</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={s.logoutPillBtn}
            onPress={onLogout}
            activeOpacity={0.8}
          >
            <SellerIcon name="logout" color="#C53030" size={15} />
            <Text style={s.logoutText}>Log out</Text>
          </TouchableOpacity>
        </View>

        {/* Help & FAQs / Terms Modal */}
        <Modal
          transparent
          statusBarTranslucent
          navigationBarTranslucent
          visible={Boolean(infoModal)}
          animationType="fade"
          onRequestClose={() => setInfoModal(null)}
        >
          <View style={s.previewShade}>
            <View style={s.previewCard}>
              <View style={s.regLabelRow}>
                <Text style={[s.regCardTitle, { flex: 1 }]}>
                  {infoModal === 'faq' ? 'Help & FAQs' : 'Terms & Conditions'}
                </Text>
                <TouchableOpacity onPress={() => setInfoModal(null)} style={{ padding: 4 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#4B5563' }}>✕</Text>
                </TouchableOpacity>
              </View>
              {infoModal === 'faq' ? (
                <View style={{ gap: 10 }}>
                  <Text style={s.infoModalText}>
                    • <Text style={{ fontWeight: '700', color: SELLER_DARK_GREEN }}>How do I list more categories?</Text>{'\n'}Open Subscription from the menu to unlock additional Admin-synced classifications for ₹365/year.
                  </Text>
                  <Text style={s.infoModalText}>
                    • <Text style={{ fontWeight: '700', color: SELLER_DARK_GREEN }}>When do products go live?</Text>{'\n'}New product listings are reviewed by Admin and published directly to verified commercial buyers.
                  </Text>
                  <Text style={s.infoModalText}>
                    • <Text style={{ fontWeight: '700', color: SELLER_DARK_GREEN }}>Can I also browse as a Buyer?</Text>{'\n'}Enable "Use this account as a Buyer too" above or tap Switch role anytime.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  <Text style={s.infoModalText}>
                    1. Sellers must maintain valid compliance licenses and accurate origin, MOQ, and availability information for all listings.
                  </Text>
                  <Text style={s.infoModalText}>
                    2. Annual category memberships remain active for 365 days from verification and are subject to Ulavan Mart platform quality guidelines.
                  </Text>
                  <Text style={s.infoModalText}>
                    3. Zero middleman commission applies on direct farm-gate enquiries between verified Sellers and Buyers.
                  </Text>
                </View>
              )}
              <TouchableOpacity
                style={s.previewCloseFooterBtn}
                onPress={() => setInfoModal(null)}
              >
                <Text style={s.previewCloseFooterText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  const totalProdCount = products.length;
  const activeProdCount = products.filter((p) => {
    const st = String(p?.listingStatus || p?.status || '').toLowerCase();
    return st === 'published' || st === 'approved' || st === 'active';
  }).length;
  const pendingProdCount = products.filter((p) => {
    const st = String(p?.listingStatus || p?.status || '').toLowerCase();
    return st === 'submitted' || st === 'under review' || st === 'in review' || st === 'pending';
  }).length;
  const completionChecks = [
    Boolean(form.businessName || profile?.businessName),
    Boolean(form.email || profile?.email),
    Boolean(isPhoneVerified),
    Boolean(form.state || profile?.state || form.district || profile?.district),
  ];
  const completionPct = Math.round(
    (completionChecks.filter(Boolean).length / completionChecks.length) * 100
  );

  return (
    <View style={s.container}>
      {/* Greeting Header (img2) */}
      <View style={s.profGreetWrap}>
        <Text style={s.profGreetTitle}>
          Hello, {form.businessName || profile?.businessName || 'Seller'} 👋
        </Text>
        <Text style={s.profGreetSub}>
          Manage your profile and complete your verification
        </Text>
      </View>

      {/* Profile Summary + Completion Card (img2) */}
      <View style={s.card}>
        <View style={s.profHeroRow}>
          <View style={s.profAvatarCircle}>
            <Text style={s.profAvatarText}>{profile?.avatarInitials || 'S'}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Text style={s.profHeroName} numberOfLines={1}>
                {form.businessName || profile?.businessName || 'Seller'}
              </Text>
              <View style={s.profActivePill}>
                <Text style={s.profActivePillText}>
                  {profile?.accountStatus || 'Active'} ●
                </Text>
              </View>
            </View>
            <Text style={s.profHeroMeta} numberOfLines={1}>
              ✉  {form.email || profile?.email || '—'}
            </Text>
            <Text style={s.profHeroMeta} numberOfLines={1}>
              📞  {formatMobileDisplay(form.phone || profile?.phone)}
            </Text>
          </View>
        </View>

        <View style={s.profCompBlock}>
          <Text style={s.profCompLabel}>Profile Completion</Text>
          <View style={s.profCompBarRow}>
            <Text style={s.profCompPct}>{completionPct}%</Text>
            <View style={s.profCompTrack}>
              <View style={[s.profCompFill, { width: `${completionPct}%` }]} />
            </View>
          </View>
          <Text style={s.profCompHint}>
            Complete your profile to unlock more features
          </Text>
        </View>
      </View>

      {/* 3-Column Product Stats Card (img2) */}
      <View style={s.profStatsCard}>
        <View style={s.profStatCell}>
          <View style={[s.profStatIcon, { backgroundColor: '#EAF5E4' }]}>
            <SellerIcon name="box" color="#174B35" size={16} />
          </View>
          <Text style={s.profStatNum}>{totalProdCount}</Text>
          <Text style={s.profStatLabel}>Total Products</Text>
        </View>

        <View style={s.profStatDiv} />

        <View style={s.profStatCell}>
          <View style={[s.profStatIcon, { backgroundColor: '#EBF3FE' }]}>
            <SellerIcon name="check" color="#1D4ED8" size={16} />
          </View>
          <Text style={s.profStatNum}>{activeProdCount}</Text>
          <Text style={s.profStatLabel}>Active Products</Text>
        </View>

        <View style={s.profStatDiv} />

        <View style={s.profStatCell}>
          <View style={[s.profStatIcon, { backgroundColor: '#FEF5E2' }]}>
            <SellerIcon name="clock" color="#B45309" size={16} />
          </View>
          <Text style={s.profStatNum}>{pendingProdCount}</Text>
          <Text style={s.profStatLabel}>Pending Approval</Text>
        </View>
      </View>

      {/* Account Details Card (img2 & img3) */}
      <View style={s.card}>
        <View style={s.profCardHeadRow}>
          <View style={s.profCardIconCircle}>
            <SellerIcon name="user" color={SELLER_DARK_GREEN} size={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.profCardTitle}>Account Details</Text>
            <Text style={s.profCardSub}>Your basic account information</Text>
          </View>
          <TouchableOpacity
            style={s.profEditPillBtn}
            onPress={() => {
              if (editAccountOpen) {
                setEditAccountOpen(false);
                setAccountNotice('');
              } else {
                handleOpenEditAccount();
              }
            }}
            disabled={accountSaving}
            activeOpacity={0.8}
          >
            <Text style={s.profEditPillText}>
              {editAccountOpen ? 'Cancel' : '✎ Edit'}
            </Text>
          </TouchableOpacity>
        </View>

        {!!accountNotice && (
          <View
            style={[
              s.noticeBox,
              { marginTop: 10 },
              accountIsErr && { backgroundColor: '#FDECEC' },
            ]}
          >
            <Text style={[s.noticeText, accountIsErr && { color: '#C53030' }]}>
              {accountNotice}
            </Text>
          </View>
        )}

        {editAccountOpen ? (
          <View style={{ gap: 10, marginTop: 12 }}>
            <View style={s.fieldBlock}>
              <Text style={s.regLabel}>Owner / Full Name</Text>
              <TextInput
                style={s.input}
                value={accountDraft.ownerName}
                onChangeText={(v) =>
                  setAccountDraft((prev) => ({ ...prev, ownerName: v }))
                }
                placeholder="Enter full name"
                placeholderTextColor="#9BA59E"
              />
            </View>
            <View style={s.fieldBlock}>
              <Text style={s.regLabel}>Business / Farm Name *</Text>
              <TextInput
                style={s.input}
                value={accountDraft.businessName}
                onChangeText={(v) =>
                  setAccountDraft((prev) => ({ ...prev, businessName: v }))
                }
                placeholder="Enter business or farm name"
                placeholderTextColor="#9BA59E"
              />
            </View>
            <View style={s.fieldBlock}>
              <Text style={s.regLabel}>Mobile Number (10 digits)</Text>
              <TextInput
                style={s.input}
                keyboardType="phone-pad"
                maxLength={10}
                value={accountDraft.phone}
                onChangeText={(v) =>
                  setAccountDraft((prev) => ({
                    ...prev,
                    phone: String(v || '').replace(/\D/g, '').slice(0, 10),
                  }))
                }
                placeholder="Enter 10-digit mobile number"
                placeholderTextColor="#9BA59E"
              />
              <Text style={{ fontSize: 11, color: '#6B7C6E', marginTop: 3 }}>
                Changing mobile number resets verification status until re-verified.
              </Text>
            </View>
            <View style={s.fieldBlock}>
              <Text style={s.regLabel}>Email Address (Read-only)</Text>
              <TextInput
                style={[s.input, { backgroundColor: '#F3F6F1', color: '#6B7C6E' }]}
                value={form.email || profile?.email || ''}
                editable={false}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <TouchableOpacity
                style={[
                  s.profEditPillBtn,
                  { flex: 1, alignItems: 'center', paddingVertical: 11 },
                ]}
                disabled={accountSaving}
                onPress={() => {
                  setEditAccountOpen(false);
                  setAccountNotice('');
                }}
                activeOpacity={0.8}
              >
                <Text style={s.profEditPillText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  s.savePillBtn,
                  {
                    flex: 1.4,
                    marginTop: 0,
                    justifyContent: 'center',
                    paddingVertical: 11,
                  },
                  accountSaving && { opacity: 0.65 },
                ]}
                disabled={accountSaving}
                onPress={handleSaveAccountDetails}
                activeOpacity={0.85}
              >
                <SellerIcon name="save" color={SELLER_DARK_GREEN} size={14} />
                <Text style={s.savePillBtnText}>
                  {accountSaving ? 'Saving...' : 'Save Changes'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
        <View style={s.profDetailRows}>
          <View style={s.profDetailRow}>
            <SellerIcon name="mail" color="#526458" size={16} />
            <View style={{ flex: 1 }}>
              <Text style={s.profDetailLabel}>Email Address</Text>
              <Text style={s.profDetailVal} numberOfLines={1}>
                {form.email || profile?.email || '—'}
              </Text>
            </View>
            {profile?.emailVerified !== false ? (
              <View style={s.regVerifiedPill}>
                <Text style={s.regVerifiedText}>Verified</Text>
              </View>
            ) : (
              <StatusPill status="Pending" compact />
            )}
          </View>

          <View style={s.profDetailRow}>
            <SellerIcon name="check" color="#526458" size={16} />
            <View style={{ flex: 1 }}>
              <Text style={s.profDetailLabel}>Account Status</Text>
              <View style={[s.profActivePill, { alignSelf: 'flex-start', marginTop: 4 }]}>
                <Text style={s.profActivePillText}>
                  ● {profile?.accountStatus || 'Active'}
                </Text>
              </View>
            </View>
          </View>

          <View style={s.profDetailRow}>
            <SellerIcon name="phone" color="#526458" size={16} />
            <View style={{ flex: 1 }}>
              <Text style={s.profDetailLabel}>Mobile Number</Text>
              <Text style={s.profDetailVal} numberOfLines={1}>
                {formatMobileDisplay(form.phone || profile?.phone)}
              </Text>
            </View>
            {isPhoneVerified ? (
              <View style={s.regVerifiedPill}>
                <Text style={s.regVerifiedText}>✓ Verified</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={s.verifyPhonePillBtn}
                onPress={() => {
                  setVerifyPhoneInput(form.phone || profile?.phone || '');
                  setOtpError('');
                  setOtpMessage('');
                  setShowPhoneVerify((prev) => !prev);
                }}
                activeOpacity={0.8}
              >
                <Text style={s.verifyPhonePillText}>
                  {showPhoneVerify ? 'Close' : 'Verify Phone'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {showPhoneVerify && !isPhoneVerified && (
            <View style={s.phoneOtpCard}>
              <Text style={s.phoneOtpTitle}>Verify Mobile Number (Mandatory)</Text>
              <Text style={s.phoneOtpSub}>
                You registered with your email — confirm your mobile number so buyers know your profile is genuine.
              </Text>

              {!!otpError && (
                <View style={s.phoneOtpErrBox}>
                  <Text style={s.phoneOtpErrText}>{otpError}</Text>
                </View>
              )}
              {!!otpMessage && (
                <View style={s.phoneOtpMsgBox}>
                  <Text style={s.phoneOtpMsgText}>{otpMessage}</Text>
                </View>
              )}

              {!otpSent ? (
                <View style={s.phoneOtpInputRow}>
                  <TextInput
                    style={[s.input, { flex: 1 }]}
                    keyboardType="phone-pad"
                    maxLength={10}
                    placeholder="Enter 10-digit mobile number"
                    placeholderTextColor="#9BA59E"
                    value={String(verifyPhoneInput || form.phone || '').replace(/\D/g, '').slice(-10)}
                    onChangeText={(txt) =>
                      setVerifyPhoneInput(String(txt || '').replace(/\D/g, '').slice(0, 10))
                    }
                  />
                  <TouchableOpacity
                    style={[s.phoneOtpSendBtn, otpLoading && { opacity: 0.6 }]}
                    disabled={otpLoading}
                    onPress={handleSendPhoneOtp}
                    activeOpacity={0.85}
                  >
                    <Text style={s.phoneOtpBtnText}>
                      {otpLoading ? 'Sending...' : 'Send OTP'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={s.phoneOtpVerifyRow}>
                  <TextInput
                    style={[s.input, { flex: 1 }]}
                    keyboardType="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    placeholderTextColor="#9BA59E"
                    value={otpCode}
                    onChangeText={(txt) =>
                      setOtpCode(String(txt || '').replace(/\D/g, '').slice(0, 6))
                    }
                  />
                  <TouchableOpacity
                    style={[s.phoneOtpConfirmBtn, otpLoading && { opacity: 0.6 }]}
                    disabled={otpLoading}
                    onPress={handleConfirmPhoneOtp}
                    activeOpacity={0.85}
                  >
                    <Text style={s.phoneOtpBtnText}>
                      {otpLoading ? 'Verifying...' : 'Verify & Confirm'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.phoneOtpResendBtn, otpLoading && { opacity: 0.6 }]}
                    disabled={otpLoading}
                    onPress={handleSendPhoneOtp}
                    activeOpacity={0.85}
                  >
                    <Text style={s.phoneOtpResendText}>Resend OTP</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          <View style={[s.profDetailRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
            <SellerIcon name="card" color="#526458" size={16} />
            <View style={{ flex: 1 }}>
              <Text style={s.profDetailLabel}>Seller Plan</Text>
              <Text style={s.profDetailVal}>
                {profile?.subscription?.price || '₹365 / year'}
              </Text>
            </View>
          </View>
        </View>
        )}
      </View>

      {/* Location Details Card (img3) */}
      <View style={s.card}>
        <View style={s.profCardHeadRow}>
          <View style={s.profCardIconCircle}>
            <SellerIcon name="store" color={SELLER_DARK_GREEN} size={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.profCardTitle}>Location Details</Text>
            <Text style={s.profCardSub}>Your business location</Text>
          </View>
          <TouchableOpacity
            style={s.profEditPillBtn}
            onPress={() => {
              if (editLocationOpen) {
                setEditLocationOpen(false);
                setLocationNotice('');
              } else {
                handleOpenEditLocation();
              }
            }}
            disabled={locationSaving}
            activeOpacity={0.8}
          >
            <Text style={s.profEditPillText}>
              {editLocationOpen ? 'Cancel' : '✎ Edit'}
            </Text>
          </TouchableOpacity>
        </View>

        {!!locationNotice && (
          <View
            style={[
              s.noticeBox,
              { marginTop: 10 },
              locationIsErr && { backgroundColor: '#FDECEC' },
            ]}
          >
            <Text style={[s.noticeText, locationIsErr && { color: '#C53030' }]}>
              {locationNotice}
            </Text>
          </View>
        )}

        {editLocationOpen ? (
          <View style={{ gap: 10, marginTop: 10 }}>
            <View style={s.fieldBlock}>
              <Text style={s.regLabel}>State</Text>
              <TextInput
                style={s.input}
                value={locationDraft.state}
                onChangeText={(v) =>
                  setLocationDraft((prev) => ({ ...prev, state: v }))
                }
                placeholder="State"
                placeholderTextColor="#9BA59E"
              />
            </View>
            <View style={s.fieldBlock}>
              <Text style={s.regLabel}>District</Text>
              <TextInput
                style={s.input}
                value={locationDraft.district}
                onChangeText={(v) =>
                  setLocationDraft((prev) => ({ ...prev, district: v }))
                }
                placeholder="District"
                placeholderTextColor="#9BA59E"
              />
            </View>
            <View style={s.fieldBlock}>
              <Text style={s.regLabel}>Address</Text>
              <TextInput
                style={s.input}
                value={locationDraft.address}
                onChangeText={(v) =>
                  setLocationDraft((prev) => ({ ...prev, address: v }))
                }
                placeholder="Street / Farm address"
                placeholderTextColor="#9BA59E"
              />
            </View>
            <View style={s.fieldBlock}>
              <Text style={s.regLabel}>PIN Code</Text>
              <TextInput
                style={s.input}
                keyboardType="numeric"
                maxLength={6}
                value={locationDraft.pinCode}
                onChangeText={(v) =>
                  setLocationDraft((prev) => ({
                    ...prev,
                    pinCode: String(v || '').replace(/\D/g, '').slice(0, 6),
                  }))
                }
                placeholder="6-digit PIN Code"
                placeholderTextColor="#9BA59E"
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <TouchableOpacity
                style={[
                  s.profEditPillBtn,
                  { flex: 1, alignItems: 'center', paddingVertical: 11 },
                ]}
                disabled={locationSaving}
                onPress={() => {
                  setEditLocationOpen(false);
                  setLocationNotice('');
                }}
                activeOpacity={0.8}
              >
                <Text style={s.profEditPillText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  s.savePillBtn,
                  {
                    flex: 1.4,
                    marginTop: 0,
                    justifyContent: 'center',
                    paddingVertical: 11,
                  },
                  locationSaving && { opacity: 0.65 },
                ]}
                disabled={locationSaving}
                onPress={handleSaveLocationDetails}
                activeOpacity={0.85}
              >
                <SellerIcon name="save" color={SELLER_DARK_GREEN} size={14} />
                <Text style={s.savePillBtnText}>
                  {locationSaving ? 'Saving...' : 'Save Location'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={s.profDetailRows}>
            <View style={s.profDetailRow}>
              <Text style={s.profEmojiLead}>🏢</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.profDetailLabel}>State</Text>
                <Text style={s.profDetailVal}>{form.state || profile?.state || '—'}</Text>
              </View>
            </View>
            <View style={s.profDetailRow}>
              <Text style={s.profEmojiLead}>📍</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.profDetailLabel}>District</Text>
                <Text style={s.profDetailVal}>{form.district || profile?.district || '—'}</Text>
              </View>
            </View>
            <View style={[s.profDetailRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
              <Text style={s.profEmojiLead}>#</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.profDetailLabel}>PIN Code</Text>
                <Text style={s.profDetailVal}>{form.pinCode || profile?.pinCode || '—'}</Text>
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Business & Seller Classification Card (img3) */}
      <View style={s.card}>
        <View style={s.profCardHeadRow}>
          <View style={s.profCardIconCircle}>
            <SellerIcon name="box" color={SELLER_DARK_GREEN} size={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.profCardTitle}>Business &amp; Seller Classification</Text>
            <Text style={s.profCardSub}>
              Your registered business details and active categories
            </Text>
          </View>
        </View>

        {onUnlockMore && (
          <TouchableOpacity
            style={s.profUnlockMorePill}
            onPress={onUnlockMore}
            activeOpacity={0.8}
          >
            <SellerIcon name="lock" color={SELLER_DARK_GREEN} size={13} />
            <Text style={s.unlockMoreText}>Unlock more</Text>
          </TouchableOpacity>
        )}

        {unlockedCategories.length > 0 && (
          <View style={s.chipsWrap}>
            {unlockedCategories.map((cat) => (
              <View key={cat} style={s.unlockedPill}>
                <Text style={s.unlockedPillText}>• {cat}</Text>
              </View>
            ))}
          </View>
        )}

      </View>

      {/* Document Preview Modal */}
      <Modal
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        visible={Boolean(previewDoc)}
        animationType="fade"
        onRequestClose={() => setPreviewDoc(null)}
      >
        <View style={s.previewShade}>
          <View style={s.previewCard}>
            <View style={s.regLabelRow}>
              <Text style={[s.regCardTitle, { flex: 1 }]} numberOfLines={2}>
                {previewDoc?.title || previewDoc?.fileName || 'Document'}
              </Text>
              <TouchableOpacity onPress={() => setPreviewDoc(null)} style={{ padding: 4 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#4B5563' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {!!(previewDoc?.fileName || previewDoc?.documentId) && (
              <Text style={s.previewMetaText} numberOfLines={1}>
                {[
                  previewDoc?.fileName,
                  previewDoc?.documentId && previewDoc.documentId !== previewDoc.url
                    ? `ID: ${previewDoc.documentId}`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            )}

            {(() => {
              const httpUrl =
                previewDoc?.url && /^https?:/i.test(previewDoc.url) ? resolveDocumentUri(previewDoc.url) : '';
              const localUri = resolveDocumentUri(previewDoc?.uri || previewDoc?.url || '');
              const docIdUrl =
                previewDoc?.documentId && !/^DOC_|^(https?:|file:|content:|data:|blob:|\/)/i.test(String(previewDoc.documentId))
                  ? `${getBaseUrl()}/api/v1/documents/${encodeURIComponent(previewDoc.documentId)}`
                  : '';
              const primaryUri = httpUrl || localUri || docIdUrl;
              const altUri = localUri && localUri !== primaryUri ? localUri : '';
              const activeUri = useAltPreviewUri && altUri ? altUri : primaryUri;
              const isPdf =
                (previewDoc?.mimeType || '').toLowerCase().includes('pdf') ||
                /\.pdf(\?|$)/i.test(String(previewDoc?.fileName || activeUri || ''));
              const needsAuthHeader = Boolean(
                activeUri && /^https?:/i.test(activeUri) && token
              );

              const openExternally = () => {
                if (!activeUri) return;
                Linking.openURL(activeUri).catch(() => {
                  Alert.alert('Cannot open document', 'Unable to launch external viewer for this document URL.');
                });
              };

              if (previewLoading) {
                return (
                  <View style={s.previewLoadingBox}>
                    <ActivityIndicator size="small" color={SELLER_DARK_GREEN} />
                    <Text style={s.helper}>Loading uploaded document...</Text>
                  </View>
                );
              }

              if (!activeUri) {
                return (
                  <View style={s.previewLoadingBox}>
                    <Text style={s.previewFallbackTitle}>
                      {previewDoc?.documentId ? 'Document uploaded & verified' : 'Document file not synced'}
                    </Text>
                    <Text style={s.helper}>
                      {previewDoc?.documentId
                        ? `Document ID: ${previewDoc.documentId}`
                        : 'No document file URL was returned by the backend for this requirement yet.'}
                    </Text>
                  </View>
                );
              }

              if (isPdf) {
                return (
                  <View style={s.previewPdfBox}>
                    <View style={s.pdfBadgeCircle}>
                      <Text style={s.pdfBadgeText}>PDF</Text>
                    </View>
                    <Text style={s.previewFallbackTitle} numberOfLines={2}>
                      {previewDoc?.fileName || previewDoc?.title || 'PDF Document'}
                    </Text>
                    <TouchableOpacity style={s.primaryBtn} onPress={openExternally}>
                      <Text style={s.primaryBtnText}>Open PDF Document</Text>
                    </TouchableOpacity>
                  </View>
                );
              }

              if (previewImgError) {
                return (
                  <View style={s.previewPdfBox}>
                    <Text style={s.previewFallbackTitle}>Preview unavailable inline</Text>
                    <Text style={s.helper}>
                      Tap below to open this uploaded document in your device viewer.
                    </Text>
                    {/^https?:/i.test(activeUri) && (
                      <TouchableOpacity style={s.primaryBtn} onPress={openExternally}>
                        <Text style={s.primaryBtnText}>Open Document</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              }

              return (
                <View style={{ gap: 8 }}>
                  <View style={s.previewImgWrap}>
                    {previewImgLoading && (
                      <View style={s.previewImgSpinner}>
                        <ActivityIndicator size="small" color={SELLER_DARK_GREEN} />
                      </View>
                    )}
                    <Image
                      source={{
                        uri: activeUri,
                        ...(needsAuthHeader ? { headers: { Authorization: `Bearer ${token}` } } : {}),
                      }}
                      style={s.previewImg}
                      resizeMode="contain"
                      onLoadStart={() => setPreviewImgLoading(true)}
                      onLoadEnd={() => setPreviewImgLoading(false)}
                      onError={() => {
                        setPreviewImgLoading(false);
                        if (!useAltPreviewUri && altUri) {
                          setUseAltPreviewUri(true);
                        } else {
                          setPreviewImgError(true);
                        }
                      }}
                    />
                  </View>
                  {/^https?:/i.test(activeUri) && (
                    <TouchableOpacity style={s.previewExtBtn} onPress={openExternally}>
                      <Text style={s.previewExtBtnText}>Open Full Size ↗</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })()}

            <View style={s.previewFooterActions}>
              <TouchableOpacity
                style={[s.previewDownloadBtn, Boolean(downloadingKey) && { opacity: 0.65 }]}
                disabled={Boolean(downloadingKey)}
                onPress={() => {
                  const targetDoc = verificationDocs.find(
                    (d) =>
                      d.title === previewDoc?.title ||
                      (d.docRecord?.documentId && d.docRecord.documentId === previewDoc?.documentId)
                  ) || {
                    key: previewDoc?.documentId || 'preview',
                    title: previewDoc?.title || 'Document',
                    code: previewDoc?.documentType || '',
                    docRecord: previewDoc,
                  };
                  handleDownloadDocument(targetDoc);
                }}
              >
                <SellerIcon name="download" color={SELLER_DARK_GREEN} size={14} />
                <Text style={s.previewDownloadText}>Download</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[s.previewCloseFooterBtn, { flex: 1 }]}
                onPress={() => setPreviewDoc(null)}
              >
                <Text style={s.previewCloseFooterText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0ECE4',
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#1F2922' },
  headTag: { fontSize: 12, color: '#526458', fontWeight: '600' },

  regCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1EC',
  },
  regIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#ECF8C6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  regCardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: SELLER_DARK_GREEN,
  },
  regFieldBlock: {
    gap: 6,
  },
  regLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  regLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3F5648',
  },
  regVerifiedPill: {
    backgroundColor: '#EAF5EC',
    borderWidth: 1,
    borderColor: '#C5E3CD',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  regVerifiedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D7446',
  },
  verifyPhonePillBtn: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  verifyPhonePillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#92400E',
  },
  phoneOtpCard: {
    marginTop: 4,
    padding: 13,
    borderRadius: 14,
    backgroundColor: '#F4FAF0',
    borderWidth: 1,
    borderColor: '#C8E3B8',
    gap: 8,
  },
  phoneOtpTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0B3C26',
  },
  phoneOtpSub: {
    fontSize: 11,
    color: '#4E6D45',
    lineHeight: 16,
  },
  phoneOtpErrBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  phoneOtpErrText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#B91C1C',
  },
  phoneOtpMsgBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#B7DB9E',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  phoneOtpMsgText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#11472C',
  },
  phoneOtpInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  phoneOtpVerifyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  phoneOtpResendBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C8E3B8',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneOtpResendText: {
    color: '#11472C',
    fontSize: 12,
    fontWeight: '700',
  },
  phoneOtpSendBtn: {
    backgroundColor: '#11472C',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneOtpConfirmBtn: {
    backgroundColor: '#1B5E3A',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneOtpBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  regReadBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FAFBF8',
    borderWidth: 1,
    borderColor: '#DDE4DA',
    borderRadius: 12,
    paddingHorizontal: 13,
    minHeight: 44,
  },
  regReadText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    color: SELLER_DARK_GREEN,
  },

  statusRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  statusMeta: { fontSize: 12.5, color: '#5C6A61' },
  stateGrid: { gap: 10 },
  stateBox: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  stateTitle: { fontSize: 12.5, fontWeight: '800' },
  stateDesc: { fontSize: 11.5, lineHeight: 17 },

  fieldBlock: { gap: 5 },
  label: { fontSize: 12.5, fontWeight: '700', color: '#38453D' },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8D2C4',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 42,
    fontSize: 13,
    color: '#1F2922',
  },
  textarea: { minHeight: 78, textAlignVertical: 'top', paddingTop: 10 },
  selectInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8D2C4',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  selectText: { fontSize: 13, color: '#1F2922', fontWeight: '600', flex: 1 },
  chevron: { fontSize: 15, color: '#64748B', fontWeight: '700' },
  helper: { fontSize: 11, color: '#7A877E' },
  row2Col: { flexDirection: 'row', gap: 10 },

  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  catChip: {
    borderWidth: 1,
    borderColor: '#D8D2C4',
    backgroundColor: '#FAF8F5',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  catChipActive: { borderColor: '#24583B', backgroundColor: '#EAF5EC' },
  catChipText: { fontSize: 12, fontWeight: '600', color: '#38453D' },
  catChipTextActive: { color: '#24583B', fontWeight: '800' },

  noticeBox: { backgroundColor: '#EBF6EE', borderRadius: 10, padding: 10 },
  noticeText: { fontSize: 12.5, fontWeight: '700', color: '#24583B' },
  primaryBtn: {
    backgroundColor: '#24583B',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },

  subHeading: { fontSize: 13, fontWeight: '800', color: '#1F2922' },
  divider: { height: 1, backgroundColor: '#F0ECE4' },
  verifyRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  verifyLabel: { fontSize: 13, fontWeight: '600', color: '#38453D' },

  checkboxRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  checkboxIcon: { fontSize: 18, color: SELLER_GREEN, marginTop: -2 },
  checkboxTitle: { fontSize: 13.5, fontWeight: '800', color: '#1F2922' },
  checkboxSub: { fontSize: 12, color: '#7A877E', lineHeight: 17, marginTop: 2 },
  switchBuyerBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#E8F0E3',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  switchBuyerText: { fontSize: 12.5, fontWeight: '700', color: SELLER_GREEN },

  channelRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  channelCheck: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  channelIcon: { fontSize: 17, color: SELLER_GREEN },
  channelText: { fontSize: 13, color: '#38453D', fontWeight: '600' },

  logoutRow: { paddingVertical: 6, alignItems: 'center' },
  logoutText: { fontSize: 13.5, fontWeight: '800', color: '#C53030' },
  darkBanner: {
    backgroundColor: '#0B3C26',
    borderRadius: 16,
    padding: 16,
  },
  bannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bannerLimeBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#C5F340',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerLimeIcon: { fontSize: 17, fontWeight: '900', color: '#0B3C26' },
  bannerTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  bannerSub: { fontSize: 12, color: '#D1FAE5', marginTop: 2 },
  bannerBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  bannerBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  bannerPriceTag: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  bannerPriceTagText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  bannerLimeBtn: {
    backgroundColor: '#C5F340',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  bannerLimeBtnText: { fontSize: 12, fontWeight: '800', color: '#0B3C26' },
  channelPill: {
    borderWidth: 1,
    borderColor: '#D6D9D4',
    backgroundColor: '#FAF9F5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  channelPillActive: {
    borderColor: '#C5E37A',
    backgroundColor: '#ECF9C4',
  },
  limeBtn: {
    backgroundColor: '#C5F340',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  limeBtnText: { color: '#0B3C26', fontSize: 13.5, fontWeight: '800' },
  unlockMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#D6D9D4',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: '#FAFBF7',
  },
  unlockMoreText: { fontSize: 12, fontWeight: '700', color: SELLER_DARK_GREEN },
  unlockedPill: {
    backgroundColor: '#ECF9C4',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  unlockedPillText: { fontSize: 11.5, fontWeight: '800', color: '#0B3C26' },
  onboardPanel: {
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: '#DDE6D8',
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  onboardKicker: {
    fontSize: 12,
    fontWeight: '800',
    color: '#174B35',
    letterSpacing: 0.4,
  },
  requiredStar: {
    color: '#EF4444',
    fontWeight: '800',
  },
  webInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE4DA',
    borderRadius: 12,
    paddingHorizontal: 13,
    minHeight: 44,
    fontSize: 13.5,
    color: SELLER_DARK_GREEN,
    fontWeight: '500',
  },
  webSelectInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE4DA',
    borderRadius: 12,
    paddingHorizontal: 13,
    minHeight: 44,
  },
  segPillWrap: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE4DA',
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  segPillBtn: {
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 8,
  },
  segPillBtnActive: {
    backgroundColor: SELLER_DARK_GREEN,
  },
  segPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3F5648',
  },
  segPillTextActive: {
    color: '#FFFFFF',
  },
  docCountPill: {
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: '#DDE4DA',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  docCountText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#3F5648',
  },
  docEmptyBox: {
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: '#E5EAE2',
    borderRadius: 12,
    padding: 14,
  },
  docListBox: {
    borderWidth: 1,
    borderColor: '#E5EAE2',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  docRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1EC',
  },
  docRowTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: SELLER_DARK_GREEN,
  },
  docRowStatus: {
    fontSize: 11.5,
    color: '#6B7280',
    marginTop: 2,
  },
  docUploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#D6DDD4',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  docUploadBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: SELLER_DARK_GREEN,
  },
  docPendingPill: {
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: '#E5EAE2',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  docPendingText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#6B7280',
  },
  saveCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  saveProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#C5F340',
    borderRadius: 12,
    minHeight: 46,
    paddingVertical: 12,
  },
  saveProfileText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: SELLER_DARK_GREEN,
  },
  syncStatusText: {
    fontSize: 12,
    color: '#5C6A61',
    textAlign: 'center',
    fontWeight: '500',
  },
  previewShade: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 18,
  },
  previewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  previewMetaText: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  previewLoadingBox: {
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: '#E5EAE2',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  previewPdfBox: {
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: '#E5EAE2',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  pdfBadgeCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#EAF5EC',
    borderWidth: 1,
    borderColor: '#CBE69A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfBadgeText: {
    fontSize: 14,
    fontWeight: '900',
    color: SELLER_DARK_GREEN,
  },
  previewFallbackTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: SELLER_DARK_GREEN,
    textAlign: 'center',
  },
  previewImgWrap: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
  },
  previewImgSpinner: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  previewImg: {
    width: '100%',
    height: 300,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  previewExtBtn: {
    alignSelf: 'flex-end',
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  previewExtBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: SELLER_GREEN,
  },
  previewCloseFooterBtn: {
    backgroundColor: '#F3F5F2',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  previewFooterActions: {
    flexDirection: 'row',
    gap: 10,
  },
  previewDownloadBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#ECF9C4',
    borderWidth: 1,
    borderColor: '#B8DE6F',
    borderRadius: 10,
    paddingVertical: 11,
  },
  previewDownloadText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: SELLER_DARK_GREEN,
  },
  previewCloseFooterText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: SELLER_DARK_GREEN,
  },
  slidersWrap: {
    width: 16,
    height: 14,
    justifyContent: 'space-between',
  },
  sliderTrack: {
    width: 16,
    height: 2,
    borderRadius: 1,
    backgroundColor: SELLER_DARK_GREEN,
    position: 'relative',
  },
  sliderKnob: {
    position: 'absolute',
    top: -1.5,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: SELLER_DARK_GREEN,
  },
  prefHeaderBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1EC',
  },
  prefTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  switchRolePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: '#DDE4DA',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  switchRoleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: SELLER_DARK_GREEN,
  },
  prefToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 2,
  },
  prefIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F4F6F2',
    borderWidth: 1,
    borderColor: '#E7ECE4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: SELLER_DARK_GREEN,
    lineHeight: 19,
  },
  prefSub: {
    fontSize: 12,
    color: '#5F6F65',
    lineHeight: 17,
    marginTop: 2,
  },
  switchTrack: {
    width: 46,
    height: 26,
    borderRadius: 13,
    padding: 3,
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: '#1F6E3D',
  },
  switchTrackOff: {
    backgroundColor: '#D6DFD3',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  switchThumbOn: {
    alignSelf: 'flex-end',
  },
  switchThumbOff: {
    alignSelf: 'flex-start',
  },
  prefSectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: SELLER_DARK_GREEN,
  },
  channelGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  channelGridBtn: {
    flex: 1,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: '#DDE4DA',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingHorizontal: 10,
  },
  channelGridBtnActive: {
    backgroundColor: '#ECF8C6',
    borderWidth: 1.5,
    borderColor: '#A9DC5E',
  },
  channelGridText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3F5648',
  },
  channelGridTextActive: {
    color: SELLER_DARK_GREEN,
    fontWeight: '800',
  },
  savePillBtn: {
    marginTop: 4,
    backgroundColor: '#C5F340',
    borderRadius: 999,
    minHeight: 48,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  savePillBtnText: {
    color: SELLER_DARK_GREEN,
    fontSize: 14.5,
    fontWeight: '800',
  },
  supportPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  supportPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: '#E5EAE2',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  faqCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.4,
    borderColor: '#1D6A35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  faqCircleText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1D6A35',
    lineHeight: 12,
  },
  supportPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: SELLER_DARK_GREEN,
  },
  logoutPillBtn: {
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#F3D2D2',
    borderRadius: 999,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pwCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1EC',
  },
  pwHeadLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  pwFieldBlock: {
    gap: 6,
  },
  pwFieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: SELLER_DARK_GREEN,
  },
  pwInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FCFDFB',
    borderWidth: 1,
    borderColor: '#DCE2D8',
    borderRadius: 12,
    paddingLeft: 14,
    paddingRight: 12,
    minHeight: 46,
  },
  pwInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    color: SELLER_DARK_GREEN,
    paddingVertical: 10,
  },
  pwEyeBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pwSubmitBtn: {
    marginTop: 2,
    backgroundColor: SELLER_DARK_GREEN,
    borderRadius: 14,
    minHeight: 46,
    paddingVertical: 12,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pwSubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  infoModalText: {
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 20,
  },
  profGreetWrap: {
    marginBottom: 4,
  },
  profGreetTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 3,
  },
  profGreetSub: {
    fontSize: 13,
    color: '#5A6B5E',
  },
  profHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  profAvatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#3B7A14',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profAvatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  profHeroName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#113322',
  },
  profActivePill: {
    backgroundColor: '#E9F5E1',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  profActivePillText: {
    color: '#15803D',
    fontSize: 11.5,
    fontWeight: '700',
  },
  profHeroMeta: {
    fontSize: 12.5,
    color: '#4B5E52',
    marginTop: 3,
  },
  profCompBlock: {
    paddingTop: 12,
    gap: 6,
  },
  profCompLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#355242',
  },
  profCompBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  profCompPct: {
    fontSize: 22,
    fontWeight: '800',
    color: '#113322',
  },
  profCompTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E5EFE0',
    overflow: 'hidden',
  },
  profCompFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#4BA81C',
  },
  profCompHint: {
    fontSize: 12,
    color: '#6B7C6E',
  },
  profStatsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCEBD4',
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  profStatCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  profStatIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  profStatNum: {
    fontSize: 20,
    fontWeight: '800',
    color: '#113322',
  },
  profStatLabel: {
    fontSize: 11.5,
    color: '#5A6B5E',
    fontWeight: '500',
    textAlign: 'center',
  },
  profStatDiv: {
    width: 1,
    height: 48,
    backgroundColor: '#EEF5EA',
  },
  profCardHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  profCardIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EEF7E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profCardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#113322',
  },
  profCardSub: {
    fontSize: 12,
    color: '#5A6B5E',
    marginTop: 1,
  },
  profEditPillBtn: {
    backgroundColor: '#F5FAF1',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  profEditPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#174B35',
  },
  profDetailRows: {
    marginTop: 6,
  },
  profDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  profDetailLabel: {
    fontSize: 12,
    color: '#6B7C6E',
    fontWeight: '500',
  },
  profDetailVal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#113322',
    marginTop: 2,
  },
  profEmojiLead: {
    fontSize: 15,
    width: 18,
    textAlign: 'center',
    color: '#526458',
  },
  profUnlockMorePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5FAF1',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginTop: 12,
  },
});

