import React from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BUYER_THEME } from './buyerHelpers';

export default function BuyerNotificationsModal({
  visible,
  notifications = [],
  onClose,
  onMarkAllRead,
  onOpenNotification,
  onConfirmMoqUpgrade,
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backBtn} onPress={onClose}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.topTitle}>🔔 Notifications</Text>
          {notifications.length > 0 ? (
            <TouchableOpacity style={styles.markBtn} onPress={onMarkAllRead}>
              <Text style={styles.markBtnText}>Mark read</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ width: 64 }} />
          )}
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {notifications.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🔔</Text>
              <Text style={styles.emptyTitle}>You are all caught up!</Text>
              <Text style={styles.emptySub}>
                New replies from sellers will appear here automatically.
              </Text>
            </View>
          ) : (
            notifications.map((n) => {
              if (n.isMoqUpgrade) {
                return (
                  <View
                    key={n.id}
                    style={[styles.notifCard, styles.notifCardUpgrade]}
                  >
                    <View style={[styles.dot, styles.dotUnread]} />
                    <View style={{ flex: 1 }}>
                      <View style={styles.notifHead}>
                        <Text style={styles.notifTitle}>{n.title}</Text>
                        <View style={styles.newPill}>
                          <Text style={styles.newPillText}>Action Required</Text>
                        </View>
                        <Text style={styles.notifDate}>{n.dateStr}</Text>
                      </View>
                      <Text style={styles.notifBody}>{n.body}</Text>
                      <TouchableOpacity
                        style={styles.doneBtn}
                        onPress={() => onConfirmMoqUpgrade?.()}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.doneBtnText}>Done ✓</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              }
              return (
                <TouchableOpacity
                  key={n.id}
                  style={[styles.notifCard, n.unread && styles.notifCardUnread]}
                  onPress={() => onOpenNotification?.(n)}
                  activeOpacity={0.85}
                >
                  <View style={[styles.dot, n.unread && styles.dotUnread]} />
                  <View style={{ flex: 1 }}>
                    <View style={styles.notifHead}>
                      <Text style={styles.notifTitle}>{n.title}</Text>
                      <View style={n.unread ? styles.newPill : styles.seenPill}>
                        <Text style={n.unread ? styles.newPillText : styles.seenPillText}>
                          {n.unread ? 'New' : 'Seen'}
                        </Text>
                      </View>
                      <Text style={styles.notifDate}>{n.dateStr}</Text>
                    </View>
                    <Text style={styles.notifBody}>{n.body}</Text>
                  </View>
                  <Text style={styles.openArrow}>→</Text>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BUYER_THEME.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#D6E8CA',
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  backText: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_THEME.primary,
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  markBtn: {
    backgroundColor: '#EBF8E1',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  markBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: BUYER_THEME.primary,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 14,
    paddingBottom: 24,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    marginBottom: 10,
  },
  notifCardUnread: {
    borderColor: '#68B82B',
    backgroundColor: '#F7FDF2',
  },
  notifCardUpgrade: {
    borderWidth: 2,
    borderColor: '#16A34A',
    backgroundColor: '#F0FDF4',
  },
  doneBtn: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: '#16A34A',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#D1D5DB',
  },
  dotUnread: {
    backgroundColor: '#4F9E1E',
  },
  notifHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  notifTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  newPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  newPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#15803D',
  },
  seenPill: {
    backgroundColor: '#F3F4F6',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  seenPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#6B7280',
  },
  notifDate: {
    marginLeft: 'auto',
    fontSize: 11.5,
    color: BUYER_THEME.textMuted,
  },
  notifBody: {
    fontSize: 13,
    color: BUYER_THEME.text,
    lineHeight: 18,
  },
  openArrow: {
    fontSize: 16,
    fontWeight: '800',
    color: BUYER_THEME.primary,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D6E8CA',
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    color: BUYER_THEME.textMuted,
    textAlign: 'center',
  },
});

