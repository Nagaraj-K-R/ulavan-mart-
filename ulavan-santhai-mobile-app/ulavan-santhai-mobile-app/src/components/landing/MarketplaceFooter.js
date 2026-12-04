import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';

export default function MarketplaceFooter({ onBackToTop }) {
  return (
    <View style={styles.container}>
      {/* Bottom Footer bar */}
      <View style={styles.bottomBar}>
        <Text style={styles.copyrightText}>
          © 2026 Ulavan Santhai. All rights reserved.
        </Text>

        <TouchableOpacity
          style={styles.backToTopBtn}
          onPress={onBackToTop}
          activeOpacity={0.7}
        >
          <Text style={styles.backToTopText}>Back to top ↑</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#103A29',
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  copyrightText: {
    fontSize: 12.5,
    color: '#9DB3A5',
  },
  backToTopBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  backToTopText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#D0F447',
  },
});
