import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

/**
 * Shared Admin Approval Gate Screen for both Seller & Buyer roles
 * Matches web `app/seller/layout.js` approval gate card.
 */
export default function ApprovalGateView({
  role = 'seller',
  status = 'Pending Review',
  message,
  refreshing = false,
  onRefresh,
  onBackToRoles,
  onLogout,
}) {
  const isSeller = role === 'seller';
  const norm = String(status || '').trim().toLowerCase();
  const isNegative = norm === 'rejected' || norm === 'suspended';

  const titleText = isSeller
    ? 'Seller Account Awaiting Admin Approval'
    : 'Buyer Account Awaiting Admin Approval';

  const bodyText =
    message ||
    (norm === 'rejected'
      ? `Your ${isSeller ? 'seller' : 'buyer'} application was rejected by the Admin. Please contact support for details.`
      : norm === 'suspended'
        ? `Your ${isSeller ? 'seller' : 'buyer'} account is currently suspended by the Admin.`
        : `Your ${isSeller ? 'seller' : 'buyer'} profile and verification details are under Admin review. Access unlocks automatically once the Admin approves your account.`);

  return (
    <View style={g.screen}>
      <View style={[g.card, isNegative && g.cardError]}>
        <View style={[g.iconCircle, isNegative && g.iconCircleError]}>
          <Text style={[g.iconText, isNegative && g.iconTextError]}>!</Text>
        </View>

        <View style={[g.statusBadge, isNegative && g.statusBadgeError]}>
          <Text style={[g.statusBadgeText, isNegative && g.statusBadgeTextError]}>
            Status: {status || 'Pending Review'}
          </Text>
        </View>

        <Text style={g.title}>{titleText}</Text>
        <Text style={g.body}>{bodyText}</Text>

        {onRefresh ? (
          <TouchableOpacity
            style={g.primaryBtn}
            onPress={onRefresh}
            disabled={refreshing}
            activeOpacity={0.85}
          >
            {refreshing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={g.primaryBtnText}>↻ Refresh Approval Status</Text>
            )}
          </TouchableOpacity>
        ) : null}

        <View style={g.actionsRow}>
          {onBackToRoles ? (
            <TouchableOpacity
              style={g.secondaryBtn}
              onPress={onBackToRoles}
              activeOpacity={0.85}
            >
              <Text style={g.secondaryBtnText}>← Back to Role Selection</Text>
            </TouchableOpacity>
          ) : null}

          {onLogout ? (
            <TouchableOpacity
              style={g.ghostBtn}
              onPress={onLogout}
              activeOpacity={0.8}
            >
              <Text style={g.ghostBtnText}>Sign Out</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const g = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F5F5EB',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#FCD34D',
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  cardError: {
    borderColor: '#FCA5A5',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  iconCircleError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  iconText: {
    fontSize: 26,
    fontWeight: '900',
    color: '#B45309',
  },
  iconTextError: {
    color: '#B91C1C',
  },
  statusBadge: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
    marginBottom: 14,
  },
  statusBadgeError: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FECACA',
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  statusBadgeTextError: {
    color: '#991B1B',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#174B35',
    textAlign: 'center',
    marginBottom: 8,
  },
  body: {
    fontSize: 13.5,
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: '#174B35',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    width: '100%',
    justifyContent: 'center',
  },
  secondaryBtn: {
    backgroundColor: '#E8F0E3',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#C5D9C0',
  },
  secondaryBtnText: {
    color: '#174B35',
    fontSize: 12.5,
    fontWeight: '800',
  },
  ghostBtn: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  ghostBtnText: {
    color: '#374151',
    fontSize: 12.5,
    fontWeight: '700',
  },
});

