import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  DaysRing,
  SELLER_CREAM,
  SELLER_DARK_GREEN,
  SELLER_LIME,
  SellerIcon,
  StatusPill,
} from './SellerUiKit';
import { buildPipelineStages, parseValidDate } from '../../services/sellerPortalApi';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildRealAnalyticsSeries({
  range = '7D',
  products = [],
  enquiries = [],
  dashboardData = null,
}) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const MS_PER_DAY = 24 * 60 * 60 * 1000;

  let buckets = [];
  if (range === '7D') {
    for (let offset = 6; offset >= 0; offset--) {
      const start = todayStart - offset * MS_PER_DAY;
      const end = start + MS_PER_DAY - 1;
      const d = new Date(start);
      buckets.push({
        label: WEEKDAYS[d.getDay()],
        start,
        end,
        views: 0,
        enquiries: 0,
        listings: 0,
      });
    }
  } else if (range === '30D') {
    for (let w = 0; w < 4; w++) {
      const startOffset = w === 0 ? 29 : (3 - w) * 7 + 6;
      const endOffset = (3 - w) * 7;
      const start = todayStart - startOffset * MS_PER_DAY;
      const end = todayStart - endOffset * MS_PER_DAY + MS_PER_DAY - 1;
      buckets.push({
        label: `W${w + 1}`,
        start,
        end,
        views: 0,
        enquiries: 0,
        listings: 0,
      });
    }
  } else {
    // 12M grouped into 6 consecutive 2-month periods ending this month
    for (let p = 5; p >= 0; p--) {
      const endMonthIdx = now.getMonth() - p * 2;
      const startDate = new Date(now.getFullYear(), endMonthIdx - 1, 1);
      const endDate = new Date(now.getFullYear(), endMonthIdx + 1, 0, 23, 59, 59, 999);
      buckets.push({
        label: MONTHS[((endMonthIdx % 12) + 12) % 12],
        start: startDate.getTime(),
        end: endDate.getTime(),
        views: 0,
        enquiries: 0,
        listings: 0,
      });
    }
  }

  const placeInBucket = (dateVal, updater) => {
    const parsed = parseValidDate(dateVal);
    if (!parsed) return;
    const ts = parsed.getTime();
    for (const b of buckets) {
      if (ts >= b.start && ts <= b.end) {
        updater(b);
        return;
      }
    }
  };

  for (const prod of products) {
    const pViews = Number(prod?.views ?? prod?.raw?.views ?? prod?.raw?.viewCount ?? 0) || 0;
    const createdAt = prod?.createdAt || prod?.raw?.createdAt;
    placeInBucket(createdAt, (b) => {
      b.listings += 1;
      b.views += pViews;
    });
  }

  for (const enq of enquiries) {
    const createdAt = enq?.createdAt || enq?.raw?.createdAt;
    placeInBucket(createdAt, (b) => {
      b.enquiries += 1;
    });
  }

  const backendSeries = dashboardData?.analytics?.[range];
  if (Array.isArray(backendSeries) && backendSeries.length > 0) {
    buckets = backendSeries.map((pt, idx) => ({
      label: pt.label || buckets[idx]?.label || `${idx + 1}`,
      views: Number(pt.views ?? pt.count ?? 0) || 0,
      enquiries: Number(pt.enquiries ?? 0) || 0,
      listings: Number(pt.listings ?? buckets[idx]?.listings ?? 0) || 0,
    }));
  } else {
    const backendTotalViews = Number(
      dashboardData?.stats?.totalViews ??
        dashboardData?.totalViews ??
        dashboardData?.views ??
        0
    );
    const bucketViewsSum = buckets.reduce((acc, b) => acc + b.views, 0);
    if (backendTotalViews > bucketViewsSum && buckets.length > 0) {
      buckets[buckets.length - 1].views += backendTotalViews - bucketViewsSum;
    }
  }

  return buckets;
}

function PerformanceChartCard({
  products = [],
  enquiries = [],
  dashboardData = null,
}) {
  const [range, setRange] = useState('7D');
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [plotWidth, setPlotWidth] = useState(260);

  const totalProducts = products.length;
  const totalEnquiries = enquiries.length;

  const buckets = buildRealAnalyticsSeries({
    range,
    products,
    enquiries,
    dashboardData,
  });

  const totalViews = buckets.reduce((sum, b) => sum + b.views, 0);
  const rangeEnquiries = buckets.reduce((sum, b) => sum + b.enquiries, 0);
  const values = buckets.map((b) =>
    totalViews > 0 ? b.views : rangeEnquiries > 0 ? b.enquiries : b.listings
  );

  const maxVal = Math.max(4, ...values);

  const chartHeight = 112;
  const padX = 14;
  const padY = 14;
  const innerW = Math.max(40, plotWidth - padX * 2);
  const innerH = chartHeight - padY * 2;

  const points = buckets.map((b, idx) => {
    const val = values[idx];
    const x = padX + (idx / Math.max(1, buckets.length - 1)) * innerW;
    const y = padY + innerH - (val / maxVal) * innerH;
    return {
      x,
      y,
      val,
      views: b.views,
      enq: b.enquiries,
      listings: b.listings,
      label: b.label,
    };
  });

  return (
    <View style={s.card}>
      <View style={s.cardHeadWrap}>
        <View>
          <Text style={s.kicker}>ANALYTICS OVERVIEW</Text>
          <View style={s.chartTitleRow}>
            <Text style={s.sectionTitle}>Storefront Performance</Text>
            <View style={s.readyBadge}>
              <Text style={s.readyBadgeText}>
                ↗ {totalProducts > 0 || totalEnquiries > 0 || totalViews > 0 ? 'Live' : 'Ready'}
              </Text>
            </View>
          </View>
        </View>

        <View style={s.rangeSwitch}>
          {['7D', '30D', '12M'].map((key) => {
            const activeRange = range === key;
            return (
              <TouchableOpacity
                key={key}
                style={[s.rangeBtn, activeRange && s.rangeBtnActive]}
                onPress={() => {
                  setRange(key);
                  setSelectedIdx(null);
                }}
              >
                <Text style={[s.rangeText, activeRange && s.rangeTextActive]}>
                  {key}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Summary Stats */}
      <View style={s.summaryStatsRow}>
        <View style={s.statItem}>
          <View style={[s.statIconBox, { backgroundColor: SELLER_CREAM }]}>
            <SellerIcon name="eye" color={SELLER_DARK_GREEN} size={15} />
          </View>
          <View>
            <Text style={s.statLabel}>Listing Views</Text>
            <Text style={s.statNum}>{totalViews}</Text>
          </View>
        </View>

        <View style={s.verticalDivider} />

        <View style={s.statItem}>
          <View style={[s.statIconBox, { backgroundColor: 'rgba(197, 243, 64, 0.45)' }]}>
            <SellerIcon name="mail" color={SELLER_DARK_GREEN} size={15} />
          </View>
          <View>
            <Text style={s.statLabel}>Direct Enquiries</Text>
            <Text style={s.statNum}>{totalEnquiries}</Text>
          </View>
        </View>
      </View>

      {/* Chart Area */}
      <View
        style={s.chartCanvas}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 40) setPlotWidth(w);
        }}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => (
          <View
            key={idx}
            style={[
              s.gridLine,
              {
                top: padY + innerH * t,
                left: padX,
                right: padX,
              },
            ]}
          />
        ))}

        {/* Connecting Segments */}
        {points.slice(0, -1).map((pt, idx) => {
          const next = points[idx + 1];
          const dx = next.x - pt.x;
          const dy = next.y - pt.y;
          const len = Math.hypot(dx, dy);
          const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          const midX = (pt.x + next.x) / 2;
          const midY = (pt.y + next.y) / 2;
          return (
            <View
              key={`seg-${idx}`}
              style={{
                position: 'absolute',
                left: midX - len / 2,
                top: midY - 1.25,
                width: len,
                height: 2.5,
                borderRadius: 2,
                backgroundColor: SELLER_DARK_GREEN,
                transform: [{ rotate: `${angle}deg` }],
              }}
            />
          );
        })}

        {/* Plot Points */}
        {points.map((pt, idx) => {
          const isSel = selectedIdx === idx;
          return (
            <TouchableOpacity
              key={`${pt.label}-${idx}`}
              onPress={() => setSelectedIdx(isSel ? null : idx)}
              style={{
                position: 'absolute',
                left: pt.x - 14,
                top: 0,
                width: 28,
                height: chartHeight,
                alignItems: 'center',
              }}
              activeOpacity={0.8}
            >
              <View
                style={{
                  position: 'absolute',
                  top: pt.y - (isSel ? 5.5 : 3.5),
                  width: isSel ? 11 : 7,
                  height: isSel ? 11 : 7,
                  borderRadius: 6,
                  backgroundColor: isSel ? SELLER_LIME : SELLER_DARK_GREEN,
                  borderWidth: isSel ? 2 : 0,
                  borderColor: SELLER_DARK_GREEN,
                }}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      {/* X-Axis Labels */}
      <View style={s.xAxisRow}>
        {buckets.map((bucket, idx) => (
          <TouchableOpacity
            key={`${bucket.label}-${idx}`}
            onPress={() => setSelectedIdx(selectedIdx === idx ? null : idx)}
          >
            <Text
              style={[
                s.xAxisText,
                selectedIdx === idx && { color: SELLER_DARK_GREEN, fontWeight: '800' },
              ]}
            >
              {bucket.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {selectedIdx !== null && points[selectedIdx] && (
        <View style={s.tooltipBar}>
          <Text style={s.tooltipText}>
            {points[selectedIdx].label}: {points[selectedIdx].views} views ·{' '}
            {points[selectedIdx].enq} enquiries · {points[selectedIdx].listings} listings
          </Text>
        </View>
      )}

      {(totalProducts === 0 || (totalViews === 0 && totalEnquiries === 0)) && (
        <View style={s.chartNoteBox}>
          <Text style={s.chartNoteLeft}>
            {totalProducts === 0
              ? 'Analytics update live once your first product is published.'
              : 'Live data synced — buyer views and enquiries will appear here.'}
          </Text>
          <Text style={s.chartNoteRight}>
            {totalProducts === 0
              ? '0 live listings'
              : `${totalProducts} listing${totalProducts === 1 ? '' : 's'}`}
          </Text>
        </View>
      )}
    </View>
  );
}

export default function SellerDashboardView({
  profile,
  products = [],
  enquiries = [],
  notifications = [],
  dashboardData = null,
  onNavigate,
  onNavigateProductsWithStatus,
  onSwitchRole,
}) {
  const [activityTab, setActivityTab] = useState('enquiries');

  const { publishedCount, liveCount, stages } = buildPipelineStages(products);
  const newEnqCount = enquiries.filter((e) => e.status === 'New').length;
  const repliedEnqCount = enquiries.filter((e) => e.status === 'Replied').length;
  const daysRemaining = profile?.subscription?.daysRemaining ?? 365;
  const subStatus = profile?.subscription?.status || 'Active';
  const totalAmount = profile?.subscription?.totalAmount ?? 365;
  const unlockedCount = Array.isArray(profile?.unlockedCategories)
    ? profile.unlockedCategories.filter(Boolean).length
    : 0;

  const checklist = [
    {
      key: 'profile',
      label: 'Account verified',
      done: Boolean(profile?.accountVerified),
      target: 'profile',
    },
    {
      key: 'pass',
      label: 'Annual seller pass active',
      done: subStatus === 'Active' && daysRemaining > 0,
      target: 'subscription',
    },
    {
      key: 'addProduct',
      label: 'Add first crop listing',
      done: products.length > 0,
      target: 'addProduct',
    },
    {
      key: 'publishProduct',
      label: 'Publish live to marketplace',
      done: liveCount > 0,
      target: products.length > 0 ? 'products' : 'addProduct',
    },
  ];
  const doneCount = checklist.filter((c) => c.done).length;
  const readinessPct = Math.round((doneCount / checklist.length) * 100);

  return (
    <View style={s.container}>
      {/* Page Title & Role Switcher */}
      <View style={s.pageHeader}>
        <Text style={s.pageTitle}>Dashboard</Text>
        <Text style={s.pageSubtitle}>Storefront overview &amp; performance</Text>
        <TouchableOpacity
          accessibilityRole="button"
          style={s.switchRoleBtn}
          onPress={onSwitchRole}
          activeOpacity={0.8}
        >
          <Text style={s.switchRoleText}>Switch role</Text>
        </TouchableOpacity>
      </View>

      {/* Storefront Hero Banner Card */}
      <View style={s.heroCard}>
        <View style={s.heroTopRow}>
          <View style={s.verifiedPill}>
            <View style={s.verifiedDot} />
            <Text style={s.verifiedPillText}>
              VERIFIED {String(profile?.sellerType || 'FARMER').toUpperCase()}
            </Text>
          </View>
          <Text style={s.heroLiveText}>· Storefront Live</Text>
        </View>

        <Text style={s.heroHeading}>
          Welcome back, {profile?.businessName || profile?.ownerName || 'Seller'}
        </Text>

        <Text style={s.heroDesc}>
          {products.length === 0
            ? 'Your seller account is verified and ready. Add your first agricultural product to start receiving buyer enquiries.'
            : `You have ${products.length} product listing${
                products.length === 1 ? '' : 's'
              } active in your storefront.`}
        </Text>

        <View style={s.heroChecks}>
          <Text style={s.heroCheckRow}>
            <Text style={s.heroCheckMark}>✓  </Text>0% Middleman Margin
          </Text>
          <Text style={s.heroCheckRow}>
            <Text style={s.heroCheckMark}>✓  </Text>
            {subStatus === 'Pending Payment'
              ? 'Annual Pass Pending Payment'
              : daysRemaining <= 0 || subStatus === 'Expired'
                ? 'Annual Pass Expired (0 days left)'
                : `Annual Pass Active (${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} left)`}
          </Text>
        </View>

        <TouchableOpacity
          style={s.managePlanCard}
          onPress={() => onNavigate('subscription')}
          activeOpacity={0.85}
        >
          <DaysRing days={daysRemaining} />
          <View style={{ flex: 1 }}>
            <Text style={s.managePlanTitle}>Manage Plan</Text>
            <Text style={s.managePlanPrice}>₹{totalAmount} / year</Text>
          </View>
          <View style={s.manageArrowCircle}>
            <Text style={s.manageArrowText}>↗</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.addProductHeroBtn}
          onPress={() => onNavigate('addProduct')}
          activeOpacity={0.88}
        >
          <Text style={s.addProductHeroText}>+  Add Product</Text>
        </TouchableOpacity>
      </View>

      {/* 2x2 Bento KPI Metric Cards */}
      <View style={s.kpiGrid}>
        {/* Account Status */}
        <TouchableOpacity
          style={s.kpiCard}
          onPress={() => onNavigate('profile')}
          activeOpacity={0.85}
        >
          <View style={s.kpiTop}>
            <View style={[s.kpiIconBox, { backgroundColor: SELLER_CREAM }]}>
              <SellerIcon name="shield" color={SELLER_DARK_GREEN} size={16} />
            </View>
            <View style={s.kpiArrowBtn}>
              <Text style={s.kpiArrowText}>↗</Text>
            </View>
          </View>
          <Text style={s.kpiLabel}>Account Status</Text>
          <View style={s.kpiStatusPill}>
            <Text style={s.kpiStatusText}>✓ {profile?.accountStatus || 'Active'}</Text>
          </View>
          <Text style={s.kpiSub} numberOfLines={1}>
            {unlockedCount > 0
              ? `${unlockedCount} unlocked ${unlockedCount === 1 ? 'category' : 'categories'}`
              : 'Verified seller account'}
          </Text>
        </TouchableOpacity>

        {/* Subscription */}
        <TouchableOpacity
          style={s.kpiCard}
          onPress={() => onNavigate('subscription')}
          activeOpacity={0.85}
        >
          <View style={s.kpiTop}>
            <View style={[s.kpiIconBox, { backgroundColor: 'rgba(197, 243, 64, 0.45)' }]}>
              <SellerIcon name="card" color={SELLER_DARK_GREEN} size={16} />
            </View>
            <View style={s.kpiArrowBtn}>
              <Text style={s.kpiArrowText}>↗</Text>
            </View>
          </View>
          <Text style={s.kpiLabel}>Subscription</Text>
          <View style={s.kpiStatusPill}>
            <Text style={s.kpiStatusText}>
              ✓ {subStatus}
            </Text>
          </View>
          <Text style={s.kpiSub} numberOfLines={1}>
            ₹{totalAmount} / year · {daysRemaining}d left
          </Text>
        </TouchableOpacity>

        {/* Total Products */}
        <TouchableOpacity
          style={s.kpiCard}
          onPress={() => onNavigate('products')}
          activeOpacity={0.85}
        >
          <View style={s.kpiTop}>
            <View style={[s.kpiIconBox, { backgroundColor: SELLER_CREAM }]}>
              <SellerIcon name="box" color={SELLER_DARK_GREEN} size={16} />
            </View>
            <View style={s.kpiArrowBtn}>
              <Text style={s.kpiArrowText}>↗</Text>
            </View>
          </View>
          <Text style={s.kpiLabel}>Total Products</Text>
          <Text style={s.kpiBigNum}>{products.length}</Text>
          <Text style={s.kpiSub} numberOfLines={1}>
            {liveCount > 0 ? `${liveCount} live` : `${publishedCount} published live`}
          </Text>
        </TouchableOpacity>

        {/* Buyer Enquiries */}
        <TouchableOpacity
          style={s.kpiCard}
          onPress={() => onNavigate('enquiries')}
          activeOpacity={0.85}
        >
          <View style={s.kpiTop}>
            <View style={[s.kpiIconBox, { backgroundColor: 'rgba(197, 243, 64, 0.45)' }]}>
              <SellerIcon name="mail" color={SELLER_DARK_GREEN} size={16} />
            </View>
            <View style={s.kpiArrowBtn}>
              <Text style={s.kpiArrowText}>↗</Text>
            </View>
          </View>
          <Text style={s.kpiLabel}>Buyer Enquiries</Text>
          <Text style={s.kpiBigNum}>{enquiries.length}</Text>
          <Text style={s.kpiSub} numberOfLines={1}>
            {newEnqCount === 0 && repliedEnqCount > 0
              ? `${repliedEnqCount} replied`
              : `${newEnqCount} awaiting response`}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Storefront Performance Analytics Chart */}
      <PerformanceChartCard
        products={products}
        enquiries={enquiries}
        dashboardData={dashboardData}
      />

      {/* Catalog Pipeline */}
      <View style={s.card}>
        <View style={s.pipelineHead}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.kicker}>CATALOG PIPELINE</Text>
            <Text style={s.sectionTitle}>Product Listings by Stage</Text>
          </View>
          <TouchableOpacity
            style={s.manageAllBtn}
            onPress={() => onNavigate('products')}
            activeOpacity={0.8}
          >
            <Text style={s.manageAllText}>Manage all</Text>
            <View style={s.manageAllCircle}>
              <Text style={s.manageAllCircleText}>↗</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={s.stageGrid}>
          {stages.map((stage) => {
            const isLime = stage.tone === 'lime';
            return (
              <TouchableOpacity
                key={stage.key}
                style={[
                  s.stageCard,
                  isLime && s.stageCardLime,
                ]}
                onPress={() => onNavigateProductsWithStatus(stage.filterStatus)}
                activeOpacity={0.8}
              >
                <View style={s.stageHeadRow}>
                  <View
                    style={[
                      s.stageDot,
                      { backgroundColor: stage.dotColor || '#6B7280' },
                    ]}
                  />
                  <Text style={s.stageTitle}>{stage.label}</Text>
                </View>
                <Text style={s.stageCount}>{stage.count}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Onboarding Storefront Setup Readiness */}
      <View style={s.card}>
        <View style={s.rowBetween}>
          <View>
            <Text style={s.kicker}>ONBOARDING</Text>
            <Text style={s.sectionTitle}>Storefront Setup</Text>
          </View>
          <View style={s.pctPill}>
            <Text style={s.pctPillText}>{readinessPct}%</Text>
          </View>
        </View>

        <View style={s.progressTrack}>
          <View style={[s.progressFill, { width: `${readinessPct}%` }]} />
        </View>

        <View style={s.checkList}>
          {checklist.map((item) => (
            <TouchableOpacity
              key={item.key}
              style={s.checkRow}
              onPress={() => onNavigate(item.target)}
              activeOpacity={0.8}
            >
              <View style={s.checkLeft}>
                {item.done ? (
                  <View style={s.checkCircleDone}>
                    <Text style={s.checkMarkText}>✓</Text>
                  </View>
                ) : (
                  <View style={s.checkCircleTodo} />
                )}
                <Text
                  style={[s.checkLabel, item.done && s.checkLabelDone]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </View>
              <View
                style={[
                  s.checkArrowCircle,
                  !item.done && { backgroundColor: SELLER_DARK_GREEN },
                ]}
              >
                <Text
                  style={[
                    s.checkArrowText,
                    !item.done && { color: '#FFFFFF' },
                  ]}
                >
                  ↗
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Unified Activity Feed (Enquiries & Alerts) */}
      <View style={s.card}>
        <View style={s.rowBetween}>
          <View style={s.activityTabs}>
            <TouchableOpacity
              style={[
                s.activityTabBtn,
                activityTab === 'enquiries' && s.activityTabActive,
              ]}
              onPress={() => setActivityTab('enquiries')}
            >
              <SellerIcon
                name="mail"
                color={activityTab === 'enquiries' ? '#FFFFFF' : '#4E6D45'}
                size={13}
              />
              <Text
                style={[
                  s.activityTabText,
                  activityTab === 'enquiries' && s.activityTabTextActive,
                ]}
              >
                Enquiries
              </Text>
              <View
                style={[
                  s.activityCountBadge,
                  activityTab === 'enquiries' && { backgroundColor: SELLER_LIME },
                ]}
              >
                <Text style={s.activityCountText}>{enquiries.length}</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                s.activityTabBtn,
                activityTab === 'alerts' && s.activityTabActive,
              ]}
              onPress={() => setActivityTab('alerts')}
            >
              <SellerIcon
                name="bell"
                color={activityTab === 'alerts' ? '#FFFFFF' : '#4E6D45'}
                size={13}
              />
              <Text
                style={[
                  s.activityTabText,
                  activityTab === 'alerts' && s.activityTabTextActive,
                ]}
              >
                Alerts
              </Text>
              <View
                style={[
                  s.activityCountBadge,
                  activityTab === 'alerts' && { backgroundColor: SELLER_LIME },
                ]}
              >
                <Text style={s.activityCountText}>{notifications.length}</Text>
              </View>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() =>
              onNavigate(activityTab === 'enquiries' ? 'enquiries' : 'notifications')
            }
          >
            <Text style={s.viewAllText}>View all</Text>
          </TouchableOpacity>
        </View>

        {activityTab === 'enquiries' ? (
          enquiries.length === 0 ? (
            <View style={s.emptyActivityBox}>
              <View style={s.emptyIconCircle}>
                <SellerIcon name="chat" color={SELLER_DARK_GREEN} size={18} />
              </View>
              <Text style={s.emptyActivityTitle}>No buyer enquiries yet</Text>
              <Text style={s.emptyActivitySub}>
                Publish a product listing so traders &amp; wholesalers can message you directly.
              </Text>
            </View>
          ) : (
            <View style={s.feedList}>
              {enquiries.slice(0, 4).map((enq) => (
                <TouchableOpacity
                  key={enq.id}
                  style={s.feedItem}
                  onPress={() => onNavigate('enquiries')}
                >
                  <View style={s.rowBetween}>
                    <Text style={s.feedTitle} numberOfLines={1}>
                      {enq.buyerName} · {enq.productName}
                    </Text>
                    <StatusPill status={enq.status} compact />
                  </View>
                  <Text style={s.feedSub} numberOfLines={2}>
                    {enq.message}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )
        ) : notifications.length === 0 ? (
          <View style={s.emptyActivityBox}>
            <View style={s.emptyIconCircle}>
              <SellerIcon name="bell" color={SELLER_DARK_GREEN} size={17} />
            </View>
            <Text style={s.emptyActivityTitle}>All caught up</Text>
            <Text style={s.emptyActivitySub}>
              Listing reviews, approvals, and payment updates will appear here.
            </Text>
          </View>
        ) : (
          <View style={s.feedList}>
            {notifications.slice(0, 4).map((notif) => (
              <TouchableOpacity
                key={notif.id}
                style={s.feedItem}
                onPress={() => onNavigate('notifications')}
              >
                <View style={s.rowBetween}>
                  <Text style={s.feedTitle} numberOfLines={1}>
                    {notif.title}
                  </Text>
                  <Text style={s.feedTime}>{notif.time}</Text>
                </View>
                <Text style={s.feedSub} numberOfLines={2}>
                  {notif.message}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { gap: 18 },
  pageHeader: { gap: 4 },
  pageTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: SELLER_DARK_GREEN,
    letterSpacing: -0.6,
  },
  pageSubtitle: {
    fontSize: 13.5,
    color: '#54754B',
    fontWeight: '500',
  },
  switchRoleBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D5DCD4',
  },
  switchRoleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#24583B',
  },

  heroCard: {
    backgroundColor: '#114A2F',
    borderRadius: 24,
    padding: 20,
    gap: 14,
    shadowColor: '#0B3C26',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 5,
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: SELLER_LIME,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifiedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: SELLER_DARK_GREEN },
  verifiedPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: SELLER_DARK_GREEN,
    letterSpacing: 0.6,
  },
  heroLiveText: { fontSize: 12, fontWeight: '600', color: '#C3DAC9' },
  heroHeading: { fontSize: 23, fontWeight: '900', color: '#FFFFFF', lineHeight: 29 },
  heroDesc: { fontSize: 13.5, lineHeight: 20, color: '#CBE0D1' },
  heroChecks: { gap: 6 },
  heroCheckRow: { fontSize: 13, fontWeight: '600', color: '#E5F2E8' },
  heroCheckMark: { color: SELLER_LIME, fontWeight: '900' },

  managePlanCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: 18,
    padding: 14,
    marginTop: 4,
  },
  managePlanTitle: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  managePlanPrice: { fontSize: 12, color: '#C3DAC9', marginTop: 2 },
  manageArrowCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageArrowText: { color: SELLER_LIME, fontSize: 14, fontWeight: '800' },
  addProductHeroBtn: {
    alignSelf: 'flex-start',
    backgroundColor: SELLER_LIME,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 16,
    marginTop: 2,
  },
  addProductHeroText: {
    color: SELLER_DARK_GREEN,
    fontSize: 14.5,
    fontWeight: '900',
  },

  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.1)',
    gap: 8,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  kpiIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiArrowBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: SELLER_CREAM,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiArrowText: { fontSize: 13, fontWeight: '800', color: SELLER_DARK_GREEN },
  kpiLabel: { fontSize: 13, fontWeight: '700', color: '#54754B' },
  kpiStatusPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(197, 243, 64, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.1)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  kpiStatusText: { fontSize: 13.5, fontWeight: '800', color: SELLER_DARK_GREEN },
  kpiBigNum: { fontSize: 30, fontWeight: '900', color: SELLER_DARK_GREEN, lineHeight: 34 },
  kpiSub: { fontSize: 11.5, color: '#5B6860', fontWeight: '500' },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.1)',
    gap: 14,
  },
  kicker: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: '#54754B',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: SELLER_DARK_GREEN,
    marginTop: 2,
  },
  cardHeadWrap: { gap: 12 },
  chartTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 2 },
  readyBadge: {
    backgroundColor: SELLER_LIME,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  readyBadgeText: { fontSize: 11, fontWeight: '800', color: SELLER_DARK_GREEN },
  rangeSwitch: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    backgroundColor: SELLER_CREAM,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.1)',
    padding: 4,
    gap: 4,
  },
  rangeBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9 },
  rangeBtnActive: { backgroundColor: SELLER_DARK_GREEN },
  rangeText: { fontSize: 12, fontWeight: '700', color: '#4E6D45' },
  rangeTextActive: { color: '#FFFFFF' },

  summaryStatsRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: { fontSize: 11.5, fontWeight: '600', color: '#54754B' },
  statNum: { fontSize: 20, fontWeight: '900', color: SELLER_DARK_GREEN },
  verticalDivider: { width: 1, height: 32, backgroundColor: '#E5E5D8' },

  chartCanvas: { height: 112, position: 'relative', width: '100%' },
  gridLine: {
    position: 'absolute',
    height: 1,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#ECE8DF',
  },
  xAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  xAxisText: { fontSize: 10.5, fontWeight: '600', color: '#54754B' },
  tooltipBar: {
    backgroundColor: '#EAF5EC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  tooltipText: { fontSize: 11.5, fontWeight: '700', color: SELLER_DARK_GREEN, textAlign: 'center' },
  chartNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: SELLER_CREAM,
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.1)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chartNoteLeft: { flex: 1, fontSize: 11.5, fontWeight: '500', color: SELLER_DARK_GREEN, lineHeight: 16 },
  chartNoteRight: { fontSize: 11.5, fontWeight: '800', color: SELLER_DARK_GREEN },

  pipelineHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  manageAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4 },
  manageAllText: { fontSize: 12.5, fontWeight: '700', color: SELLER_DARK_GREEN },
  manageAllCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: SELLER_DARK_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageAllCircleText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  stageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  stageCard: {
    width: '48%',
    minHeight: 88,
    justifyContent: 'space-between',
    backgroundColor: '#F8FAF3',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E8DC',
    padding: 14,
    gap: 10,
  },
  stageCardLime: {
    backgroundColor: '#ECF8C6',
    borderColor: '#C5E37A',
  },
  stageHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  stageDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  stageTitle: {
    flexShrink: 1,
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 18,
    color: '#2F4D37',
  },
  stageCount: { fontSize: 25, fontWeight: '800', color: SELLER_DARK_GREEN },

  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pctPill: {
    backgroundColor: SELLER_LIME,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  pctPillText: { fontSize: 12.5, fontWeight: '900', color: SELLER_DARK_GREEN },
  progressTrack: {
    height: 9,
    borderRadius: 999,
    backgroundColor: SELLER_CREAM,
    overflow: 'hidden',
    padding: 1.5,
  },
  progressFill: { height: '100%', borderRadius: 999, backgroundColor: SELLER_DARK_GREEN },
  checkList: { gap: 8 },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: SELLER_CREAM,
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.1)',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  checkLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  checkCircleDone: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: SELLER_DARK_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMarkText: { color: SELLER_LIME, fontSize: 11.5, fontWeight: '900' },
  checkCircleTodo: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.6,
    borderColor: '#54754B',
  },
  checkLabel: { fontSize: 12.5, fontWeight: '700', color: SELLER_DARK_GREEN, flexShrink: 1 },
  checkLabelDone: { color: '#4E6D45', textDecorationLine: 'line-through' },
  checkArrowCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkArrowText: { fontSize: 12, fontWeight: '800', color: SELLER_DARK_GREEN },

  activityTabs: {
    flexDirection: 'row',
    backgroundColor: SELLER_CREAM,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.1)',
    padding: 4,
    gap: 4,
  },
  activityTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  activityTabActive: { backgroundColor: SELLER_DARK_GREEN },
  activityTabText: { fontSize: 12, fontWeight: '700', color: '#4E6D45' },
  activityTabTextActive: { color: '#FFFFFF' },
  activityCountBadge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  activityCountText: { fontSize: 10.5, fontWeight: '800', color: SELLER_DARK_GREEN },
  viewAllText: { fontSize: 12.5, fontWeight: '800', color: SELLER_DARK_GREEN },

  emptyActivityBox: {
    backgroundColor: SELLER_CREAM,
    borderWidth: 1,
    borderColor: 'rgba(11, 60, 38, 0.1)',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: SELLER_LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActivityTitle: { fontSize: 13.5, fontWeight: '800', color: SELLER_DARK_GREEN },
  emptyActivitySub: {
    fontSize: 12,
    color: '#4E6D45',
    textAlign: 'center',
    lineHeight: 18,
  },
  feedList: { gap: 8 },
  feedItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: SELLER_CREAM,
    gap: 4,
  },
  feedTitle: { fontSize: 12.5, fontWeight: '700', color: SELLER_DARK_GREEN, flex: 1 },
  feedSub: { fontSize: 12, color: '#4E6D45', lineHeight: 17 },
  feedTime: { fontSize: 11, color: '#54754B' },
});

