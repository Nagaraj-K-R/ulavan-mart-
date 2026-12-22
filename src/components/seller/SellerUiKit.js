import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  TextInput,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BrandLogo } from '../landing/LandingNavbar';

export const SELLER_GREEN = '#174B35';
export const SELLER_DARK_GREEN = '#0B3C26';
export const SELLER_LIME = '#C5F340';
export const SELLER_CREAM = '#F5F5EB';

/**
 * Pure React Native vector-style UI icons (no external font dependency)
 */
export function SellerIcon({ name, color = SELLER_DARK_GREEN, size = 16 }) {
  const scale = size / 16;

  if (name === 'menu') {
    return (
      <View style={[ic.menuWrap, { transform: [{ scale }] }]}>
        <View style={[ic.menuBar, { backgroundColor: color }]} />
        <View style={[ic.menuBar, { backgroundColor: color }]} />
        <View style={[ic.menuBar, { backgroundColor: color }]} />
      </View>
    );
  }

  if (name === 'mail') {
    return (
      <View style={[ic.mailBox, { borderColor: color, transform: [{ scale }] }]}>
        <View style={[ic.mailFlap, { borderColor: color }]} />
      </View>
    );
  }

  if (name === 'bell') {
    return (
      <View style={[ic.bellWrap, { transform: [{ scale }] }]}>
        <View style={[ic.bellDome, { borderColor: color }]} />
        <View style={[ic.bellRim, { backgroundColor: color }]} />
        <View style={[ic.bellClapper, { backgroundColor: color }]} />
      </View>
    );
  }

  if (name === 'home') {
    return (
      <View style={[ic.homeWrap, { transform: [{ scale }] }]}>
        <View style={[ic.homeRoof, { borderColor: color }]} />
        <View style={[ic.homeBase, { borderColor: color }]} />
      </View>
    );
  }

  if (name === 'box') {
    return (
      <View style={[ic.boxCube, { borderColor: color, transform: [{ scale }] }]}>
        <View style={[ic.boxBand, { backgroundColor: color }]} />
        <View style={[ic.boxSpine, { backgroundColor: color }]} />
      </View>
    );
  }

  if (name === 'shield') {
    return (
      <View style={[ic.shield, { borderColor: color, transform: [{ scale }] }]}>
        <Text style={[ic.shieldCheck, { color }]}>✓</Text>
      </View>
    );
  }

  if (name === 'card') {
    return (
      <View style={[ic.cardBox, { borderColor: color, transform: [{ scale }] }]}>
        <View style={[ic.cardStripe, { backgroundColor: color }]} />
        <View style={[ic.cardChip, { backgroundColor: color }]} />
      </View>
    );
  }

  if (name === 'user') {
    return (
      <View style={[ic.userWrap, { transform: [{ scale }] }]}>
        <View style={[ic.userHead, { borderColor: color }]} />
        <View style={[ic.userBody, { borderColor: color }]} />
      </View>
    );
  }

  if (name === 'phone') {
    return (
      <View style={[ic.phoneWrap, { transform: [{ scale }] }]}>
        <View style={[ic.phoneArc, { borderColor: color }]}>
          <View style={[ic.phoneCapTop, { borderColor: color }]} />
          <View style={[ic.phoneCapBottom, { borderColor: color }]} />
        </View>
      </View>
    );
  }

  if (name === 'eye' || name === 'eye-off') {
    return (
      <View style={[ic.eyeOuter, { borderColor: color, transform: [{ scale }] }]}>
        <View style={[ic.eyePupilRing, { borderColor: color }]} />
        {name === 'eye-off' && <View style={[ic.eyeSlash, { backgroundColor: color }]} />}
      </View>
    );
  }

  if (name === 'search') {
    return (
      <View style={[ic.searchWrap, { transform: [{ scale }] }]}>
        <View style={[ic.searchLens, { borderColor: color }]} />
        <View style={[ic.searchHandle, { backgroundColor: color }]} />
      </View>
    );
  }

  if (name === 'chat') {
    return (
      <View style={[ic.chatBox, { borderColor: color, transform: [{ scale }] }]}>
        <Text style={[ic.chatPlus, { color }]}>+</Text>
      </View>
    );
  }

  if (name === 'trash') {
    return (
      <View style={[ic.trashWrap, { transform: [{ scale }] }]}>
        <View style={[ic.trashLid, { backgroundColor: color }]} />
        <View style={[ic.trashBody, { borderColor: color }]} />
      </View>
    );
  }

  if (name === 'logout') {
    return (
      <View style={[ic.logoutWrap, { transform: [{ scale }] }]}>
        <View style={[ic.logoutDoor, { borderColor: color }]} />
        <View style={[ic.logoutArrow, { backgroundColor: color }]} />
      </View>
    );
  }

  if (name === 'store') {
    return (
      <View style={[ic.storeWrap, { transform: [{ scale }] }]}>
        <View style={[ic.storeRoof, { borderColor: color }]} />
        <View style={[ic.storeBody, { borderColor: color }]}>
          <View style={[ic.storeDoor, { borderColor: color }]} />
        </View>
      </View>
    );
  }

  if (name === 'pin') {
    return (
      <View style={[ic.pinWrap, { transform: [{ scale }] }]}>
        <View style={[ic.pinHead, { borderColor: color }]}>
          <View style={[ic.pinDot, { backgroundColor: color }]} />
        </View>
        <View style={[ic.pinTip, { backgroundColor: color }]} />
      </View>
    );
  }

  if (name === 'doc') {
    return (
      <View style={[ic.docPage, { borderColor: color, transform: [{ scale }] }]}>
        <View style={[ic.docLine, { backgroundColor: color }]} />
        <View style={[ic.docLineShort, { backgroundColor: color }]} />
      </View>
    );
  }

  if (name === 'upload') {
    return (
      <View style={[ic.uploadWrap, { transform: [{ scale }] }]}>
        <View style={[ic.uploadArrowHead, { borderColor: color }]} />
        <View style={[ic.uploadArrowStem, { backgroundColor: color }]} />
        <View style={[ic.uploadTray, { borderColor: color }]} />
      </View>
    );
  }

  if (name === 'download') {
    return (
      <View style={[ic.uploadWrap, { transform: [{ scale }] }]}>
        <View style={[ic.downloadArrowStem, { backgroundColor: color }]} />
        <View style={[ic.downloadArrowHead, { borderColor: color }]} />
        <View style={[ic.uploadTray, { borderColor: color }]} />
      </View>
    );
  }

  if (name === 'save') {
    return (
      <View style={[ic.saveBox, { borderColor: color, transform: [{ scale }] }]}>
        <View style={[ic.saveTop, { borderColor: color }]} />
        <View style={[ic.saveBottom, { borderColor: color }]} />
      </View>
    );
  }

  if (name === 'lock') {
    return (
      <View style={[ic.lockWrap, { transform: [{ scale }] }]}>
        <View style={[ic.lockArc, { borderColor: color }]} />
        <View style={[ic.lockBody, { borderColor: color }]} />
      </View>
    );
  }

  if (name === 'filter') {
    return (
      <View style={[ic.filterWrap, { transform: [{ scale }] }]}>
        <View style={[ic.filterCone, { borderTopColor: color }]} />
        <View style={[ic.filterStem, { backgroundColor: color }]} />
      </View>
    );
  }

  if (name === 'settings' || name === 'cog') {
    return (
      <View style={[ic.gearWrap, { transform: [{ scale }] }]}>
        {['0deg', '45deg', '90deg', '135deg'].map((deg) => (
          <View
            key={deg}
            style={[ic.gearTeethAxis, { transform: [{ rotate: deg }] }]}
          >
            <View style={[ic.gearToothCap, { backgroundColor: color }]} />
            <View style={[ic.gearToothCap, { backgroundColor: color }]} />
          </View>
        ))}
        <View style={[ic.gearRing, { borderColor: color }]}>
          <View style={[ic.gearCenter, { borderColor: color }]} />
        </View>
      </View>
    );
  }

  return <Text style={{ color, fontSize: 13 * scale, fontWeight: '800' }}>↗</Text>;
}

export function StatusPill({ status, compact = false }) {
  if (!status) return null;
  const norm = String(status).trim().toLowerCase();

  let bg = '#F1F3F5';
  let text = '#55606E';
  let border = '#DFE3E6';
  let showCheck = false;

  if (['approved', 'published', 'active', 'available', 'success', 'replied', 'verified'].includes(norm)) {
    bg = '#EAF5EC';
    text = '#1D7446';
    border = '#BEE3C8';
    showCheck = norm === 'active' || norm === 'verified';
  } else if (
    ['under review', 'under_review', 'pending', 'pending review', 'pending payment', 'limited availability', 'submitted', 'new'].includes(norm)
  ) {
    bg = '#FFF6E7';
    text = '#B06D16';
    border = '#FDE0B4';
  } else if (
    ['rejected', 'out of stock', 'failed', 'failed payment', 'suspended', 'suspended or blocked', 'expired', 'expired / unavailable'].includes(norm)
  ) {
    bg = '#FDECEC';
    text = '#C53030';
    border = '#FAC7C7';
  }

  return (
    <View
      style={[
        st.pill,
        { backgroundColor: bg, borderColor: border },
        compact && { paddingHorizontal: 8, paddingVertical: 2 },
      ]}
    >
      <Text style={[st.pillText, { color: text }, compact && { fontSize: 10.5 }]} numberOfLines={1}>
        {showCheck ? `✓ ${status}` : status}
      </Text>
    </View>
  );
}

/**
 * Circular Progress Ring (Matches '365d' visual in SubscriptionBanner)
 */
export function DaysRing({ days = 365 }) {
  return (
    <View style={st.ringOuter}>
      <View style={st.ringInner}>
        <Text style={st.ringText}>{days}d</Text>
      </View>
    </View>
  );
}

export function SellerTopHeader({
  sellerName = 'Seller',
  initials = 'S',
  activeRoute = 'dashboard',
  enquiryCount = 0,
  notificationCount = 0,
  enquiries = [],
  notifications = [],
  onOpenDrawer,
  onNavigate,
  onSwitchRole,
  onLogout,
}) {
  const [openMenu, setOpenMenu] = React.useState(null); // 'enquiries' | 'notifications' | 'profile' | null

  return (
    <>
      <View style={st.topHeader}>
        <View style={st.topLeft}>
          <TouchableOpacity
            onPress={() => onNavigate('dashboard')}
            activeOpacity={0.85}
            style={st.brandPress}
          >
            <BrandLogo style={st.brandLogo} />
            <View style={st.sellerTagLime}>
              <Text style={st.sellerTagLimeText}>SELLER</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={st.topRight}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Buyer enquiries"
            style={st.sellerMailCircleBtn}
            onPress={() => setOpenMenu((cur) => (cur === 'enquiries' ? null : 'enquiries'))}
            activeOpacity={0.8}
          >
            <SellerIcon name="mail" color="#FFFFFF" size={15} />
            {enquiryCount > 0 && (
              <View style={st.iconBadgeAmber}>
                <Text style={st.iconBadgeText}>{enquiryCount}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            style={st.sellerBellCircleBtn}
            onPress={() => setOpenMenu((cur) => (cur === 'notifications' ? null : 'notifications'))}
            activeOpacity={0.8}
          >
            <SellerIcon name="bell" color="#174B35" size={15} />
            {notificationCount > 0 && (
              <View style={st.iconBadgeRed}>
                <Text style={st.iconBadgeText}>{notificationCount}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Profile and settings"
            style={st.sellerAccountPill}
            onPress={() => setOpenMenu((cur) => (cur === 'profile' ? null : 'profile'))}
            activeOpacity={0.8}
          >
            <View style={st.sellerAccountAvatar}>
              <Text style={st.sellerAccountAvatarText}>{initials || 'S'}</Text>
            </View>
            <Text style={st.sellerAccountChevron}>
              {openMenu === 'profile' ? '⌃' : '⌄'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Profile Dropdown Menu (img3) */}
      <Modal
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        visible={openMenu === 'profile'}
        animationType="fade"
        onRequestClose={() => setOpenMenu(null)}
      >
        <Pressable style={st.popoverOverlay} onPress={() => setOpenMenu(null)}>
          <Pressable style={st.sellerProfileMenuCard} onPress={() => {}}>
            <View style={st.sellerProfileMenuHead}>
              <Text style={st.sellerProfileMenuName} numberOfLines={1}>
                {sellerName || 'Seller'}
              </Text>
            </View>

            <View style={st.sellerProfileMenuDivider} />

            {[
              { key: 'subscription', label: 'Subscription', icon: 'lock' },
              { key: 'billing', label: 'Billing', icon: 'card' },
              { key: 'profile', label: 'Profile', icon: 'user' },
              { key: 'settings', label: 'Settings', icon: 'settings' },
            ].map((item) => {
              const isCur = activeRoute === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[
                    st.sellerProfileMenuItem,
                    isCur && st.sellerProfileMenuItemActive,
                  ]}
                  activeOpacity={0.75}
                  onPress={() => {
                    setOpenMenu(null);
                    onNavigate(item.key);
                  }}
                >
                  <SellerIcon name={item.icon} color="#174B35" size={16} />
                  <Text
                    style={[
                      st.sellerProfileMenuItemText,
                      isCur && { fontWeight: '800' },
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <View style={st.sellerProfileMenuDivider} />

            {onSwitchRole && (
              <TouchableOpacity
                style={st.sellerProfileMenuItem}
                activeOpacity={0.75}
                onPress={() => {
                  setOpenMenu(null);
                  onSwitchRole();
                }}
              >
                <SellerIcon name="store" color="#174B35" size={16} />
                <Text style={st.sellerProfileMenuItemText}>Switch to Buyer Portal</Text>
              </TouchableOpacity>
            )}

            {onLogout && (
              <TouchableOpacity
                style={st.sellerProfileMenuItem}
                activeOpacity={0.75}
                onPress={() => {
                  setOpenMenu(null);
                  onLogout();
                }}
              >
                <SellerIcon name="logout" color="#C81E3A" size={16} />
                <Text style={st.sellerProfileLogoutText}>Log out</Text>
              </TouchableOpacity>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Quick Alert / Enquiry Popover Modal */}
      <Modal
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        visible={openMenu === 'enquiries' || openMenu === 'notifications'}
        animationType="fade"
        onRequestClose={() => setOpenMenu(null)}
      >
        <Pressable style={st.popoverOverlay} onPress={() => setOpenMenu(null)}>
          <Pressable style={st.popoverCard} onPress={() => {}}>
            <View style={st.popoverHead}>
              <Text style={st.popoverTitle}>
                {openMenu === 'enquiries' ? 'Buyer enquiries' : 'Notifications'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  const target = openMenu === 'enquiries' ? 'enquiries' : 'notifications';
                  setOpenMenu(null);
                  onNavigate(target);
                }}
              >
                <Text style={st.popoverViewAll}>View all</Text>
              </TouchableOpacity>
            </View>

            <View style={st.popoverBody}>
              {openMenu === 'enquiries' ? (
                enquiries.length === 0 ? (
                  <View style={st.popoverEmpty}>
                    <Text style={st.popoverEmptyTitle}>No buyer enquiries yet</Text>
                    <Text style={st.popoverEmptySub}>
                      Buyer enquiries and bulk quote requests appear here.
                    </Text>
                  </View>
                ) : (
                  enquiries.slice(0, 4).map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={st.popoverRow}
                      onPress={() => {
                        setOpenMenu(null);
                        onNavigate('enquiries');
                      }}
                    >
                      <View style={st.rowBetween}>
                        <Text style={st.popoverRowTitle} numberOfLines={1}>
                          {item.buyerName}
                        </Text>
                        <Text style={st.popoverTime}>{item.timeAgo}</Text>
                      </View>
                      <Text style={st.popoverRowSub} numberOfLines={1}>
                        {item.productName} · {item.message}
                      </Text>
                    </TouchableOpacity>
                  ))
                )
              ) : notifications.length === 0 ? (
                <View style={st.popoverEmpty}>
                  <Text style={st.popoverEmptyTitle}>No unread notifications</Text>
                  <Text style={st.popoverEmptySub}>
                    Listing reviews, payments, and account alerts appear here.
                  </Text>
                </View>
              ) : (
                notifications.slice(0, 4).map((notif) => (
                  <TouchableOpacity
                    key={notif.id}
                    style={st.popoverRow}
                    onPress={() => {
                      setOpenMenu(null);
                      onNavigate('notifications');
                    }}
                  >
                    <View style={st.rowBetween}>
                      <Text style={st.popoverRowTitle} numberOfLines={1}>
                        {notif.title}
                      </Text>
                      <Text style={st.popoverTime}>{notif.time}</Text>
                    </View>
                    <Text style={st.popoverRowSub} numberOfLines={1}>
                      {notif.message}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </View>

            <TouchableOpacity
              style={st.popoverFoot}
              onPress={() => {
                const target = openMenu === 'enquiries' ? 'enquiries' : 'notifications';
                setOpenMenu(null);
                onNavigate(target);
              }}
            >
              <Text style={st.popoverFootText}>
                {openMenu === 'enquiries' ? 'Open enquiry inbox' : 'View all notifications'}
              </Text>
              <Text style={st.popoverFootText}>›</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export function SellerDrawerModal({
  visible,
  activeScreen,
  sellerName = 'Seller',
  sellerType = 'Farmer',
  initials = 'S',
  enquiryCount = 0,
  notificationCount = 0,
  onClose,
  onSelectScreen,
  onSwitchRole,
  onLogout,
}) {
  const navGroups = [
    {
      label: 'WORKSPACE',
      items: [
        { key: 'home', name: 'Home', icon: 'home' },
        { key: 'dashboard', name: 'Dashboard', icon: 'store' },
        { key: 'products', name: 'My products', icon: 'box' },
        { key: 'enquiries', name: 'Buyer enquiries', icon: 'mail', badge: enquiryCount },
      ],
    },
    {
      label: 'ACCOUNT',
      items: [
        { key: 'subscription', name: 'Subscription', icon: 'lock' },
        { key: 'billing', name: 'Billing', icon: 'card' },
        { key: 'notifications', name: 'Notifications', icon: 'bell', badge: notificationCount },
        { key: 'profile', name: 'Profile', icon: 'user' },
        { key: 'settings', name: 'Settings', icon: 'settings' },
      ],
    },
  ];

  if (!visible) return null;

  const roleSubtitle = String(sellerType || 'Seller')
    .toLowerCase()
    .includes('account')
    ? sellerType
    : `${sellerType} Account`;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={st.drawerBackdrop}>
        <View style={st.drawerPanel}>
        {/* Header */}
        <View style={st.drawerHead}>
          <View style={st.drawerBrandRow}>
            <BrandLogo style={st.drawerLogo} />
            <View style={st.drawerSellerPill}>
              <Text style={st.drawerSellerPillText}>SELLER</Text>
            </View>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            onPress={onClose}
            style={st.drawerCloseBtn}
          >
            <Text style={st.drawerCloseText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Navigation Groups */}
        <ScrollView style={st.drawerNav} showsVerticalScrollIndicator={false}>
          {navGroups.map((group) => (
            <View key={group.label} style={st.drawerGroup}>
              <Text style={st.drawerGroupLabel}>{group.label}</Text>
              {group.items.map((item) => {
                const isActive =
                  activeScreen === item.key ||
                  (item.key === 'products' && activeScreen === 'addProduct');
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[st.drawerItem, isActive && st.drawerItemActive]}
                    onPress={() => {
                      onClose();
                      onSelectScreen(item.key);
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={st.drawerItemLeft}>
                      <SellerIcon
                        name={item.icon}
                        color={isActive ? SELLER_DARK_GREEN : '#54754B'}
                        size={15}
                      />
                      <Text
                        style={[
                          st.drawerItemText,
                          isActive && st.drawerItemTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                    </View>
                    {item.badge !== undefined ? (
                      <View
                        style={[
                          st.drawerBadge,
                          isActive ? st.drawerBadgeActive : st.drawerBadgeIdle,
                        ]}
                      >
                        <Text
                          style={[
                            st.drawerBadgeText,
                            isActive && { color: SELLER_LIME },
                          ]}
                        >
                          {item.badge}
                        </Text>
                      </View>
                    ) : isActive ? (
                      <Text style={st.drawerChevron}>›</Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </ScrollView>

        {/* Seller Footer Card */}
        <View style={st.drawerFooter}>
          {onSwitchRole && (
            <TouchableOpacity
              accessibilityRole="button"
              style={st.switchRoleDrawerBtn}
              onPress={() => {
                onClose();
                onSwitchRole();
              }}
              activeOpacity={0.8}
            >
              <Text style={st.switchRoleDrawerText}>🛒 Buyer Portal / Switch Role</Text>
              <Text style={st.switchRoleDrawerText}>›</Text>
            </TouchableOpacity>
          )}
          <View style={st.drawerFooterCard}>
            <View style={st.drawerFooterAvatar}>
              <Text style={st.drawerFooterAvatarText}>{initials || 'S'}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.drawerFooterName} numberOfLines={1}>
                {sellerName}
              </Text>
              <Text style={st.drawerFooterRole} numberOfLines={1}>
                {roleSubtitle}
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Log out"
              onPress={() => {
                onClose();
                onLogout?.();
              }}
              style={st.drawerLogoutBtn}
            >
              <SellerIcon name="logout" color={SELLER_DARK_GREEN} size={14} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <Pressable style={{ flex: 1 }} onPress={onClose} />
      </View>
    </Modal>
  );
}

export function OptionPickerModal({
  visible,
  title,
  options = [],
  selectedValue,
  onSelect,
  onClose,
  searchable = false,
  searchPlaceholder = 'Search...',
  loading = false,
  error = '',
  emptyText = 'No options available.',
  onRetry,
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!visible) setQuery('');
  }, [visible]);

  const normalizedOptions = useMemo(
    () =>
      (Array.isArray(options) ? options : []).map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt
      ),
    [options]
  );

  const filteredOptions = useMemo(() => {
    if (!searchable) return normalizedOptions;
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(
      (item) =>
        String(item.label || '').toLowerCase().includes(q) ||
        String(item.value || '').toLowerCase().includes(q) ||
        String(item.subtitle || '').toLowerCase().includes(q)
    );
  }, [normalizedOptions, searchable, query]);

  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={st.modalShade}>
        <View style={st.modalCard}>
          <View style={st.modalHead}>
            <Text style={st.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={st.modalCloseBtn}>
              <Text style={st.modalCloseText}>✕</Text>
            </TouchableOpacity>
          </View>

          {searchable && (
            <View style={st.modalSearchBox}>
              <TextInput
                style={st.modalSearchInput}
                placeholder={searchPlaceholder}
                placeholderTextColor="#9CA3AF"
                value={query}
                onChangeText={setQuery}
                autoCorrect={false}
              />
            </View>
          )}

          {loading && normalizedOptions.length === 0 && (
            <View style={st.modalStatusRow}>
              <ActivityIndicator size="small" color={SELLER_DARK_GREEN} />
              <Text style={st.modalStatusText}>Loading latest options...</Text>
            </View>
          )}

          {!!error && (
            <View style={st.modalErrorBox}>
              <Text style={st.modalErrorText}>{error}</Text>
              {typeof onRetry === 'function' && (
                <TouchableOpacity style={st.modalRetryBtn} onPress={onRetry}>
                  <Text style={st.modalRetryBtnText}>↻ Retry</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
            {!loading && filteredOptions.length === 0 ? (
              <View style={st.modalEmptyWrap}>
                <Text style={st.modalEmptyText}>
                  {query.trim() ? 'No matching options found.' : emptyText}
                </Text>
                {typeof onRetry === 'function' && !query.trim() && (
                  <TouchableOpacity style={st.modalRetryBtn} onPress={onRetry}>
                    <Text style={st.modalRetryBtnText}>↻ Refresh from Server</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              filteredOptions.map((item, idx) => {
                const active = item.value === selectedValue;
                return (
                  <TouchableOpacity
                    key={`${item.value}-${idx}`}
                    style={[st.modalOption, active && st.modalOptionActive]}
                    onPress={() => {
                      onSelect(item);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          st.modalOptionText,
                          active && st.modalOptionTextActive,
                          item.locked && { color: '#64748B' },
                        ]}
                      >
                        {item.locked ? `🔒 ${item.label} (Pay ₹365 to unlock)` : item.label}
                      </Text>
                      {!!item.subtitle && (
                        <Text style={st.modalOptionSub} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      )}
                    </View>
                    {active && !item.locked && <Text style={st.modalCheck}>✓</Text>}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const ic = StyleSheet.create({
  menuWrap: { width: 16, height: 14, justifyContent: 'space-between' },
  menuBar: { width: 16, height: 2, borderRadius: 1 },
  mailBox: {
    width: 16,
    height: 12,
    borderWidth: 1.6,
    borderRadius: 2.5,
    alignItems: 'center',
    overflow: 'hidden',
  },
  mailFlap: {
    width: 10,
    height: 10,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    transform: [{ rotate: '45deg' }],
    marginTop: -5.5,
  },
  bellWrap: { width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  bellDome: {
    width: 10,
    height: 10,
    borderWidth: 1.6,
    borderBottomWidth: 0,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  bellRim: { width: 13, height: 1.8, borderRadius: 1 },
  bellClapper: { width: 3.5, height: 2, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, marginTop: 1 },
  homeWrap: { width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  homeRoof: {
    width: 10,
    height: 10,
    borderTopWidth: 1.7,
    borderLeftWidth: 1.7,
    transform: [{ rotate: '45deg' }],
    marginBottom: -4,
  },
  homeBase: {
    width: 11,
    height: 8,
    borderLeftWidth: 1.6,
    borderRightWidth: 1.6,
    borderBottomWidth: 1.6,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  boxCube: {
    width: 14,
    height: 14,
    borderWidth: 1.6,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxBand: { position: 'absolute', top: 4.5, left: 0, right: 0, height: 1.4 },
  boxSpine: { position: 'absolute', top: 0, bottom: 0, width: 1.4 },
  shield: {
    width: 14,
    height: 16,
    borderWidth: 1.6,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldCheck: { fontSize: 9, fontWeight: '900', lineHeight: 10 },
  cardBox: {
    width: 16,
    height: 12,
    borderWidth: 1.6,
    borderRadius: 2.5,
    justifyContent: 'space-between',
    paddingBottom: 2,
  },
  cardStripe: { width: '100%', height: 2, marginTop: 2.5 },
  cardChip: { width: 4, height: 2, marginLeft: 2.5, borderRadius: 1 },
  userWrap: { width: 16, height: 16, alignItems: 'center', justifyContent: 'center', gap: 1.5 },
  userHead: { width: 6.5, height: 6.5, borderRadius: 3.5, borderWidth: 1.6 },
  userBody: {
    width: 12,
    height: 5.5,
    borderTopWidth: 1.6,
    borderLeftWidth: 1.6,
    borderRightWidth: 1.6,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  phoneWrap: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneArc: {
    width: 7.5,
    height: 12,
    borderLeftWidth: 1.7,
    borderTopWidth: 1.7,
    borderBottomWidth: 1.7,
    borderTopLeftRadius: 4.5,
    borderBottomLeftRadius: 4.5,
    transform: [{ rotate: '-35deg' }],
  },
  phoneCapTop: {
    position: 'absolute',
    top: -1.7,
    right: -1,
    width: 2.5,
    height: 3.5,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderBottomRightRadius: 1.5,
  },
  phoneCapBottom: {
    position: 'absolute',
    bottom: -1.7,
    right: -1,
    width: 2.5,
    height: 3.5,
    borderRightWidth: 1.5,
    borderTopWidth: 1.5,
    borderTopRightRadius: 1.5,
  },
  eyeOuter: {
    width: 15,
    height: 10,
    borderWidth: 1.5,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyePupilRing: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
    borderWidth: 1.4,
  },
  eyeSlash: {
    position: 'absolute',
    width: 17,
    height: 1.6,
    borderRadius: 1,
    transform: [{ rotate: '-35deg' }],
  },
  searchWrap: { width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  searchLens: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.6, marginRight: 2, marginBottom: 2 },
  searchHandle: {
    width: 5,
    height: 1.8,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }],
    position: 'absolute',
    right: 1,
    bottom: 2,
  },
  chatBox: {
    width: 15,
    height: 13,
    borderWidth: 1.6,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatPlus: { fontSize: 10, fontWeight: '900', lineHeight: 11 },
  trashWrap: { width: 14, height: 15, alignItems: 'center', justifyContent: 'center', gap: 1.5 },
  trashLid: { width: 12, height: 1.8, borderRadius: 1 },
  trashBody: { width: 9.5, height: 10, borderWidth: 1.5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  logoutWrap: { width: 14, height: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  logoutDoor: { width: 7, height: 12, borderLeftWidth: 1.6, borderTopWidth: 1.6, borderBottomWidth: 1.6, borderRadius: 1.5 },
  logoutArrow: { width: 7, height: 1.8, marginLeft: -2, borderRadius: 1 },
  storeWrap: { width: 16, height: 15, alignItems: 'center', justifyContent: 'center' },
  storeRoof: {
    width: 14,
    height: 4.5,
    borderWidth: 1.5,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  storeBody: {
    width: 12,
    height: 8.5,
    borderLeftWidth: 1.5,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderBottomLeftRadius: 1.5,
    borderBottomRightRadius: 1.5,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  storeDoor: {
    width: 4.5,
    height: 4.5,
    borderTopWidth: 1.3,
    borderLeftWidth: 1.3,
    borderRightWidth: 1.3,
  },
  pinWrap: { width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  pinHead: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinDot: { width: 3.5, height: 3.5, borderRadius: 2 },
  pinTip: { width: 2, height: 3.5, marginTop: -1, borderBottomLeftRadius: 1, borderBottomRightRadius: 1 },
  docPage: {
    width: 12,
    height: 15,
    borderWidth: 1.6,
    borderRadius: 2.5,
    paddingHorizontal: 2,
    justifyContent: 'center',
    gap: 2.5,
  },
  docLine: { width: '100%', height: 1.5, borderRadius: 1 },
  docLineShort: { width: '68%', height: 1.5, borderRadius: 1 },
  uploadWrap: { width: 15, height: 14, alignItems: 'center', justifyContent: 'center' },
  uploadArrowHead: {
    width: 6,
    height: 6,
    borderTopWidth: 1.6,
    borderLeftWidth: 1.6,
    transform: [{ rotate: '45deg' }],
    marginBottom: -4,
  },
  uploadArrowStem: { width: 1.7, height: 6.5, marginBottom: 1 },
  downloadArrowStem: { width: 1.7, height: 6.5, marginBottom: -4 },
  downloadArrowHead: {
    width: 6,
    height: 6,
    borderBottomWidth: 1.6,
    borderRightWidth: 1.6,
    transform: [{ rotate: '45deg' }],
    marginBottom: 2,
  },
  uploadTray: {
    width: 12,
    height: 4,
    borderLeftWidth: 1.6,
    borderRightWidth: 1.6,
    borderBottomWidth: 1.6,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  saveBox: {
    width: 14,
    height: 14,
    borderWidth: 1.6,
    borderRadius: 2.5,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 1.5,
  },
  saveTop: { width: 6, height: 3.5, borderWidth: 1.2 },
  saveBottom: { width: 8, height: 4, borderWidth: 1.2 },
  lockWrap: { width: 14, height: 15, alignItems: 'center', justifyContent: 'center' },
  lockArc: {
    width: 7.5,
    height: 5,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderRightWidth: 1.5,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  lockBody: {
    width: 10.5,
    height: 7.5,
    borderWidth: 1.5,
    borderRadius: 2,
    marginTop: -0.5,
  },
  filterWrap: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterCone: {
    width: 14,
    height: 0,
    borderTopWidth: 7,
    borderLeftWidth: 5,
    borderLeftColor: 'transparent',
    borderRightWidth: 5,
    borderRightColor: 'transparent',
  },
  filterStem: {
    width: 4,
    height: 5,
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
  },
  gearWrap: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearTeethAxis: {
    position: 'absolute',
    width: 15.2,
    height: 2.5,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  gearToothCap: {
    width: 2.4,
    height: 2.5,
    borderRadius: 0.7,
  },
  gearRing: {
    width: 11.4,
    height: 11.4,
    borderRadius: 5.7,
    borderWidth: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearCenter: {
    width: 4.8,
    height: 4.8,
    borderRadius: 2.4,
    borderWidth: 1.5,
  },
});

const st = StyleSheet.create({
  topHeader: {
    height: 56,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 20,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  menuBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandPress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandLogo: {
    width: 104,
    height: 32,
  },
  sellerTag: {
    backgroundColor: '#E8F0E3',
    borderWidth: 1,
    borderColor: 'rgba(114, 155, 89, 0.45)',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  sellerTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: SELLER_GREEN,
    letterSpacing: 0.6,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D5DCD4',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconBtnActive: {
    backgroundColor: '#E8F0E3',
    borderColor: '#729B59',
  },
  iconBadgeAmber: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: '#E6A93B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeGreen: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: SELLER_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  avatarBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E8F0E3',
    borderWidth: 1,
    borderColor: 'rgba(114, 155, 89, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: SELLER_GREEN,
  },

  pill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  pillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },

  ringOuter: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 4.5,
    borderColor: SELLER_LIME,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  ringInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },

  popoverOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
    paddingTop: (Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0) + 60,
    paddingHorizontal: 14,
    alignItems: 'flex-end',
  },
  popoverCard: {
    width: '100%',
    maxWidth: 330,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E0D5',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
  popoverHead: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F0ECE4',
    backgroundColor: '#FAF9F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  popoverTitle: { fontSize: 13, fontWeight: '800', color: '#111827' },
  popoverViewAll: { fontSize: 12, fontWeight: '700', color: SELLER_GREEN },
  popoverBody: { maxHeight: 230 },
  popoverEmpty: { paddingHorizontal: 16, paddingVertical: 20, alignItems: 'center', gap: 4 },
  popoverEmptyTitle: { fontSize: 12.5, fontWeight: '700', color: '#374151' },
  popoverEmptySub: { fontSize: 11.5, color: '#6B7280', textAlign: 'center', lineHeight: 17 },
  popoverRow: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F4F1EA',
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  popoverRowTitle: { fontSize: 12, fontWeight: '700', color: '#111827', flex: 1 },
  popoverTime: { fontSize: 10.5, color: '#9CA3AF' },
  popoverRowSub: { fontSize: 11.5, color: '#4B5563', marginTop: 2 },
  popoverFoot: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0ECE4',
    backgroundColor: '#FAF9F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  popoverFootText: { fontSize: 12, fontWeight: '700', color: SELLER_GREEN },

  drawerBackdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
  drawerPanel: {
    width: '78%',
    maxWidth: 300,
    backgroundColor: '#FFFFFF',
    height: '100%',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 44,
    paddingBottom: Platform.OS === 'android' ? 16 : 24,
    borderRightWidth: 1,
    borderRightColor: 'rgba(11, 60, 38, 0.1)',
  },
  drawerHead: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: SELLER_CREAM,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  drawerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  drawerLogo: { width: 126, height: 38 },
  drawerSellerPill: {
    backgroundColor: SELLER_LIME,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  drawerSellerPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: SELLER_DARK_GREEN,
    letterSpacing: 1,
  },
  drawerCloseBtn: { padding: 6 },
  drawerCloseText: { fontSize: 18, color: '#374151', fontWeight: '600' },
  drawerNav: { flex: 1, paddingHorizontal: 12, paddingTop: 14 },
  drawerGroup: { marginBottom: 20, gap: 4 },
  drawerGroupLabel: {
    paddingHorizontal: 10,
    paddingBottom: 6,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: '#54754B',
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
  },
  drawerItemActive: {
    backgroundColor: SELLER_LIME,
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.1)',
  },
  drawerItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  drawerItemText: { fontSize: 13.5, fontWeight: '600', color: '#2A4D36', flexShrink: 1 },
  drawerItemTextActive: { color: SELLER_DARK_GREEN, fontWeight: '800' },
  drawerBadge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  drawerBadgeActive: { backgroundColor: SELLER_DARK_GREEN },
  drawerBadgeIdle: {
    backgroundColor: SELLER_CREAM,
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.1)',
  },
  drawerBadgeText: { fontSize: 11, fontWeight: '800', color: SELLER_DARK_GREEN },
  drawerChevron: { fontSize: 16, fontWeight: '800', color: SELLER_DARK_GREEN },
  drawerFooter: {
    padding: 12,
    paddingBottom: Platform.OS === 'android' ? 28 : 14,
    borderTopWidth: 1,
    borderTopColor: SELLER_CREAM,
    gap: 8,
  },
  switchRoleDrawerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ECF9C4',
    borderWidth: 1,
    borderColor: '#C5E37A',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  switchRoleDrawerText: {
    fontSize: 12,
    fontWeight: '800',
    color: SELLER_DARK_GREEN,
  },
  drawerFooterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 16,
    backgroundColor: SELLER_CREAM,
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.1)',
  },
  drawerFooterAvatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: SELLER_DARK_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerFooterAvatarText: { color: SELLER_LIME, fontSize: 12, fontWeight: '800' },
  drawerFooterName: { fontSize: 12.5, fontWeight: '800', color: SELLER_DARK_GREEN },
  drawerFooterRole: { fontSize: 11, color: '#54754B', fontWeight: '500' },
  drawerLogoutBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalShade: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    maxHeight: '80%',
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0ECE4',
    marginBottom: 6,
  },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  modalCloseBtn: { padding: 4 },
  modalCloseText: { fontSize: 16, color: '#6B7280' },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3EFE6',
    borderRadius: 8,
  },
  modalOptionActive: { backgroundColor: '#EAF5EC' },
  modalOptionText: { fontSize: 13.5, fontWeight: '600', color: '#1F2922' },
  modalOptionTextActive: { color: SELLER_GREEN, fontWeight: '800' },
  modalOptionSub: { fontSize: 11.5, color: '#6B7280', marginTop: 2 },
  modalCheck: { fontSize: 14, fontWeight: '800', color: SELLER_GREEN, marginLeft: 8 },
  modalSearchBox: {
    borderWidth: 1,
    borderColor: '#D6D9CE',
    borderRadius: 10,
    backgroundColor: '#FAF9F5',
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  modalSearchInput: {
    height: 38,
    fontSize: 13.5,
    color: '#1F2922',
  },
  modalStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  modalStatusText: { fontSize: 12.5, color: '#4B5563', fontWeight: '600' },
  modalErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  modalErrorText: { flex: 1, fontSize: 12, color: '#B91C1C', fontWeight: '600' },
  modalRetryBtn: {
    backgroundColor: SELLER_DARK_GREEN,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  modalRetryBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  modalEmptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  modalEmptyText: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
  sellerTagLime: {
    backgroundColor: '#DAFC4B',
    borderWidth: 1,
    borderColor: '#C5E838',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  sellerTagLimeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#174B35',
    letterSpacing: 0.6,
  },
  sellerMailCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#174B35',
    borderWidth: 2,
    borderColor: '#DCEBD4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerBellCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#DAFC4B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeRed: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  sellerAccountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F5FAF1',
    borderWidth: 1,
    borderColor: '#CBE0BF',
    borderRadius: 999,
    paddingLeft: 3,
    paddingRight: 9,
    paddingVertical: 3,
    height: 36,
  },
  sellerAccountAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#174B35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerAccountAvatarText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  sellerAccountChevron: {
    color: '#174B35',
    fontSize: 13,
    fontWeight: '800',
    marginTop: -2,
  },
  sellerProfileMenuCard: {
    width: 238,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCEBD4',
    paddingVertical: 10,
    shadowColor: '#0B311E',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  sellerProfileMenuHead: {
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  sellerProfileMenuName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#113322',
  },
  sellerProfileMenuDivider: {
    height: 1,
    backgroundColor: '#EEF4EA',
    marginVertical: 6,
  },
  sellerProfileMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    marginHorizontal: 8,
    paddingVertical: 11,
    borderRadius: 10,
  },
  sellerProfileMenuItemActive: {
    backgroundColor: '#E9F5E1',
  },
  sellerProfileMenuItemText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#174B35',
  },
  sellerProfileLogoutText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#C81E3A',
  },
});

