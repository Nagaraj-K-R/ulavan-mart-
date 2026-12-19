import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BUYER_THEME } from './buyerHelpers';

const TABS = [
  { key: 'home', label: 'Home', icon: '⌂' },
  { key: 'discover', label: 'Discover', icon: '⊞' },
  { key: 'saved', label: 'Saved', icon: '🔖' },
  { key: 'enquiries', label: 'Enquiries', icon: '✉' },
  { key: 'account', label: 'Account', icon: '👤' },
];

export default function BuyerBottomNav({
  activeTab = 'home',
  onSelectTab,
  savedCount = 0,
  enquiriesCount = 0,
}) {
  return (
    <View style={styles.bar}>
      {TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        const badgeCount =
          tab.key === 'saved'
            ? savedCount
            : tab.key === 'enquiries'
              ? enquiriesCount
              : 0;
        return (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tabBtn, isActive && styles.tabBtnActive]}
            onPress={() => onSelectTab?.(tab.key)}
            activeOpacity={0.75}
          >
            <View style={styles.iconWrap}>
              <Text style={[styles.icon, isActive && styles.iconActive]}>
                {tab.icon}
              </Text>
              {badgeCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]} numberOfLines={1}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#DCEBD4',
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 22 : 48,
    paddingHorizontal: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 14,
  },
  tabBtnActive: {
    backgroundColor: '#EBF8E1',
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 18,
    color: '#4B5E52',
    marginBottom: 2,
  },
  iconActive: {
    color: BUYER_THEME.primary,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4B5E52',
  },
  labelActive: {
    color: BUYER_THEME.primary,
    fontWeight: '800',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -12,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: BUYER_THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
});

