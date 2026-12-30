import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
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
import { resolveMediaUrl } from '../../services/sellerPortalApi';
import {
  ChatDateDivider,
  ChatMessageActions,
  ChatReactionsBar,
  PresenceBadge,
  formatChatDateDivider,
  getMessageDateKey,
} from '../chat/ChatMessageTools';
import {
  getCategoryFallbackImage,
  getProductImages,
} from '../buyer/buyerHelpers';

function formatWebsiteDate(dt) {
  if (!dt) return 'Recent';
  try {
    return new Date(dt).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

function formatWebsiteTime(dt) {
  if (!dt) return 'Just now';
  try {
    return new Date(dt)
      .toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
      .toLowerCase();
  } catch {
    return 'Just now';
  }
}

function SearchGlyph({ color = '#586B5E' }) {
  return (
    <View style={ic.searchWrap}>
      <View style={[ic.searchCircle, { borderColor: color }]} />
      <View style={[ic.searchHandle, { backgroundColor: color }]} />
    </View>
  );
}

function StoreGlyph({ color = '#4F9A2A' }) {
  return (
    <View style={ic.storeWrap}>
      <View style={[ic.storeRoof, { borderColor: color }]} />
      <View style={[ic.storeBody, { borderColor: color }]}>
        <View style={[ic.storeDoor, { borderColor: color }]} />
      </View>
    </View>
  );
}

function HomeGlyph({ color = '#2D7A3A' }) {
  return (
    <View style={ic.homeWrap}>
      <View style={[ic.homeRoof, { borderColor: color }]} />
      <View style={[ic.homeBase, { borderColor: color }]}>
        <View style={[ic.homeDoor, { borderColor: color }]} />
      </View>
    </View>
  );
}

function CalendarGlyph({ color = '#2D7A3A' }) {
  return (
    <View style={[ic.calBox, { borderColor: color }]}>
      <View style={[ic.calTopBar, { backgroundColor: color }]} />
    </View>
  );
}

function ChatGlyph({ color = '#174B35' }) {
  return (
    <View style={ic.chatWrap}>
      <View style={[ic.chatBubble, { borderColor: color }]}>
        <View style={[ic.chatLine, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

export default function SellerEnquiriesView({
  enquiries = [],
  products = [],
  sellerName = 'You',
  currentUserId = '',
  activeEnquiryId,
  onSelectEnquiry,
  onSendResponse,
  onEditMessage,
  onDeleteMessage,
  onReactMessage,
  onInteractionChange,
  onToggleReviewAccess,
  refreshing = false,
  onRefresh,
}) {
  const [filterTab, setFilterTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [internalSelectedId, setInternalSelectedId] = useState(null);
  const [lastHighlightedId, setLastHighlightedId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState('');
  const [updatingReview, setUpdatingReview] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [reactOpenId, setReactOpenId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const convScrollRef = useRef(null);

  const selectedId =
    activeEnquiryId !== undefined ? activeEnquiryId : internalSelectedId;

  useEffect(() => {
    const busy = Boolean(editingId || reactOpenId || confirmDeleteId);
    onInteractionChange?.(busy);
  }, [editingId, reactOpenId, confirmDeleteId, onInteractionChange]);

  useEffect(() => {
    setEditingId(null);
    setEditText('');
    setReactOpenId(null);
    setConfirmDeleteId(null);
  }, [selectedId]);

  const setSelectedId = (id) => {
    setInternalSelectedId(id);
    onSelectEnquiry?.(id);
  };

  const normalizedThreads = useMemo(() => {
    return [...enquiries]
      .sort((a, b) => {
        const aLast =
          a.messages?.[a.messages.length - 1]?.createdAt ||
          a.updatedAt ||
          a.createdAt ||
          0;
        const bLast =
          b.messages?.[b.messages.length - 1]?.createdAt ||
          b.updatedAt ||
          b.createdAt ||
          0;
        return new Date(bLast).getTime() - new Date(aLast).getTime();
      })
      .map((e) => {
        const msgs = Array.isArray(e.messages) ? e.messages : [];
        const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
        return {
          ...e,
          msgs,
          lastPreview: lastMsg?.isDeleted
            ? 'This message was deleted'
            : lastMsg?.message || e.message || '',
          lastTime: formatWebsiteTime(
            lastMsg?.createdAt || e.updatedAt || e.createdAt
          ),
          dateStr: formatWebsiteDate(e.updatedAt || e.createdAt),
        };
      });
  }, [enquiries]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return normalizedThreads.filter((e) => {
      if (filterTab === 'NEW' && e.status !== 'New') return false;
      if (filterTab === 'REPLIED' && e.status !== 'Replied') return false;
      if (q) {
        const hay =
          `${e.buyerName || ''} ${e.productName || ''} ${e.enquiryType || ''} ${e.lastPreview}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [normalizedThreads, filterTab, searchQuery]);

  const selectedEnquiry = useMemo(() => {
    if (!selectedId) return null;
    return (
      normalizedThreads.find((e) => String(e.id) === String(selectedId)) || null
    );
  }, [normalizedThreads, selectedId]);

  const newCount = useMemo(
    () => normalizedThreads.filter((e) => e.status === 'New').length,
    [normalizedThreads]
  );
  const repliedCount = useMemo(
    () => normalizedThreads.filter((e) => e.status === 'Replied').length,
    [normalizedThreads]
  );

  useEffect(() => {
    if (selectedEnquiry) {
      setTimeout(() => {
        convScrollRef.current?.scrollToEnd({ animated: true });
      }, 60);
    }
  }, [selectedEnquiry?.id, selectedEnquiry?.msgs?.length]);

  const handleSend = async () => {
    const clean = replyText.trim();
    if (!clean || !selectedEnquiry || sending) return;
    setSending(true);
    try {
      await onSendResponse?.(selectedEnquiry.id, clean);
      setReplyText('');
      setFeedbackNotice('Response sent successfully.');
      setTimeout(() => setFeedbackNotice(''), 3000);
    } finally {
      setSending(false);
    }
  };

  const handleToggleDelivered = async () => {
    if (!selectedEnquiry || updatingReview || !onToggleReviewAccess) return;
    const nextGrant = !selectedEnquiry.reviewAccessGranted;
    setUpdatingReview(true);
    const res = await onToggleReviewAccess(
      selectedEnquiry.id,
      nextGrant
    ).catch(() => null);
    setUpdatingReview(false);
    if (res?.success) {
      setFeedbackNotice(
        nextGrant
          ? 'Marked as delivered. Buyer can now write a review and upload photos!'
          : 'Buyer review access paused.'
      );
      setTimeout(() => setFeedbackNotice(''), 3500);
    } else {
      setFeedbackNotice(res?.error || 'Could not update delivery status.');
      setTimeout(() => setFeedbackNotice(''), 3500);
    }
  };

  // Screen 2: Single-Thread Conversation View (matches Website Mobile View)
  if (selectedEnquiry) {
    const matchedProd = products.find(
      (p) => String(p.id) === String(selectedEnquiry.productId)
    );
    const prodImgs = matchedProd ? getProductImages(matchedProd) : [];
    const directImg = selectedEnquiry.productImage
      ? resolveMediaUrl(selectedEnquiry.productImage)
      : '';
    const thumbSource = prodImgs[0]
      ? { uri: prodImgs[0] }
      : directImg
        ? { uri: directImg }
        : getCategoryFallbackImage(selectedEnquiry.enquiryType, 0);

    const threadMessages =
      selectedEnquiry.msgs.length > 0
        ? selectedEnquiry.msgs
        : selectedEnquiry.message
          ? [
              {
                id: `${selectedEnquiry.id}_init`,
                senderRole: 'BUYER',
                senderName: selectedEnquiry.buyerName,
                message: selectedEnquiry.message,
                createdAt: selectedEnquiry.createdAt,
              },
            ]
          : [];

    const buyerLabel = selectedEnquiry.buyerName || 'Buyer';
    const metaParts = [
      selectedEnquiry.enquiryType || 'Enquiry',
      selectedEnquiry.quantityRequired
        ? `Qty: ${selectedEnquiry.quantityRequired}`
        : '',
    ].filter(Boolean);

    return (
      <KeyboardAvoidingView
        style={s.screenWrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        {/* Top Row: Back Circle + Buyer Sub-header + Mark Delivered */}
        <View style={s.chatHeaderRow}>
          <TouchableOpacity
            style={s.backCircleBtn}
            onPress={() => {
              setSelectedId(null);
              setReplyText('');
              setFeedbackNotice('');
            }}
            activeOpacity={0.8}
            accessibilityLabel="Back to buyer enquiries"
          >
            <Text style={s.backCircleChevron}>‹</Text>
          </TouchableOpacity>

          <View style={s.chatPartyMeta}>
            <View style={s.chatPartyNameRow}>
              <Text style={s.chatPartyTitle} numberOfLines={1}>
                {buyerLabel}
              </Text>
              <PresenceBadge isOnline={Boolean(selectedEnquiry.buyerOnline)} />
            </View>
            <Text style={s.chatPartySub} numberOfLines={1}>
              {selectedEnquiry.buyerLocation || 'India'}
              {selectedEnquiry.buyerMobile
                ? ` · ${selectedEnquiry.buyerMobile}`
                : ''}
            </Text>
          </View>

          {!!onToggleReviewAccess && (
            <TouchableOpacity
              style={[
                s.deliveredBtn,
                selectedEnquiry.reviewAccessGranted && s.deliveredBtnActive,
                updatingReview && { opacity: 0.6 },
              ]}
              onPress={handleToggleDelivered}
              disabled={updatingReview}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  s.deliveredBtnTxt,
                  selectedEnquiry.reviewAccessGranted &&
                    s.deliveredBtnTxtActive,
                ]}
              >
                {updatingReview
                  ? '...'
                  : selectedEnquiry.reviewAccessGranted
                    ? '✓ Delivered'
                    : 'Mark Delivered'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={s.chatBodyWrap}>
          {/* Product Summary Card */}
          <View style={s.prodSummaryCard}>
            <View style={s.prodThumbBox}>
              <Image
                source={thumbSource}
                style={s.prodThumbImg}
                resizeMode="cover"
              />
            </View>
            <View style={s.prodInfoCol}>
              <Text style={s.prodCardTitle} numberOfLines={1}>
                {selectedEnquiry.productName}
              </Text>
              <Text style={s.prodCardMeta} numberOfLines={2}>
                Category:{' '}
                <Text style={s.prodCardMetaBold}>{metaParts.join(' · ')}</Text>
              </Text>
              <View style={s.prodUpdRow}>
                <CalendarGlyph color="#2D7A3A" />
                <Text style={s.prodCardMeta}>
                  Updated:{' '}
                  <Text style={s.prodCardMetaBold}>
                    {selectedEnquiry.dateStr}
                  </Text>
                </Text>
              </View>
              {!!selectedEnquiry.intendedUse &&
                selectedEnquiry.intendedUse !== '—' && (
                  <Text style={s.prodCardDelivery} numberOfLines={1}>
                    Delivery:{' '}
                    {String(selectedEnquiry.intendedUse).replace(
                      /^Delivery:\s*/i,
                      ''
                    )}
                  </Text>
                )}
            </View>
          </View>

          {/* Conversation Heading */}
          <View style={s.convTitleRow}>
            <ChatGlyph color="#174B35" />
            <Text style={s.convTitleTxt}>Enquiry Conversation</Text>
          </View>

          {/* Outer White Conversation Container */}
          <View style={s.convOuterBox}>
            <ScrollView
              ref={convScrollRef}
              style={s.convScroll}
              contentContainerStyle={s.convInner}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {threadMessages.length === 0 ? (
                <Text style={s.emptyMsgTxt}>
                  No messages yet. Send a reply below to start the conversation.
                </Text>
              ) : (
                threadMessages.map((m, idx) => {
                  const isSeller = ['SELLER', 'ADMIN'].includes(
                    String(m.senderRole || '').toUpperCase()
                  );
                  const senderLabel = isSeller ? sellerName : buyerLabel;
                  const timeLabel = formatWebsiteTime(m.createdAt);
                  const dateKey = getMessageDateKey(m.createdAt);
                  const prevDateKey = idx > 0 ? getMessageDateKey(threadMessages[idx - 1].createdAt) : '';
                  const showDateDivider = idx === 0 || (dateKey && dateKey !== prevDateKey);
                  const isDeleted = Boolean(m.isDeleted);
                  const isPersisted = Boolean(m.id && !String(m.id).endsWith('_init'));
                  const msgKey = m.id || idx;
                  return (
                    <React.Fragment key={msgKey}>
                      {showDateDivider && (
                        <ChatDateDivider label={formatChatDateDivider(m.createdAt)} />
                      )}
                      <View
                        style={[
                          s.msgRow,
                          isSeller ? s.msgRowMe : s.msgRowOther,
                        ]}
                      >
                        <View
                          style={[
                            s.msgCol,
                            isSeller ? s.msgColMe : s.msgColOther,
                          ]}
                        >
                          <View
                            style={[
                              s.msgCard,
                              isSeller ? s.msgCardMe : s.msgCardBuyer,
                              isDeleted && s.msgCardDeleted,
                            ]}
                          >
                            <View style={s.msgHeadRow}>
                              <Text
                                style={[
                                  s.msgSenderTxt,
                                  { color: isSeller ? '#11472C' : '#1B5E3A' },
                                ]}
                                numberOfLines={1}
                              >
                                {senderLabel}
                              </Text>
                              <View style={s.msgTimeWrap}>
                                {Boolean(m.editedAt && !isDeleted) && (
                                  <Text style={s.editedTagTxt}>Edited</Text>
                                )}
                                <Text style={s.msgTimeTxt}>{timeLabel}</Text>
                                {isSeller && !isDeleted && (
                                  <Text style={[s.dblChkTxt, s.dblChkBlue]}>
                                    ✓✓
                                  </Text>
                                )}
                              </View>
                            </View>
                            {isDeleted ? (
                              <Text style={s.msgDeletedTxt}>
                                This message was deleted
                              </Text>
                            ) : (
                              <Text style={s.msgBodyTxt}>
                                {String(m.message || '')}
                              </Text>
                            )}
                            {!isDeleted && (
                              <ChatReactionsBar
                                reactions={m.reactions}
                                myUserId={currentUserId}
                                onReact={async (emoji) => {
                                  if (!isPersisted || !onReactMessage) return;
                                  await onReactMessage(selectedEnquiry.id, m.id, emoji);
                                }}
                              />
                            )}
                          </View>
                          <ChatMessageActions
                            msgId={m.id}
                            isMine={isSeller}
                            isDeleted={isDeleted}
                            isPersisted={isPersisted}
                            editingId={editingId}
                            editText={editText}
                            reactOpenId={reactOpenId}
                            confirmDeleteId={confirmDeleteId}
                            busy={actionBusy}
                            onStartEdit={() => {
                              setReactOpenId(null);
                              setConfirmDeleteId(null);
                              setEditingId(m.id);
                              setEditText(String(m.message || ''));
                            }}
                            onChangeEditText={setEditText}
                            onSaveEdit={async () => {
                              if (!editText.trim() || !onEditMessage) return;
                              setActionBusy(true);
                              const ok = await onEditMessage(
                                selectedEnquiry.id,
                                m.id,
                                editText.trim()
                              );
                              setActionBusy(false);
                              if (ok) {
                                setEditingId(null);
                                setEditText('');
                              }
                            }}
                            onCancelEdit={() => {
                              setEditingId(null);
                              setEditText('');
                            }}
                            onToggleReactPicker={() => {
                              setEditingId(null);
                              setConfirmDeleteId(null);
                              setReactOpenId((cur) => (cur === m.id ? null : m.id));
                            }}
                            onPickReact={async (emoji) => {
                              setReactOpenId(null);
                              if (!onReactMessage) return;
                              await onReactMessage(selectedEnquiry.id, m.id, emoji);
                            }}
                            onAskDelete={() => {
                              setEditingId(null);
                              setReactOpenId(null);
                              setConfirmDeleteId(m.id);
                            }}
                            onConfirmDelete={async () => {
                              if (!onDeleteMessage) return;
                              setActionBusy(true);
                              const ok = await onDeleteMessage(selectedEnquiry.id, m.id);
                              setActionBusy(false);
                              if (ok) setConfirmDeleteId(null);
                            }}
                            onCancelDelete={() => setConfirmDeleteId(null)}
                          />
                        </View>
                      </View>
                    </React.Fragment>
                  );
                })
              )}
            </ScrollView>
          </View>

          {!!feedbackNotice && (
            <View style={s.feedbackBanner}>
              <Text style={s.feedbackBannerTxt}>{feedbackNotice}</Text>
            </View>
          )}
        </View>

        {/* Bottom Reply Composer */}
        <View style={s.composerBar}>
          <TextInput
            style={s.composerInput}
            placeholder="Type a message..."
            placeholderTextColor="#8B9B91"
            value={replyText}
            onChangeText={setReplyText}
            onSubmitEditing={handleSend}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={[
              s.sendBtn,
              (!replyText.trim() || sending) && s.sendBtnDisabled,
            ]}
            disabled={!replyText.trim() || sending}
            onPress={handleSend}
            activeOpacity={0.85}
          >
            <Text style={s.sendPlaneIcon}>➤</Text>
            <Text style={s.sendBtnTxt}>{sending ? '...' : 'Send'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // Screen 1: Buyer Enquiry Thread List View (matches Website Mobile View)
  return (
    <ScrollView
      style={s.screenWrap}
      contentContainerStyle={s.listScrollContent}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        ) : undefined
      }
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={s.listTopPad}>
        {/* Segmented Filter Pill Bar */}
        <View style={s.segmentedBar}>
          {[
            { key: 'ALL', label: `All (${normalizedThreads.length})` },
            { key: 'NEW', label: `New (${newCount})` },
            { key: 'REPLIED', label: `Replied (${repliedCount})` },
          ].map((tab) => {
            const active = filterTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[s.segBtn, active && s.segBtnActive]}
                onPress={() => setFilterTab(tab.key)}
                activeOpacity={0.85}
              >
                <Text
                  style={[s.segBtnTxt, active && s.segBtnTxtActive]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Rounded Search Bar */}
        <View style={s.searchPill}>
          <SearchGlyph color="#586B5E" />
          <TextInput
            style={s.searchInput}
            placeholder="Search by Buyer or product"
            placeholderTextColor="#8B9B91"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={s.searchClear}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Thread List Outer White Container */}
        {normalizedThreads.length === 0 ? (
          <View style={s.emptyCard}>
            <View style={s.emptyIconCircle}>
              <Text style={{ fontSize: 24 }}>💬</Text>
            </View>
            <Text style={s.emptyTitle}>No buyer enquiries yet</Text>
            <Text style={s.emptySub}>
              When buyers enquire about your listed produce, their threads will
              appear here.
            </Text>
          </View>
        ) : (
          <View style={s.listOuterCard}>
            {filtered.length === 0 ? (
              <Text style={s.noMatchTxt}>
                No enquiries match your current filter.
              </Text>
            ) : (
              filtered.map((item, idx) => {
                const isReplied = item.status === 'Replied';
                const isHighlighted = lastHighlightedId
                  ? String(lastHighlightedId) === String(item.id)
                  : idx === 0;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      s.threadCard,
                      isHighlighted && s.threadCardHighlighted,
                    ]}
                    activeOpacity={0.82}
                    onPress={() => {
                      setLastHighlightedId(item.id);
                      setSelectedId(item.id);
                      setReplyText('');
                      setFeedbackNotice('');
                    }}
                  >
                    <View style={s.threadStoreIconBox}>
                      <StoreGlyph color="#4F9A2A" />
                      <View
                        style={[
                          s.avatarPresenceDot,
                          item.buyerOnline ? s.avatarDotOnline : s.avatarDotOffline,
                        ]}
                      />
                    </View>
                    <View style={s.threadBody}>
                      <View style={s.threadTopRow}>
                        <Text style={s.threadPartyTxt} numberOfLines={1}>
                          {item.buyerName || 'Buyer'}
                        </Text>
                        <Text style={s.threadTimeTxt}>{item.lastTime}</Text>
                      </View>
                      <Text style={s.threadProdTxt} numberOfLines={1}>
                        {item.productName || 'Produce Requirement'}
                      </Text>
                      {!!item.lastPreview && (
                        <View style={s.threadPrevRow}>
                          <Text style={s.threadPreviewTxt} numberOfLines={1}>
                            {item.lastPreview}
                          </Text>
                          <Text
                            style={[
                              s.dblChkTxt,
                              isReplied && s.dblChkBlue,
                            ]}
                          >
                            ✓✓
                          </Text>
                        </View>
                      )}
                      <View style={s.threadTagRow}>
                        <View
                          style={[
                            s.statusPill,
                            isReplied ? s.statusPillResp : s.statusPillNew,
                          ]}
                        >
                          <Text
                            style={[
                              s.statusPillTxt,
                              isReplied
                                ? s.statusPillTxtResp
                                : s.statusPillTxtNew,
                            ]}
                          >
                            {item.status || 'New'}
                          </Text>
                        </View>
                        <View style={s.catTag}>
                          <Text style={s.catTagTxt} numberOfLines={1}>
                            {item.enquiryType || 'Enquiry'}
                          </Text>
                        </View>
                        {item.reviewAccessGranted && (
                          <View style={s.deliveredTag}>
                            <Text style={s.deliveredTagTxt}>✓ Delivered</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const ic = StyleSheet.create({
  searchWrap: {
    width: 15,
    height: 15,
    position: 'relative',
  },
  searchCircle: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1.7,
    position: 'absolute',
    top: 1,
    left: 1,
  },
  searchHandle: {
    width: 5,
    height: 1.8,
    borderRadius: 1,
    position: 'absolute',
    bottom: 2,
    right: 1,
    transform: [{ rotate: '45deg' }],
  },
  storeWrap: {
    width: 16,
    height: 15,
    alignItems: 'center',
  },
  storeRoof: {
    width: 15,
    height: 5,
    borderWidth: 1.6,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    marginBottom: -1,
  },
  storeBody: {
    width: 13,
    height: 10,
    borderWidth: 1.6,
    borderBottomLeftRadius: 1.5,
    borderBottomRightRadius: 1.5,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  storeDoor: {
    width: 5,
    height: 5,
    borderWidth: 1.3,
    borderBottomWidth: 0,
  },
  homeWrap: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  homeRoof: {
    width: 9,
    height: 9,
    borderTopWidth: 1.6,
    borderLeftWidth: 1.6,
    transform: [{ rotate: '45deg' }],
    marginBottom: -5,
  },
  homeBase: {
    width: 11,
    height: 8,
    borderWidth: 1.5,
    borderTopWidth: 0,
    borderBottomLeftRadius: 1.5,
    borderBottomRightRadius: 1.5,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  homeDoor: {
    width: 4,
    height: 4.5,
    borderWidth: 1.2,
    borderBottomWidth: 0,
  },
  calBox: {
    width: 12,
    height: 12,
    borderWidth: 1.4,
    borderRadius: 2.5,
    overflow: 'hidden',
  },
  calTopBar: {
    width: '100%',
    height: 3.5,
  },
  chatWrap: {
    width: 16,
    height: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBubble: {
    width: 15,
    height: 12,
    borderWidth: 1.6,
    borderRadius: 4,
    borderBottomLeftRadius: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatLine: {
    width: 7,
    height: 1.5,
    borderRadius: 1,
  },
});

const s = StyleSheet.create({
  screenWrap: {
    flex: 1,
    backgroundColor: '#EAF7DF',
  },
  listScrollContent: {
    flexGrow: 1,
    paddingBottom: 24,
  },
  listTopPad: {
    padding: 14,
  },
  segmentedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 16,
    padding: 4,
    gap: 4,
    shadowColor: '#11472C',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnActive: {
    backgroundColor: '#174B35',
  },
  segBtnTxt: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#152B1E',
  },
  segBtnTxtActive: {
    color: '#FFFFFF',
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 40,
    marginTop: 10,
    marginBottom: 14,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#152B1E',
    paddingVertical: 0,
  },
  searchClear: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6B7280',
    paddingHorizontal: 4,
  },
  listOuterCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#D6E8CA',
    borderRadius: 18,
    padding: 10,
    gap: 10,
    shadowColor: '#11472C',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  noMatchTxt: {
    padding: 20,
    textAlign: 'center',
    color: '#586B5E',
    fontSize: 13,
  },
  threadCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1EED8',
    borderRadius: 14,
    padding: 11,
  },
  threadCardHighlighted: {
    backgroundColor: '#EEF8E7',
    borderColor: '#B7DB9E',
    borderLeftWidth: 3.5,
    borderLeftColor: '#174B35',
  },
  threadStoreIconBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#EDF7E6',
    borderWidth: 1,
    borderColor: '#D5E5C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  threadBody: {
    flex: 1,
    minWidth: 0,
  },
  threadTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  threadPartyTxt: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0B311E',
    flex: 1,
  },
  threadTimeTxt: {
    fontSize: 11,
    color: '#586B5E',
    fontWeight: '500',
  },
  threadProdTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1B5E3A',
    marginTop: 2,
  },
  threadPrevRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
    marginBottom: 7,
  },
  threadPreviewTxt: {
    flex: 1,
    fontSize: 12,
    color: '#4B5E52',
  },
  dblChkTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: -1,
  },
  dblChkBlue: {
    color: '#2563EB',
  },
  msgTimeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  threadTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderWidth: 1,
  },
  statusPillResp: {
    backgroundColor: '#F3F9EE',
    borderColor: '#D5E5C7',
  },
  statusPillNew: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  statusPillTxt: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  statusPillTxtResp: {
    color: '#174B35',
  },
  statusPillTxtNew: {
    color: '#92400E',
  },
  catTag: {
    backgroundColor: '#F3F9EE',
    borderWidth: 1,
    borderColor: '#D5E5C7',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    maxWidth: '64%',
  },
  catTagTxt: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#174B35',
  },
  deliveredTag: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#A7E6A0',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  deliveredTagTxt: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0A5A2F',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#D6E8CA',
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EBF8E1',
    borderWidth: 2,
    borderColor: '#9AE060',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0B311E',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    color: '#586B5E',
    textAlign: 'center',
    lineHeight: 19,
  },

  // Screen 2: Chat View
  chatHeaderRow: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F0F8E8',
    borderWidth: 1,
    borderColor: '#D5E5C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backCircleChevron: {
    fontSize: 22,
    fontWeight: '700',
    color: '#14361F',
    lineHeight: 24,
    marginTop: -2,
    marginLeft: -1,
  },
  chatPartyMeta: {
    flex: 1,
    minWidth: 0,
  },
  chatPartyNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  avatarPresenceDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    position: 'absolute',
    right: -2,
    bottom: -2,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  avatarDotOnline: {
    backgroundColor: '#16A34A',
  },
  avatarDotOffline: {
    backgroundColor: '#9CA3AF',
  },
  editedTagTxt: {
    fontSize: 9.5,
    fontStyle: 'italic',
    color: '#6B7280',
  },
  msgDeletedTxt: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#6B7280',
    lineHeight: 17,
  },
  chatPartyTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0B311E',
  },
  chatPartySub: {
    fontSize: 11,
    color: '#586B5E',
    marginTop: 1,
  },
  deliveredBtn: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#174B35',
    backgroundColor: '#174B35',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  deliveredBtnActive: {
    backgroundColor: '#D9FDD3',
    borderColor: '#A7E6A0',
  },
  deliveredBtnTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  deliveredBtnTxtActive: {
    color: '#0A5A2F',
  },
  chatBodyWrap: {
    flex: 1,
    paddingHorizontal: 14,
  },
  prodSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    shadowColor: '#11472C',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  prodThumbBox: {
    width: 58,
    height: 58,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#F4FAF0',
    borderWidth: 1,
    borderColor: '#E3F0DA',
  },
  prodThumbImg: {
    width: '100%',
    height: '100%',
  },
  prodInfoCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  prodCardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0B311E',
  },
  prodCardMeta: {
    fontSize: 11.5,
    color: '#586B5E',
  },
  prodCardMetaBold: {
    fontWeight: '700',
    color: '#0B311E',
  },
  prodUpdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  prodCardDelivery: {
    fontSize: 11,
    color: '#3C5947',
    fontWeight: '600',
    marginTop: 1,
  },
  convTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 8,
  },
  convTitleTxt: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0B311E',
  },
  convOuterBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    borderRadius: 16,
    overflow: 'hidden',
  },
  convScroll: {
    flex: 1,
  },
  convInner: {
    padding: 10,
    gap: 10,
  },
  emptyMsgTxt: {
    textAlign: 'center',
    color: '#586B5E',
    fontSize: 13,
    paddingVertical: 20,
  },
  msgRow: {
    width: '100%',
    flexDirection: 'row',
  },
  msgRowMe: {
    justifyContent: 'flex-end',
  },
  msgRowOther: {
    justifyContent: 'flex-start',
  },
  msgCol: {
    maxWidth: '88%',
    minWidth: 120,
  },
  msgColMe: {
    alignItems: 'flex-end',
  },
  msgColOther: {
    alignItems: 'flex-start',
  },
  msgCard: {
    maxWidth: '100%',
    minWidth: 120,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
  },
  msgCardMe: {
    backgroundColor: '#ECF8E5',
    borderColor: '#D5ECCA',
    borderBottomRightRadius: 4,
  },
  msgCardBuyer: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E8EFE4',
    borderBottomLeftRadius: 4,
  },
  msgCardDeleted: {
    backgroundColor: '#F4F6F4',
    borderColor: '#E2E8E0',
  },
  msgHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  msgSenderTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  msgTimeTxt: {
    fontSize: 10.5,
    color: '#586B5E',
  },
  msgBodyTxt: {
    fontSize: 12.5,
    color: '#152B1E',
    lineHeight: 18,
  },
  feedbackBanner: {
    marginTop: 8,
    backgroundColor: '#D9FDD3',
    borderWidth: 1,
    borderColor: '#A7E6A0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  feedbackBannerTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0A5A2F',
  },
  composerBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E6F0DF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  composerInput: {
    flex: 1,
    backgroundColor: '#F7FBF4',
    borderWidth: 1.5,
    borderColor: '#D6E8CA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12.5,
    color: '#152B1E',
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#4F9E1E',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
  sendPlaneIcon: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sendBtnTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
