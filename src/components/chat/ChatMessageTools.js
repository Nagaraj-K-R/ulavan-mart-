import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export const CHAT_REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '🙏', '✅', '👎', '😢'];

export function getMessageDateKey(dt) {
  if (!dt) return '';
  try {
    const d = new Date(dt);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

export function formatChatDateDivider(dt) {
  if (!dt) return 'Recent';
  try {
    const d = new Date(dt);
    if (Number.isNaN(d.getTime())) return 'Recent';
    const now = new Date();
    const todayKey = getMessageDateKey(now);
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const yestKey = getMessageDateKey(yest);
    const msgKey = getMessageDateKey(d);
    const formatted = d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    if (msgKey === todayKey) return `Today · ${formatted}`;
    if (msgKey === yestKey) return `Yesterday · ${formatted}`;
    return formatted;
  } catch {
    return 'Recent';
  }
}

export function aggregateReactions(reactionsObj, myUserId) {
  if (!reactionsObj || typeof reactionsObj !== 'object' || Array.isArray(reactionsObj)) {
    return [];
  }
  const counts = {};
  const myId = String(myUserId || '').trim();
  for (const [uid, emoji] of Object.entries(reactionsObj)) {
    const clean = String(emoji || '').trim();
    if (!clean) continue;
    if (!counts[clean]) counts[clean] = { emoji: clean, count: 0, mine: false };
    counts[clean].count += 1;
    if (myId && String(uid) === myId) counts[clean].mine = true;
  }
  return Object.values(counts);
}

export function ChatDateDivider({ label }) {
  return (
    <View style={st.dateDividerRow}>
      <View style={st.dateDividerLine} />
      <View style={st.dateDividerPill}>
        <Text style={st.dateDividerTxt}>{label}</Text>
      </View>
      <View style={st.dateDividerLine} />
    </View>
  );
}

export function PresenceBadge({ isOnline = false }) {
  return (
    <View style={[st.presencePill, isOnline ? st.presencePillOn : st.presencePillOff]}>
      <View style={[st.presenceDot, isOnline ? st.presenceDotOn : st.presenceDotOff]} />
      <Text style={[st.presenceTxt, isOnline ? st.presenceTxtOn : st.presenceTxtOff]}>
        {isOnline ? 'Online' : 'Offline'}
      </Text>
    </View>
  );
}

export function ChatReactionsBar({ reactions, myUserId, onReact }) {
  const grouped = aggregateReactions(reactions, myUserId);
  if (grouped.length === 0) return null;
  return (
    <View style={st.reactChipsRow}>
      {grouped.map((g) => (
        <TouchableOpacity
          key={g.emoji}
          style={[st.reactChip, g.mine && st.reactChipMine]}
          onPress={() => onReact?.(g.emoji)}
          activeOpacity={0.75}
        >
          <Text style={st.reactChipEmoji}>{g.emoji}</Text>
          <Text style={[st.reactChipCount, g.mine && st.reactChipCountMine]}>
            {g.count}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export function ChatMessageActions({
  msgId,
  isMine,
  isDeleted,
  isPersisted,
  editText,
  editingId,
  reactOpenId,
  confirmDeleteId,
  busy,
  onStartEdit,
  onChangeEditText,
  onSaveEdit,
  onCancelEdit,
  onToggleReactPicker,
  onPickReact,
  onAskDelete,
  onConfirmDelete,
  onCancelDelete,
}) {
  if (isDeleted || !isPersisted) return null;

  const isEditing = String(editingId) === String(msgId);
  const isReactOpen = String(reactOpenId) === String(msgId);
  const isConfirmDel = String(confirmDeleteId) === String(msgId);

  return (
    <View style={st.actionsWrap}>
      {isEditing && (
        <View style={st.editBox}>
          <TextInput
            style={st.editInput}
            value={editText}
            onChangeText={onChangeEditText}
            multiline
            placeholder="Edit message..."
            placeholderTextColor="#8B9B91"
          />
          <View style={st.editBtnsRow}>
            <TouchableOpacity
              style={[st.miniBtn, st.miniBtnSave, busy && st.btnDisabled]}
              disabled={busy || !String(editText || '').trim()}
              onPress={onSaveEdit}
            >
              <Text style={st.miniBtnSaveTxt}>{busy ? 'Saving...' : 'Save'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={st.miniBtn} onPress={onCancelEdit} disabled={busy}>
              <Text style={st.miniBtnTxt}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {isReactOpen && (
        <View style={st.emojiBar}>
          {CHAT_REACTION_EMOJIS.map((emoji) => (
            <TouchableOpacity
              key={emoji}
              style={st.emojiBtn}
              onPress={() => onPickReact?.(emoji)}
              activeOpacity={0.7}
            >
              <Text style={st.emojiTxt}>{emoji}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {isConfirmDel ? (
        <View style={[st.confirmRow, isMine && st.rowEnd]}>
          <Text style={st.confirmTxt}>Delete?</Text>
          <TouchableOpacity
            style={[st.miniBtn, st.miniBtnDel, busy && st.btnDisabled]}
            disabled={busy}
            onPress={onConfirmDelete}
          >
            <Text style={st.miniBtnSaveTxt}>{busy ? '...' : 'Yes'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={st.miniBtn} onPress={onCancelDelete} disabled={busy}>
            <Text style={st.miniBtnTxt}>No</Text>
          </TouchableOpacity>
        </View>
      ) : (
        !isEditing && (
          <View style={[st.actionLinksRow, isMine && st.rowEnd]}>
            <TouchableOpacity
              style={st.iconActBtn}
              onPress={onToggleReactPicker}
              activeOpacity={0.75}
              accessibilityLabel="React to message"
            >
              <Text style={st.iconActTxt}>☺</Text>
            </TouchableOpacity>
            {isMine && (
              <>
                <TouchableOpacity
                  style={st.iconActBtn}
                  onPress={onStartEdit}
                  activeOpacity={0.75}
                  accessibilityLabel="Edit message"
                >
                  <Text style={st.iconActTxt}>✎</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[st.iconActBtn, st.iconActBtnDanger]}
                  onPress={onAskDelete}
                  activeOpacity={0.75}
                  accessibilityLabel="Delete message"
                >
                  <Text style={[st.iconActTxt, st.iconActDangerTxt]}>🗑</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )
      )}
    </View>
  );
}

const st = StyleSheet.create({
  dateDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 6,
  },
  dateDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E1EED8',
  },
  dateDividerPill: {
    backgroundColor: '#F3F9EE',
    borderWidth: 1,
    borderColor: '#D5E5C7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  dateDividerTxt: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#3C5947',
  },
  presencePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
  },
  presencePillOn: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  presencePillOff: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  presenceDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
  },
  presenceDotOn: {
    backgroundColor: '#16A34A',
  },
  presenceDotOff: {
    backgroundColor: '#9CA3AF',
  },
  presenceTxt: {
    fontSize: 10,
    fontWeight: '700',
  },
  presenceTxtOn: {
    color: '#15803D',
  },
  presenceTxtOff: {
    color: '#6B7280',
  },
  reactChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 6,
  },
  reactChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    backgroundColor: '#F8FBF6',
    borderWidth: 1,
    borderColor: '#D6E8CA',
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  reactChipMine: {
    backgroundColor: '#DCFCE7',
    borderColor: '#4F9E1E',
  },
  reactChipEmoji: {
    fontSize: 12,
  },
  reactChipCount: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#3C5947',
  },
  reactChipCountMine: {
    color: '#11472C',
  },
  actionsWrap: {
    marginTop: 4,
    gap: 4,
  },
  rowEnd: {
    justifyContent: 'flex-end',
  },
  actionLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  iconActBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F6FAF3',
    borderWidth: 1,
    borderColor: '#DCE8D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActTxt: {
    fontSize: 12,
    color: '#3E5A48',
    lineHeight: 14,
  },
  iconActBtnDanger: {
    borderColor: '#F3D2D2',
    backgroundColor: '#FFF7F7',
  },
  iconActDangerTxt: {
    fontSize: 11,
    color: '#B91C1C',
  },
  emojiBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D5E5C7',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  emojiBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  emojiTxt: {
    fontSize: 15,
  },
  editBox: {
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#B7DB9E',
    borderRadius: 10,
    padding: 8,
  },
  editInput: {
    fontSize: 12.5,
    color: '#152B1E',
    minHeight: 36,
    paddingVertical: 2,
  },
  editBtnsRow: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'flex-end',
  },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  confirmTxt: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B91C1C',
  },
  miniBtn: {
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  miniBtnSave: {
    backgroundColor: '#174B35',
    borderColor: '#174B35',
  },
  miniBtnDel: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  miniBtnTxt: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#374151',
  },
  miniBtnSaveTxt: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  btnDisabled: {
    opacity: 0.55,
  },
});

