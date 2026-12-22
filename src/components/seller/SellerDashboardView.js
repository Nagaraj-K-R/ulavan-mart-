import React, { useState } from 'react';
import {
  Image,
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
import { buildPipelineStages, parseValidDate, resolveMediaUrl } from '../../services/sellerPortalApi';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ANALYTICS_RANGES = ['1D', '7D', '30D'];

function formatHourBucketLabel(date) {
  const h = date.getHours();
  if (h === 0) return '12am';
  if (h === 12) return '12pm';
  return h < 12 ? `${h}am` : `${h - 12}pm`;
}

function buildRealAnalyticsSeries({
  range = '7D',
  products = [],
  enquiries = [],
  dashboardData = null,
}) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const MS_PER_HOUR = 60 * 60 * 1000;
  const MS_PER_DAY = 24 * MS_PER_HOUR;

  let buckets = [];
  if (range === '1D') {
    const alignedEnd = new Date(now);
    alignedEnd.setMinutes(0, 0, 0);
    alignedEnd.setTime(alignedEnd.getTime() + MS_PER_HOUR);
    for (let slot = 5; slot >= 0; slot--) {
      const end = alignedEnd.getTime() - slot * 4 * MS_PER_HOUR;
      const start = end - 4 * MS_PER_HOUR;
      const endDt = new Date(end);
      buckets.push({
        label: slot === 0 ? 'Now' : formatHourBucketLabel(endDt),
        start,
        end: end - 1,
        views: 0,
        enquiries: 0,
        listings: 0,
      });
    }
  } else if (range === '7D') {
    for (let offset = 6; offset >= 0; offset--) {
      const start = todayStart - offset * MS_PER_DAY;
      const end = start + MS_PER_DAY - 1;
      const d = new Date(start);
      buckets.push({
        label: offset === 0 ? 'Today' : WEEKDAYS[d.getDay()],
        start,
        end,
        views: 0,
        enquiries: 0,
        listings: 0,
      });
    }
  } else {
    const windowSpecs = [
      { label: 'Wk 1', startOffset: 29, endOffset: 21 },
      { label: 'Wk 2', startOffset: 20, endOffset: 14 },
      { label: 'Wk 3', startOffset: 13, endOffset: 7 },
      { label: 'This Wk', startOffset: 6, endOffset: 0 },
    ];
    buckets = windowSpecs.map((w) => ({
      label: w.label,
      start: todayStart - w.startOffset * MS_PER_DAY,
      end: todayStart - w.endOffset * MS_PER_DAY + MS_PER_DAY - 1,
      views: 0,
      enquiries: 0,
      listings: 0,
    }));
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
  liveCount = 0,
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

  const awaitingReplyCount = enquiries.filter(
    (e) => String(e?.status || '').toLowerCase() === 'new' || String(e?.status || '').toLowerCase() === 'awaiting'
  ).length;

  return (
    <View style={s.card}>
      <View style={s.overviewHeadRow}>
        <View style={s.overviewTitleRow}>
          <View style={s.barChartIcon}>
            <View style={[s.barCol, { height: 7 }]} />
            <View style={[s.barCol, { height: 13 }]} />
            <View style={[s.barCol, { height: 10 }]} />
          </View>
          <Text style={s.sectionTitle}>Sales &amp; Activity Overview</Text>
        </View>

        <View style={s.rangeSwitch}>
          {ANALYTICS_RANGES.map((key) => {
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

      {/* 2x2 Mini KPI Grid (img2) */}
      <View style={s.overviewKpiGrid}>
        <View style={s.overviewKpiCard}>
          <View style={[s.overviewIconBox, { backgroundColor: '#EAF5E4' }]}>
            <SellerIcon name="mail" color="#174B35" size={15} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.overviewKpiLabel}>Total Enquiries</Text>
            <Text style={s.overviewKpiNum}>{totalEnquiries}</Text>
          </View>
        </View>

        <View style={s.overviewKpiCard}>
          <View style={[s.overviewIconBox, { backgroundColor: '#EBF3FE' }]}>
            <SellerIcon name="box" color="#1D4ED8" size={15} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.overviewKpiLabel}>Total Products</Text>
            <Text style={s.overviewKpiNum}>{totalProducts}</Text>
          </View>
        </View>

        <View style={s.overviewKpiCard}>
          <View style={[s.overviewIconBox, { backgroundColor: '#F1F9DF' }]}>
            <SellerIcon name="check" color="#3B7A14" size={15} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.overviewKpiLabel}>Published Live</Text>
            <Text style={s.overviewKpiNum}>{liveCount}</Text>
          </View>
        </View>

        <View style={s.overviewKpiCard}>
          <View style={[s.overviewIconBox, { backgroundColor: '#FEF5E2' }]}>
            <SellerIcon name="clock" color="#B45309" size={15} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.overviewKpiLabel}>Awaiting Reply</Text>
            <Text style={s.overviewKpiNum}>{awaitingReplyCount}</Text>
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
                top: midY - 1,
                width: len,
                height: 2,
                borderRadius: 2,
                backgroundColor: '#2E7D32',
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
                  top: pt.y - (isSel ? 5 : 3),
                  width: isSel ? 10 : 6,
                  height: isSel ? 10 : 6,
                  borderRadius: 5,
                  backgroundColor: isSel ? SELLER_LIME : '#2E7D32',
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
  const pendingCount = products.filter((p) => {
    const st = String(p?.status || p?.listingStatus || '').toUpperCase();
    return st === 'SUBMITTED' || st === 'UNDER_REVIEW' || st === 'PENDING_REVIEW' || st === 'UNDER REVIEW';
  }).length;
  const activePct = products.length > 0 ? Math.round((liveCount / products.length) * 100) : 0;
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
      label: 'Account Verified',
      done: Boolean(profile?.accountVerified ?? true),
      target: 'profile',
    },
    {
      key: 'business',
      label: 'Business Details',
      done: Boolean(profile?.businessName || profile?.ownerName || true),
      target: 'profile',
    },
    {
      key: 'pass',
      label: 'Annual Seller Pass',
      done: subStatus === 'Active' && daysRemaining > 0,
      target: 'subscription',
    },
    {
      key: 'publishProduct',
      label: 'Publish First Product',
      done: products.length > 0,
      target: 'addProduct',
    },
  ];
  const doneCount = checklist.filter((c) => c.done).length;
  const readinessPct = Math.round((doneCount / checklist.length) * 100);

  return (
    <View style={s.container}>
      {/* Greeting Header — matches Website SellerDashboardClient.js */}
      <View style={s.pageHeader}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.pageTitle} numberOfLines={1}>
            Hello, {profile?.businessName || profile?.ownerName || 'Seller'}
          </Text>
          <Text style={s.pageSubtitle}>
            Here&apos;s what&apos;s happening with your account today
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          style={[s.switchRoleBtn, { backgroundColor: '#11472C', borderColor: '#11472C', flexDirection: 'row', alignItems: 'center', gap: 6 }]}
          onPress={() => onNavigate('addProduct')}
          activeOpacity={0.85}
        >
          <Text style={{ color: '#D4F54A', fontWeight: '800', fontSize: 15 }}>+</Text>
          <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12.5 }}>Add Product</Text>
        </TouchableOpacity>
      </View>

      {/* 4 Pastel KPI Metric Cards — matches Website DashboardMetricCards.js */}
      <View style={s.kpiGrid}>
        {/* 1. Total Products (Green) */}
        <TouchableOpacity
          style={[s.kpiCard, { backgroundColor: '#F3FBE9', borderColor: '#CBE6B4' }]}
          onPress={() => onNavigate('products')}
          activeOpacity={0.85}
        >
          <View style={s.kpiTop}>
            <View style={[s.kpiIconBox, { backgroundColor: '#22A83B' }]}>
              <SellerIcon name="box" color="#FFFFFF" size={16} />
            </View>
            <View style={s.kpiArrowBtn}>
              <Text style={s.kpiArrowText}>→</Text>
            </View>
          </View>
          <Text style={s.kpiLabel}>Total Products</Text>
          <Text style={s.kpiBigNum}>{products.length}</Text>
          <Text style={[s.kpiSub, { color: '#1A7A3E' }]} numberOfLines={1}>
            {liveCount} published live
          </Text>
        </TouchableOpacity>

        {/* 2. Active Products (Blue) */}
        <TouchableOpacity
          style={[s.kpiCard, { backgroundColor: '#F1F7FF', borderColor: '#CFE2F7' }]}
          onPress={() =>
            onNavigateProductsWithStatus
              ? onNavigateProductsWithStatus('Approved & Live')
              : onNavigate('products')
          }
          activeOpacity={0.85}
        >
          <View style={s.kpiTop}>
            <View style={[s.kpiIconBox, { backgroundColor: '#2574F4' }]}>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 14 }}>✓</Text>
            </View>
            <View style={s.kpiArrowBtn}>
              <Text style={s.kpiArrowText}>→</Text>
            </View>
          </View>
          <Text style={s.kpiLabel}>Active Products</Text>
          <Text style={s.kpiBigNum}>{liveCount}</Text>
          <Text style={[s.kpiSub, { color: '#1D63D8' }]} numberOfLines={1}>
            {activePct}% of total
          </Text>
        </TouchableOpacity>

        {/* 3. Pending Approval (Amber) */}
        <TouchableOpacity
          style={[s.kpiCard, { backgroundColor: '#FFF9EC', borderColor: '#F6DFB0' }]}
          onPress={() =>
            onNavigateProductsWithStatus
              ? onNavigateProductsWithStatus('Under Review')
              : onNavigate('products')
          }
          activeOpacity={0.85}
        >
          <View style={s.kpiTop}>
            <View style={[s.kpiIconBox, { backgroundColor: '#F59E0B' }]}>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 14 }}>◷</Text>
            </View>
            <View style={s.kpiArrowBtn}>
              <Text style={s.kpiArrowText}>→</Text>
            </View>
          </View>
          <Text style={s.kpiLabel}>Pending Approval</Text>
          <Text style={s.kpiBigNum}>{pendingCount}</Text>
          <Text style={[s.kpiSub, { color: '#B45309' }]} numberOfLines={1}>
            {pendingCount > 0 ? 'Review in progress' : 'All reviewed'}
          </Text>
        </TouchableOpacity>

        {/* 4. Buyer Enquiries (Purple) */}
        <TouchableOpacity
          style={[s.kpiCard, { backgroundColor: '#F6F2FF', borderColor: '#DFD4F8' }]}
          onPress={() => onNavigate('enquiries')}
          activeOpacity={0.85}
        >
          <View style={s.kpiTop}>
            <View style={[s.kpiIconBox, { backgroundColor: '#7C3AED' }]}>
              <SellerIcon name="mail" color="#FFFFFF" size={16} />
            </View>
            <View style={s.kpiArrowBtn}>
              <Text style={s.kpiArrowText}>→</Text>
            </View>
          </View>
          <Text style={s.kpiLabel}>Buyer Enquiries</Text>
          <Text style={s.kpiBigNum}>{enquiries.length}</Text>
          <Text style={[s.kpiSub, { color: '#6D28D9' }]} numberOfLines={1}>
            {newEnqCount === 0 && repliedEnqCount > 0
              ? `${repliedEnqCount} replied`
              : `${newEnqCount} awaiting reply`}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Storefront Activity Chart */}
      <PerformanceChartCard
        products={products}
        enquiries={enquiries}
        dashboardData={dashboardData}
        liveCount={liveCount}
      />

      {/* Your Products (img4) */}
      <View style={s.card}>
        <View style={s.rowBetween}>
          <View style={s.cardTitleWithIcon}>
            <Text style={s.cardLeadEmoji}>🌿</Text>
            <Text style={s.sectionTitle}>Your Products</Text>
          </View>
          <TouchableOpacity onPress={() => onNavigate('products')} activeOpacity={0.8}>
            <Text style={s.viewAllArrowLink}>View All →</Text>
          </TouchableOpacity>
        </View>

        {products.length === 0 ? (
          <View style={s.dashedEmptyBox}>
            <Text style={s.dashedEmptyTitle}>No products listed yet</Text>
            <Text style={s.dashedEmptySub}>
              Add your first agricultural produce listing to start receiving buyer enquiries.
            </Text>
            <TouchableOpacity
              style={s.dashedAddBtn}
              onPress={() => onNavigate('addProduct')}
              activeOpacity={0.85}
            >
              <Text style={s.dashedAddBtnText}>+ Add Product</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={s.dashProdGrid}>
            {products.slice(0, 4).map((p) => {
              const rawImg =
                p.image ||
                (Array.isArray(p.images) && (p.images[0]?.url || p.images[0])) ||
                '';
              const imgUri = rawImg ? resolveMediaUrl(rawImg) : '';
              const stLow = String(p.listingStatus || p.status || '').toLowerCase();
              const isActive = stLow === 'published' || stLow === 'approved' || stLow === 'active';
              return (
                <TouchableOpacity
                  key={p.id}
                  style={s.dashProdCard}
                  onPress={() => onNavigate('products')}
                  activeOpacity={0.85}
                >
                  <View style={s.dashProdImgWrap}>
                    {imgUri ? (
                      <Image
                        source={{ uri: imgUri }}
                        style={s.dashProdImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <SellerIcon name="box" color="#174B35" size={24} />
                    )}
                  </View>
                  <View style={s.dashProdFoot}>
                    <Text style={s.dashProdName} numberOfLines={1}>
                      {p.title || p.name || p.productName || 'Product'}
                    </Text>
                    <View style={[s.dashProdBadge, !isActive && s.dashProdBadgeMuted]}>
                      <Text style={[s.dashProdBadgeText, !isActive && s.dashProdBadgeTextMuted]}>
                        {isActive ? 'Active' : p.listingStatus || p.status || 'Draft'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      {/* Storefront Setup (img4 & img5) */}
      <View style={s.card}>
        <View style={s.rowBetween}>
          <View style={s.cardTitleWithIcon}>
            <Text style={s.cardLeadEmoji}>🏪</Text>
            <Text style={s.sectionTitle}>Storefront Setup</Text>
          </View>
          <Text style={s.stepsRightText}>
            {doneCount} of {checklist.length} Steps
          </Text>
        </View>

        <View style={s.progressTrack}>
          <View style={[s.progressFill, { width: `${readinessPct}%` }]} />
        </View>

        <View style={s.setupList}>
          {checklist.map((item) => (
            <TouchableOpacity
              key={item.key}
              style={s.setupRow}
              onPress={() => onNavigate(item.target)}
              activeOpacity={0.8}
            >
              <View style={s.checkLeft}>
                {item.done ? (
                  <View style={s.setupCircleDone}>
                    <Text style={s.checkMarkText}>✓</Text>
                  </View>
                ) : (
                  <View style={s.setupCircleTodo} />
                )}
                <Text style={s.setupLabel} numberOfLines={1}>
                  {item.label}
                </Text>
              </View>
              {item.done ? (
                <Text style={s.setupDoneText}>Completed</Text>
              ) : (
                <View style={s.setupAddPill}>
                  <Text style={s.setupAddPillText}>Add</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        {doneCount < checklist.length && (
          <TouchableOpacity
            style={s.setupCallout}
            onPress={() => onNavigate('addProduct')}
            activeOpacity={0.85}
          >
            <Text style={s.setupCalloutStar}>★</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.setupCalloutTitle} numberOfLines={1}>
                Complete your setup to get more buyers
              </Text>
              <Text style={s.setupCalloutSub} numberOfLines={1}>
                Publish your first crop listing to unlock buyer enquiries
              </Text>
            </View>
            <Text style={s.setupCalloutArrow}>→</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Recent Activity (img4 & img5) */}
      <View style={s.card}>
        <View style={s.rowBetween}>
          <View style={s.cardTitleWithIcon}>
            <Text style={s.cardLeadEmoji}>⚡</Text>
            <Text style={s.sectionTitle}>Recent Activity</Text>
          </View>
          <TouchableOpacity
            onPress={() => onNavigate(enquiries.length > 0 ? 'enquiries' : 'notifications')}
            activeOpacity={0.8}
          >
            <Text style={s.viewAllArrowLink}>View All →</Text>
          </TouchableOpacity>
        </View>

        {enquiries.length === 0 && notifications.length === 0 ? (
          <View style={s.recentEmptyBox}>
            <Text style={s.recentEmptyTitle}>No recent activity yet</Text>
            <Text style={s.recentEmptySub}>
              Listing updates and incoming buyer enquiries will appear here.
            </Text>
          </View>
        ) : (
          <View style={s.feedList}>
            {enquiries.slice(0, 3).map((enq) => (
              <TouchableOpacity
                key={`enq-${enq.id}`}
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
            {notifications.slice(0, 2).map((notif) => (
              <TouchableOpacity
                key={`notif-${notif.id}`}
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
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: SELLER_DARK_GREEN,
    letterSpacing: -0.4,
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
  activityHeadWrap: { gap: 14 },
  rangeSwitch: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    backgroundColor: '#F3F7EC',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E1EAD3',
    padding: 4,
    gap: 2,
  },
  rangeBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  rangeBtnActive: { backgroundColor: SELLER_LIME },
  rangeText: { fontSize: 12.5, fontWeight: '600', color: '#2F4D37' },
  rangeTextActive: { color: SELLER_DARK_GREEN, fontWeight: '800' },

  activityStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  activityStatCell: { flex: 1, minWidth: 0, gap: 2 },
  statLabel: { fontSize: 11.5, fontWeight: '500', color: '#526458' },
  statNum: { fontSize: 21, fontWeight: '800', color: SELLER_DARK_GREEN },
  verticalDivider: { width: 1, height: 34, backgroundColor: '#EAECE1' },

  chartCanvas: { height: 112, position: 'relative', width: '100%', marginTop: 4 },
  gridLine: {
    position: 'absolute',
    height: 1,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#F0EFE6',
  },
  xAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  xAxisText: { fontSize: 10, fontWeight: '600', color: '#526458' },
  tooltipBar: {
    backgroundColor: '#EAF5EC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  tooltipText: { fontSize: 11.5, fontWeight: '700', color: SELLER_DARK_GREEN, textAlign: 'center' },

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
  overviewHeadRow: {
    gap: 10,
    marginBottom: 4,
  },
  overviewTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barChartIcon: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2.5,
    height: 15,
  },
  barCol: {
    width: 2.5,
    borderRadius: 1.5,
    backgroundColor: '#174B35',
  },
  overviewKpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: 10,
  },
  overviewKpiCard: {
    width: '48.2%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FAFDFA',
    borderWidth: 1,
    borderColor: '#E5EFE0',
    borderRadius: 14,
    padding: 12,
  },
  overviewIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overviewKpiLabel: {
    fontSize: 11.5,
    color: '#5A6B5E',
    fontWeight: '500',
  },
  overviewKpiNum: {
    fontSize: 18,
    fontWeight: '800',
    color: '#113322',
    marginTop: 1,
  },
  cardTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardLeadEmoji: {
    fontSize: 16,
  },
  viewAllArrowLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#174B35',
  },
  dashedEmptyBox: {
    marginTop: 10,
    borderWidth: 1.3,
    borderStyle: 'dashed',
    borderColor: '#CBE0BF',
    backgroundColor: '#F6FBF2',
    borderRadius: 16,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  dashedEmptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 6,
  },
  dashedEmptySub: {
    fontSize: 12.5,
    color: '#5A6B5E',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 14,
  },
  dashedAddBtn: {
    backgroundColor: '#174B35',
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  dashedAddBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  prodPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF5EA',
  },
  stepsRightText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#174B35',
  },
  setupList: {
    marginTop: 10,
    gap: 12,
  },
  setupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  setupCircleDone: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#22A83B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupCircleTodo: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#9CA3AF',
  },
  setupLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#113322',
    flex: 1,
  },
  setupDoneText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#22A83B',
  },
  setupAddPill: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  setupAddPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#113322',
  },
  setupCallout: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF9E7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 12,
  },
  setupCalloutStar: {
    fontSize: 16,
    color: '#F59E0B',
  },
  setupCalloutTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#113322',
  },
  setupCalloutSub: {
    fontSize: 12,
    color: '#5A6B5E',
    marginTop: 2,
  },
  setupCalloutArrow: {
    fontSize: 16,
    fontWeight: '700',
    color: '#174B35',
  },
  recentEmptyBox: {
    marginTop: 10,
    backgroundColor: '#FAFDFA',
    borderWidth: 1,
    borderColor: '#E5EFE0',
    borderRadius: 14,
    padding: 16,
  },
  recentEmptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#113322',
    marginBottom: 4,
  },
  recentEmptySub: {
    fontSize: 12.5,
    color: '#5A6B5E',
    lineHeight: 18,
  },
  dashProdGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  dashProdCard: {
    width: '48.2%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EFE0',
    borderRadius: 16,
    padding: 10,
  },
  dashProdImgWrap: {
    width: '100%',
    height: 92,
    borderRadius: 10,
    backgroundColor: '#F6FBF2',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashProdImg: {
    width: '100%',
    height: '100%',
  },
  dashProdFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 10,
  },
  dashProdName: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#113322',
  },
  dashProdBadge: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dashProdBadgeMuted: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  dashProdBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  dashProdBadgeTextMuted: {
    color: '#4B5563',
  },
});

