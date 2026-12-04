import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusPill } from '../SellerUiKit';

const TABS = [
  { label: 'All', key: 'All' },
  { label: 'Unread', key: 'Unread' },
  { label: 'Subscription and payments', key: 'Subscription and payments' },
  { label: 'Buyer enquiries', key: 'Buyer enquiries' },
  { label: 'Listings', key: 'Listings' },
  { label: 'Account', key: 'Account' },
];

export default function SellerNotificationsView({
  notifications = [],
  onMarkAllRead,
  onToggleRead,
}) {
  const [activeTab, setActiveTab] = useState('All');

  const unreadCount = notifications.filter((n) => n.unread).length;

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (activeTab === 'All') return true;
      if (activeTab === 'Unread') return n.unread;
      if (activeTab === 'Subscription and payments') {
        return n.category === 'Payments' || n.category === 'Subscription';
      }
      if (activeTab === 'Buyer enquiries') return n.category === 'Enquiries';
      if (activeTab === 'Listings') return n.category === 'Listings';
      if (activeTab === 'Account') return n.category === 'Account';
      return true;
    });
  }, [notifications, activeTab]);

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.pageTitle}>Notifications</Text>
        <Text style={s.pageSubtitle}>
          In-app notifications about your account, listings, enquiries and payments
        </Text>
        <TouchableOpacity
          style={s.markAllBtn}
          onPress={onMarkAllRead}
          activeOpacity={0.8}
        >
          <Text style={s.markAllText}>Mark all as read</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Pills */}
      <View style={s.tabsWrap}>
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          const label =
            tab.key === 'Unread' ? `Unread (${unreadCount})` : tab.label;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[s.pillBtn, active && s.pillBtnActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[s.pillText, active && s.pillTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Notifications List */}
      {filtered.length === 0 ? (
        <View style={s.emptyCard}>
          <Text style={s.emptyText}>No notifications in this category.</Text>
        </View>
      ) : (
        <View style={s.listCard}>
          {filtered.map((notif, idx) => (
            <TouchableOpacity
              key={notif.id}
              style={[
                s.notifRow,
                idx < filtered.length - 1 && s.notifBorder,
                notif.unread && s.notifUnreadBg,
              ]}
              onPress={() => onToggleRead?.(notif.id)}
            >
              <View style={s.notifLeft}>
                <View
                  style={[
                    s.unreadDot,
                    notif.unread ? s.unreadDotActive : s.unreadDotIdle,
                  ]}
                />
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <View style={s.notifTitleRow}>
                    <Text style={s.notifTitle}>{notif.title}</Text>
                    <StatusPill status={notif.category} compact />
                  </View>
                  <Text style={s.notifMsg}>{notif.message}</Text>
                  <Text style={s.notifTime}>{notif.time}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Events Covered Card */}
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Events covered</Text>
          <View style={s.tagPill}>
            <Text style={s.tagText}>Activity triggers</Text>
          </View>
        </View>

        <View style={s.eventBlock}>
          <Text style={s.eventTitle}>Account</Text>
          <Text style={s.eventDesc}>
            Registration · Verification · Password reset · Account activation · Account suspension
          </Text>
        </View>

        <View style={[s.eventBlock, s.eventDivider]}>
          <Text style={s.eventTitle}>Subscription and payments</Text>
          <Text style={s.eventDesc}>
            Purchase · Payment confirmation · Activation · Expiry reminder · Expiry · Renewal · Failed payment
          </Text>
        </View>

        <View style={[s.eventBlock, s.eventDivider]}>
          <Text style={s.eventTitle}>Buyer enquiries</Text>
          <Text style={s.eventDesc}>
            New Buyer enquiry · Contact request · Business interaction · Communication updates
          </Text>
        </View>

        <View style={[s.eventBlock, s.eventDivider]}>
          <Text style={s.eventTitle}>Listings</Text>
          <Text style={s.eventDesc}>
            Approved or rejected by the Admin · Status changes
          </Text>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { gap: 16 },
  header: { gap: 6 },
  pageTitle: { fontSize: 28, fontWeight: '900', color: '#111827', letterSpacing: -0.5 },
  pageSubtitle: { fontSize: 13.5, color: '#4B5563', fontWeight: '500', lineHeight: 19 },
  markAllBtn: {
    marginTop: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D5CEC0',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  markAllText: { fontSize: 13, fontWeight: '700', color: '#38463D' },

  tabsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pillBtn: {
    backgroundColor: '#EFECE3',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillBtnActive: { backgroundColor: '#24583B' },
  pillText: { fontSize: 12.5, fontWeight: '700', color: '#4F5D53' },
  pillTextActive: { color: '#FFFFFF' },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 38,
    alignItems: 'center',
  },
  emptyText: { fontSize: 13.5, color: '#7A877E', fontWeight: '500' },

  listCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 16,
    overflow: 'hidden',
  },
  notifRow: { padding: 14 },
  notifBorder: { borderBottomWidth: 1, borderBottomColor: '#F0EDE6' },
  notifUnreadBg: { backgroundColor: '#FAF8F2' },
  notifLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  unreadDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  unreadDotActive: { backgroundColor: '#24583B' },
  unreadDotIdle: { borderWidth: 1.5, borderColor: '#A8B5AB' },
  notifTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  notifTitle: { fontSize: 13, fontWeight: '800', color: '#1F2922' },
  notifMsg: { fontSize: 12.5, color: '#5D6B61', lineHeight: 18 },
  notifTime: { fontSize: 11, color: '#8C9890', fontWeight: '500' },

  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 16,
    padding: 16,
    gap: 12,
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
  tagPill: {
    backgroundColor: '#F4F1EA',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: { fontSize: 12, fontWeight: '600', color: '#526458' },

  eventBlock: { gap: 4 },
  eventDivider: { paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F4F1EA' },
  eventTitle: { fontSize: 13, fontWeight: '800', color: '#1F2922' },
  eventDesc: { fontSize: 12, color: '#637267', lineHeight: 18 },
});
