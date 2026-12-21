import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BUYER_THEME } from './buyerHelpers';

const LOGO_SOURCE = require('../../../assets/images/ulavan-mart-handshake-logo.png');

export default function BuyerHeader({
  preOnboardOnly = false,
  selectedLocation = 'All India',
  selectedLocations = [],
  availableLocations = [],
  onSelectLocation,
  onApplyLocations,
  unreadNotifCount = 0,
  onPressNotifications,
  onPressSearch,
  onPressGetStarted,
  onPressLogout,
  onLongPressLogo,
}) {
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [locQuery, setLocQuery] = useState('');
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
    setLocModalOpen(true);
  };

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
          <Image source={LOGO_SOURCE} style={styles.logoImg} resizeMode="contain" />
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
          <>
            <TouchableOpacity
              style={styles.locPill}
              onPress={openLocationModal}
              activeOpacity={0.8}
            >
              <Text style={styles.locPin}>📍</Text>
              <Text style={styles.locText} numberOfLines={1}>
                {shortLoc}
              </Text>
              <Text style={styles.locChevron}>▾</Text>
            </TouchableOpacity>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.circleBtn}
                onPress={onPressNotifications}
                activeOpacity={0.8}
                accessibilityLabel="Notifications"
              >
                <Text style={styles.circleIcon}>🔔</Text>
                {unreadNotifCount > 0 && (
                  <View style={styles.badgeDot}>
                    <Text style={styles.badgeText}>
                      {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.circleBtn}
                onPress={onPressSearch}
                activeOpacity={0.8}
                accessibilityLabel="Search products"
              >
                <Text style={styles.circleIcon}>🔍</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
      {preOnboardOnly && (
        <View style={styles.preTagBar}>
          <Text style={styles.preTagText}>India&apos;s Trusted Agricultural Marketplace</Text>
        </View>
      )}

      <Modal
        visible={locModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setLocModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Select Delivery / Sourcing Location</Text>
              <TouchableOpacity
                onPress={() => setLocModalOpen(false)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.searchInput}
              placeholder="Search district or city..."
              placeholderTextColor={BUYER_THEME.textMuted}
              value={locQuery}
              onChangeText={setLocQuery}
            />

            <FlatList
              data={filteredLocations}
              keyExtractor={(item) => item}
              style={styles.locList}
              renderItem={({ item }) => {
                const isSelected =
                  item === 'All India'
                    ? draftLocations.length === 0
                    : draftLocations.some(
                        (x) => String(x).trim().toLowerCase() === String(item).trim().toLowerCase()
                      );
                return (
                  <TouchableOpacity
                    style={[styles.locOption, isSelected && styles.locOptionActive]}
                    onPress={() => toggleDraftLocation(item)}
                  >
                    <Text
                      style={[
                        styles.locOptionText,
                        isSelected && styles.locOptionTextActive,
                      ]}
                    >
                      {item === 'All India' ? '🇮🇳 All India' : `📍 ${item}`}
                    </Text>
                    {isSelected && <Text style={styles.checkMark}>✓</Text>}
                  </TouchableOpacity>
                );
              }}
            />

            {/* Multi-location Summary + Clear & Apply Footer (.pibi-loc-foot) */}
            <View style={styles.locFooter}>
              <Text style={styles.locCountText} numberOfLines={1}>
                {draftLocations.length === 0
                  ? 'All India (no filter)'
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
});

