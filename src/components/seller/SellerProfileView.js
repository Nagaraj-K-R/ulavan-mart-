import React, { useMemo, useState } from 'react';
import {
  Image,
  Linking,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  SELLER_DARK_GREEN,
  SELLER_GREEN,
  SellerIcon,
  StatusPill,
} from './SellerUiKit';
import { getBaseUrl } from '../../config/api';
import {
  updateSellerProfileOnBackend,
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

function resolvePreviewUri(rawUri) {
  const clean = String(rawUri || '').trim();
  if (!clean) return '';
  if (/^(https?:|file:|content:|data:|blob:)/i.test(clean)) return clean;
  if (clean.startsWith('/')) return `${getBaseUrl()}${clean}`;
  return clean;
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

function hydrateDocsMap(profile, user) {
  const rawDocs =
    (profile?.documents && (Array.isArray(profile.documents) ? profile.documents.length > 0 : Object.keys(profile.documents).length > 0))
      ? profile.documents
      : (user?.documents && (Array.isArray(user.documents) ? user.documents.length > 0 : Object.keys(user.documents).length > 0))
        ? user.documents
        : user?.sellerData?.documents || [];

  const entries = Array.isArray(rawDocs)
    ? rawDocs.map((item) => [null, item])
    : rawDocs && typeof rawDocs === 'object'
      ? Object.entries(rawDocs)
      : [];

  const map = {};
  for (const [entryKey, item] of entries) {
    if (!item) continue;
    const docObj = typeof item === 'string'
      ? {
          documentId: item,
          documentType: entryKey ? String(entryKey).toUpperCase() : item,
          fileName: item,
          title: entryKey || item,
        }
      : {
          documentId: item.documentId || item.id || item._id || item.url || '',
          url: resolvePreviewUri(item.url || item.fileUrl || item.uri || ''),
          fileName: item.fileName || item.name || item.title || entryKey || item.documentType || 'Uploaded document',
          documentType: String(item.documentType || item.type || item.code || entryKey || '').toUpperCase(),
          title: item.title || item.name || entryKey || '',
        };
    const key = docObj.documentType || docObj.title || docObj.documentId;
    if (key) map[key] = docObj;
  }
  return map;
}

export default function SellerProfileView({
  mode = 'profile', // 'profile' | 'settings'
  profile,
  user,
  token,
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
    district: profile?.district || 'Coimbatore',
    state: profile?.state || 'Tamil Nadu',
    pinCode: profile?.pinCode || '',
    categories: Array.isArray(profile?.categories) ? profile.categories : [],
    licenseType: profile?.licenseType || '',
    licenseNumber: profile?.licenseNumber || '',
    gstRegistered: profile?.gstin ? 'Yes' : 'No',
    gstin: profile?.gstin || '',
    useAsBuyerToo: Boolean(profile?.useAsBuyerToo),
    notificationChannels: profile?.notificationChannels || {
      inApp: true,
      email: true,
      sms: false,
      push: true,
    },
  });

  const [previewDoc, setPreviewDoc] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [saveIsErr, setSaveIsErr] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');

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
    }));
  }, [profile]);

  const complianceAnswers = useMemo(
    () => hydrateComplianceMap(complianceQuestions, profile, user),
    [complianceQuestions, profile, user]
  );

  const uploadedDocsMap = useMemo(
    () => hydrateDocsMap(profile, user),
    [profile, user]
  );

  const verificationDocs = useMemo(() => {
    const resolved = resolveSellerVerificationDocuments({
      sellerTypes: unlockedCategories,
      categories,
      answers: complianceAnswers,
      sellerData: user?.sellerData,
    });
    const list = resolved.map(([title, description, code, required = true]) => {
      const upperCode = String(code || title).toUpperCase();
      const docRecord = uploadedDocsMap[upperCode] || uploadedDocsMap[title] || null;
      return {
        key: upperCode,
        code: upperCode,
        title,
        description,
        required: required !== false,
        docRecord,
      };
    });
    for (const [k, rec] of Object.entries(uploadedDocsMap)) {
      if (!list.some((item) => item.code === k || item.title === k)) {
        list.push({
          key: k,
          code: k,
          title: rec.title || rec.fileName || k,
          description: '',
          required: false,
          docRecord: rec,
        });
      }
    }
    return list;
  }, [unlockedCategories, categories, complianceAnswers, user, uploadedDocsMap]);

  const uploadedDocsCount = verificationDocs.filter((d) =>
    Boolean(d.docRecord?.documentId || d.docRecord?.url)
  ).length;

  const toggleChannel = (key) => {
    setForm((prev) => ({
      ...prev,
      notificationChannels: {
        ...prev.notificationChannels,
        [key]: !prev.notificationChannels[key],
      },
    }));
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

  const handleUpdatePassword = () => {
    if (!newPassword || newPassword.length < 8) {
      setPasswordNotice('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordNotice('New passwords do not match.');
      return;
    }
    setPasswordNotice('Password updated locally. Contact support to sync reset.');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setTimeout(() => setPasswordNotice(''), 3500);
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
          <View style={s.cardHead}>
            <Text style={s.cardTitle}>Change password</Text>
            <Text style={s.headTag}>Min. 8 chars</Text>
          </View>
          <View style={{ gap: 10 }}>
            <TextInput
              style={s.input}
              secureTextEntry
              placeholder="Current password"
              placeholderTextColor="#9BA59E"
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />
            <TextInput
              style={s.input}
              secureTextEntry
              placeholder="New password"
              placeholderTextColor="#9BA59E"
              value={newPassword}
              onChangeText={setNewPassword}
            />
            <TextInput
              style={s.input}
              secureTextEntry
              placeholder="Confirm new password"
              placeholderTextColor="#9BA59E"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
          </View>
          {!!passwordNotice && (
            <View style={s.noticeBox}>
              <Text style={s.noticeText}>{passwordNotice}</Text>
            </View>
          )}
          <TouchableOpacity
            style={[s.primaryBtn, { alignSelf: 'flex-start', paddingHorizontal: 18 }]}
            onPress={handleUpdatePassword}
          >
            <Text style={s.primaryBtnText}>🛡 Update password</Text>
          </TouchableOpacity>
        </View>

        <View style={s.card}>
          <View style={s.cardHead}>
            <Text style={s.cardTitle}>Preferences &amp; notifications</Text>
            {onSwitchToBuyer && (
              <TouchableOpacity
                style={s.switchBuyerBtn}
                onPress={onSwitchToBuyer}
              >
                <Text style={s.switchBuyerText}>⇄ Switch role</Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={s.checkboxRow}
            onPress={() =>
              setForm((p) => ({ ...p, useAsBuyerToo: !p.useAsBuyerToo }))
            }
          >
            <Text style={s.checkboxIcon}>{form.useAsBuyerToo ? '☑' : '☐'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.checkboxTitle}>
                Use this account as a Buyer too
              </Text>
              <Text style={s.checkboxSub}>
                Browse and source produce with the same login.
              </Text>
            </View>
          </TouchableOpacity>

          <View style={s.divider} />

          <Text style={s.subHeading}>Notification channels</Text>
          <View style={s.channelRow}>
            {[
              { key: 'inApp', label: 'In-app' },
              { key: 'email', label: 'Email' },
              { key: 'sms', label: 'SMS' },
              { key: 'push', label: 'Push' },
            ].map((ch) => (
              <TouchableOpacity
                key={ch.key}
                style={[
                  s.channelPill,
                  form.notificationChannels?.[ch.key] && s.channelPillActive,
                ]}
                onPress={() => toggleChannel(ch.key)}
              >
                <Text
                  style={[
                    s.channelText,
                    form.notificationChannels?.[ch.key] && { color: '#0B3C26', fontWeight: '800' },
                  ]}
                >
                  {ch.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {!!saveNotice && (
            <View style={[s.noticeBox, saveIsErr && { backgroundColor: '#FDECEC' }]}>
              <Text style={[s.noticeText, saveIsErr && { color: '#C53030' }]}>
                {saveNotice}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[s.limeBtn, saving && { opacity: 0.65 }]}
            disabled={saving}
            onPress={handleSaveSettings}
          >
            <Text style={s.limeBtnText}>
              {saving ? 'Saving...' : '💾 Save settings'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={s.card}>
          <TouchableOpacity style={s.logoutRow} onPress={onLogout}>
            <Text style={s.logoutText}>Log out</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={s.container}>
      {/* Profile Dark Green Banner */}
      <View style={s.darkBanner}>
        <View style={s.bannerLeft}>
          <View style={s.bannerLimeBox}>
            <Text style={s.bannerLimeIcon}>{profile?.avatarInitials || 'S'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={s.bannerTitle} numberOfLines={1}>
                {form.businessName || profile?.businessName || 'Seller'}
              </Text>
              <StatusPill status={profile?.accountStatus || 'Active'} compact />
            </View>
            <Text style={s.bannerSub} numberOfLines={1}>
              {unlockedCategories.join(', ') || form.sellerType}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <View style={s.bannerPriceTag}>
            <Text style={s.bannerPriceTagText}>
              {profile?.subscription?.price || '₹365 / year'}
            </Text>
          </View>
          {onNavigateTab && (
            <TouchableOpacity
              style={s.bannerLimeBtn}
              onPress={() => onNavigateTab('settings')}
            >
              <Text style={s.bannerLimeBtnText}>⚙ Settings</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Account Registration Card */}
      <View style={s.card}>
        <View style={s.regCardHead}>
          <View style={s.regIconBadge}>
            <SellerIcon name="user" color={SELLER_DARK_GREEN} size={15} />
          </View>
          <Text style={s.regCardTitle}>Account registration</Text>
        </View>

        <View style={s.regFieldBlock}>
          <Text style={s.regLabel}>Username</Text>
          <View style={s.regReadBox}>
            <SellerIcon name="user" color="#526458" size={15} />
            <Text style={s.regReadText} numberOfLines={1}>
              {user?.name || profile?.ownerName || form.businessName || 'Seller'}
            </Text>
          </View>
        </View>

        <View style={s.regFieldBlock}>
          <View style={s.regLabelRow}>
            <Text style={s.regLabel}>Email address</Text>
            {profile?.emailVerified !== false ? (
              <View style={s.regVerifiedPill}>
                <Text style={s.regVerifiedText}>Verified</Text>
              </View>
            ) : (
              <StatusPill status="Pending" compact />
            )}
          </View>
          <View style={s.regReadBox}>
            <SellerIcon name="mail" color="#526458" size={15} />
            <Text style={s.regReadText} numberOfLines={1}>
              {form.email || profile?.email || '—'}
            </Text>
          </View>
        </View>

        <View style={s.regFieldBlock}>
          <Text style={s.regLabel}>Mobile number</Text>
          <View style={s.regReadBox}>
            <SellerIcon name="phone" color="#526458" size={15} />
            <Text style={s.regReadText} numberOfLines={1}>
              {formatMobileDisplay(form.phone || profile?.phone)}
            </Text>
          </View>
        </View>
      </View>

      {/* Seller Onboarding Details Card */}
      <View style={s.card}>
        <View style={s.regCardHead}>
          <View style={s.regIconBadge}>
            <SellerIcon name="store" color={SELLER_DARK_GREEN} size={15} />
          </View>
          <Text style={[s.regCardTitle, { flex: 1 }]}>Seller onboarding details</Text>
          {onUnlockMore && (
            <TouchableOpacity style={s.unlockMoreBtn} onPress={onUnlockMore}>
              <SellerIcon name="lock" color={SELLER_DARK_GREEN} size={13} />
              <Text style={s.unlockMoreText}>Unlock more</Text>
            </TouchableOpacity>
          )}
        </View>

        {unlockedCategories.length > 0 && (
          <View style={s.chipsWrap}>
            {unlockedCategories.map((cat) => (
              <View key={cat} style={s.unlockedPill}>
                <Text style={s.unlockedPillText}>• {cat}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={s.onboardPanel}>
          <Text style={s.onboardKicker}>
            {String(unlockedCategories[0] || form.sellerType || 'SELLER').toUpperCase()} ENTERPRISE
          </Text>

          <View style={s.fieldBlock}>
            <Text style={s.regLabel}>Enterprise name</Text>
            <View style={s.regReadBox}>
              <Text style={s.regReadText} numberOfLines={1}>
                {form.businessName || '—'}
              </Text>
            </View>
          </View>

          {Boolean(form.businessDetails) && (
            <View style={s.fieldBlock}>
              <Text style={s.regLabel}>Primary enterprise activity</Text>
              <View style={s.regReadBox}>
                <Text style={s.regReadText}>
                  {form.businessDetails}
                </Text>
              </View>
            </View>
          )}

          {complianceQuestions.length > 0 ? (
            complianceQuestions.map((q) => {
              const val = complianceAnswers[q.answerKey] || (q.type === 'Yes / No' ? 'No' : '');
              const followKey = `${q.answerKey}_followUp`;

              if (q.type === 'Yes / No') {
                return (
                  <View key={q.answerKey} style={s.fieldBlock}>
                    <Text style={s.regLabel}>{q.question}</Text>
                    <View style={s.segPillWrap}>
                      {['Yes', 'No'].map((opt) => {
                        const active = val === opt;
                        return (
                          <View
                            key={opt}
                            style={[s.segPillBtn, active && s.segPillBtnActive]}
                          >
                            <Text style={[s.segPillText, active && s.segPillTextActive]}>
                              {opt}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                    {val === 'Yes' && (q.followUpLabel || q.followUpKey) ? (
                      <View style={[s.fieldBlock, { marginTop: 6 }]}>
                        <Text style={s.regLabel}>
                          {q.followUpLabel || 'License / Registration Number'}
                        </Text>
                        <View style={s.regReadBox}>
                          <Text style={s.regReadText} numberOfLines={1}>
                            {complianceAnswers[followKey] || '—'}
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                );
              }

              return (
                <View key={q.answerKey} style={s.fieldBlock}>
                  <Text style={s.regLabel}>{q.question}</Text>
                  <View style={s.regReadBox}>
                    <Text style={s.regReadText}>
                      {val || '—'}
                    </Text>
                  </View>
                </View>
              );
            })
          ) : (
            <View style={s.fieldBlock}>
              <Text style={s.regLabel}>Are you GST registered?</Text>
              <View style={s.segPillWrap}>
                {['Yes', 'No'].map((opt) => {
                  const active = form.gstRegistered === opt;
                  return (
                    <View
                      key={opt}
                      style={[s.segPillBtn, active && s.segPillBtnActive]}
                    >
                      <Text style={[s.segPillText, active && s.segPillTextActive]}>
                        {opt}
                      </Text>
                    </View>
                  );
                })}
              </View>
              {form.gstRegistered === 'Yes' && (
                <View style={[s.fieldBlock, { marginTop: 6 }]}>
                  <Text style={s.regLabel}>GSTIN Number</Text>
                  <View style={s.regReadBox}>
                    <Text style={s.regReadText} numberOfLines={1}>
                      {form.gstin || '—'}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>
      </View>

      {/* Location Details Card (View Only) */}
      <View style={s.card}>
        <View style={s.regCardHead}>
          <View style={s.regIconBadge}>
            <SellerIcon name="pin" color={SELLER_DARK_GREEN} size={15} />
          </View>
          <Text style={s.regCardTitle}>Location details</Text>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.regLabel}>Street / farm address</Text>
          <View style={s.regReadBox}>
            <Text style={s.regReadText}>
              {form.address || '—'}
            </Text>
          </View>
        </View>

        <View style={s.row2Col}>
          <View style={[s.fieldBlock, { flex: 1 }]}>
            <Text style={s.regLabel}>District</Text>
            <View style={s.regReadBox}>
              <Text style={s.regReadText} numberOfLines={1}>
                {form.district || '—'}
              </Text>
            </View>
          </View>

          <View style={[s.fieldBlock, { flex: 1 }]}>
            <Text style={s.regLabel}>Village / Taluk</Text>
            <View style={s.regReadBox}>
              <Text style={s.regReadText} numberOfLines={1}>
                {form.city || '—'}
              </Text>
            </View>
          </View>
        </View>

        <View style={s.row2Col}>
          <View style={[s.fieldBlock, { flex: 1 }]}>
            <Text style={s.regLabel}>State</Text>
            <View style={s.regReadBox}>
              <Text style={s.regReadText} numberOfLines={1}>
                {form.state || 'Tamil Nadu'}
              </Text>
            </View>
          </View>

          <View style={[s.fieldBlock, { flex: 1 }]}>
            <Text style={s.regLabel}>PIN code</Text>
            <View style={s.regReadBox}>
              <Text style={s.regReadText} numberOfLines={1}>
                {form.pinCode || '—'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Verification Documents Card (View Only) */}
      <View style={s.card}>
        <View style={s.regCardHead}>
          <View style={s.regIconBadge}>
            <SellerIcon name="doc" color={SELLER_DARK_GREEN} size={15} />
          </View>
          <Text style={[s.regCardTitle, { flex: 1 }]}>Verification documents</Text>
          <View style={s.docCountPill}>
            <Text style={s.docCountText}>{uploadedDocsCount} uploaded</Text>
          </View>
        </View>

        {verificationDocs.length === 0 ? (
          <View style={s.docEmptyBox}>
            <Text style={s.helper}>
              No extra verification documents required for your active categories.
            </Text>
          </View>
        ) : (
          <View style={s.docListBox}>
            {verificationDocs.map((docItem, idx) => {
              const isUploaded = Boolean(docItem.docRecord?.documentId || docItem.docRecord?.url);
              return (
                <View
                  key={docItem.key}
                  style={[
                    s.docRow,
                    idx < verificationDocs.length - 1 && s.docRowDivider,
                  ]}
                >
                  <View style={s.regIconBadge}>
                    <SellerIcon name="doc" color={SELLER_DARK_GREEN} size={15} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.docRowTitle} numberOfLines={1}>
                      {docItem.title}
                    </Text>
                    <Text
                      style={[
                        s.docRowStatus,
                        isUploaded && { color: '#15803D', fontWeight: '600' },
                      ]}
                      numberOfLines={1}
                    >
                      {isUploaded
                        ? `Uploaded · ${docItem.docRecord.fileName || 'Document'}`
                        : 'Not uploaded'}
                    </Text>
                  </View>

                  {isUploaded ? (
                    <TouchableOpacity
                      style={s.docUploadBtn}
                      onPress={() => setPreviewDoc(docItem.docRecord)}
                      activeOpacity={0.8}
                    >
                      <SellerIcon name="eye" color={SELLER_DARK_GREEN} size={14} />
                      <Text style={s.docUploadBtnText}>View</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={s.docPendingPill}>
                      <Text style={s.docPendingText}>Pending</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Read-Only Sync Status Footer */}
      <View style={s.saveCard}>
        <Text style={s.syncStatusText}>
          ✓ Registration &amp; onboarding details synced · View only
        </Text>
      </View>

      {/* Document Preview Modal */}
      <Modal
        transparent
        visible={Boolean(previewDoc)}
        animationType="fade"
        onRequestClose={() => setPreviewDoc(null)}
      >
        <View style={s.previewShade}>
          <View style={s.previewCard}>
            <View style={s.regLabelRow}>
              <Text style={[s.regCardTitle, { flex: 1 }]} numberOfLines={1}>
                {previewDoc?.title || previewDoc?.fileName || 'Document'}
              </Text>
              <TouchableOpacity onPress={() => setPreviewDoc(null)} style={{ padding: 4 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#4B5563' }}>✕</Text>
              </TouchableOpacity>
            </View>
            {previewDoc?.uri || previewDoc?.url ? (
              String(previewDoc?.fileName || previewDoc?.url || '').toLowerCase().endsWith('.pdf') ? (
                <TouchableOpacity
                  style={s.primaryBtn}
                  onPress={() => Linking.openURL(previewDoc.url || previewDoc.uri).catch(() => {})}
                >
                  <Text style={s.primaryBtnText}>Open PDF Document</Text>
                </TouchableOpacity>
              ) : (
                <Image
                  source={{ uri: previewDoc.uri || previewDoc.url }}
                  style={s.previewImg}
                  resizeMode="contain"
                />
              )
            ) : (
              <Text style={s.helper}>Document ID: {previewDoc?.documentId || 'Uploaded'}</Text>
            )}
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
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  previewImg: {
    width: '100%',
    height: 300,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
});

