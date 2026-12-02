"use client"

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BarChart3, TrendingUp, PieChart, Activity, Building, LogIn, LogOut, Calendar, AlertTriangle, RefreshCw, ArrowUpRight } from 'lucide-react'

export default function ReportsDashboard() {
  const { data: kpis, isLoading: kpiLoading, error: kpiError, refetch: refetchKpi } = useQuery({
    queryKey: ['analytics-kpi'],
    queryFn: async () => {
      const res = await fetch('/api/analytics/kpi')
      if (!res.ok) throw new Error('Failed to fetch KPIs')
      return res.json()
    }
  })

  const { data: revenue, isLoading: revLoading, error: revError, refetch: refetchRev } = useQuery({
    queryKey: ['analytics-revenue'],
    queryFn: async () => {
      const res = await fetch('/api/analytics/revenue')
      if (!res.ok) throw new Error('Failed to fetch revenue')
      return res.json()
    }
  })

  if (kpiLoading || revLoading) {
    return (
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-pulse">
        <div className="h-16 w-80 rounded-xl bg-muted/60" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-36 rounded-2xl bg-muted/60" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-56 rounded-2xl bg-muted/50" />
          <div className="h-56 rounded-2xl bg-muted/50" />
        </div>
      </div>
    )
  }

  const hasError = kpiError || revError

  // Helper colors for revenue bars
  const colors = [
    'bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-blue-500'
  ]

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in zoom-in-95 duration-500">
      
      <div className="flex justify-between items-end border-b border-border dark:border-[#1E2227] pb-4">
        <div>
          <h1 className="text-3xl font-serif text-foreground dark:text-white tracking-tight flex items-center">
            <BarChart3 className="w-8 h-8 mr-3 text-primary" /> Executive Dashboard
          </h1>
          <p className="text-muted-foreground dark:text-zinc-400 mt-2 flex items-center">
            <Calendar className="w-4 h-4 mr-2" /> Business Date: <span className="font-mono ml-2 text-foreground dark:text-zinc-200">{kpis?.businessDate ? new Date(kpis.businessDate).toLocaleDateString() : '—'}</span>
          </p>
        </div>
      </div>

      {hasError && (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Failed to load one or more executive analytics streams.</span>
          </div>
          <button
            type="button"
            onClick={() => { refetchKpi(); refetchRev() }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3 py-1 font-semibold hover:bg-rose-500/30 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {/* BIG 3 KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-950/40 dark:to-[#121417] border-indigo-100 dark:border-indigo-500/20 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-indigo-900 dark:text-indigo-300 flex items-center text-sm font-semibold uppercase tracking-wider">
              <TrendingUp className="w-4 h-4 mr-2 text-indigo-600 dark:text-indigo-400" /> RevPAR
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-indigo-950 dark:text-white">
              ${(kpis?.revpar || 0).toFixed(2)}
            </div>
            <p className="text-xs text-indigo-600/70 dark:text-indigo-300/70 mt-2 font-medium">Revenue Per Available Room</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/40 dark:to-[#121417] border-emerald-100 dark:border-emerald-500/20 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-emerald-900 dark:text-emerald-300 flex items-center text-sm font-semibold uppercase tracking-wider">
              <Activity className="w-4 h-4 mr-2 text-emerald-600 dark:text-emerald-400" /> ADR
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-emerald-950 dark:text-white">
              ${(kpis?.adr || 0).toFixed(2)}
            </div>
            <p className="text-xs text-emerald-600/70 dark:text-emerald-300/70 mt-2 font-medium">Average Daily Rate</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-50 to-white dark:from-blue-950/40 dark:to-[#121417] border-blue-100 dark:border-blue-500/20 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-blue-900 dark:text-blue-300 flex items-center text-sm font-semibold uppercase tracking-wider">
              <Building className="w-4 h-4 mr-2 text-blue-600 dark:text-blue-400" /> Occupancy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-blue-950 dark:text-white">
              {(kpis?.occupancyRate || 0).toFixed(1)}%
            </div>
            <p className="text-xs text-blue-600/70 dark:text-blue-300/70 mt-2 font-medium">
              {kpis?.roomsOccupied} of {kpis?.totalRooms} Rooms Occupied
            </p>
            {/* Visual Progress Bar */}
            <div className="w-full h-2 bg-blue-100 dark:bg-blue-950 rounded-full mt-3 overflow-hidden">
              <div 
                className="h-full bg-blue-500 transition-all duration-1000" 
                style={{ width: `${Math.min(100, kpis?.occupancyRate || 0)}%` }} 
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Operations Card */}
        <Card className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] shadow-sm">
          <CardHeader className="border-b border-border dark:border-[#1E2227] bg-muted/40 dark:bg-[#141619]">
            <CardTitle className="text-lg flex items-center text-foreground dark:text-white">
              Today&apos;s Operations
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 grid grid-cols-2 gap-4 text-center">
            <Link href="/admin/bookings?filter=arrivals" className="block p-4 rounded-xl border bg-emerald-50/50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20 hover:border-emerald-400/50 transition-colors group">
              <div className="flex justify-center mb-2 text-emerald-600 dark:text-emerald-400"><LogIn className="w-6 h-6" /></div>
              <div className="text-3xl font-bold text-emerald-900 dark:text-emerald-300">{kpis?.operations?.arrivals || 0}</div>
              <div className="text-xs text-emerald-700 dark:text-emerald-400 uppercase font-semibold mt-1 inline-flex items-center gap-1">
                Arrivals <ArrowUpRight className="w-3 h-3 opacity-60 group-hover:opacity-100" />
              </div>
            </Link>
            <Link href="/admin/bookings?filter=departures" className="block p-4 rounded-xl border bg-amber-50/50 dark:bg-amber-500/10 border-amber-100 dark:border-amber-500/20 hover:border-amber-400/50 transition-colors group">
              <div className="flex justify-center mb-2 text-amber-600 dark:text-amber-400"><LogOut className="w-6 h-6" /></div>
              <div className="text-3xl font-bold text-amber-900 dark:text-amber-300">{kpis?.operations?.departures || 0}</div>
              <div className="text-xs text-amber-700 dark:text-amber-400 uppercase font-semibold mt-1 inline-flex items-center gap-1">
                Departures <ArrowUpRight className="w-3 h-3 opacity-60 group-hover:opacity-100" />
              </div>
            </Link>
          </CardContent>
        </Card>

        {/* Revenue Distribution */}
        <Card className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] shadow-sm">
          <CardHeader className="border-b border-border dark:border-[#1E2227] bg-muted/40 dark:bg-[#141619]">
            <CardTitle className="text-lg flex items-center justify-between text-foreground dark:text-white">
              <div className="flex items-center">
                <PieChart className="w-5 h-5 mr-2 text-primary" /> Revenue Distribution
              </div>
              <span className="text-sm font-normal text-muted-foreground dark:text-zinc-300 bg-background dark:bg-[#181A1D] px-3 py-1 rounded-full border border-border dark:border-[#2B3037] shadow-sm">
                MTD (Month to Date)
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-5">
            {revenue?.breakdown?.length === 0 ? (
              <div className="text-center text-muted-foreground dark:text-zinc-400 py-4">No revenue data available for this month yet.</div>
            ) : (
              revenue?.breakdown?.map((item: any, i: number) => (
                <div key={item.department} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-foreground/80 dark:text-zinc-300 capitalize">{item.department.toLowerCase()}</span>
                    <span className="font-mono font-bold text-foreground dark:text-white">${item.amount.toFixed(2)}</span>
                  </div>
                  <div className="w-full h-2 bg-muted dark:bg-[#181A1D] rounded-full overflow-hidden">
                    <div 
                      className={`h-full ${colors[i % colors.length]}`} 
                      style={{ width: `${item.percentage}%` }} 
                    />
                  </div>
                </div>
              ))
            )}
            
            <Link href="/admin/accounting" className="mt-6 pt-4 border-t border-border dark:border-[#1E2227] flex justify-between items-center hover:text-primary transition-colors group">
              <span className="font-bold text-foreground dark:text-zinc-200 inline-flex items-center gap-1.5">
                Total Revenue MTD <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100" />
              </span>
              <span className="text-xl font-bold font-mono text-primary">${(revenue?.totalRevenue || 0).toFixed(2)}</span>
            </Link>
          </CardContent>
        </Card>

      </div>
    </div>
  )
}
