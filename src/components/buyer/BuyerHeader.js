import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BUYER_THEME } from './buyerHelpers';
import { BrandLogo } from '../landing/LandingNavbar';
import { INDIAN_STATES, INDIAN_STATE_DISTRICTS, getDistrictOptions } from '../../utils/indiaLocations';

const POPULAR_CITIES = [
  'Madurai',
  'Chennai',
  'Coimbatore',
  'Erode',
  'Kochi',
  'Bengaluru',
  'Mysuru',
  'Guntur',
  'Pune',
  'Ahmedabad',
];

const LOGO_SOURCE = require('../../../assets/images/ulavan-mart-handshake-logo.png');

function getUserInitials(name) {
  const clean = String(name || '').trim();
  if (!clean) return 'U';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function PinOutlineIcon({ color = '#174B35' }) {
  return (
    <View style={{ width: 16, height: 18, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 12,
          height: 12,
          borderRadius: 6,
          borderBottomRightRadius: 1,
          transform: [{ rotate: '45deg' }],
          borderWidth: 1.8,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: -2,
        }}
      >
        <View
          style={{
            width: 3.5,
            height: 3.5,
            borderRadius: 2,
            borderWidth: 1.4,
            borderColor: color,
          }}
        />
      </View>
    </View>
  );
}

function BellOutlineIcon({ color = '#174B35' }) {
  return (
    <View style={{ width: 17, height: 18, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 12,
          height: 11,
          borderTopLeftRadius: 6,
          borderTopRightRadius: 6,
          borderWidth: 1.8,
          borderBottomWidth: 0,
          borderColor: color,
        }}
      />
      <View
        style={{
          width: 15,
          height: 2,
          borderRadius: 1,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          width: 4,
          height: 2.5,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          borderWidth: 1.5,
          borderTopWidth: 0,
          borderColor: color,
        }}
      />
    </View>
  );
}

function SearchOutlineIcon({ color = '#174B35' }) {
  return (
    <View style={{ width: 17, height: 17, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 11,
          height: 11,
          borderRadius: 5.5,
          borderWidth: 1.8,
          borderColor: color,
          position: 'absolute',
          top: 1.5,
          left: 1.5,
        }}
      />
      <View
        style={{
          width: 6,
          height: 1.8,
          borderRadius: 1,
          backgroundColor: color,
          position: 'absolute',
          bottom: 2.5,
          right: 1.5,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

function ChevronDownIcon({ color = '#174B35' }) {
  return (
    <View
      style={{
        width: 7,
        height: 7,
        borderRightWidth: 1.8,
        borderBottomWidth: 1.8,
        borderColor: color,
        transform: [{ rotate: '45deg' }],
        marginTop: -3,
      }}
    />
  );
}

export default function BuyerHeader({
  preOnboardOnly = false,
  activeTab = 'home',
  userName = '',
  userCity = '',
  sellersUsedCount = 0,
  slotsLimit = 10,
  selectedLocation = 'All India',
  selectedLocations = [],
  availableLocations = [],
  categories = [],
  products = [],
  onSelectLocation,
  onApplyLocations,
  onSelectSearchCategory,
  onSelectSearchProduct,
  onSubmitSearchQuery,
  unreadNotifCount = 0,
  onPressNotifications,
  onPressSearch,
  onPressAccount,
  onSelectProfileOption,
  onPressGetStarted,
  onPressLogout,
  onLongPressLogo,
}) {
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [headerSearchQuery, setHeaderSearchQuery] = useState('');
  const [locQuery, setLocQuery] = useState('');
  const [expandedState, setExpandedState] = useState('');
  const [draftLocations, setDraftLocations] = useState([]);

  const activeLocations = useMemo(() => {
    if (Array.isArray(selectedLocations) && selectedLocations.length > 0) {
      return selectedLocations;
    }
    if (selectedLocation && selectedLocation !== 'All India' && !String(selectedLocation).includes('+')) {
      return [selectedLocation];
    }
    return [];
  }, [selectedLocations, selectedLocation]);

  const openLocationModal = () => {
    setDraftLocations(activeLocations);
    setLocQuery('');
    setExpandedState('');
    setLocModalOpen(true);
  };

  const handleDetectLocation = () => {
    const detected = String(userCity || '').trim();
    if (detected) {
      setDraftLocations([detected]);
      return;
    }
    Alert.alert(
      'Location',
      'Select your city from Popular Cities or Browse by State below.'
    );
  };

  const isLocSelected = (loc) => {
    if (loc === 'All India') return draftLocations.length === 0;
    const low = String(loc).trim().toLowerCase();
    return draftLocations.some((x) => String(x).trim().toLowerCase() === low);
  };

  const searchSuggestions = useMemo(() => {
    const q = headerSearchQuery.trim().toLowerCase();
    const catNames = [];
    const seenCat = new Set();
    (categories || []).forEach((c) => {
      const name = typeof c === 'string' ? c : c?.name;
      if (name && !seenCat.has(name.toLowerCase())) {
        seenCat.add(name.toLowerCase());
        catNames.push(name);
      }
    });
    const matchedCats = q
      ? catNames.filter((name) => name.toLowerCase().includes(q))
      : catNames;

    const prodList = Array.isArray(products) ? products : [];
    const matchedProds = (
      q
        ? prodList.filter(
            (p) =>
              String(p.name || '').toLowerCase().includes(q) ||
              String(p.sellerName || '').toLowerCase().includes(q) ||
              String(p.category || '').toLowerCase().includes(q)
          )
        : prodList
    ).slice(0, 12);

    return { categories: matchedCats, products: matchedProds };
  }, [categories, products, headerSearchQuery]);

  const locSearchResults = useMemo(() => {
    const q = locQuery.trim().toLowerCase();
    if (!q) return [];
    const results = [];
    const seen = new Set();
    const addCity = (city, subtitle) => {
      const key = city.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      results.push({ type: 'city', label: city, subtitle });
    };
    POPULAR_CITIES.forEach((city) => {
      if (city.toLowerCase().includes(q)) addCity(city, 'Popular city');
    });
    (availableLocations || []).forEach((loc) => {
      if (loc && loc !== 'All India' && loc.toLowerCase().includes(q)) {
        addCity(loc, 'Available location');
      }
    });
    INDIAN_STATES.forEach((state) => {
      const districts = INDIAN_STATE_DISTRICTS[state] || [];
      districts.forEach((dist) => {
        if (dist.toLowerCase().includes(q) || state.toLowerCase().includes(q)) {
          addCity(dist, state);
        }
      });
    });
    return results.slice(0, 40);
  }, [locQuery, availableLocations]);

  const toggleDraftLocation = (loc) => {
    if (loc === 'All India') {
      setDraftLocations([]);
      return;
    }
    const low = String(loc).trim().toLowerCase();
    setDraftLocations((prev) => {
      const idx = prev.findIndex((x) => String(x).trim().toLowerCase() === low);
      if (idx >= 0) return prev.filter((_, i) => i !== idx);
      return [...prev, loc];
    });
  };

  const commitDraftLocations = (nextList) => {
    if (onApplyLocations) {
      onApplyLocations(nextList);
    } else {
      onSelectLocation?.(nextList.length === 0 ? 'All India' : nextList[0]);
    }
    setLocModalOpen(false);
  };

  const filteredLocations = useMemo(() => {
    const q = locQuery.trim().toLowerCase();
    const list = ['All India', ...availableLocations.filter((l) => l && l !== 'All India')];
    const unique = Array.from(new Set(list));
    if (!q) return unique;
    return unique.filter((l) => l.toLowerCase().includes(q));
  }, [availableLocations, locQuery]);

  const displayLabel =
    activeLocations.length === 0
      ? 'All India'
      : activeLocations.length === 1
        ? activeLocations[0]
        : `${activeLocations[0]} +${activeLocations.length - 1}`;

  const shortLoc =
    displayLabel.length > 12 ? `${displayLabel.slice(0, 10)}...` : displayLabel;

  return (
    <>
      <View style={styles.header}>
        <TouchableOpacity
          activeOpacity={0.8}
          onLongPress={onLongPressLogo}
          style={styles.logoWrap}
        >
          <BrandLogo style={styles.logoImg} />
        </TouchableOpacity>

        {preOnboardOnly ? (
          <View style={styles.preActionsRow}>
            <TouchableOpacity
              style={styles.preCircleBtn}
              onPress={openLocationModal}
              activeOpacity={0.8}
              accessibilityLabel="Select Location"
            >
              <Text style={styles.preCircleIcon}>📍</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.preCircleBtn}
              onPress={onPressSearch}
              activeOpacity={0.8}
              accessibilityLabel="Search products"
            >
              <Text style={styles.preCircleIcon}>🔍</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.getStartedBtn}
              onPress={onPressGetStarted}
              activeOpacity={0.85}
            >
              <Text style={styles.getStartedText}>Get Started</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.preLogoutCircleBtn}
              onPress={onPressLogout}
              activeOpacity={0.8}
              accessibilityLabel="Logout"
            >
              <Text style={styles.preLogoutText}>↪</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.actionsRow}>
            {activeTab === 'discover' && (
              <TouchableOpacity
                style={styles.preCircleBtn}
                onPress={openLocationModal}
                activeOpacity={0.8}
                accessibilityLabel={`Select Location (${shortLoc})`}
              >
                <PinOutlineIcon color="#174B35" />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.preCircleBtn}
              onPress={onPressNotifications}
              activeOpacity={0.8}
              accessibilityLabel="Notifications"
            >
              <BellOutlineIcon color="#174B35" />
              {unreadNotifCount > 0 && (
                <View style={styles.badgeDot}>
                  <Text style={styles.badgeText}>
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {activeTab === 'discover' && (
              <TouchableOpacity
                style={styles.preCircleBtn}
                onPress={() => {
                  setHeaderSearchQuery('');
                  setSearchModalOpen(true);
                }}
                activeOpacity={0.8}
                accessibilityLabel="Search products"
              >
                <SearchOutlineIcon color="#174B35" />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.accountPill}
              onPress={() => {
                if (onSelectProfileOption) {
                  setProfileMenuOpen(true);
                } else {
                  onPressAccount?.();
                }
              }}
              activeOpacity={0.8}
              accessibilityLabel="Account"
            >
              <View style={styles.accountAvatar}>
                <Text style={styles.accountAvatarText}>
                  {getUserInitials(userName)}
                </Text>
              </View>
              <ChevronDownIcon color="#174B35" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      <Modal
        visible={profileMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setProfileMenuOpen(false)}
      >
        <TouchableOpacity
          style={styles.profileMenuBackdrop}
          activeOpacity={1}
          onPress={() => setProfileMenuOpen(false)}
        >
          <View
            style={styles.profileMenuCard}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.profileMenuHead}>
              <Text style={styles.profileMenuName} numberOfLines={1}>
                {userName || 'Buyer Account'}
              </Text>
              <Text style={styles.profileMenuSub}>
                {Math.max(0, slotsLimit - sellersUsedCount)} of {slotsLimit} left · {sellersUsedCount} used
              </Text>
            </View>

            <View style={styles.profileMenuDivider} />

            {[
              { key: 'profile', label: 'Profile & settings' },
              { key: 'plan', label: 'Plan & payments' },
              { key: 'terms', label: 'Terms & conditions' },
              { key: 'help', label: 'Help & FAQs' },
            ].map((item) => (
              <TouchableOpacity
                key={item.key}
                style={styles.profileMenuItem}
                activeOpacity={0.75}
                onPress={() => {
                  setProfileMenuOpen(false);
                  onSelectProfileOption?.(item.key);
                }}
              >
                <Text style={styles.profileMenuItemText}>{item.label}</Text>
              </TouchableOpacity>
            ))}

            <View style={styles.profileMenuDivider} />

            <TouchableOpacity
              style={styles.profileMenuItem}
              activeOpacity={0.75}
              onPress={() => {
                setProfileMenuOpen(false);
                onPressLogout?.();
              }}
            >
              <Text style={styles.profileMenuLogoutText}>Log out</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={searchModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSearchModalOpen(false)}
      >
        <TouchableOpacity
          style={styles.searchOverlayBackdrop}
          activeOpacity={1}
          onPress={() => setSearchModalOpen(false)}
        >
          <View
            style={styles.searchOverlayContainer}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.searchPillBar}>
              <SearchOutlineIcon color="#5A6B5E" />
              <TextInput
                style={styles.searchPillInput}
                placeholder="Search products or sellers"
                placeholderTextColor="#8B998E"
                value={headerSearchQuery}
                onChangeText={setHeaderSearchQuery}
                autoFocus
                returnKeyType="search"
                onSubmitEditing={() => {
                  setSearchModalOpen(false);
                  if (onSubmitSearchQuery) {
                    onSubmitSearchQuery(headerSearchQuery);
                  } else {
                    onPressSearch?.();
                  }
                }}
              />
              {headerSearchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => setHeaderSearchQuery('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.searchClearX}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.searchPopoverCard}>
              <ScrollView
                style={styles.searchPopoverScroll}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.searchSectionLabel}>CATEGORIES</Text>
                <View style={styles.searchChipsWrap}>
                  {searchSuggestions.categories.length === 0 ? (
                    <Text style={styles.searchEmptyText}>No matching categories</Text>
                  ) : (
                    searchSuggestions.categories.map((catName) => (
                      <TouchableOpacity
                        key={catName}
                        style={styles.searchChip}
                        activeOpacity={0.75}
                        onPress={() => {
                          setSearchModalOpen(false);
                          onSelectSearchCategory?.(catName);
                        }}
                      >
                        <Text style={styles.searchChipText}>{catName}</Text>
                      </TouchableOpacity>
                    ))
                  )}
                </View>

                <Text style={[styles.searchSectionLabel, { marginTop: 14 }]}>PRODUCTS</Text>
                <View style={styles.searchChipsWrap}>
                  {searchSuggestions.products.length === 0 ? (
                    <Text style={styles.searchEmptyText}>No matching products</Text>
                  ) : (
                    searchSuggestions.products.map((prod) => (
                      <TouchableOpacity
                        key={String(prod.id)}
                        style={styles.searchChip}
                        activeOpacity={0.75}
                        onPress={() => {
                          setSearchModalOpen(false);
                          onSelectSearchProduct?.(prod);
                        }}
                      >
                        <Text style={styles.searchChipText}>{prod.name}</Text>
                      </TouchableOpacity>
                    ))
                  )}
                </View>
              </ScrollView>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={locModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setLocModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Select your location</Text>
              <TouchableOpacity
                onPress={() => setLocModalOpen(false)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.locSearchBox}>
              <SearchOutlineIcon color="#7C8B80" />
              <TextInput
                style={styles.locSearchInput}
                placeholder="Search city, state or area"
                placeholderTextColor="#8D9990"
                value={locQuery}
                onChangeText={setLocQuery}
              />
              {locQuery.length > 0 && (
                <TouchableOpacity onPress={() => setLocQuery('')}>
                  <Text style={styles.searchClearX}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={styles.detectLocCard}
              activeOpacity={0.8}
              onPress={handleDetectLocation}
            >
              <PinOutlineIcon color="#174B35" />
              <View style={{ flex: 1 }}>
                <Text style={styles.detectLocTitle}>Use my current location</Text>
                <Text style={styles.detectLocSub}>Detect automatically</Text>
              </View>
            </TouchableOpacity>

            <ScrollView
              style={styles.locScrollBody}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              {locQuery.trim().length > 0 ? (
                <View style={styles.stateListWrap}>
                  {locSearchResults.length === 0 ? (
                    <Text style={styles.searchEmptyText}>No matching locations found</Text>
                  ) : (
                    locSearchResults.map((item) => {
                      const active = isLocSelected(item.label);
                      return (
                        <TouchableOpacity
                          key={`${item.label}-${item.subtitle}`}
                          style={styles.stateRow}
                          onPress={() => toggleDraftLocation(item.label)}
                        >
                          <View style={[styles.statePinCircle, active && styles.statePinCircleActive]}>
                            <PinOutlineIcon color={active ? '#FFFFFF' : '#174B35'} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.stateRowTitle}>{item.label}</Text>
                            <Text style={styles.stateRowSub}>{item.subtitle}</Text>
                          </View>
                          {active && <Text style={styles.checkMark}>✓</Text>}
                        </TouchableOpacity>
                      );
                    })
                  )}
                </View>
              ) : expandedState ? (
                <View style={styles.stateListWrap}>
                  <TouchableOpacity
                    style={styles.backToStatesBtn}
                    onPress={() => setExpandedState('')}
                  >
                    <Text style={styles.backToStatesText}>← All States</Text>
                    <Text style={styles.backToStatesStateName}>{expandedState}</Text>
                  </TouchableOpacity>

                  {getDistrictOptions(expandedState).map((district) => {
                    const active = isLocSelected(district);
                    return (
                      <TouchableOpacity
                        key={district}
                        style={styles.stateRow}
                        onPress={() => toggleDraftLocation(district)}
                      >
                        <View style={[styles.statePinCircle, active && styles.statePinCircleActive]}>
                          <PinOutlineIcon color={active ? '#FFFFFF' : '#174B35'} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.stateRowTitle}>{district}</Text>
                          <Text style={styles.stateRowSub}>{expandedState}</Text>
                        </View>
                        {active && <Text style={styles.checkMark}>✓</Text>}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <>
                  <Text style={styles.locSectionLabel}>POPULAR CITIES</Text>
                  <View style={styles.popularCitiesWrap}>
                    {POPULAR_CITIES.map((city) => {
                      const active = isLocSelected(city);
                      return (
                        <TouchableOpacity
                          key={city}
                          style={[styles.cityChip, active && styles.cityChipActive]}
                          activeOpacity={0.8}
                          onPress={() => toggleDraftLocation(city)}
                        >
                          <Text style={[styles.cityChipText, active && styles.cityChipTextActive]}>
                            {city}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={[styles.locSectionLabel, { marginTop: 14 }]}>BROWSE BY STATE</Text>
                  <View style={styles.stateListWrap}>
                    <TouchableOpacity
                      style={styles.stateRow}
                      activeOpacity={0.75}
                      onPress={() => setDraftLocations([])}
                    >
                      <View
                        style={[
                          styles.statePinCircle,
                          draftLocations.length === 0 && styles.statePinCircleActive,
                        ]}
                      >
                        <PinOutlineIcon color={draftLocations.length === 0 ? '#FFFFFF' : '#174B35'} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.stateRowTitle}>All of India</Text>
                        <Text style={styles.stateRowSub}>No location filter</Text>
                      </View>
                      {draftLocations.length === 0 && <Text style={styles.checkMark}>✓</Text>}
                    </TouchableOpacity>

                    {INDIAN_STATES.map((stateName) => (
                      <TouchableOpacity
                        key={stateName}
                        style={styles.stateRow}
                        activeOpacity={0.75}
                        onPress={() => setExpandedState(stateName)}
                      >
                        <View style={styles.statePinCircle}>
                          <PinOutlineIcon color="#174B35" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.stateRowTitle}>{stateName}</Text>
                          <Text style={styles.stateRowSub}>Select a city</Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
            </ScrollView>

            <View style={styles.locFooter}>
              <Text style={styles.locCountText} numberOfLines={1}>
                {draftLocations.length === 0
                  ? 'All of India'
                  : draftLocations.join(', ')}
              </Text>
              <View style={styles.locFooterBtns}>
                <TouchableOpacity
                  style={styles.locClearBtn}
                  onPress={() => commitDraftLocations([])}
                  activeOpacity={0.8}
                >
                  <Text style={styles.locClearText}>Clear</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.locApplyBtn}
                  onPress={() => commitDraftLocations(draftLocations)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.locApplyText}>Apply</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E1EEDB',
    gap: 8,
  },
  logoWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoImg: {
    width: 98,
    height: 34,
  },
  locPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3FAEC',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    maxWidth: 136,
    gap: 4,
  },
  locPin: {
    fontSize: 12,
  },
  locText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
    flexShrink: 1,
  },
  locChevron: {
    fontSize: 11,
    color: BUYER_THEME.textMuted,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: BUYER_THEME.lime,
    borderWidth: 1,
    borderColor: BUYER_THEME.limeBorder,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  circleIcon: {
    fontSize: 16,
  },
  badgeDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 49, 30, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: '78%',
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3FAEC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: BUYER_THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: BUYER_THEME.text,
    backgroundColor: '#FAFDFA',
    marginBottom: 10,
  },
  locList: {
    maxHeight: 380,
  },
  locOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  locOptionActive: {
    backgroundColor: '#EBF8E1',
  },
  locOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: BUYER_THEME.text,
  },
  locOptionTextActive: {
    color: BUYER_THEME.primary,
    fontWeight: '800',
  },
  checkMark: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_THEME.accent,
  },
  preActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  preCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: BUYER_THEME.lime,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#D0F447',
    shadowOpacity: 0.45,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  accountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5FAF1',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingLeft: 3,
    paddingRight: 9,
    paddingVertical: 3,
    height: 36,
  },
  accountAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#174B35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountAvatarText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  preCircleIcon: {
    fontSize: 15,
  },
  getStartedBtn: {
    backgroundColor: '#174B35',
    paddingHorizontal: 11,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  getStartedText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  preLogoutCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3FAEC',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  preLogoutText: {
    color: '#14452F',
    fontSize: 14,
    fontWeight: '800',
  },
  locFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 12,
    marginTop: 8,
    borderTopWidth: 1.5,
    borderTopColor: '#E3F0DA',
  },
  locCountText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#355242',
  },
  locFooterBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locClearBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D5E5C7',
    backgroundColor: '#F5FAF1',
  },
  locClearText: {
    color: '#174B35',
    fontSize: 12.5,
    fontWeight: '700',
  },
  locApplyBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#174B35',
  },
  locApplyText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  preTagBar: {
    backgroundColor: '#EBF7DF',
    borderBottomWidth: 1,
    borderBottomColor: '#D6E8CA',
    paddingVertical: 5,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  preTagText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  profileMenuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 49, 30, 0.14)',
  },
  profileMenuCard: {
    position: 'absolute',
    top: 62,
    right: 14,
    width: 248,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCEBD4',
    paddingVertical: 10,
    shadowColor: '#0B311E',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  profileMenuHead: {
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  profileMenuName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#14452F',
    marginBottom: 2,
  },
  profileMenuSub: {
    fontSize: 13,
    fontWeight: '500',
    color: '#5A6B5E',
  },
  profileMenuDivider: {
    height: 1,
    backgroundColor: '#EEF4EA',
    marginVertical: 6,
  },
  profileMenuItem: {
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  profileMenuItemText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#14452F',
  },
  profileMenuLogoutText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#C81E3A',
  },
  searchOverlayBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 49, 30, 0.25)',
    paddingTop: 58,
    paddingHorizontal: 14,
  },
  searchOverlayContainer: {
    width: '100%',
  },
  searchPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#174B35',
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 46,
    gap: 10,
    shadowColor: '#0B311E',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  searchPillInput: {
    flex: 1,
    fontSize: 14.5,
    color: '#14452F',
    paddingVertical: 6,
  },
  searchClearX: {
    fontSize: 14,
    fontWeight: '700',
    color: '#5A6B5E',
    paddingHorizontal: 4,
  },
  searchPopoverCard: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCEBD4',
    padding: 16,
    maxHeight: 420,
    shadowColor: '#0B311E',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  searchPopoverScroll: {
    maxHeight: 380,
  },
  searchSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5A6B5E',
    letterSpacing: 0.7,
    marginBottom: 10,
  },
  searchChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  searchChip: {
    backgroundColor: '#F3FAEC',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  searchChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#174B35',
  },
  searchEmptyText: {
    fontSize: 13,
    color: '#7C8B80',
    paddingVertical: 6,
  },
  locSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F7F2',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    gap: 10,
    marginBottom: 12,
  },
  locSearchInput: {
    flex: 1,
    fontSize: 14.5,
    color: '#14452F',
    paddingVertical: 6,
  },
  detectLocCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF8EA',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    marginBottom: 14,
  },
  detectLocTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#174B35',
  },
  detectLocSub: {
    fontSize: 12.5,
    color: '#5A6B5E',
    marginTop: 1,
  },
  locScrollBody: {
    maxHeight: 360,
  },
  locSectionLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#5A6B5E',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  popularCitiesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cityChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEBD4',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  cityChipActive: {
    backgroundColor: '#174B35',
    borderColor: '#174B35',
  },
  cityChipText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#174B35',
  },
  cityChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  stateListWrap: {
    gap: 4,
    paddingBottom: 10,
  },
  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  statePinCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFF8EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statePinCircleActive: {
    backgroundColor: '#174B35',
  },
  stateRowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#14452F',
  },
  stateRowSub: {
    fontSize: 12.5,
    color: '#5A6B5E',
    marginTop: 1,
  },
  backToStatesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E8F1E3',
  },
  backToStatesText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#3C931B',
  },
  backToStatesStateName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#14452F',
  },
});

