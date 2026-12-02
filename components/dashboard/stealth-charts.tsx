"use client"

import React, { useState } from 'react'

interface DataPoint {
  label: string
  value: number
  formatted: string
}

const defaultSalesData: DataPoint[] = [
  { label: 'Mon', value: 42000, formatted: 'Rs. 42,000' },
  { label: 'Tue', value: 58000, formatted: 'Rs. 58,000' },
  { label: 'Wed', value: 51000, formatted: 'Rs. 51,000' },
  { label: 'Thu', value: 74000, formatted: 'Rs. 74,000' },
  { label: 'Fri', value: 92000, formatted: 'Rs. 92,000' },
  { label: 'Sat', value: 115000, formatted: 'Rs. 115,000' },
  { label: 'Sun', value: 98000, formatted: 'Rs. 98,000' },
]

export function SalesPerformanceAreaChart({
  data = defaultSalesData,
  height = 200,
}: {
  data?: DataPoint[]
  height?: number
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  if (!data || data.length === 0) {
    return (
      <div className="h-[200px] flex items-center justify-center rounded-xl border border-dashed border-border dark:border-[#1F2329] text-xs font-mono text-muted-foreground">
        No time-series data recorded for this period
      </div>
    )
  }

  const width = 500
  const paddingX = 48
  const paddingY = 20
  const chartWidth = width - paddingX - 18
  const chartHeight = height - paddingY * 2

  const maxValue = Math.max(...data.map(d => d.value), 1)

  const points = data.map((d, i) => {
    const x =
      data.length === 1
        ? paddingX + chartWidth / 2
        : paddingX + (i / (data.length - 1)) * chartWidth
    const y = paddingY + chartHeight - (Math.max(0, d.value) / maxValue) * chartHeight
    return { x, y, ...d }
  })

  // Create SVG path
  const linePath = points.reduce((acc, pt, i) => {
    return i === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`
  }, '')

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x} ${paddingY + chartHeight} L ${points[0].x} ${paddingY + chartHeight} Z`
      : ''

  const formatAxisTick = (val: number) => {
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`
    if (val >= 1_000) return `${Math.round(val / 1_000)}k`
    return String(Math.round(val))
  }

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Sales performance trend chart"
      >
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal Gridlines & Zero-Based Y-Axis Ticks */}
        {[0, 0.5, 1].map((ratio) => {
          const y = paddingY + chartHeight * ratio
          const tickVal = maxValue * (1 - ratio)
          return (
            <g key={ratio}>
              <line
                x1={paddingX}
                y1={y}
                x2={width - 18}
                y2={y}
                className="stroke-zinc-200 dark:stroke-[#1F2329]"
                strokeDasharray={ratio === 1 ? undefined : '3 3'}
                strokeWidth="1"
              />
              <text
                x={paddingX - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-muted-foreground dark:fill-zinc-500 text-[10px] font-mono"
              >
                {formatAxisTick(tickVal)}
              </text>
            </g>
          )
        })}

        {/* Filled Area */}
        {areaPath && <path d={areaPath} fill="url(#areaGrad)" />}

        {/* Trend Line */}
        {points.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#3B82F6"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Data Points */}
        {points.map((pt, i) => {
          const isHovered = hoverIndex === i
          return (
            <g key={i} className="cursor-pointer">
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 5 : 3.5}
                fill={isHovered ? 'white' : '#3B82F6'}
                stroke="#3B82F6"
                strokeWidth={isHovered ? 2 : 1}
                className="transition-all duration-150"
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={16}
                fill="transparent"
                onMouseEnter={() => setHoverIndex(i)}
                onMouseLeave={() => setHoverIndex(null)}
              />
            </g>
          )
        })}
      </svg>

      {/* Clamped Floating Tooltip */}
      {hoverIndex !== null && points[hoverIndex] && (
        <div
          className="absolute pointer-events-none transform -translate-x-1/2 -translate-y-full transition-all duration-75 z-10"
          style={{
            left: `${Math.min(86, Math.max(14, (points[hoverIndex].x / width) * 100))}%`,
            top: `${Math.max(18, (points[hoverIndex].y / height) * 100 - 6)}%`,
          }}
        >
          <div className="bg-card dark:bg-[#181A1D] border border-border dark:border-[#2B3037] shadow-xl rounded-lg p-2 font-mono text-center whitespace-nowrap">
            <p className="text-[11px] text-muted-foreground dark:text-zinc-400">{points[hoverIndex].label}</p>
            <p className="text-xs font-bold text-foreground dark:text-white tracking-tight">{points[hoverIndex].formatted}</p>
          </div>
        </div>
      )}

      {/* X-Axis Labels */}
      <div className="flex justify-between pl-10 pr-2 mt-2">
        {data.map((d, i) => (
          <span key={i} className="text-[11px] font-mono text-muted-foreground dark:text-zinc-500 truncate">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  )
}

export function StealthBarChart({
  data = [],
  height = 200,
}: {
  data?: Array<{ label: string; value: number; formatted?: string; color?: string }>
  height?: number
}) {
  if (!data || data.length === 0) {
    return (
      <div className="h-[200px] flex items-center justify-center rounded-xl border border-dashed border-border dark:border-[#1F2329] text-xs font-mono text-muted-foreground">
        No categorical metrics recorded
      </div>
    )
  }

  const maxValue = Math.max(...data.map(d => Math.max(0, d.value)), 1)

  return (
    <div className="w-full flex flex-col justify-end" style={{ height }}>
      <div className="flex items-end gap-2 sm:gap-3 flex-1 pt-4 border-b border-border dark:border-[#1F2329]">
        {data.map((item, idx) => {
          const pct = Math.max(0, Math.min(100, (Math.max(0, item.value) / maxValue) * 100))
          return (
            <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full min-w-0 group">
              <span className="text-[11px] font-mono text-muted-foreground dark:text-zinc-400 mb-1 truncate max-w-full">
                {item.formatted ?? item.value}
              </span>
              <div className="w-full flex-1 flex items-end justify-center">
                <div
                  className="w-full max-w-[36px] rounded-t-md bg-blue-500 dark:bg-blue-500/80 transition-all duration-300 group-hover:bg-blue-600"
                  style={{
                    height: `${Math.max(item.value > 0 ? 4 : 0, pct)}%`,
                    backgroundColor: item.color && item.color.startsWith('#') ? item.color : undefined,
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex gap-2 sm:gap-3 pt-2">
        {data.map((item, idx) => (
          <div key={idx} className="flex-1 text-center text-[11px] font-mono text-muted-foreground dark:text-zinc-500 truncate">
            {item.label}
          </div>
        ))}
      </div>
    </div>
  )
}

interface DonutSegment {
  label: string
  percentage: number
  color: string
}

const defaultDonutSegments: DonutSegment[] = [
  { label: 'Room Stays', percentage: 55, color: '#3B82F6' },
  { label: 'F&B Dining', percentage: 25, color: '#10B981' },
  { label: 'Spa & Wellness', percentage: 12, color: '#F59E0B' },
  { label: 'Events & Tours', percentage: 8, color: '#8B5CF6' },
]

export function RevenueBreakdownDonutChart({
  segments = defaultDonutSegments,
  centerTitle = 'Revenue',
  centerValue = 'LKR 4.2M'
}: {
  segments?: DonutSegment[]
  centerTitle?: string
  centerValue?: string
}) {
  const r = 38
  const C = 2 * Math.PI * r // ≈ 238.76

  let accumulatedPercent = 0

  return (
    <div className="flex flex-col sm:flex-row items-center justify-around gap-6 py-2">
      <div className="relative w-44 h-44 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90 transform">
          {/* Background Track */}
          <circle
            cx="50"
            cy="50"
            r={r}
            className="stroke-zinc-200 dark:stroke-[#1C2025]"
            strokeWidth="14"
            fill="none"
          />

          {/* Dynamic Slices */}
          {segments.map((seg, i) => {
            const arcLength = (seg.percentage / 100) * C
            const offset = -((accumulatedPercent / 100) * C)
            accumulatedPercent += seg.percentage

            return (
              <circle
                key={i}
                cx="50"
                cy="50"
                r={r}
                stroke={seg.color}
                strokeWidth="14"
                strokeDasharray={`${arcLength} ${C}`}
                strokeDashoffset={offset}
                fill="none"
                className="transition-all duration-500"
              />
            )
          })}
        </svg>

        {/* Center Label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-[10px] font-mono text-muted-foreground dark:text-zinc-500 uppercase tracking-wider">{centerTitle}</span>
          <span className="text-sm font-mono font-bold text-foreground dark:text-white">{centerValue}</span>
        </div>
      </div>

      {/* Segment Legend */}
      <div className="space-y-2.5 w-full sm:w-auto">
        {segments.map((seg, i) => (
          <div key={i} className="flex items-center justify-between sm:justify-start gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
              <span className="text-xs text-foreground dark:text-zinc-300 font-medium">{seg.label}</span>
            </div>
            <span className="text-xs font-mono font-semibold text-muted-foreground dark:text-zinc-400">
              {seg.percentage}%
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
