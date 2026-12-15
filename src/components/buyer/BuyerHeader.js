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
  selectedLocation = 'All India',
  availableLocations = [],
  onSelectLocation,
  unreadNotifCount = 0,
  onPressNotifications,
  onPressSearch,
  onLongPressLogo,
}) {
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [locQuery, setLocQuery] = useState('');

  const filteredLocations = useMemo(() => {
    const q = locQuery.trim().toLowerCase();
    const list = ['All India', ...availableLocations.filter((l) => l && l !== 'All India')];
    const unique = Array.from(new Set(list));
    if (!q) return unique;
    return unique.filter((l) => l.toLowerCase().includes(q));
  }, [availableLocations, locQuery]);

  const shortLoc =
    selectedLocation.length > 11
      ? `${selectedLocation.slice(0, 9)}...`
      : selectedLocation;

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

        <TouchableOpacity
          style={styles.locPill}
          onPress={() => setLocModalOpen(true)}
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
      </View>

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
                const isSelected = item === selectedLocation;
                return (
                  <TouchableOpacity
                    style={[styles.locOption, isSelected && styles.locOptionActive]}
                    onPress={() => {
                      onSelectLocation?.(item);
                      setLocModalOpen(false);
                    }}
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
});

