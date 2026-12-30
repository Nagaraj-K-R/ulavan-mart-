import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  resolveComplianceFieldRule,
  sanitizeComplianceValue,
} from '../../services/categorySyncService';

const GREEN = '#174B35';
const DARK_GREEN = '#0B3C26';

function CategoryCheckbox({ checked }) {
  return (
    <View style={[st.checkbox, checked && st.checkboxChecked]}>
      {checked ? <Text style={st.checkmark}>✓</Text> : null}
    </View>
  );
}

/**
 * Seller Step 1 Profile Form synchronized strictly with backend Admin Categories & Subcategories.
 */
export default function SellerOnboardingStep1({
  businessName,
  onBusinessNameChange,
  categories = [],
  selectedTypes = [],
  onToggleType,
  subcategoriesOptions = [],
  selectedSubcategories = [],
  onToggleSubcategory,
  complianceQuestions = [],
  answers = {},
  onAnswerChange,
  farmAddress,
  aadhaarNumber = '',
  state = '',
  district,
  village,
  pinCode,
  onLocationChange,
  onOpenStatePicker,
  onOpenDistrictPicker,
  onOpenPricingModal,
  isSyncingCategories = false,
  categorySyncSource = 'backend',
  categoryError = '',
  onRefreshCategories,
  existingPurchasedRoles = [],
  isUnlockMode = false,
  planPricePerCategory = 365,
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const activeCategoryItems = useMemo(() => {
    const base = (Array.isArray(categories) ? categories : []).filter(
      (c) => c && String(c.status || 'Active').toLowerCase() === 'active'
    );
    const hasOther = base.some(
      (c) =>
        String(c.name || c.code || '').trim().toLowerCase() === 'other' ||
        String(c.id || '').trim().toUpperCase() === 'OTHER'
    );
    if (!hasOther) {
      return [
        ...base,
        {
          id: 'OTHER',
          name: 'Other',
          code: 'Other',
          description: 'Request a custom seller classification (Admin review before payment)',
          subcategories: [],
          status: 'Active',
        },
      ];
    }
    return base;
  }, [categories]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeCategoryItems;
    return activeCategoryItems.filter((item) => {
      if (String(item.id || '').toUpperCase() === 'OTHER' || String(item.name || '').trim().toLowerCase() === 'other') {
        return true; // Always keep "Other" visible so Seller can request a custom category
      }
      const code = String(item.code || '').toLowerCase();
      const name = String(item.name || '').toLowerCase();
      const subs = Array.isArray(item.subcategories)
        ? item.subcategories.join(' ').toLowerCase()
        : '';
      return code.includes(q) || name.includes(q) || subs.includes(q);
    });
  }, [activeCategoryItems, searchQuery]);

  const totalAmount = selectedTypes.length * (Number(planPricePerCategory) > 0 ? Number(planPricePerCategory) : 365);

  return (
    <View style={st.container}>
      {/* Business / Farm / Enterprise Name */}
      <View style={st.fieldBlock}>
        <Text style={st.label}>
          Business / Farm / Enterprise Name <Text style={st.required}>*</Text>
        </Text>
        <TextInput
          style={st.input}
          value={businessName}
          onChangeText={onBusinessNameChange}
          placeholder="e.g. Kongu Organic Farms / Salem Agro Ltd"
          placeholderTextColor="#9CA3AF"
          autoCapitalize="words"
        />
      </View>

      {/* Seller Classification / Categories Multi-Select Dropdown */}
      <View style={st.fieldBlock}>
        <View style={st.classificationHeader}>
          <Text style={[st.label, { marginBottom: 0, flex: 1 }]}>
            Seller Classification / Categories <Text style={st.required}>*</Text>
          </Text>
          <View style={st.countBadge}>
            <Text style={st.countBadgeText}>{selectedTypes.length} selected</Text>
          </View>
        </View>

        <TouchableOpacity
          style={st.infoTrigger}
          onPress={onOpenPricingModal}
          activeOpacity={0.75}
        >
          <View style={st.infoCircle}>
            <Text style={st.infoCircleText}>i</Text>
          </View>
          <Text style={st.infoText}>You can select multiple categories</Text>
        </TouchableOpacity>

        {/* Backend Error / Offline Retry Banner */}
        {!!categoryError && (
          <View style={st.errorBanner}>
            <Text style={st.errorBannerText} numberOfLines={2}>
              {categoryError}
            </Text>
            <TouchableOpacity
              onPress={onRefreshCategories}
              style={st.retryBtn}
              disabled={isSyncingCategories}
              activeOpacity={0.8}
            >
              <Text style={st.retryBtnText}>
                {isSyncingCategories ? 'Loading...' : '↻ Retry'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          style={[st.dropdownTrigger, dropdownOpen && st.dropdownTriggerOpen]}
          onPress={() => {
            const nextOpen = !dropdownOpen;
            setDropdownOpen(nextOpen);
            if (nextOpen) {
              onRefreshCategories?.();
            }
          }}
          activeOpacity={0.85}
        >
          <Text
            style={[
              st.dropdownTriggerText,
              selectedTypes.length > 0 && st.dropdownTriggerTextSelected,
            ]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {selectedTypes.length > 0
              ? `${selectedTypes.length} ${selectedTypes.length === 1 ? 'category' : 'categories'} selected`
              : 'Select categories you want to sell in...'}
          </Text>
          {isSyncingCategories && activeCategoryItems.length === 0 ? (
            <ActivityIndicator size="small" color={GREEN} style={{ marginRight: 6 }} />
          ) : null}
          <View style={[st.chevronBox, dropdownOpen && st.chevronBoxOpen]}>
            <View style={st.chevronInner} />
          </View>
        </TouchableOpacity>

        {/* Selected Pills Summary when Dropdown Closed */}
        {selectedTypes.length > 0 && !dropdownOpen && (
          <View style={st.selectedChipsWrap}>
            {selectedTypes.map((cat) => {
              const lockedActive = isUnlockMode && existingPurchasedRoles.includes(cat);
              return (
                <View key={cat} style={st.selectedChip}>
                  <Text style={st.selectedChipText}>{cat}</Text>
                  {!lockedActive && (
                    <TouchableOpacity
                      onPress={() => onToggleType(cat)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      accessibilityLabel={`Remove ${cat}`}
                    >
                      <Text style={st.selectedChipRemove}>×</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Expandable Searchable Dropdown Panel */}
        {dropdownOpen && (
          <View style={st.dropdownPanel}>
            <View style={st.searchRow}>
              <TextInput
                style={st.searchInput}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search categories..."
                placeholderTextColor="#9CA3AF"
                autoCorrect={false}
              />
              {isSyncingCategories ? (
                <ActivityIndicator size="small" color={GREEN} style={{ marginLeft: 8 }} />
              ) : null}
            </View>

            <ScrollView
              style={st.optionsScroll}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
            >
              {isSyncingCategories && filteredCategories.length === 0 ? (
                <View style={st.loadingBox}>
                  <ActivityIndicator size="small" color={GREEN} />
                  <Text style={st.loadingText}>Fetching categories from server...</Text>
                </View>
              ) : filteredCategories.length > 0 ? (
                filteredCategories.map((cat, idx) => {
                  const displayTitle = cat.name || cat.code;
                  const typeKey = displayTitle;
                  const alreadyPurchased =
                    isUnlockMode && existingPurchasedRoles.includes(typeKey);
                  const selected = selectedTypes.includes(typeKey);
                  const subList = Array.isArray(cat.subcategories) ? cat.subcategories : [];
                  const subtitleText =
                    subList.length > 0
                      ? subList.join(', ')
                      : cat.description
                        ? cat.description
                        : '';

                  return (
                    <TouchableOpacity
                      key={cat.id || typeKey || `cat_${idx}`}
                      style={[
                        st.optionRow,
                        idx < filteredCategories.length - 1 && st.optionRowDivider,
                        selected && st.optionRowSelected,
                        alreadyPurchased && { opacity: 0.65 },
                      ]}
                      onPress={() => {
                        if (!alreadyPurchased) {
                          onToggleType(typeKey);
                        }
                      }}
                      activeOpacity={alreadyPurchased ? 1 : 0.75}
                    >
                      <CategoryCheckbox checked={selected} />
                      <View style={st.optionLabelWrap}>
                        <Text style={[st.optionLabel, selected && st.optionLabelSelected]}>
                          {displayTitle}
                        </Text>
                        {subtitleText ? (
                          <Text style={st.optionSublabel} numberOfLines={1}>
                            {subtitleText}
                          </Text>
                        ) : null}
                      </View>
                      {alreadyPurchased ? (
                        <View style={st.activeTag}>
                          <Text style={st.activeTagText}>ACTIVE</Text>
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })
              ) : (
                <View style={st.emptyOptions}>
                  <Text style={st.emptyOptionsText}>
                    {categoryError
                      ? 'Could not load categories. Tap Retry.'
                      : 'No matching categories found.'}
                  </Text>
                  {categoryError ? (
                    <TouchableOpacity
                      onPress={onRefreshCategories}
                      style={[st.retryBtn, { marginTop: 8 }]}
                      activeOpacity={0.8}
                    >
                      <Text style={st.retryBtnText}>↻ Retry</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              )}
            </ScrollView>

            <View style={st.dropdownFooter}>
              <TouchableOpacity
                onPress={onRefreshCategories}
                style={st.syncRefreshBtn}
                disabled={isSyncingCategories}
                activeOpacity={0.7}
              >
                <Text style={st.syncRefreshText}>
                  {isSyncingCategories
                    ? 'Syncing...'
                    : categorySyncSource === 'cache'
                      ? 'Cached · Tap Refresh'
                      : '↻ Refresh List'}
                </Text>
              </TouchableOpacity>

              <View style={st.dropdownFooterRight}>
                <Text style={st.dropdownFeeHint}>
                  ₹{totalAmount.toLocaleString('en-IN')}/yr
                </Text>
                <TouchableOpacity
                  style={st.doneBtn}
                  onPress={() => setDropdownOpen(false)}
                  activeOpacity={0.85}
                >
                  <Text style={st.doneBtnText}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Synced Dynamic Subcategories for Selected Categories */}
      {subcategoriesOptions.length > 0 && (
        <View style={st.subcatCard}>
          <View style={st.classificationHeader}>
            <Text style={st.subcatTitle}>Specialties / Subcategories</Text>
            <Text style={st.subcatCount}>
              {selectedSubcategories.length} selected
            </Text>
          </View>
          <Text style={st.subcatHelper}>
            Synced from selected categories (optional). Tap to highlight your produce specialties:
          </Text>
          <View style={st.selectedChipsWrap}>
            {subcategoriesOptions.map((sub) => {
              const active = selectedSubcategories.includes(sub.value);
              return (
                <TouchableOpacity
                  key={sub.value}
                  style={[st.subcatChip, active && st.subcatChipActive]}
                  onPress={() => onToggleSubcategory?.(sub.value)}
                  activeOpacity={0.8}
                >
                  <Text style={[st.subcatChipText, active && st.subcatChipTextActive]}>
                    {active ? `✓ ${sub.label}` : sub.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* Custom Seller Classification Request ("Other") matching Web */}
      {selectedTypes.some((t) => String(t || '').trim().toLowerCase() === 'other') && (
        <View style={st.complianceCard}>
          <View style={st.classificationHeader}>
            <Text style={st.complianceTitle}>Custom Seller Classification Request</Text>
            <View style={st.reqPill}>
              <Text style={st.reqPillText}>Admin Review</Text>
            </View>
          </View>
          <View style={st.fieldBlock}>
            <Text style={st.label}>
              Proposed Classification Name <Text style={st.required}>*</Text>
            </Text>
            <TextInput
              style={st.input}
              value={answers.otherCategoryName || ''}
              onChangeText={(txt) => onAnswerChange('otherCategoryName', txt)}
              placeholder="e.g. Apiculture / Cold-Pressed Oil Producer"
              placeholderTextColor="#9CA3AF"
            />
          </View>
          <View style={st.fieldBlock}>
            <Text style={st.label}>
              Products / Activity Description <Text style={st.required}>*</Text>
            </Text>
            <TextInput
              style={st.input}
              value={answers.otherCategoryDescription || ''}
              onChangeText={(txt) => {
                onAnswerChange('otherCategoryDescription', txt);
                onAnswerChange('otherActivity', txt);
              }}
              placeholder="e.g. Raw honey, beeswax from own apiaries"
              placeholderTextColor="#9CA3AF"
            />
          </View>
          <Text style={{ fontSize: 12, color: '#4B5E52', lineHeight: 17 }}>
            After Admin reviews and approves your category, any required fields &amp; documents configured by Admin will appear here before payment.
          </Text>
        </View>
      )}

      {/* Dynamic Backend Compliance Questions */}
      {complianceQuestions.length > 0 && (
        <View style={st.complianceCard}>
          <View style={st.classificationHeader}>
            <Text style={st.complianceTitle}>Compliance &amp; License Details</Text>
            <View style={st.reqPill}>
              <Text style={st.reqPillText}>Category Requirements</Text>
            </View>
          </View>
          {complianceQuestions.map((q) => {
            const val = answers[q.answerKey] || (q.type === 'Yes / No' ? 'No' : '');
            const followUpKey = `${q.answerKey}_followUp`;

            if (q.type === 'Yes / No') {
              return (
                <View key={q.answerKey} style={st.fieldBlock}>
                  <Text style={st.label}>
                    {q.question}
                    {q.required ? <Text style={st.required}> *</Text> : null}
                  </Text>
                  <View style={st.radioRow}>
                    {['Yes', 'No'].map((opt) => {
                      const active = val === opt;
                      return (
                        <TouchableOpacity
                          key={opt}
                          style={[st.radioPill, active && st.radioPillActive]}
                          onPress={() => onAnswerChange(q.answerKey, opt)}
                          activeOpacity={0.8}
                        >
                          <View style={[st.radioDot, active && st.radioDotActive]} />
                          <Text style={[st.radioText, active && st.radioTextActive]}>{opt}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  {val === 'Yes' && (q.followUpLabel || q.followUpKey) ? (() => {
                    const followUpTitle = q.followUpLabel || 'License / Registration Number';
                    const followRule = resolveComplianceFieldRule(q, true);
                    const followVal = String(answers[followUpKey] || '');
                    const followValid =
                      Boolean(followRule.exactLength) && followVal.length === followRule.exactLength;
                    return (
                      <View style={{ marginTop: 8 }}>
                        <Text style={st.subLabel}>
                          {followUpTitle} <Text style={st.required}>*</Text>
                        </Text>
                        <TextInput
                          style={st.input}
                          value={followVal}
                          onChangeText={(txt) =>
                            onAnswerChange(followUpKey, sanitizeComplianceValue(txt, followRule))
                          }
                          placeholder={`Enter ${followUpTitle}`}
                          placeholderTextColor="#9CA3AF"
                          keyboardType={followRule.keyboardType}
                          autoCapitalize={followRule.mode === 'alnum_upper' ? 'characters' : 'none'}
                          maxLength={followRule.exactLength || undefined}
                        />
                        {followRule.exactLength ? (
                          <Text style={[st.ruleHint, followValid && st.ruleHintValid]}>
                            {followValid
                              ? `✓ Valid ${followRule.exactLength} ${followRule.unitLabel}`
                              : `Exact ${followRule.exactLength} ${followRule.unitLabel} required (${followVal.length}/${followRule.exactLength})`}
                          </Text>
                        ) : null}
                      </View>
                    );
                  })() : null}
                </View>
              );
            }

            if (q.type === 'Select' && Array.isArray(q.options) && q.options.length > 0) {
              return (
                <View key={q.answerKey} style={st.fieldBlock}>
                  <Text style={st.label}>
                    {q.question}
                    {q.required ? <Text style={st.required}> *</Text> : null}
                  </Text>
                  <View style={st.selectedChipsWrap}>
                    {q.options.map((opt) => {
                      const active = val === opt;
                      return (
                        <TouchableOpacity
                          key={opt}
                          style={[st.subcatChip, active && st.subcatChipActive]}
                          onPress={() => onAnswerChange(q.answerKey, opt)}
                          activeOpacity={0.8}
                        >
                          <Text style={[st.subcatChipText, active && st.subcatChipTextActive]}>
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            }

            const fieldRule = resolveComplianceFieldRule(q, false);
            const fieldValid =
              Boolean(fieldRule.exactLength) && String(val || '').length === fieldRule.exactLength;
            return (
              <View key={q.answerKey} style={st.fieldBlock}>
                <Text style={st.label}>
                  {q.question}
                  {q.required ? <Text style={st.required}> *</Text> : null}
                </Text>
                <TextInput
                  style={st.input}
                  value={val}
                  onChangeText={(txt) =>
                    onAnswerChange(q.answerKey, sanitizeComplianceValue(txt, fieldRule))
                  }
                  placeholder={`Enter ${q.question}`}
                  placeholderTextColor="#9CA3AF"
                  keyboardType={fieldRule.keyboardType}
                  autoCapitalize={fieldRule.mode === 'alnum_upper' ? 'characters' : 'none'}
                  maxLength={fieldRule.exactLength || undefined}
                />
                {fieldRule.exactLength ? (
                  <Text style={[st.ruleHint, fieldValid && st.ruleHintValid]}>
                    {fieldValid
                      ? `✓ Valid ${fieldRule.exactLength} ${fieldRule.unitLabel}`
                      : `Exact ${fieldRule.exactLength} ${fieldRule.unitLabel} required (${String(val || '').length}/${fieldRule.exactLength})`}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      {/* Divider & Identity + Location Section matching Web app/onboarding/page.js */}
      <View style={st.locationDivider} />

      <View style={st.locationSection}>
        <Text style={st.locationHeading}>Identity &amp; Location</Text>

        <View style={st.fieldBlock}>
          <Text style={st.label}>
            Aadhaar Number (12 Digits) <Text style={st.required}>*</Text>
          </Text>
          <TextInput
            style={st.input}
            value={aadhaarNumber}
            onChangeText={(txt) =>
              onLocationChange('aadhaarNumber', String(txt || '').replace(/\D/g, '').slice(0, 12))
            }
            placeholder="Enter 12-digit Aadhaar number"
            placeholderTextColor="#9CA3AF"
            keyboardType="number-pad"
            maxLength={12}
          />
        </View>

        <View style={st.fieldBlock}>
          <Text style={st.label}>
            Street Address <Text style={st.required}>*</Text>
          </Text>
          <TextInput
            style={st.input}
            value={farmAddress}
            onChangeText={(txt) => onLocationChange('farmAddress', txt)}
            placeholder="e.g. Survey No. 42/B, Thottam Road, Post Box 12"
            placeholderTextColor="#9CA3AF"
          />
        </View>

        <View style={st.fieldBlock}>
          <Text style={st.label}>
            State <Text style={st.required}>*</Text>
          </Text>
          <TouchableOpacity
            style={st.selectInput}
            onPress={onOpenStatePicker}
            activeOpacity={0.8}
          >
            <Text style={state ? st.selectValue : st.selectPlaceholder}>
              {state || 'Select State...'}
            </Text>
            <View style={st.chevronBox}>
              <View style={st.chevronInner} />
            </View>
          </TouchableOpacity>
        </View>

        <View style={st.fieldBlock}>
          <Text style={st.label}>
            District <Text style={st.required}>*</Text>
          </Text>
          <TouchableOpacity
            style={[st.selectInput, !state && { backgroundColor: '#F3F4F6' }]}
            onPress={onOpenDistrictPicker}
            activeOpacity={0.8}
          >
            <Text style={district ? st.selectValue : st.selectPlaceholder}>
              {district || (state ? 'Select District...' : 'Select State first')}
            </Text>
            <View style={st.chevronBox}>
              <View style={st.chevronInner} />
            </View>
          </TouchableOpacity>
        </View>

        <View style={st.fieldBlock}>
          <Text style={st.label}>PIN Code</Text>
          <TextInput
            style={st.input}
            value={pinCode}
            onChangeText={(txt) =>
              onLocationChange('pinCode', txt.replace(/[^0-9]/g, '').slice(0, 6))
            }
            placeholder="e.g. 642001"
            placeholderTextColor="#9CA3AF"
            keyboardType="numeric"
            maxLength={6}
          />
        </View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  container: {
    gap: 16,
  },
  fieldBlock: {
    gap: 6,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 2,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 4,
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
  required: {
    color: '#EF4444',
    fontWeight: '800',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#111827',
    fontWeight: '500',
    minHeight: 46,
  },
  classificationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  countBadge: {
    backgroundColor: '#F3F4F6',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  countBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#4B5563',
  },
  infoTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
    alignSelf: 'flex-start',
  },
  infoCircle: {
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#9CA3AF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCircleText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#6B7280',
    lineHeight: 12,
  },
  infoText: {
    fontSize: 12.5,
    color: '#6B7280',
    fontWeight: '500',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },
  retryBtn: {
    backgroundColor: DARK_GREEN,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1F2937',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  dropdownTriggerOpen: {
    borderColor: DARK_GREEN,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '500',
    color: '#9CA3AF',
  },
  dropdownTriggerTextSelected: {
    color: '#111827',
    fontWeight: '700',
  },
  chevronBox: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronBoxOpen: {
    transform: [{ rotate: '180deg' }],
  },
  chevronInner: {
    width: 8,
    height: 8,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#374151',
    transform: [{ rotate: '45deg' }, { translateY: -2 }],
  },
  selectedChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  selectedChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: GREEN,
  },
  selectedChipRemove: {
    fontSize: 15,
    fontWeight: '800',
    color: GREEN,
    lineHeight: 16,
  },
  dropdownPanel: {
    marginTop: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 12,
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#111827',
  },
  optionsScroll: {
    maxHeight: 220,
  },
  loadingBox: {
    paddingVertical: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12.5,
    color: '#6B7280',
    fontWeight: '600',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  optionRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  optionRowSelected: {
    backgroundColor: '#F0FDF4',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: DARK_GREEN,
    borderColor: DARK_GREEN,
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  optionLabelWrap: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1F2937',
  },
  optionLabelSelected: {
    color: DARK_GREEN,
    fontWeight: '700',
  },
  optionSublabel: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 1,
  },
  activeTag: {
    backgroundColor: '#D1FAE5',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  activeTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: DARK_GREEN,
  },
  emptyOptions: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  emptyOptionsText: {
    fontSize: 12.5,
    color: '#9CA3AF',
  },
  dropdownFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  syncRefreshBtn: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  syncRefreshText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: DARK_GREEN,
  },
  dropdownFooterRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dropdownFeeHint: {
    fontSize: 12,
    fontWeight: '800',
    color: DARK_GREEN,
  },
  doneBtn: {
    backgroundColor: DARK_GREEN,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  subcatCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE8D8',
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  subcatTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: DARK_GREEN,
  },
  subcatCount: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#6B7280',
  },
  subcatHelper: {
    fontSize: 11.5,
    color: '#6B7280',
  },
  subcatChip: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  subcatChipActive: {
    backgroundColor: '#ECFDF5',
    borderColor: DARK_GREEN,
  },
  subcatChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  subcatChipTextActive: {
    color: DARK_GREEN,
    fontWeight: '800',
  },
  complianceCard: {
    backgroundColor: '#F9FCF7',
    borderWidth: 1,
    borderColor: '#DCE8D8',
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  complianceTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: GREEN,
  },
  radioRow: {
    flexDirection: 'row',
    gap: 10,
  },
  radioPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingVertical: 10,
  },
  radioPillActive: {
    borderColor: DARK_GREEN,
    backgroundColor: '#ECFDF5',
  },
  radioDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#9CA3AF',
  },
  radioDotActive: {
    borderColor: DARK_GREEN,
    backgroundColor: DARK_GREEN,
  },
  radioText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
  radioTextActive: {
    color: DARK_GREEN,
    fontWeight: '800',
  },
  locationDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 4,
  },
  locationSection: {
    gap: 14,
  },
  locationHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: GREEN,
  },
  selectInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 46,
  },
  selectValue: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '600',
  },
  selectPlaceholder: {
    fontSize: 14,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  locationGridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  reqPill: {
    backgroundColor: '#E8F0E3',
    borderWidth: 1,
    borderColor: '#729B59',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  reqPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#174B35',
  },
});
