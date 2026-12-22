"use client";

import React, { useState, useMemo } from "react";
import { BarChart2, Mail, Package, CheckCircle2, Clock } from "lucide-react";

function parseItemDate(item) {
  const rawDate =
    item?.raw?.createdAt ||
    item?.createdAt ||
    item?.raw?.updatedAt ||
    item?.updatedAt;
  if (!rawDate) return null;
  const dt = new Date(rawDate);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

const CHART_RANGES = ["1D", "7D", "30D"];

function formatHourBucketLabel(date) {
  const h = date.getHours();
  if (h === 0) return "12am";
  if (h === 12) return "12pm";
  return h < 12 ? `${h}am` : `${h - 12}pm`;
}

function buildSellerSeries(
  products = [],
  enquiries = [],
  range = "7D",
  anchorTimeMs = null,
  dashboardData = null
) {
  const backendSeries = dashboardData?.analytics?.[range];
  if (
    Array.isArray(backendSeries) &&
    backendSeries.length > 0 &&
    products.length === 0 &&
    enquiries.length === 0
  ) {
    return backendSeries.map((pt, idx) => ({
      label: pt.label || `${idx + 1}`,
      start: Number(pt.start || 0),
      end: Number(pt.end || 0),
      listings: Number(pt.listings || 0),
      enquiries: Number(pt.enquiries || 0),
    }));
  }

  if (!anchorTimeMs) {
    const fallbackLabels =
      range === "1D"
        ? ["-20h", "-16h", "-12h", "-8h", "-4h", "Now"]
        : range === "30D"
          ? ["Wk 1", "Wk 2", "Wk 3", "This Wk"]
          : ["D1", "D2", "D3", "D4", "D5", "D6", "Today"];
    return fallbackLabels.map((label) => ({
      label,
      start: 0,
      end: 0,
      listings: 0,
      enquiries: 0,
    }));
  }

  const now = new Date(anchorTimeMs);
  const buckets = [];

  if (range === "1D") {
    const HOUR_MS = 60 * 60 * 1000;
    const alignedEnd = new Date(now);
    alignedEnd.setMinutes(0, 0, 0);
    alignedEnd.setTime(alignedEnd.getTime() + HOUR_MS);

    for (let slot = 5; slot >= 0; slot--) {
      const endMs = alignedEnd.getTime() - slot * 4 * HOUR_MS;
      const startMs = endMs - 4 * HOUR_MS;
      const endDt = new Date(endMs);
      buckets.push({
        label: slot === 0 ? "Now" : formatHourBucketLabel(endDt),
        start: startMs,
        end: endMs,
        listings: 0,
        enquiries: 0,
      });
    }
  } else if (range === "7D") {
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      buckets.push({
        label: offset === 0 ? "Today" : d.toLocaleDateString("en-IN", { weekday: "short" }),
        start: d.getTime(),
        end: next.getTime(),
        listings: 0,
        enquiries: 0,
      });
    }
  } else {
    const windowSpecs = [
      { label: "Wk 1", startOffset: 29, endOffset: 21 },
      { label: "Wk 2", startOffset: 20, endOffset: 14 },
      { label: "Wk 3", startOffset: 13, endOffset: 7 },
      { label: "This Wk", startOffset: 6, endOffset: 0 },
    ];
    for (const w of windowSpecs) {
      const startD = new Date(now);
      startD.setHours(0, 0, 0, 0);
      startD.setDate(startD.getDate() - w.startOffset);
      const endD = new Date(now);
      endD.setHours(0, 0, 0, 0);
      endD.setDate(endD.getDate() - (w.endOffset - 1));
      buckets.push({
        label: w.label,
        start: startD.getTime(),
        end: endD.getTime(),
        listings: 0,
        enquiries: 0,
      });
    }
  }

  for (const p of products) {
    const dt = parseItemDate(p);
    if (!dt) continue;
    const ts = dt.getTime();
    const match = buckets.find((b) => ts >= b.start && ts < b.end);
    if (match) {
      match.listings += 1;
    }
  }

  for (const e of enquiries) {
    const dt = parseItemDate(e);
    if (!dt) continue;
    const ts = dt.getTime();
    const match = buckets.find((b) => ts >= b.start && ts < b.end);
    if (match) {
      match.enquiries += 1;
    }
  }

  return buckets;
}

export default function PerformanceChartCard({
  products = [],
  enquiries = [],
  dashboardData = null,
  anchorTimeMs = null,
}) {
  const [range, setRange] = useState("7D");
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const buckets = useMemo(
    () => buildSellerSeries(products, enquiries, range, anchorTimeMs, dashboardData),
    [products, enquiries, range, anchorTimeMs, dashboardData]
  );

  const totalListings = products.length;
  const publishedCount = products.filter((p) => p.listingStatus === "Published").length;
  const totalEnquiries = enquiries.length;

  const activityValues = buckets.map((b) => b.listings + b.enquiries);
  const maxVal = Math.max(4, ...activityValues);

  const width = 560;
  const height = 185;
  const padX = 28;
  const padY = 24;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const points = buckets.map((b, i) => {
    const total = b.listings + b.enquiries;
    const x = padX + (i / Math.max(1, buckets.length - 1)) * chartW;
    const y = padY + chartH - (total / maxVal) * chartH;
    return { x, y, val: total, ...b };
  });

  const linePath = points.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, "");

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - padY} L ${points[0].x} ${height - padY} Z`;
  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  const awaitingCount = enquiries.filter(
    (e) => !e.responseMessage && String(e.status || "").toLowerCase() !== "replied"
  ).length;

  const miniStats = [
    {
      label: "Total Enquiries",
      value: totalEnquiries,
      icon: Mail,
      bg: "bg-[#E6F4DE] text-[#146B34]",
    },
    {
      label: "Total Products",
      value: totalListings,
      icon: Package,
      bg: "bg-[#E0F2FE] text-[#0369A1]",
    },
    {
      label: "Published Live",
      value: publishedCount,
      icon: CheckCircle2,
      bg: "bg-[#ECF9C4] text-[#1B5E3A]",
    },
    {
      label: "Awaiting Reply",
      value: awaitingCount,
      icon: Clock,
      bg: "bg-[#FEF3C7] text-[#B45309]",
    },
  ];

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-[#DDE7CE] shadow-[0_4px_18px_rgba(17,71,44,0.04)] space-y-4 min-w-0">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-5 h-5 text-[#1B5E3A] shrink-0" />
          <h2 className="text-base sm:text-lg font-bold text-[#0B3C26]">
            Sales &amp; Activity Overview
          </h2>
        </div>

        {/* Range Switcher */}
        <div className="inline-flex items-center p-1 rounded-xl bg-[#F2F7E6] border border-[#DCE8C6]">
          {CHART_RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRange(r);
                setHoveredIdx(null);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                range === r
                  ? "bg-[#C5F340] text-[#0B3C26] shadow-2xs"
                  : "text-[#4E6D45] hover:text-[#0B3C26]"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Compact Activity Mini-Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {miniStats.map((st) => {
          const StIcon = st.icon;
          return (
            <div
              key={st.label}
              className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#F8FCF5] border border-[#E6F0DE] min-w-0"
            >
              <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${st.bg}`}>
                <StIcon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#54754B] truncate">{st.label}</div>
                <div className="font-space text-base sm:text-lg font-bold text-[#0B3C26] leading-tight">
                  {st.value}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Light-Green Theme SVG Chart Canvas */}
      <div className="relative w-full">
        <div className="min-h-[32px] mb-2 flex items-center">
          {hoveredPoint ? (
            <div className="inline-flex items-center gap-3 px-3 py-1 rounded-lg bg-[#F1F9D8] border border-[#C5E37A] text-xs font-semibold text-[#0B3C26]">
              <span>{hoveredPoint.label}:</span>
              <span>{hoveredPoint.listings} listing{hoveredPoint.listings === 1 ? "" : "s"}</span>
              <span className="text-[#54754B]">&middot;</span>
              <span>{hoveredPoint.enquiries} enquir{hoveredPoint.enquiries === 1 ? "y" : "ies"}</span>
            </div>
          ) : (
            <span className="text-[11px] font-medium text-[#6B8562]">
              Hover a point to view daily listings &amp; enquiries
            </span>
          )}
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-44 sm:h-48 overflow-visible"
          role="img"
          aria-label="Storefront activity chart"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="ulavanLightGreenArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9CE23B" stopOpacity="0.48" />
              <stop offset="65%" stopColor="#C5F340" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#C5F340" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
            const y = padY + chartH * t;
            return (
              <line
                key={idx}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="#EAEFE0"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
            );
          })}

          <path d={areaPath} fill="url(#ulavanLightGreenArea)" />
          <path
            d={linePath}
            fill="none"
            stroke="#2D8A3E"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {points.map((pt, i) => {
            const isHovered = hoveredIdx === i;
            return (
              <g key={pt.label}>
                {isHovered && (
                  <line
                    x1={pt.x}
                    y1={padY}
                    x2={pt.x}
                    y2={height - padY}
                    stroke="#5CB834"
                    strokeOpacity="0.45"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6 : 4}
                  fill={isHovered ? "#C5F340" : "#2D8A3E"}
                  stroke="#0B3C26"
                  strokeWidth={isHovered ? "2" : "1.2"}
                  className="transition-all duration-150 cursor-pointer"
                />
                <text
                  x={pt.x}
                  y={height - 2}
                  textAnchor="middle"
                  className="fill-[#54754B] text-[11px] font-semibold"
                >
                  {pt.label}
                </text>
                <rect
                  x={pt.x - 24}
                  y={0}
                  width={48}
                  height={height}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(i)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
