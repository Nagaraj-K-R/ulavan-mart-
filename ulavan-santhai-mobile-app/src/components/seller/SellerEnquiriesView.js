import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SellerIcon, StatusPill } from './SellerUiKit';

export default function SellerEnquiriesView({
  enquiries = [],
  onSendResponse,
}) {
  const [filterTab, setFilterTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState(enquiries[0]?.id || null);
  const [replyText, setReplyText] = useState('');
  const [feedbackNotice, setFeedbackNotice] = useState('');

  const filtered = useMemo(() => {
    return enquiries.filter((e) => {
      if (filterTab === 'NEW' && e.status !== 'New') return false;
      if (filterTab === 'REPLIED' && e.status !== 'Replied') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          String(e.buyerName || '').toLowerCase().includes(q) ||
          String(e.productName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [enquiries, filterTab, searchQuery]);

  const selectedEnquiry = useMemo(
    () => filtered.find((e) => e.id === selectedId) || filtered[0] || null,
    [filtered, selectedId]
  );

  const newCount = enquiries.filter((e) => e.status === 'New').length;
  const repliedCount = enquiries.filter((e) => e.status === 'Replied').length;

  const handleSend = async () => {
    if (!replyText.trim() || !selectedEnquiry) return;
    await onSendResponse?.(selectedEnquiry.id, replyText.trim());
    setReplyText('');
    setFeedbackNotice('Response sent successfully.');
    setTimeout(() => setFeedbackNotice(''), 3500);
  };

  const handleSaveDraft = () => {
    if (!replyText.trim()) return;
    setFeedbackNotice('Draft saved successfully.');
    setTimeout(() => setFeedbackNotice(''), 3000);
  };

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.pageTitle}>Buyer enquiries</Text>
        <Text style={s.pageSubtitle}>
          Enquiries and interest from buyers on your products
        </Text>
      </View>

      {/* Filter Tabs */}
      <View style={s.tabBar}>
        {[
          { key: 'ALL', label: `All (${enquiries.length})` },
          { key: 'NEW', label: `New (${newCount})` },
          { key: 'REPLIED', label: `Replied (${repliedCount})` },
        ].map((tab) => {
          const active = filterTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[s.tabBtn, active && s.tabBtnActive]}
              onPress={() => setFilterTab(tab.key)}
            >
              <Text style={[s.tabText, active && s.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Search Bar */}
      <View style={s.searchBox}>
        <TextInput
          style={s.searchInput}
          placeholder="Search by Buyer or product"
          placeholderTextColor="#9BA59E"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        <SellerIcon name="search" color="#8E9B92" size={15} />
      </View>

      {/* Enquiry List */}
      {filtered.length === 0 ? (
        <View style={s.emptyCard}>
          <View style={s.emptyIconCircle}>
            <SellerIcon name="mail" color="#6B7280" size={18} />
          </View>
          <Text style={s.emptyTitle}>No buyer enquiries</Text>
          <Text style={s.emptyDesc}>
            When buyers send queries about your products, you will see them listed here.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          <View style={s.listCard}>
            {filtered.map((item, idx) => {
              const isSelected = selectedEnquiry?.id === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    s.listItem,
                    idx < filtered.length - 1 && s.listItemBorder,
                    isSelected && s.listItemSelected,
                  ]}
                  onPress={() => setSelectedId(item.id)}
                >
                  <View style={s.rowBetween}>
                    <Text style={s.buyerName} numberOfLines={1}>
                      {item.buyerName}
                    </Text>
                    <Text style={s.timeAgo}>{item.timeAgo}</Text>
                  </View>
                  <Text style={s.productName} numberOfLines={1}>
                    {item.productName}
                  </Text>
                  <Text style={s.previewMsg} numberOfLines={2}>
                    {item.message}
                  </Text>
                  <View style={s.badgesRow}>
                    <StatusPill status={item.status} compact />
                    <StatusPill status={item.enquiryType} compact />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Detail & Reply Panel */}
          {selectedEnquiry && (
            <View style={s.detailCard}>
              <View style={s.detailHead}>
                <View style={{ flex: 1 }}>
                  <Text style={s.detailBuyer}>{selectedEnquiry.buyerName}</Text>
                  <Text style={s.detailType}>
                    Buyer type: {selectedEnquiry.buyerType}
                  </Text>
                </View>
                <StatusPill status={selectedEnquiry.status} compact />
              </View>

              <View style={s.infoGrid}>
                <View style={s.infoCell}>
                  <Text style={s.infoLabel}>Product</Text>
                  <Text style={s.infoVal}>{selectedEnquiry.productName}</Text>
                </View>
                <View style={s.infoCell}>
                  <Text style={s.infoLabel}>Enquiry type</Text>
                  <Text style={s.infoVal}>{selectedEnquiry.enquiryType}</Text>
                </View>
                <View style={s.infoCell}>
                  <Text style={s.infoLabel}>Received</Text>
                  <Text style={s.infoVal}>{selectedEnquiry.receivedDate}</Text>
                </View>
                <View style={s.infoCell}>
                  <Text style={s.infoLabel}>Quantity required</Text>
                  <Text style={s.infoVal}>
                    {selectedEnquiry.quantityRequired || '—'}
                  </Text>
                </View>
              </View>

              <View style={{ gap: 6 }}>
                <Text style={s.sectionLabel}>Buyer message</Text>
                <View style={s.msgBox}>
                  <Text style={s.msgText}>{selectedEnquiry.message}</Text>
                </View>
              </View>

              <View style={s.visibilityBox}>
                <Text style={s.visibilityText}>
                  What you can see here follows the platform&apos;s contact-visibility rules.
                </Text>
              </View>

              <View style={{ gap: 8 }}>
                <Text style={s.sectionLabel}>Your response</Text>
                <TextInput
                  style={s.textarea}
                  multiline
                  placeholder="Write your reply to the Buyer"
                  placeholderTextColor="#9BA59E"
                  value={replyText}
                  onChangeText={setReplyText}
                />

                {!!feedbackNotice && (
                  <View style={s.feedbackBox}>
                    <Text style={s.feedbackText}>{feedbackNotice}</Text>
                  </View>
                )}

                <View style={s.replyActions}>
                  <TouchableOpacity
                    style={s.draftBtn}
                    onPress={handleSaveDraft}
                  >
                    <Text style={s.draftBtnText}>Save reply draft</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={s.sendBtn} onPress={handleSend}>
                    <Text style={s.sendBtnText}>Send response</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>
      )}

      <Text style={s.footnote}>
        Communicate directly with interested buyers, answer enquiries, and share custom bulk pricing quotes.
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { gap: 16 },
  header: { gap: 4 },
  pageTitle: { fontSize: 26, fontWeight: '900', color: '#1F2922' },
  pageSubtitle: { fontSize: 13.5, color: '#4B5563', fontWeight: '500' },

  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#EBE7DD',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: '#24583B' },
  tabText: { fontSize: 12.5, fontWeight: '700', color: '#4B5A50' },
  tabTextActive: { color: '#FFFFFF' },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8D2C4',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#1F2922' },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E0D5',
    borderRadius: 18,
    paddingHorizontal: 22,
    paddingVertical: 44,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 14.5, fontWeight: '800', color: '#111827' },
  emptyDesc: {
    fontSize: 12.5,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 280,
  },

  listCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E0D5',
    borderRadius: 16,
    overflow: 'hidden',
  },
  listItem: { padding: 14, gap: 5 },
  listItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F0EDE6' },
  listItemSelected: {
    backgroundColor: '#FAF7F0',
    borderLeftWidth: 4,
    borderLeftColor: '#1B4D36',
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  buyerName: { fontSize: 13.5, fontWeight: '800', color: '#111827', flex: 1 },
  timeAgo: { fontSize: 11.5, color: '#9CA3AF', fontWeight: '600' },
  productName: { fontSize: 12.5, fontWeight: '700', color: '#1B4D36' },
  previewMsg: { fontSize: 12.5, color: '#4B5563', lineHeight: 18 },
  badgesRow: { flexDirection: 'row', gap: 6, marginTop: 4 },

  detailCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  detailHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0ECE4',
  },
  detailBuyer: { fontSize: 16, fontWeight: '800', color: '#1F2922' },
  detailType: { fontSize: 12, color: '#6B7870', marginTop: 2 },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  infoCell: { width: '46%', gap: 2 },
  infoLabel: { fontSize: 11, color: '#78857C' },
  infoVal: { fontSize: 12.5, fontWeight: '700', color: '#1F2922' },
  sectionLabel: { fontSize: 12.5, fontWeight: '700', color: '#38453D' },
  msgBox: {
    backgroundColor: '#FAF7F0',
    borderWidth: 1,
    borderColor: '#E9E2D4',
    borderRadius: 10,
    padding: 12,
  },
  msgText: { fontSize: 12.5, color: '#28352D', lineHeight: 19 },
  visibilityBox: {
    backgroundColor: '#EFF8F2',
    borderWidth: 1,
    borderColor: '#CDE5D4',
    borderRadius: 10,
    padding: 12,
  },
  visibilityText: { fontSize: 12, color: '#22573A', lineHeight: 17 },
  textarea: {
    minHeight: 92,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8D2C4',
    borderRadius: 10,
    padding: 12,
    fontSize: 13,
    color: '#1F2922',
    textAlignVertical: 'top',
  },
  feedbackBox: {
    backgroundColor: '#EBF6EE',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  feedbackText: { fontSize: 12.5, fontWeight: '700', color: '#24583B' },
  replyActions: { flexDirection: 'row', gap: 10 },
  draftBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D5CEC0',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  draftBtnText: { fontSize: 12.5, fontWeight: '700', color: '#38463D' },
  sendBtn: {
    flex: 1,
    backgroundColor: '#24583B',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  sendBtnText: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' },

  footnote: { fontSize: 12.5, color: '#6B7280', lineHeight: 18 },
});

