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
import BuyerFooter from './BuyerFooter';
import {
  ChatDateDivider,
  ChatMessageActions,
  ChatReactionsBar,
  PresenceBadge,
  formatChatDateDivider,
  getMessageDateKey,
} from '../chat/ChatMessageTools';
import {
  BUYER_THEME,
  formatEnquiryStatus,
  getCategoryFallbackImage,
  getProductImages,
} from './buyerHelpers';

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

export default function BuyerEnquiriesView({
  enquiries = [],
  products = [],
  buyerName = 'You',
  currentUserId = '',
  selectedLocation = 'All India',
  activeEnquiryId = null,
  onSelectEnquiry,
  onSendReply,
  onEditMessage,
  onDeleteMessage,
  onReactMessage,
  onInteractionChange,
  onOpenProduct,
  onOpenDiscover,
  onOpenPlan,
  refreshing = false,
  onRefresh,
}) {
  const [filterStatus, setFilterStatus] = useState('All');
  const [searchQ, setSearchQ] = useState('');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [lastHighlightedId, setLastHighlightedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [reactOpenId, setReactOpenId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const convScrollRef = useRef(null);

  useEffect(() => {
    const busy = Boolean(editingId || reactOpenId || confirmDeleteId);
    onInteractionChange?.(busy);
  }, [editingId, reactOpenId, confirmDeleteId, onInteractionChange]);

  useEffect(() => {
    setEditingId(null);
    setEditText('');
    setReactOpenId(null);
    setConfirmDeleteId(null);
  }, [activeEnquiryId]);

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
        const displayPreview = lastMsg?.isDeleted
          ? 'This message was deleted'
          : lastMsg?.message || e.message || '';
        return {
          ...e,
          statusLabel,
          lastPreview: displayPreview,
          lastTime: formatWebsiteTime(lastMsg?.createdAt || e.updatedAt || e.createdAt),
          dateStr: formatWebsiteDate(e.updatedAt || e.createdAt),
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
        const hay =
          `${t.sellerName || ''} ${t.productTitle || ''} ${t.productCategory || ''} ${t.lastPreview}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [threads, filterStatus, searchQ]);

  const activeThread = useMemo(() => {
    if (!activeEnquiryId) return null;
    return threads.find((t) => String(t.id) === String(activeEnquiryId)) || null;
  }, [threads, activeEnquiryId]);

  useEffect(() => {
    if (activeThread) {
      setTimeout(() => {
        convScrollRef.current?.scrollToEnd({ animated: true });
      }, 60);
    }
  }, [activeThread?.id, activeThread?.msgs?.length]);

  const handleSend = async (customText) => {
    const text = String(customText ?? replyText).trim();
    if (!text || !activeThread || sending) return;
    setSending(true);
    const ok = await onSendReply?.(activeThread.id, text);
    setSending(false);
    if (ok && !customText) {
      setReplyText('');
    }
  };

  // Screen 2: Single-Thread Conversation View (matches Website Mobile View)
  if (activeThread) {
    const matchedProd = products.find(
      (p) => String(p.id) === String(activeThread.productId)
    );
    const prodImgs = matchedProd ? getProductImages(matchedProd) : [];
    const thumbSource = prodImgs[0]
      ? { uri: prodImgs[0] }
      : activeThread.productImage
        ? { uri: activeThread.productImage }
        : getCategoryFallbackImage(activeThread.productCategory, 0);

    const displayMessages =
      activeThread.msgs.length > 0
        ? activeThread.msgs
        : activeThread.message
          ? [
              {
                id: `${activeThread.id}_init`,
                senderRole: 'BUYER',
                senderName: buyerName,
                message: activeThread.message,
                createdAt: activeThread.createdAt,
              },
            ]
          : [];

    const sellerTitle = activeThread.sellerName || 'Verified Seller';
    const prodTitle = activeThread.productTitle || 'Product';
    const catLabel = activeThread.productCategory || 'Agricultural Produce';

    return (
      <KeyboardAvoidingView
        style={styles.screenWrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        <View style={styles.chatHeaderRow}>
          <TouchableOpacity
            style={styles.backCircleBtn}
            onPress={() => onSelectEnquiry?.(null)}
            activeOpacity={0.8}
            accessibilityLabel="Back to enquiries"
          >
            <Text style={styles.backCircleChevron}>‹</Text>
          </TouchableOpacity>
          <View style={styles.chatHeaderParty}>
            <Text style={styles.chatHeaderSellerTxt} numberOfLines={1}>
              {sellerTitle}
            </Text>
            <PresenceBadge isOnline={Boolean(activeThread.sellerOnline)} />
          </View>
          <TouchableOpacity
            style={styles.viewProductPill}
            onPress={() => {
              if (matchedProd) {
                onOpenProduct?.(matchedProd);
              } else {
                onOpenDiscover?.();
              }
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.viewProductPillTxt}>View Product</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.chatBodyWrap}>
          {/* Product Summary Card */}
          <TouchableOpacity
            style={styles.prodSummaryCard}
            activeOpacity={matchedProd ? 0.85 : 1}
            onPress={() => {
              if (matchedProd) onOpenProduct?.(matchedProd);
            }}
          >
            <View style={styles.prodThumbBox}>
              <Image
                source={thumbSource}
                style={styles.prodThumbImg}
                resizeMode="cover"
              />
            </View>
            <View style={styles.prodInfoCol}>
              <Text style={styles.prodCardTitle} numberOfLines={1}>
                {prodTitle}
              </Text>
              <Text style={styles.prodCardMeta} numberOfLines={2}>
                Category:{' '}
                <Text style={styles.prodCardMetaBold}>{catLabel}</Text>
              </Text>
              <View style={styles.prodUpdRow}>
                <CalendarGlyph color="#2D7A3A" />
                <Text style={styles.prodCardMeta}>
                  Updated:{' '}
                  <Text style={styles.prodCardMetaBold}>
                    {activeThread.dateStr}
                  </Text>
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.prodArrowCircle}
              onPress={() => {
                if (matchedProd) {
                  onOpenProduct?.(matchedProd);
                } else {
                  onOpenDiscover?.();
                }
              }}
              activeOpacity={0.8}
              accessibilityLabel="View product"
            >
              <Text style={styles.prodArrowTxt}>›</Text>
            </TouchableOpacity>
          </TouchableOpacity>

          {/* Conversation Heading */}
          <View style={styles.convTitleRow}>
            <ChatGlyph color="#174B35" />
            <Text style={styles.convTitleTxt}>Enquiry Conversation</Text>
          </View>

          {/* Outer White Conversation Container */}
          <View style={styles.convOuterBox}>
            <ScrollView
              ref={convScrollRef}
              style={styles.convScroll}
              contentContainerStyle={styles.convInner}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {displayMessages.length === 0 ? (
                <Text style={styles.emptyMsgTxt}>
                  No messages yet. Start the conversation below.
                </Text>
              ) : (
                displayMessages.map((m, idx) => {
                  const isBuyer =
                    String(m.senderRole || '').toUpperCase() === 'BUYER';
                  const senderLabel = isBuyer ? buyerName : sellerTitle;
                  const timeLabel = formatWebsiteTime(m.createdAt);
                  const dateKey = getMessageDateKey(m.createdAt);
                  const prevDateKey = idx > 0 ? getMessageDateKey(displayMessages[idx - 1].createdAt) : '';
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
                          styles.msgRow,
                          isBuyer ? styles.msgRowMe : styles.msgRowOther,
                        ]}
                      >
                        <View
                          style={[
                            styles.msgCol,
                            isBuyer ? styles.msgColMe : styles.msgColOther,
                          ]}
                        >
                          <View
                            style={[
                              styles.msgCard,
                              isBuyer ? styles.msgCardMe : styles.msgCardSeller,
                              isDeleted && styles.msgCardDeleted,
                            ]}
                          >
                            <View style={styles.msgHeadRow}>
                              <Text
                                style={[
                                  styles.msgSenderTxt,
                                  { color: isBuyer ? '#11472C' : '#1B5E3A' },
                                ]}
                                numberOfLines={1}
                              >
                                {senderLabel}
                              </Text>
                              <View style={styles.msgTimeWrap}>
                                {Boolean(m.editedAt && !isDeleted) && (
                                  <Text style={styles.editedTagTxt}>Edited</Text>
                                )}
                                <Text style={styles.msgTimeTxt}>{timeLabel}</Text>
                                {isBuyer && !isDeleted && (
                                  <Text style={[styles.dblChkTxt, styles.dblChkBlue]}>
                                    ✓✓
                                  </Text>
                                )}
                              </View>
                            </View>
                            {isDeleted ? (
                              <Text style={styles.msgDeletedTxt}>
                                This message was deleted
                              </Text>
                            ) : (
                              <Text style={styles.msgBodyTxt}>
                                {String(m.message || '')}
                              </Text>
                            )}
                            {!isDeleted && (
                              <ChatReactionsBar
                                reactions={m.reactions}
                                myUserId={currentUserId}
                                onReact={async (emoji) => {
                                  if (!isPersisted || !onReactMessage) return;
                                  await onReactMessage(activeThread.id, m.id, emoji);
                                }}
                              />
                            )}
                          </View>
                          <ChatMessageActions
                            msgId={m.id}
                            isMine={isBuyer}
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
                                activeThread.id,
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
                              await onReactMessage(activeThread.id, m.id, emoji);
                            }}
                            onAskDelete={() => {
                              setEditingId(null);
                              setReactOpenId(null);
                              setConfirmDeleteId(m.id);
                            }}
                            onConfirmDelete={async () => {
                              if (!onDeleteMessage) return;
                              setActionBusy(true);
                              const ok = await onDeleteMessage(activeThread.id, m.id);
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
        </View>

        {/* Bottom Composer */}
        <View style={styles.composerBar}>
          <TextInput
            style={styles.composerInput}
            placeholder="Type a message..."
            placeholderTextColor="#8B9B91"
            value={replyText}
            onChangeText={setReplyText}
            onSubmitEditing={() => handleSend()}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              (!replyText.trim() || sending) && styles.sendBtnDisabled,
            ]}
            disabled={!replyText.trim() || sending}
            onPress={() => handleSend()}
            activeOpacity={0.85}
          >
            <Text style={styles.sendPlaneIcon}>➤</Text>
            <Text style={styles.sendBtnTxt}>{sending ? '...' : 'Send'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // Screen 1: Thread List View + BuyerFooter (matches Website Mobile View)
  return (
    <ScrollView
      style={styles.screenWrap}
      contentContainerStyle={styles.listScrollContent}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.listTopPad}>
        {/* Segmented Filter Pill Bar */}
        <View style={styles.segmentedBar}>
          {[
            { key: 'All', label: `All (${threads.length})` },
            { key: 'Sent', label: `Sent (${sentCount})` },
            { key: 'Responded', label: `Responded (${respCount})` },
          ].map((tab) => {
            const active = filterStatus === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.segBtn, active && styles.segBtnActive]}
                onPress={() => setFilterStatus(tab.key)}
                activeOpacity={0.85}
              >
                <Text
                  style={[styles.segBtnTxt, active && styles.segBtnTxtActive]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Rounded Search Bar */}
        <View style={styles.searchPill}>
          <SearchGlyph color="#586B5E" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by Seller or product"
            placeholderTextColor="#8B9B91"
            value={searchQ}
            onChangeText={setSearchQ}
          />
          {searchQ.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQ('')}>
              <Text style={styles.searchClear}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Thread List Outer White Container */}
        {threads.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Text style={{ fontSize: 24 }}>💬</Text>
            </View>
            <Text style={styles.emptyTitle}>No enquiries yet</Text>
            <Text style={styles.emptySub}>
              Browse verified seller products and start a direct chat.
            </Text>
            <TouchableOpacity
              style={styles.exploreBtn}
              onPress={onOpenDiscover}
              activeOpacity={0.85}
            >
              <Text style={styles.exploreBtnTxt}>Explore Products →</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.listOuterCard}>
            {filteredThreads.length === 0 ? (
              <Text style={styles.noMatchTxt}>No matching chats found.</Text>
            ) : (
              filteredThreads.map((t, idx) => {
                const isResponded = t.statusLabel === 'Responded';
                const isHighlighted = lastHighlightedId
                  ? String(lastHighlightedId) === String(t.id)
                  : idx === 0;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[
                      styles.threadCard,
                      isHighlighted && styles.threadCardHighlighted,
                    ]}
                    activeOpacity={0.82}
                    onPress={() => {
                      setLastHighlightedId(t.id);
                      onSelectEnquiry?.(t.id);
                    }}
                  >
                    <View style={styles.threadStoreIconBox}>
                      <StoreGlyph color="#4F9A2A" />
                      <View
                        style={[
                          styles.avatarPresenceDot,
                          t.sellerOnline ? styles.avatarDotOnline : styles.avatarDotOffline,
                        ]}
                      />
                    </View>
                    <View style={styles.threadBody}>
                      <View style={styles.threadTopRow}>
                        <Text style={styles.threadSellerTxt} numberOfLines={1}>
                          {t.sellerName || 'Verified Seller'}
                        </Text>
                        <Text style={styles.threadTimeTxt}>{t.lastTime}</Text>
                      </View>
                      <Text style={styles.threadProdTxt} numberOfLines={1}>
                        {t.productTitle || 'Product'}
                      </Text>
                      {!!t.lastPreview && (
                        <View style={styles.threadPrevRow}>
                          <Text style={styles.threadPreviewTxt} numberOfLines={1}>
                            {t.lastPreview}
                          </Text>
                          <Text
                            style={[
                              styles.dblChkTxt,
                              isResponded && styles.dblChkBlue,
                            ]}
                          >
                            ✓✓
                          </Text>
                        </View>
                      )}
                      <View style={styles.threadTagRow}>
                        <View
                          style={[
                            styles.statusPill,
                            isResponded
                              ? styles.statusPillResp
                              : styles.statusPillNew,
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusPillTxt,
                              isResponded
                                ? styles.statusPillTxtResp
                                : styles.statusPillTxtNew,
                            ]}
                          >
                            {t.statusLabel}
                          </Text>
                        </View>
                        <View style={styles.catTag}>
                          <Text style={styles.catTagTxt} numberOfLines={1}>
                            {t.productCategory || 'Agricultural Produce'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        )}
      </View>

      <View style={styles.footerWrap}>
        <BuyerFooter
          onOpenDiscover={onOpenDiscover}
          onOpenEnquiries={() => {}}
          onOpenPlan={onOpenPlan}
        />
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

const styles = StyleSheet.create({
  screenWrap: {
    flex: 1,
    backgroundColor: BUYER_THEME.bg,
  },
  listScrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingBottom: 16,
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
  threadSellerTxt: {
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
    maxWidth: '72%',
  },
  catTagTxt: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#174B35',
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
    marginBottom: 16,
    lineHeight: 19,
  },
  exploreBtn: {
    backgroundColor: '#4F9E1E',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  exploreBtnTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  footerWrap: {
    paddingHorizontal: 14,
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
  chatHeaderParty: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chatHeaderSellerTxt: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0B311E',
    flexShrink: 1,
  },
  viewProductPill: {
    backgroundColor: '#174B35',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  viewProductPillTxt: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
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
  prodArrowCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F0F8E8',
    borderWidth: 1,
    borderColor: '#D5E5C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prodArrowTxt: {
    fontSize: 20,
    fontWeight: '700',
    color: '#174B35',
    lineHeight: 22,
    marginTop: -2,
    marginLeft: 1,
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
  msgCardSeller: {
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
