import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BUYER_THEME,
  formatDateShort,
  formatEnquiryStatus,
  formatTimeShort,
} from './buyerHelpers';

export default function BuyerEnquiriesView({
  enquiries = [],
  products = [],
  buyerName = 'You',
  selectedLocation = 'All India',
  activeEnquiryId = null,
  onSelectEnquiry,
  onSendReply,
  onOpenProduct,
  onOpenDiscover,
  refreshing = false,
  onRefresh,
}) {
  const [filterStatus, setFilterStatus] = useState('All');
  const [searchQ, setSearchQ] = useState('');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const threads = useMemo(() => {
    return [...enquiries]
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt || 0).getTime() -
          new Date(a.updatedAt || a.createdAt || 0).getTime()
      )
      .map((e) => {
        const msgs = Array.isArray(e.messages) ? e.messages : [];
        const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
        const statusLabel = formatEnquiryStatus(e.status);
        return {
          ...e,
          statusLabel,
          lastPreview: lastMsg?.message || e.message || '',
          lastTime: formatTimeShort(lastMsg?.createdAt || e.updatedAt || e.createdAt),
          dateStr: formatDateShort(e.updatedAt || e.createdAt),
          msgs,
        };
      });
  }, [enquiries]);

  const sentCount = useMemo(
    () => threads.filter((t) => t.statusLabel !== 'Responded').length,
    [threads]
  );
  const respCount = useMemo(
    () => threads.filter((t) => t.statusLabel === 'Responded').length,
    [threads]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return threads.filter((t) => {
      if (filterStatus === 'Sent' && t.statusLabel === 'Responded') return false;
      if (filterStatus === 'Responded' && t.statusLabel !== 'Responded') return false;
      if (q) {
        const hay = `${t.sellerName || ''} ${t.productTitle || ''} ${t.productCategory || ''} ${t.lastPreview}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [threads, filterStatus, searchQ]);

  const activeThread = useMemo(() => {
    if (!activeEnquiryId) return null;
    return threads.find((t) => String(t.id) === String(activeEnquiryId)) || null;
  }, [threads, activeEnquiryId]);

  const handleSend = async (customText) => {
    const text = String(customText ?? replyText).trim();
    if (!text || !activeThread) return;
    setSending(true);
    const ok = await onSendReply?.(activeThread.id, text);
    setSending(false);
    if (ok && !customText) {
      setReplyText('');
    }
  };

  if (activeThread) {
    const quickChips = [
      'Share best price',
      'Send certificate details',
      'Can you send a sample?',
      `Delivery to ${selectedLocation !== 'All India' ? selectedLocation : 'my city'}`,
    ];
    const matchedProd = products.find((p) => String(p.id) === String(activeThread.productId));

    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={80}
      >
        <View style={styles.chatTopBar}>
          <TouchableOpacity
            style={styles.backPill}
            onPress={() => onSelectEnquiry?.(null)}
          >
            <Text style={styles.backPillText}>← Chats</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.chatSellerName} numberOfLines={1}>
              {activeThread.sellerName || 'Verified Seller'}
            </Text>
            <Text style={styles.chatMetaLine} numberOfLines={1}>
              {activeThread.productTitle || 'Product'} · {activeThread.statusLabel}
            </Text>
          </View>
          {matchedProd && (
            <TouchableOpacity
              style={styles.viewProdBtn}
              onPress={() => onOpenProduct?.(matchedProd)}
            >
              <Text style={styles.viewProdBtnText}>View</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.metaStrip}>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>Product</Text>
            <Text style={styles.metaVal} numberOfLines={1}>
              {activeThread.productTitle || 'Produce'}
            </Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>Category</Text>
            <Text style={styles.metaVal} numberOfLines={1}>
              {activeThread.productCategory || 'Agri'}
            </Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>Updated</Text>
            <Text style={styles.metaVal}>{activeThread.dateStr}</Text>
          </View>
        </View>

        <ScrollView
          style={styles.messagesScroll}
          contentContainerStyle={styles.messagesContent}
        >
          {activeThread.msgs.length === 0 ? (
            <View style={styles.msgCardBuyer}>
              <Text style={styles.msgSender}>{buyerName}</Text>
              <Text style={styles.msgBody}>{activeThread.message}</Text>
            </View>
          ) : (
            activeThread.msgs.map((m, idx) => {
              const isSeller = String(m.senderRole || '').toUpperCase() === 'SELLER';
              return (
                <View
                  key={m.id || idx}
                  style={isSeller ? styles.msgCardSeller : styles.msgCardBuyer}
                >
                  <View style={styles.msgHeaderRow}>
                    <Text style={styles.msgSender}>
                      {isSeller ? activeThread.sellerName || 'Seller' : buyerName}
                    </Text>
                    <Text style={styles.msgTime}>{formatTimeShort(m.createdAt)}</Text>
                  </View>
                  <Text style={styles.msgBody}>{m.message}</Text>
                </View>
              );
            })
          )}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickChipsRow}
        >
          {quickChips.map((chip) => (
            <TouchableOpacity
              key={chip}
              style={styles.quickChip}
              onPress={() => handleSend(chip)}
            >
              <Text style={styles.quickChipText}>{chip}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.replyBar}>
          <TextInput
            style={styles.replyInput}
            placeholder={`Message ${activeThread.sellerName || 'Seller'}...`}
            placeholderTextColor={BUYER_THEME.textMuted}
            value={replyText}
            onChangeText={setReplyText}
          />
          <TouchableOpacity
            style={styles.sendBtn}
            onPress={() => handleSend()}
            disabled={sending || !replyText.trim()}
          >
            <Text style={styles.sendBtnText}>{sending ? '...' : 'Send'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.listContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Filter Pills */}
      <View style={styles.pillsRow}>
        {[
          { key: 'All', label: `All (${threads.length})` },
          { key: 'Sent', label: `Sent (${sentCount})` },
          { key: 'Responded', label: `Responded (${respCount})` },
        ].map((p) => {
          const on = filterStatus === p.key;
          return (
            <TouchableOpacity
              key={p.key}
              style={[styles.filterPill, on && styles.filterPillOn]}
              onPress={() => setFilterStatus(p.key)}
            >
              <Text style={[styles.filterPillText, on && styles.filterPillTextOn]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by Seller or product"
          placeholderTextColor={BUYER_THEME.textMuted}
          value={searchQ}
          onChangeText={setSearchQ}
        />
      </View>

      {filteredThreads.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>💬</Text>
          <Text style={styles.emptyTitle}>
            {threads.length === 0 ? 'No enquiries yet' : 'No matching chats found'}
          </Text>
          <Text style={styles.emptySub}>
            Browse verified seller products and start a direct chat.
          </Text>
          <TouchableOpacity style={styles.exploreBtn} onPress={onOpenDiscover}>
            <Text style={styles.exploreBtnText}>Explore Products →</Text>
          </TouchableOpacity>
        </View>
      ) : (
        filteredThreads.map((t) => {
          const isResp = t.statusLabel === 'Responded';
          return (
            <TouchableOpacity
              key={t.id}
              style={styles.threadCard}
              onPress={() => onSelectEnquiry?.(t.id)}
              activeOpacity={0.85}
            >
              <View style={styles.threadTop}>
                <Text style={styles.threadSeller} numberOfLines={1}>
                  {t.sellerName || 'Verified Seller'}
                </Text>
                <Text style={styles.threadTime}>{t.lastTime}</Text>
              </View>
              <Text style={styles.threadProd} numberOfLines={1}>
                {t.productTitle || 'Product'}
              </Text>
              <Text style={styles.threadPreview} numberOfLines={1}>
                {t.lastPreview}
              </Text>
              <View style={styles.threadTags}>
                <View style={[styles.stPill, isResp ? styles.stResp : styles.stSent]}>
                  <Text style={[styles.stText, isResp ? styles.stTextResp : styles.stTextSent]}>
                    {t.statusLabel}
                  </Text>
                </View>
                <View style={styles.catTag}>
                  <Text style={styles.catTagText}>{t.productCategory || 'Agri'}</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BUYER_THEME.bg,
  },
  listContent: {
    padding: 14,
    paddingBottom: 24,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  filterPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  filterPillOn: {
    backgroundColor: BUYER_THEME.primary,
    borderColor: BUYER_THEME.primary,
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BUYER_THEME.primaryDark,
  },
  filterPillTextOn: {
    color: '#FFFFFF',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 14,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchIcon: {
    fontSize: 15,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13.5,
    color: BUYER_THEME.text,
  },
  threadCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D6E8CA',
    marginBottom: 10,
  },
  threadTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  threadSeller: {
    fontSize: 14.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
    flex: 1,
  },
  threadTime: {
    fontSize: 11.5,
    color: BUYER_THEME.textMuted,
  },
  threadProd: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_THEME.primary,
    marginTop: 2,
  },
  threadPreview: {
    fontSize: 12.5,
    color: BUYER_THEME.textMuted,
    marginVertical: 6,
  },
  threadTags: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  stPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  stSent: {
    backgroundColor: '#FEF3C7',
  },
  stResp: {
    backgroundColor: '#DCFCE7',
  },
  stText: {
    fontSize: 11,
    fontWeight: '800',
  },
  stTextSent: {
    color: '#92400E',
  },
  stTextResp: {
    color: '#15803D',
  },
  catTag: {
    backgroundColor: '#F3FAEC',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  catTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: BUYER_THEME.primary,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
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
    marginBottom: 14,
  },
  exploreBtn: {
    backgroundColor: '#3C931B',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  exploreBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13.5,
  },
  chatTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#D6E8CA',
    gap: 10,
  },
  backPill: {
    backgroundColor: '#F3FAEC',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  backPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  chatSellerName: {
    fontSize: 15,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  chatMetaLine: {
    fontSize: 12,
    color: BUYER_THEME.textMuted,
  },
  viewProdBtn: {
    backgroundColor: '#EBF8E1',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  viewProdBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: BUYER_THEME.primary,
  },
  metaStrip: {
    flexDirection: 'row',
    backgroundColor: '#F6FBF2',
    borderBottomWidth: 1,
    borderBottomColor: '#E1EEDB',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  metaCell: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 10.5,
    color: BUYER_THEME.textMuted,
    fontWeight: '600',
  },
  metaVal: {
    fontSize: 12.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  messagesScroll: {
    flex: 1,
  },
  messagesContent: {
    padding: 12,
    gap: 8,
  },
  msgCardBuyer: {
    alignSelf: 'flex-end',
    maxWidth: '84%',
    backgroundColor: '#DDFB6F',
    borderWidth: 1,
    borderColor: '#BFE449',
    borderRadius: 14,
    padding: 10,
  },
  msgCardSeller: {
    alignSelf: 'flex-start',
    maxWidth: '84%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 14,
    padding: 10,
  },
  msgHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 3,
  },
  msgSender: {
    fontSize: 11.5,
    fontWeight: '800',
    color: BUYER_THEME.primaryDark,
  },
  msgTime: {
    fontSize: 10.5,
    color: BUYER_THEME.textMuted,
  },
  msgBody: {
    fontSize: 13.5,
    color: BUYER_THEME.text,
    lineHeight: 19,
  },
  quickChipsRow: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
    maxHeight: 44,
  },
  quickChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: BUYER_THEME.primary,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#D6E8CA',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  replyInput: {
    flex: 1,
    backgroundColor: '#F6FBF2',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 13.5,
    color: BUYER_THEME.text,
  },
  sendBtn: {
    backgroundColor: '#3C931B',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13.5,
  },
});

