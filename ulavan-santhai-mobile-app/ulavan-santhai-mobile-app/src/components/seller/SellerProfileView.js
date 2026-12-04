import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  OptionPickerModal,
  SELLER_GREEN,
  StatusPill,
} from './SellerUiKit';
import {
  updateSellerProfileOnBackend,
} from '../../services/sellerPortalApi';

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
    state: profile?.state || 'Tamil Nadu',
    pinCode: profile?.pinCode || '',
    categories: Array.isArray(profile?.categories) ? profile.categories : [],
    licenseType: profile?.licenseType || '',
    licenseNumber: profile?.licenseNumber || '',
    useAsBuyerToo: Boolean(profile?.useAsBuyerToo),
    notificationChannels: profile?.notificationChannels || {
      inApp: true,
      email: true,
      sms: false,
      push: true,
    },
  });

  const [showSellerTypePicker, setShowSellerTypePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [saveIsErr, setSaveIsErr] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');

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
      state: profile?.state || prev.state,
      pinCode: profile?.pinCode || prev.pinCode,
      categories:
        Array.isArray(profile?.categories) && profile.categories.length > 0
          ? profile.categories
          : prev.categories,
      licenseType: profile?.licenseType || prev.licenseType,
      licenseNumber: profile?.licenseNumber || prev.licenseNumber,
      useAsBuyerToo: Boolean(profile?.useAsBuyerToo),
    }));
  }, [profile]);

  const sellerClassifications = useMemo(
    () =>
      (Array.isArray(categories) ? categories : [])
        .filter((c) => String(c?.status || 'Active').toLowerCase() === 'active')
        .map((c) => String(c.name || c.code || '').trim())
        .filter(Boolean),
    [categories]
  );

  const toggleCategory = (cat) => {
    setForm((prev) => {
      const exists = prev.categories.includes(cat);
      return {
        ...prev,
        categories: exists
          ? prev.categories.filter((c) => c !== cat)
          : [...prev.categories, cat],
      };
    });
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

  const handleSaveProfile = async () => {
    if (!form.businessName.trim()) {
      setSaveIsErr(true);
      setSaveNotice('Seller / business name is required.');
      return;
    }

    setSaving(true);
    setSaveIsErr(false);
    setSaveNotice('');

    const res = await updateSellerProfileOnBackend(form, user, token);
    setSaving(false);

    if (res.success || !token) {
      setSaveIsErr(false);
      setSaveNotice('Seller profile updated successfully.');
      onProfileSaved?.(form);
    } else {
      setSaveIsErr(true);
      setSaveNotice(res.error || 'Could not update profile on backend.');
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

  const unlockedCategories =
    Array.isArray(profile?.unlockedCategories) && profile.unlockedCategories.length > 0
      ? profile.unlockedCategories
      : Array.isArray(profile?.sellerTypes) && profile.sellerTypes.length > 0
        ? profile.sellerTypes
        : profile?.sellerType
          ? [profile.sellerType]
          : [];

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
            onPress={handleSaveProfile}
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
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Account registration</Text>
          <StatusPill status="Verified" compact />
        </View>
        <Text style={s.helper}>Name: {user?.name || form.businessName || 'Seller'}</Text>
        <Text style={s.helper}>Email: {form.email || '—'}</Text>
        <Text style={s.helper}>Mobile: {form.phone ? `+91 ${form.phone}` : '—'}</Text>
      </View>

      {/* Seller Onboarding Details Card */}
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Seller onboarding details</Text>
          {onUnlockMore && (
            <TouchableOpacity style={s.unlockMoreBtn} onPress={onUnlockMore}>
              <Text style={s.unlockMoreText}>🔒 Unlock more</Text>
            </TouchableOpacity>
          )}
        </View>
        <View style={s.chipsWrap}>
          {unlockedCategories.map((cat) => (
            <View key={cat} style={s.unlockedPill}>
              <Text style={s.unlockedPillText}>• {cat}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Section 2: Seller profile form */}
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Seller profile</Text>
          <Text style={s.headTag}>Captured at onboarding</Text>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Seller / business name</Text>
          <TextInput
            style={s.input}
            value={form.businessName}
            onChangeText={(v) => setForm((p) => ({ ...p, businessName: v }))}
            placeholder="Name of your farm, business or organisation"
            placeholderTextColor="#9BA59E"
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Seller type</Text>
          <TouchableOpacity
            style={s.selectInput}
            onPress={() => setShowSellerTypePicker(true)}
          >
            <Text style={s.selectText}>{form.sellerType}</Text>
            <Text style={s.chevron}>⌄</Text>
          </TouchableOpacity>
          <Text style={s.helper}>
            A classification only, not a separate role.
          </Text>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Contact email</Text>
          <TextInput
            style={s.input}
            value={form.email}
            onChangeText={(v) => setForm((p) => ({ ...p, email: v }))}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="name@example.com"
            placeholderTextColor="#9BA59E"
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Contact phone</Text>
          <TextInput
            style={s.input}
            value={form.phone}
            onChangeText={(v) => setForm((p) => ({ ...p, phone: v }))}
            keyboardType="phone-pad"
            placeholder="Mobile number"
            placeholderTextColor="#9BA59E"
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Business details</Text>
          <TextInput
            style={[s.input, s.textarea]}
            multiline
            value={form.businessDetails}
            onChangeText={(v) => setForm((p) => ({ ...p, businessDetails: v }))}
            placeholder="About your farm or business"
            placeholderTextColor="#9BA59E"
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Address</Text>
          <TextInput
            style={s.input}
            value={form.address}
            onChangeText={(v) => setForm((p) => ({ ...p, address: v }))}
            placeholder="Street, village or area"
            placeholderTextColor="#9BA59E"
          />
        </View>

        <View style={s.row2Col}>
          <View style={[s.fieldBlock, { flex: 1 }]}>
            <Text style={s.label}>City / district</Text>
            <TextInput
              style={s.input}
              value={form.city}
              onChangeText={(v) => setForm((p) => ({ ...p, city: v }))}
            />
          </View>
          <View style={[s.fieldBlock, { flex: 1 }]}>
            <Text style={s.label}>PIN code</Text>
            <TextInput
              style={s.input}
              value={form.pinCode}
              keyboardType="number-pad"
              onChangeText={(v) => setForm((p) => ({ ...p, pinCode: v }))}
            />
          </View>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>State</Text>
          <TextInput
            style={s.input}
            value={form.state}
            onChangeText={(v) => setForm((p) => ({ ...p, state: v }))}
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Products offered (categories)</Text>
          <View style={s.chipsWrap}>
            {sellerClassifications.map((cat) => {
              const checked = form.categories.includes(cat);
              return (
                <TouchableOpacity
                  key={cat}
                  style={[s.catChip, checked && s.catChipActive]}
                  onPress={() => toggleCategory(cat)}
                >
                  <Text style={[s.catChipText, checked && s.catChipTextActive]}>
                    {checked ? `☑ ${cat}` : `☐ ${cat}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Registration / licence type</Text>
          <TextInput
            style={s.input}
            value={form.licenseType}
            onChangeText={(v) => setForm((p) => ({ ...p, licenseType: v }))}
            placeholder="e.g. FSSAI licence, business registration"
            placeholderTextColor="#9BA59E"
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Registration / licence number</Text>
          <TextInput
            style={s.input}
            value={form.licenseNumber}
            onChangeText={(v) => setForm((p) => ({ ...p, licenseNumber: v }))}
            placeholder="Where applicable"
            placeholderTextColor="#9BA59E"
          />
        </View>

        {!!saveNotice && (
          <View
            style={[
              s.noticeBox,
              saveIsErr && { backgroundColor: '#FDECEC' },
            ]}
          >
            <Text style={[s.noticeText, saveIsErr && { color: '#C53030' }]}>
              {saveNotice}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={s.primaryBtn}
          disabled={saving}
          onPress={handleSaveProfile}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={s.primaryBtnText}>Save changes</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Section 3: Account Security & Verification */}
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Account settings</Text>
          <Text style={s.headTag}>Security</Text>
        </View>

        <Text style={s.subHeading}>Change password</Text>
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
          <Text style={s.primaryBtnText}>Update password</Text>
        </TouchableOpacity>

        <View style={s.divider} />

        <Text style={s.subHeading}>Verification</Text>
        <View style={s.verifyRow}>
          <Text style={s.verifyLabel}>Email</Text>
          <StatusPill
            status={profile?.emailVerified !== false ? 'Verified' : 'Pending'}
            compact
          />
          <Text style={[s.verifyLabel, { marginLeft: 12 }]}>Mobile</Text>
          <StatusPill
            status={profile?.mobileVerified ? 'Verified' : 'Pending'}
            compact
          />
        </View>
      </View>

      {/* Section 4: Dual Role, Channels & Logout */}
      <View style={s.card}>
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
              Allow me to browse and source products as a Buyer with the same login.
            </Text>
          </View>
        </TouchableOpacity>

        {onSwitchToBuyer && (
          <TouchableOpacity
            style={s.switchBuyerBtn}
            onPress={onSwitchToBuyer}
          >
            <Text style={s.switchBuyerText}>Switch Marketplace Role →</Text>
          </TouchableOpacity>
        )}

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
              style={s.channelCheck}
              onPress={() => toggleChannel(ch.key)}
            >
              <Text style={s.channelIcon}>
                {form.notificationChannels?.[ch.key] ? '☑' : '☐'}
              </Text>
              <Text style={s.channelText}>{ch.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={s.divider} />

        <TouchableOpacity style={s.logoutRow} onPress={onLogout}>
          <Text style={s.logoutText}>Log out of Ulavan Santhai</Text>
        </TouchableOpacity>
      </View>

      <OptionPickerModal
        visible={showSellerTypePicker}
        title="Seller type"
        options={sellerClassifications}
        selectedValue={form.sellerType}
        searchable
        searchPlaceholder="Search categories..."
        loading={categoriesLoading}
        error={categoriesError}
        onRetry={onRetryCategories}
        emptyText="No active seller categories available."
        onSelect={(item) => {
          setForm((p) => ({ ...p, sellerType: item.value }));
          setShowSellerTypePicker(false);
        }}
        onClose={() => setShowSellerTypePicker(false)}
      />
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
    borderWidth: 1,
    borderColor: '#D6D9D4',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#FAF9F5',
  },
  unlockMoreText: { fontSize: 11.5, fontWeight: '700', color: '#1F2922' },
  unlockedPill: {
    backgroundColor: '#ECF9C4',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  unlockedPillText: { fontSize: 11.5, fontWeight: '800', color: '#0B3C26' },
});

