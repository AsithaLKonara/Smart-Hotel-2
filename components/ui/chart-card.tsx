"use client"

import { motion } from "framer-motion"
import { ReactNode } from "react"
import { cn } from "@/lib/utils"
import {
  SalesPerformanceAreaChart,
  RevenueBreakdownDonutChart,
  StealthBarChart,
} from "@/components/dashboard/stealth-charts"

interface ChartDatum {
  label: string
  value?: number
  bookings?: number
  orders?: number
  revenue?: number
  roomRevenue?: number
  restaurantRevenue?: number
  color?: string
}

interface ChartCardProps {
  title: string
  subtitle?: string
  children?: ReactNode
  data?: ChartDatum[]
  type?: 'line' | 'area' | 'bar' | 'pie' | 'donut' | string
  color?: string
  showLegend?: boolean
  className?: string
  loading?: boolean
  headerAction?: ReactNode
}

const DEFAULT_DONUT_PALETTE = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899']

function renderBuiltInChart(data: ChartDatum[] | undefined, type: string | undefined) {
  if (!data || data.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center rounded-xl border border-dashed border-border dark:border-[#1F2329] text-xs font-mono text-muted-foreground">
        No chart data available for selected range
      </div>
    )
  }

  if (type === 'pie' || type === 'donut') {
    const items = data.map(d => ({
      label: d.label,
      value: Number(d.value ?? 0),
      color: d.color,
    }))
    const total = items.reduce((sum, item) => sum + item.value, 0)
    if (total <= 0) {
      return (
        <div className="w-full h-full flex items-center justify-center rounded-xl border border-dashed border-border dark:border-[#1F2329] text-xs font-mono text-muted-foreground">
          Zero activity recorded for distribution breakdown
        </div>
      )
    }
    const segments = items
      .filter(i => i.value > 0)
      .slice(0, 5)
      .map((item, idx) => ({
        label: item.label,
        percentage: Math.round((item.value / total) * 100),
        color:
          item.color && item.color.startsWith('#')
            ? item.color
            : DEFAULT_DONUT_PALETTE[idx % DEFAULT_DONUT_PALETTE.length],
      }))
    return (
      <RevenueBreakdownDonutChart
        segments={segments}
        centerTitle="Total"
        centerValue={total.toLocaleString()}
      />
    )
  }

  if (type === 'bar') {
    const barPoints = data.map(d => {
      const val = Number(
        d.value ?? ((d.bookings ?? 0) + (d.orders ?? 0))
      )
      return {
        label: d.label,
        value: val,
        formatted: val.toLocaleString(),
      }
    })
    return <StealthBarChart data={barPoints} height={200} />
  }

  const linePoints = data.map(d => {
    const val = Number(d.value ?? 0)
    return {
      label: d.label,
      value: val,
      formatted: val.toLocaleString(),
    }
  })
  return <SalesPerformanceAreaChart data={linePoints} height={200} />
}

export function ChartCard({
  title,
  subtitle,
  children,
  data,
  type = 'line',
  className,
  loading = false,
  headerAction,
}: ChartCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={cn(
        "rounded-2xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] p-5 sm:p-6 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors shadow-sm group",
        className
      )}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground dark:text-white tracking-wide">{title}</h3>
          {subtitle && (
            <p className="text-xs text-muted-foreground dark:text-zinc-400 font-mono mt-0.5">{subtitle}</p>
          )}
        </div>
        {headerAction && <div>{headerAction}</div>}
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <div className="w-full h-48 rounded-xl bg-muted/60 dark:bg-[#181A1D] animate-pulse" />
        </div>
      ) : (
        <div className="min-h-[14rem] flex items-center justify-center">
          {children ? children : renderBuiltInChart(data, type)}
        </div>
      )}
    </motion.div>
  )
}
