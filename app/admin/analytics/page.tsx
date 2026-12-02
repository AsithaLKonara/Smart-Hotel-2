"use client"

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { 
  DollarSign, 
  Bed, 
  UtensilsCrossed, 
  TrendingUp, 
  TrendingDown, 
  Calendar, 
  FileText, 
  FileSpreadsheet,
  Activity,
  User,
  Sparkles
} from 'lucide-react'
import { AdminPageShell } from '@/components/dashboard/admin/admin-page-shell'
import { SalesPerformanceAreaChart, RevenueBreakdownDonutChart } from '@/components/dashboard/stealth-charts'
import { PremiumSpinner } from '@/components/ui/premium-spinner'
import { canAccessManagerFeatures } from '@/lib/rbac-helpers'
import { cn } from '@/lib/utils'

export default function AdminAnalyticsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [analytics, setAnalytics] = useState<any>(null)
  const [range, setRange] = useState('month')

  useEffect(() => {
    if (status === 'loading') return
    
    if (!canAccessManagerFeatures(session)) {
      router.push('/auth/signin')
      return
    }

    fetchAnalytics()
  }, [session, status, range]) // eslint-disable-line react-hooks/exhaustive-deps

  const fetchAnalytics = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch(`/api/analytics/dashboard?range=${range}`)
      if (!response.ok) throw new Error('Failed to fetch analytics')
      const data = await response.json()
      setAnalytics(data)
    } catch (err: any) {
      console.error('Error fetching analytics:', err)
      setError(err?.message || 'Unable to load analytics telemetry')
    } finally {
      setLoading(false)
    }
  }

  const handleExport = (format: 'pdf' | 'excel') => {
    window.open(`/api/analytics/export?range=${range}&format=${format}`, '_blank')
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-LK', {
      style: 'currency',
      currency: 'LKR',
      minimumFractionDigits: 0
    }).format(amount)
  }

  if (status === 'loading' || loading) {
    return (
      <AdminPageShell
        title="SaaS Intelligence & Analytics"
        subtitle="Dynamic vector telemetry, revenue stream distributions, and performance curves."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-36 rounded-2xl bg-muted/60 dark:bg-[#121417] border border-border dark:border-[#1E2227]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-pulse">
          <div className="h-72 rounded-2xl bg-muted/60 dark:bg-[#121417] border border-border dark:border-[#1E2227]" />
          <div className="h-72 rounded-2xl bg-muted/60 dark:bg-[#121417] border border-border dark:border-[#1E2227]" />
        </div>
      </AdminPageShell>
    )
  }

  const summary = analytics?.summary || {}
  const charts = analytics?.charts || {}
  const recentBookings = analytics?.recentActivity?.bookings || []
  const revGrowth = summary.revenueGrowthRate as number | null | undefined
  const bookingGrowth = summary.bookingGrowthRate as number | null | undefined
  const roomRev = Number(summary.roomRevenue || 0)
  const restaurantRev = Number(summary.restaurantRevenue || 0)
  const combinedRev = roomRev + restaurantRev

  const donutSegments =
    combinedRev > 0
      ? [
          { label: 'Room Stays', percentage: Math.round((roomRev / combinedRev) * 100), color: '#3B82F6' },
          { label: 'F&B Dining', percentage: Math.round((restaurantRev / combinedRev) * 100), color: '#10B981' },
        ]
      : []

  const stats = {
    revenue: {
      total: Number(summary.totalRevenue || 0),
      trend: revGrowth,
    },
    bookings: {
      total: Number(summary.totalBookings || 0),
      trend: bookingGrowth,
    },
    occupancy: {
      total: Number(summary.occupancyRate || 0),
    },
    orders: {
      total: Number(summary.monthlyOrders ?? summary.restaurantOrdersToday ?? 0),
      avgOrderValue: Number(summary.averageOrderValueToday || 0),
    }
  }

  return (
    <AdminPageShell
      title="SaaS Intelligence & Analytics"
      subtitle="Dynamic vector telemetry, revenue stream distributions, and performance curves."
      onRefresh={fetchAnalytics}
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          <select 
            value={range} 
            onChange={e => setRange(e.target.value)}
            aria-label="Select analytics time range"
            className="h-9 px-3 rounded-lg bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs font-mono text-foreground dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
          >
            <option value="week" className="bg-background dark:bg-[#181A1D] text-foreground dark:text-white">Range: This Week</option>
            <option value="month" className="bg-background dark:bg-[#181A1D] text-foreground dark:text-white">Range: This Month</option>
            <option value="quarter" className="bg-background dark:bg-[#181A1D] text-foreground dark:text-white">Range: This Quarter</option>
            <option value="year" className="bg-background dark:bg-[#181A1D] text-foreground dark:text-white">Range: This Year</option>
          </select>
          <button 
            onClick={() => handleExport('pdf')}
            className="flex items-center gap-1.5 h-9 px-3 rounded-lg bg-card dark:bg-[#141619] hover:bg-muted dark:hover:bg-[#1A1D21] border border-border dark:border-[#2B3037] text-foreground dark:text-zinc-300 hover:text-foreground dark:hover:text-white text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FileText className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            <span>PDF Export</span>
          </button>
          <button 
            onClick={() => handleExport('excel')}
            className="flex items-center gap-1.5 h-9 px-3 rounded-lg bg-card dark:bg-[#141619] hover:bg-muted dark:hover:bg-[#1A1D21] border border-border dark:border-[#2B3037] text-foreground dark:text-zinc-300 hover:text-foreground dark:hover:text-white text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
            <span>Excel Export</span>
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-4 text-xs text-rose-600 dark:text-rose-400">
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchAnalytics}
            className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4 Metric KPI Cards (Section 4.D) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {/* Metric 1 */}
        <div className="p-5 rounded-2xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] flex flex-col justify-between hover:border-border/80 dark:hover:border-zinc-700 transition-colors group">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-muted-foreground dark:text-zinc-400 uppercase tracking-wider">
                Total Revenue
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border font-mono",
                  stats.revenue.trend === null || stats.revenue.trend === undefined
                    ? "text-muted-foreground bg-muted/40 border-border"
                    : stats.revenue.trend >= 0
                      ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                      : "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20"
                )}
              >
                {stats.revenue.trend !== null && stats.revenue.trend !== undefined ? (
                  <>
                    {stats.revenue.trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    <span>{stats.revenue.trend >= 0 ? '+' : ''}{stats.revenue.trend}%</span>
                  </>
                ) : (
                  <span>Baseline Pending</span>
                )}
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-foreground dark:text-white font-mono tracking-tight">
              {formatCurrency(stats.revenue.total)}
            </div>
            <p className="text-xs text-muted-foreground dark:text-zinc-300 font-medium mt-1.5">
              Net consolidated yield
            </p>
          </div>
          <div className="pt-2 mt-4 border-t border-border dark:border-[#1C2025] text-[11px] text-muted-foreground dark:text-zinc-500 font-mono">
            Today: {formatCurrency(Number(summary.todayRevenue || 0))}
          </div>
        </div>

        {/* Metric 2 */}
        <div className="p-5 rounded-2xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] flex flex-col justify-between hover:border-border/80 dark:hover:border-zinc-700 transition-colors group">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-muted-foreground dark:text-zinc-400 uppercase tracking-wider">
                Reservations
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border font-mono",
                  stats.bookings.trend === null || stats.bookings.trend === undefined
                    ? "text-muted-foreground bg-muted/40 border-border"
                    : stats.bookings.trend >= 0
                      ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                      : "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20"
                )}
              >
                {stats.bookings.trend !== null && stats.bookings.trend !== undefined ? (
                  <>
                    {stats.bookings.trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    <span>{stats.bookings.trend >= 0 ? '+' : ''}{stats.bookings.trend}%</span>
                  </>
                ) : (
                  <span>Current Period</span>
                )}
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-foreground dark:text-white font-mono tracking-tight">
              {stats.bookings.total}
            </div>
            <p className="text-xs text-muted-foreground dark:text-zinc-300 font-medium mt-1.5">
              Active guest stay cycles
            </p>
          </div>
          <div className="pt-2 mt-4 border-t border-border dark:border-[#1C2025] text-[11px] text-muted-foreground dark:text-zinc-500 font-mono">
            Avg value: {formatCurrency(Number(summary.avgBookingValue || 0))}
          </div>
        </div>

        {/* Metric 3 */}
        <div className="p-5 rounded-2xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] flex flex-col justify-between hover:border-border/80 dark:hover:border-zinc-700 transition-colors group">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-muted-foreground dark:text-zinc-400 uppercase tracking-wider">
                Occupancy Index
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border font-mono text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20">
                {summary.occupiedRooms ?? 0}/{summary.totalRooms ?? 0} Occupied
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-foreground dark:text-white font-mono tracking-tight">
              {stats.occupancy.total}%
            </div>
            <div className="mt-3">
              <div className="w-full h-2 rounded-full bg-muted dark:bg-[#1A1D21] overflow-hidden">
                <div 
                  className="h-full bg-blue-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, stats.occupancy.total))}%` }}
                />
              </div>
            </div>
          </div>
          <div className="pt-2 mt-4 border-t border-border dark:border-[#1C2025] text-[11px] text-muted-foreground dark:text-zinc-500 font-mono flex justify-between">
            <span>Dynamic capacity</span>
            <span>{stats.occupancy.total >= 80 ? 'High Load' : 'Nominal'}</span>
          </div>
        </div>

        {/* Metric 4 */}
        <div className="p-5 rounded-2xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] flex flex-col justify-between hover:border-border/80 dark:hover:border-zinc-700 transition-colors group">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-muted-foreground dark:text-zinc-400 uppercase tracking-wider">
                Dining & POS Orders
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20">
                Delivered
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-foreground dark:text-white font-mono tracking-tight">
              {stats.orders.total}
            </div>
            <p className="text-xs text-muted-foreground dark:text-zinc-300 font-medium mt-1.5">
              Kitchen tickets fulfilled
            </p>
          </div>
          <div className="pt-2 mt-4 border-t border-border dark:border-[#1C2025] text-[11px] text-muted-foreground dark:text-zinc-500 font-mono">
            Avg ticket today: {formatCurrency(stats.orders.avgOrderValue)}
          </div>
        </div>
      </div>

      {/* Vector Visualization Engine (Section 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Chart 1: Sales Performance Area Chart */}
        <div className="rounded-2xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] p-5 sm:p-6 hover:border-border/80 dark:hover:border-zinc-700 transition-colors group">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground dark:text-white tracking-wide">
                Daily Revenue Over Last 14 Days
              </h3>
              <p className="text-xs text-muted-foreground dark:text-zinc-400 font-mono mt-0.5">
                Combined settled room + dining revenue
              </p>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
              14-Day Trend
            </span>
          </div>

          <SalesPerformanceAreaChart data={charts.dailyRevenue || []} />
        </div>

        {/* Chart 2: Revenue Breakdown Donut Chart */}
        <div className="rounded-2xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] p-5 sm:p-6 hover:border-border/80 dark:hover:border-zinc-700 transition-colors group">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground dark:text-white tracking-wide">
                Room vs. Dining Revenue Mix
              </h3>
              <p className="text-xs text-muted-foreground dark:text-zinc-400 font-mono mt-0.5">
                Month-to-date settled revenue distribution
              </p>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              Revenue Split
            </span>
          </div>

          {donutSegments.length > 0 ? (
            <RevenueBreakdownDonutChart
              segments={donutSegments}
              centerTitle="Consolidated"
              centerValue={formatCurrency(combinedRev)}
            />
          ) : (
            <div className="h-[180px] flex items-center justify-center rounded-xl border border-dashed border-border dark:border-[#1F2329] text-xs font-mono text-muted-foreground">
              No settled room or dining revenue recorded yet this month
            </div>
          )}
        </div>
      </div>

      {/* Live Activity Stream (Section 4.E) */}
      <div className="rounded-2xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] overflow-hidden">
        <div className="bg-muted/40 dark:bg-[#141619] border-b border-border dark:border-[#1E2227] px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Activity className="w-4 h-4 text-blue-500 dark:text-blue-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground dark:text-zinc-300">
              Recent Booking Ledger
            </h3>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground dark:text-zinc-500">Live Activity</span>
        </div>

        <div className="divide-y divide-border dark:divide-[#1A1D21]">
          {recentBookings.length > 0 ? (
            recentBookings.map((booking: any) => (
              <div
                key={booking.id}
                className="p-4 sm:p-5 flex items-center justify-between hover:bg-muted/30 dark:hover:bg-[#16181B] transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-muted dark:bg-[#181A1D] border border-border dark:border-[#2B3037] flex items-center justify-center text-emerald-500 dark:text-emerald-400">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground dark:text-white">{booking.guestName}</p>
                    <p className="text-[11px] text-muted-foreground dark:text-zinc-400 font-mono mt-0.5">
                      Room {booking.roomNumber} • {booking.roomType}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                    {booking.status}
                  </span>
                  <p className="text-xs font-mono font-bold text-foreground dark:text-white mt-1">
                    {formatCurrency(Number(booking.totalAmount || 0))}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-xs font-mono text-muted-foreground">
              No recent booking events recorded in this property window
            </div>
          )}
        </div>
      </div>
    </AdminPageShell>
  )
}
