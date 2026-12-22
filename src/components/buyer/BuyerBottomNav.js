import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BUYER_THEME } from './buyerHelpers';

const TABS = [
  { key: 'home', label: 'Home' },
  { key: 'discover', label: 'Discover' },
  { key: 'saved', label: 'Saved' },
  { key: 'enquiries', label: 'Enquiries' },
];

function HomeOutlineIcon({ color }) {
  return (
    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 11,
          height: 11,
          borderTopWidth: 1.8,
          borderLeftWidth: 1.8,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
          marginBottom: -6,
        }}
      />
      <View
        style={{
          width: 14,
          height: 10,
          borderLeftWidth: 1.8,
          borderRightWidth: 1.8,
          borderBottomWidth: 1.8,
          borderColor: color,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <View
          style={{
            width: 5,
            height: 5,
            borderTopWidth: 1.5,
            borderLeftWidth: 1.5,
            borderRightWidth: 1.5,
            borderColor: color,
            borderTopLeftRadius: 1,
            borderTopRightRadius: 1,
          }}
        />
      </View>
    </View>
  );
}

function DiscoverGridIcon({ color }) {
  const cellStyle = {
    width: 6.5,
    height: 6.5,
    borderWidth: 1.6,
    borderColor: color,
    borderRadius: 1.5,
  };
  return (
    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', gap: 2.5 }}>
      <View style={{ flexDirection: 'row', gap: 2.5 }}>
        <View style={cellStyle} />
        <View style={cellStyle} />
      </View>
      <View style={{ flexDirection: 'row', gap: 2.5 }}>
        <View style={cellStyle} />
        <View style={cellStyle} />
      </View>
    </View>
  );
}

function SavedBookmarkIcon({ color }) {
  return (
    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 12,
          height: 15,
          borderWidth: 1.7,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: 2,
          borderTopRightRadius: 2,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <View
          style={{
            width: 10,
            height: 10,
            borderTopWidth: 1.7,
            borderLeftWidth: 1.7,
            borderColor: color,
            transform: [{ rotate: '45deg' }],
            marginBottom: -6,
          }}
        />
      </View>
    </View>
  );
}

function EnquiriesMailIcon({ color }) {
  return (
    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 16,
          height: 12,
          borderWidth: 1.7,
          borderColor: color,
          borderRadius: 2,
          overflow: 'hidden',
          alignItems: 'center',
        }}
      >
        <View
          style={{
            width: 12,
            height: 12,
            borderRightWidth: 1.6,
            borderBottomWidth: 1.6,
            borderColor: color,
            transform: [{ rotate: '45deg' }],
            marginTop: -7,
          }}
        />
      </View>
    </View>
  );
}

function renderTabIcon(key, color) {
  switch (key) {
    case 'home':
      return <HomeOutlineIcon color={color} />;
    case 'discover':
      return <DiscoverGridIcon color={color} />;
    case 'saved':
      return <SavedBookmarkIcon color={color} />;
    case 'enquiries':
      return <EnquiriesMailIcon color={color} />;
    default:
      return null;
  }
}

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
              {renderTabIcon(tab.key, isActive ? '#174B35' : '#4B5E52')}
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
    paddingBottom: 8,
    paddingHorizontal: 10,
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 14,
  },
  tabBtnActive: {
    backgroundColor: '#E9F5E1',
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#4B5E52',
  },
  labelActive: {
    color: '#174B35',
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

