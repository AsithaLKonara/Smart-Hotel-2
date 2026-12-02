"use client"

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { 
  CalendarDays, 
  DollarSign, 
  Percent, 
  Plus,
  Settings2,
  TrendingUp,
  AlertCircle,
  Globe,
  ShieldCheck,
  Layers,
  CheckCircle2,
  RefreshCw
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { format, addDays } from 'date-fns'
import toast from 'react-hot-toast'
import { PremiumSpinner } from '@/components/ui/premium-spinner'
import { AdminPageShell } from '@/components/dashboard/admin/admin-page-shell'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'

export default function PricingOperations() {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<'RATE_PLANS' | 'CALENDAR' | 'MASTER_PLANS' | 'PARITY_AUDIT' | 'CLUSTER_YIELD'>('RATE_PLANS')
  const [newPlanModalOpen, setNewPlanModalOpen] = useState(false)
  const [newPlanForm, setNewPlanForm] = useState({ name: '', roomTypeId: '', baseMultiplier: '1.0' })
  const [seasonModalRatePlanId, setSeasonModalRatePlanId] = useState<string | null>(null)
  const [seasonForm, setSeasonForm] = useState({ name: '', multiplier: '1.5' })
  const [parityCity, setParityCity] = useState('')
  const [masterPlanForm, setMasterPlanForm] = useState({ name: '', code: '', baseMultiplier: '1.0', cancelPolicy: 'FLEXIBLE' })
  const [clusterYieldForm, setClusterYieldForm] = useState({
    name: '',
    clusterCity: '',
    startDate: format(new Date(), 'yyyy-MM-dd'),
    endDate: format(addDays(new Date(), 14), 'yyyy-MM-dd'),
    adjustmentType: 'PERCENTAGE',
    adjustmentValue: '15',
  })

  // Fetch Room Types (for contexts)
  const { data: roomTypesData } = useQuery({
    queryKey: ['room-types'],
    queryFn: async () => {
      const res = await fetch('/api/rooms/types')
      const data = await res.json()
      return data.roomTypes || []
    }
  })

  // Fetch Rate Plans
  const { data: ratePlansData, isLoading } = useQuery({
    queryKey: ['rate-plans'],
    queryFn: async () => {
      const res = await fetch('/api/pricing/rate-plans')
      const data = await res.json()
      return data.ratePlans || []
    }
  })

  // Fetch Live Yield Rules
  const { data: yieldRules } = useQuery({
    queryKey: ['yield-rules'],
    queryFn: async () => {
      const res = await fetch('/api/pricing/yield-rules')
      const data = await res.json()
      return data.yieldRules || []
    }
  })

  // Mutations
  const createRatePlan = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch('/api/pricing/rate-plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      if (!res.ok) throw new Error('Failed to create rate plan')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rate-plans'] })
      toast.success('Rate Plan created.')
    }
  })

  const createSeasonalRate = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch('/api/pricing/seasonal-rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      if (!res.ok) throw new Error('Failed to create seasonal rate')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rate-plans'] })
      toast.success('Seasonal Override added.')
    }
  })

  // Master Rate Plans
  const { data: masterPlansData } = useQuery({
    queryKey: ['master-rate-plans'],
    queryFn: async () => {
      const res = await fetch('/api/admin/rates/master-plans')
      const data = await res.json()
      return data.masterRatePlans || []
    },
    enabled: activeTab === 'MASTER_PLANS',
  })

  const createMasterPlan = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch('/api/admin/rates/master-plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to cascade master rate plan')
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master-rate-plans'] })
      setMasterPlanForm({ name: '', code: '', baseMultiplier: '1.0', cancelPolicy: 'FLEXIBLE' })
      toast.success('Master Rate Plan cascaded across properties.')
    },
    onError: (err: any) => toast.error(err.message),
  })

  // Rate Parity Audit
  const { data: parityReport, refetch: refetchParity, isFetching: parityFetching } = useQuery({
    queryKey: ['rate-parity-audit', parityCity],
    queryFn: async () => {
      const q = parityCity ? `?clusterCity=${encodeURIComponent(parityCity)}` : ''
      const res = await fetch(`/api/admin/rates/parity-audit${q}`)
      const data = await res.json()
      return data.report || null
    },
    enabled: activeTab === 'PARITY_AUDIT',
  })

  const enforceParity = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/rates/parity-audit', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to enforce parity')
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rate-parity-audit'] })
      toast.success('Rate parity enforcement applied across channels.')
    },
    onError: (err: any) => toast.error(err.message),
  })

  // Cluster Yield Rules
  const { data: clusterYieldData } = useQuery({
    queryKey: ['cluster-yield-rules'],
    queryFn: async () => {
      const res = await fetch('/api/admin/yield/cluster-rules')
      const data = await res.json()
      return data.clusterYieldRules || []
    },
    enabled: activeTab === 'CLUSTER_YIELD',
  })

  const createClusterRule = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch('/api/admin/yield/cluster-rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to create cluster yield rule')
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cluster-yield-rules'] })
      toast.success('Cluster yield rule deployed.')
    },
    onError: (err: any) => toast.error(err.message),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background dark:bg-[#090A0C]">
        <PremiumSpinner size="lg" text="Loading Pricing Engine..." />
      </div>
    )
  }

  // Generate 30 day lookahead for calendar view
  const today = new Date()
  const lookaheadDays = Array.from({ length: 30 }).map((_, i) => addDays(today, i))

  return (
    <AdminPageShell
      title="Pricing & Yield Engine"
      subtitle="Manage dynamic rate plans, seasonal overrides, occupancy yield rules & 30-day forecast pricing."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-lg p-1 gap-1">
            <button
              onClick={() => setActiveTab('RATE_PLANS')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all ${
                activeTab === 'RATE_PLANS'
                  ? 'bg-muted dark:bg-[#181A1D] border border-border dark:border-[#2B3037] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground dark:text-zinc-400 hover:text-foreground dark:hover:text-white'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" /> Rate Plans
            </button>
            <button
              onClick={() => setActiveTab('CALENDAR')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all ${
                activeTab === 'CALENDAR'
                  ? 'bg-muted dark:bg-[#181A1D] border border-border dark:border-[#2B3037] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground dark:text-zinc-400 hover:text-foreground dark:hover:text-white'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" /> 30-Day Outlook
            </button>
            <button
              onClick={() => setActiveTab('MASTER_PLANS')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all ${
                activeTab === 'MASTER_PLANS'
                  ? 'bg-muted dark:bg-[#181A1D] border border-border dark:border-[#2B3037] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground dark:text-zinc-400 hover:text-foreground dark:hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" /> Master BAR Plans
            </button>
            <button
              onClick={() => setActiveTab('PARITY_AUDIT')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all ${
                activeTab === 'PARITY_AUDIT'
                  ? 'bg-muted dark:bg-[#181A1D] border border-border dark:border-[#2B3037] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground dark:text-zinc-400 hover:text-foreground dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Parity Audit
            </button>
            <button
              onClick={() => setActiveTab('CLUSTER_YIELD')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all ${
                activeTab === 'CLUSTER_YIELD'
                  ? 'bg-muted dark:bg-[#181A1D] border border-border dark:border-[#2B3037] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground dark:text-zinc-400 hover:text-foreground dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Cluster Yield
            </button>
          </div>
          {activeTab === 'RATE_PLANS' && (
            <Button
              size="sm"
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs font-mono uppercase tracking-wider h-9"
              onClick={() => {
                if (roomTypesData?.length > 0) {
                  setNewPlanForm({
                    name: '',
                    roomTypeId: roomTypesData[0].id,
                    baseMultiplier: '1.0',
                  })
                  setNewPlanModalOpen(true)
                } else {
                  toast.error("No room types found.")
                }
              }}
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" /> New Plan
            </Button>
          )}
        </div>
      }
    >
      {activeTab === 'RATE_PLANS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Rate Plans List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between pb-1">
              <h2 className="text-sm font-semibold text-foreground dark:text-zinc-100 flex items-center gap-2 font-mono uppercase tracking-wider">
                <DollarSign className="w-4 h-4 text-emerald-500 dark:text-emerald-400" /> Active Rate Plans ({ratePlansData?.length || 0})
              </h2>
            </div>

            <div className="space-y-4">
              {ratePlansData?.length === 0 ? (
                <div className="text-center py-16 bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl">
                  <p className="text-xs text-muted-foreground dark:text-zinc-500 font-mono">No Rate Plans configured.</p>
                </div>
              ) : (
                ratePlansData?.map((rp: any) => (
                  <Card key={rp.id} className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl shadow-none">
                    <CardContent className="p-5">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <h3 className="text-base font-semibold text-foreground dark:text-white font-mono">{rp.name}</h3>
                            {rp.isDefault && (
                              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-mono">
                                Default
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground dark:text-zinc-400 mt-1 font-mono">Room Type: {rp.roomType?.name || 'All Types'}</p>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-muted-foreground dark:text-zinc-500 uppercase tracking-wider font-mono block mb-0.5">Base Multiplier</span>
                          <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">{rp.baseMultiplier}x</span>
                        </div>
                      </div>

                      {/* Seasonal Overrides nested */}
                      <div className="mt-4 pt-4 border-t border-border dark:border-[#1E2227]">
                        <div className="flex justify-between items-center mb-3">
                          <h4 className="text-[10px] font-semibold uppercase tracking-wider font-mono text-muted-foreground dark:text-zinc-400">Seasonal Overrides</h4>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-xs text-foreground/80 hover:text-foreground dark:text-zinc-300 dark:hover:text-white hover:bg-muted dark:hover:bg-[#181A1D] h-7 px-2 font-mono" 
                            onClick={() => {
                              setSeasonForm({ name: '', multiplier: '1.5' })
                              setSeasonModalRatePlanId(rp.id)
                            }}
                          >
                            <Plus className="w-3 h-3 mr-1" /> Add Season
                          </Button>
                        </div>
                        {rp.seasonalRates?.length === 0 ? (
                          <p className="text-xs text-muted-foreground dark:text-zinc-500 font-mono">No seasonal rules applied.</p>
                        ) : (
                          <div className="space-y-2">
                            {rp.seasonalRates.map((season: any) => (
                              <div key={season.id} className="flex justify-between items-center p-3 bg-muted/40 dark:bg-[#141619] rounded-lg border border-border dark:border-[#1E2227]">
                                <div>
                                  <span className="font-semibold text-xs text-foreground dark:text-white block font-mono">{season.name}</span>
                                  <span className="text-[11px] text-muted-foreground dark:text-zinc-500 font-mono">
                                    {format(new Date(season.startDate), 'MMM d')} - {format(new Date(season.endDate), 'MMM d')}
                                  </span>
                                </div>
                                <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-mono text-xs">
                                  {season.baseRateOverride ? `$${season.baseRateOverride} flat` : `${season.multiplier}x mult`}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>

          {/* Yield Settings */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-foreground dark:text-zinc-100 flex items-center gap-2 font-mono uppercase tracking-wider pb-1">
              <TrendingUp className="w-4 h-4 text-emerald-500 dark:text-emerald-400" /> Yield Settings
            </h2>
            <Card className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl shadow-none">
              <CardContent className="p-5 space-y-4">
                {yieldRules?.length === 0 ? (
                  <p className="text-xs text-muted-foreground dark:text-zinc-500 font-mono">No active yield rules configured.</p>
                ) : (
                  yieldRules?.map((rule: any) => (
                    <div key={rule.id} className="p-4 bg-muted/30 dark:bg-[#141619] border border-border dark:border-[#1E2227] rounded-xl">
                      <div className="flex justify-between items-center mb-1.5">
                        <span className="font-semibold text-xs text-emerald-600 dark:text-emerald-400 font-mono">{rule.name}</span>
                        <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-mono">Active</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground dark:text-zinc-400 font-mono">
                        {rule.adjustmentType === 'FLAT' ? `Flat rate override: $${rule.adjustmentValue}` : `${rule.adjustmentValue}% adjustment`}. 
                        Valid {format(new Date(rule.startDate), 'MMM d')} - {format(new Date(rule.endDate), 'MMM d')}.
                      </p>
                    </div>
                  ))
                )}
                
                {/* Fallback baseline indicator */}
                <div className="p-4 bg-muted/30 dark:bg-[#141619] border border-border dark:border-[#1E2227] rounded-xl">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="font-semibold text-xs text-foreground dark:text-zinc-200 font-mono">Baseline Weekend Premium</span>
                    <Badge className="bg-muted text-muted-foreground dark:bg-zinc-800 dark:text-zinc-400 border border-border dark:border-zinc-700 text-[10px] font-mono">Default</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground dark:text-zinc-400 font-sans">Automatically applies +15% dynamic rate multiplier for Friday & Saturday stays.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'CALENDAR' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 p-3 bg-muted/30 dark:bg-[#141619] border border-border dark:border-[#1E2227] rounded-lg">
            <AlertCircle className="w-4 h-4 text-emerald-500 dark:text-emerald-400 flex-shrink-0" />
            <span className="text-xs text-foreground/80 dark:text-zinc-300 font-mono">Showing projected Base Rates for the default rate plan. Weekends reflect automatic +15% premium.</span>
          </div>

          <div className="overflow-x-auto">
          <div className="grid grid-cols-7 gap-2 min-w-[640px]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <div key={day} className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-zinc-500 py-2 font-mono">
                {day}
              </div>
            ))}
            
            {lookaheadDays.map((date, idx) => {
              const isWeekend = date.getDay() === 5 || date.getDay() === 6
              let baseRate = 250
              
              const applicableRule = yieldRules?.find((r: any) => {
                 const d = new Date(date).getTime()
                 const start = new Date(r.startDate).getTime()
                 const end = new Date(r.endDate).getTime()
                 return d >= start && d <= end
              })

              if (applicableRule) {
                if (applicableRule.adjustmentType === 'FLAT') {
                   baseRate = parseFloat(applicableRule.adjustmentValue)
                } else if (applicableRule.adjustmentType === 'PERCENTAGE') {
                   baseRate = baseRate * (1 + (parseFloat(applicableRule.adjustmentValue) / 100))
                }
              }

              if (isWeekend) {
                 baseRate *= 1.15
              }
              
              return (
                <div 
                  key={idx} 
                  className={`p-3.5 rounded-xl border min-h-[96px] flex flex-col justify-between transition-colors ${
                    applicableRule 
                      ? 'bg-amber-500/10 border-amber-500/20' 
                      : isWeekend 
                      ? 'bg-muted/60 dark:bg-[#181A1D] border-border dark:border-[#2B3037]' 
                      : 'bg-card dark:bg-[#121417] border-border dark:border-[#1E2227]'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-mono text-muted-foreground dark:text-zinc-400">{format(date, 'd')}</span>
                    {applicableRule && <TrendingUp className="w-3 h-3 text-amber-500 dark:text-amber-400" />}
                  </div>
                  <div className="text-center my-1">
                    <span className={`text-lg font-bold font-mono ${
                      applicableRule ? 'text-amber-600 dark:text-amber-400' : isWeekend ? 'text-foreground dark:text-white' : 'text-foreground/90 dark:text-zinc-200'
                    }`}>
                      ${Math.round(baseRate)}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
          </div>
        </div>
      )}

      {activeTab === 'MASTER_PLANS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl shadow-none">
            <CardContent className="p-5 space-y-4">
              <h3 className="text-xs font-mono uppercase tracking-wider font-semibold">Cascade Master BAR Rate Plan</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  createMasterPlan.mutate({
                    name: masterPlanForm.name,
                    code: masterPlanForm.code,
                    baseMultiplier: Number(masterPlanForm.baseMultiplier),
                    cancelPolicy: masterPlanForm.cancelPolicy,
                  })
                }}
                className="space-y-3"
              >
                <input
                  required
                  placeholder="Plan Name (e.g. Best Flexible Rate)"
                  value={masterPlanForm.name}
                  onChange={(e) => setMasterPlanForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                />
                <input
                  required
                  placeholder="Master Code (e.g. BFR-HQ)"
                  value={masterPlanForm.code}
                  onChange={(e) => setMasterPlanForm((f) => ({ ...f, code: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.05"
                    required
                    value={masterPlanForm.baseMultiplier}
                    onChange={(e) => setMasterPlanForm((f) => ({ ...f, baseMultiplier: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                  <select
                    value={masterPlanForm.cancelPolicy}
                    onChange={(e) => setMasterPlanForm((f) => ({ ...f, cancelPolicy: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  >
                    <option value="FLEXIBLE">FLEXIBLE</option>
                    <option value="MODERATE">MODERATE</option>
                    <option value="STRICT">STRICT</option>
                  </select>
                </div>
                <Button type="submit" disabled={createMasterPlan.isPending} className="w-full font-mono text-xs">
                  {createMasterPlan.isPending ? 'Cascading...' : 'Cascade to Chain Properties'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="lg:col-span-2 space-y-3">
            {(masterPlansData || []).length === 0 ? (
              <div className="p-10 text-center bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl text-xs font-mono text-muted-foreground">
                No Master Rate Plans cascaded yet.
              </div>
            ) : (
              (masterPlansData || []).map((mp: any, idx: number) => (
                <Card key={mp.code || idx} className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl shadow-none">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm font-mono">{mp.name}</span>
                        <Badge className="font-mono text-[10px]">{mp.code}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground font-mono mt-1">
                        {mp.targetPropertiesCount || 0} properties • {mp.cascadedRoomTypesCount || 0} room types • {mp.cancelPolicy}
                      </p>
                    </div>
                    <span className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400">
                      {mp.baseMultiplier}x
                    </span>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'PARITY_AUDIT' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-4">
            <div className="flex items-center gap-3">
              <input
                value={parityCity}
                onChange={(e) => setParityCity(e.target.value)}
                placeholder="Filter by cluster city (optional)..."
                className="bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-1.5 text-xs font-mono"
              />
              <Button size="sm" variant="outline" onClick={() => refetchParity()} disabled={parityFetching} className="font-mono text-xs">
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${parityFetching ? 'animate-spin' : ''}`} /> Run Audit
              </Button>
            </div>
            <Button size="sm" onClick={() => enforceParity.mutate()} disabled={enforceParity.isPending} className="font-mono text-xs">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
              {enforceParity.isPending ? 'Enforcing...' : 'Enforce Chain Parity'}
            </Button>
          </div>

          {parityReport && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono text-xs">
                <div className="p-4 rounded-xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227]">
                  <span className="text-muted-foreground block text-[10px] uppercase">Parity Score</span>
                  <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{parityReport.parityScore}%</span>
                </div>
                <div className="p-4 rounded-xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227]">
                  <span className="text-muted-foreground block text-[10px] uppercase">Health Grade</span>
                  <span className="text-xl font-bold">{parityReport.healthGrade}</span>
                </div>
                <div className="p-4 rounded-xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227]">
                  <span className="text-muted-foreground block text-[10px] uppercase">Properties Audited</span>
                  <span className="text-xl font-bold">{parityReport.totalPropertiesAudited}</span>
                </div>
                <div className="p-4 rounded-xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227]">
                  <span className="text-muted-foreground block text-[10px] uppercase">Violations</span>
                  <span className="text-xl font-bold text-rose-500">{parityReport.violationsCount}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                {(parityReport.violations || []).length === 0 ? (
                  <div className="p-8 text-center bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl text-xs font-mono text-emerald-600 dark:text-emerald-400">
                    100% Rate Parity compliant across audited channels.
                  </div>
                ) : (
                  parityReport.violations.map((v: any) => (
                    <div key={v.id} className="p-4 rounded-xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] flex justify-between items-start gap-4 text-xs">
                      <div>
                        <span className="font-mono font-bold text-rose-500">{v.type} • {v.severity}</span>
                        <p className="font-semibold mt-0.5">{v.propertyName} ({v.propertyCode})</p>
                        <p className="text-muted-foreground mt-0.5">{v.details}</p>
                      </div>
                      <span className="font-mono text-muted-foreground shrink-0">{v.recommendedAction}</span>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'CLUSTER_YIELD' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl shadow-none">
            <CardContent className="p-5 space-y-4">
              <h3 className="text-xs font-mono uppercase tracking-wider font-semibold">Deploy Cluster Yield Rule</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  createClusterRule.mutate({
                    ...clusterYieldForm,
                    adjustmentValue: Number(clusterYieldForm.adjustmentValue),
                  })
                }}
                className="space-y-3"
              >
                <input
                  required
                  placeholder="Rule Name (e.g. City Expo Surge)"
                  value={clusterYieldForm.name}
                  onChange={(e) => setClusterYieldForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                />
                <input
                  placeholder="Cluster City (leave empty for all)"
                  value={clusterYieldForm.clusterCity}
                  onChange={(e) => setClusterYieldForm((f) => ({ ...f, clusterCity: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={clusterYieldForm.startDate}
                    onChange={(e) => setClusterYieldForm((f) => ({ ...f, startDate: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                  <input
                    type="date"
                    required
                    value={clusterYieldForm.endDate}
                    onChange={(e) => setClusterYieldForm((f) => ({ ...f, endDate: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={clusterYieldForm.adjustmentType}
                    onChange={(e) => setClusterYieldForm((f) => ({ ...f, adjustmentType: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  >
                    <option value="PERCENTAGE">PERCENTAGE (%)</option>
                    <option value="FIXED">FIXED ($)</option>
                  </select>
                  <input
                    type="number"
                    required
                    value={clusterYieldForm.adjustmentValue}
                    onChange={(e) => setClusterYieldForm((f) => ({ ...f, adjustmentValue: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
                <Button type="submit" disabled={createClusterRule.isPending} className="w-full font-mono text-xs">
                  {createClusterRule.isPending ? 'Deploying...' : 'Deploy Cluster Yield'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="lg:col-span-2 space-y-3">
            {(clusterYieldData || []).length === 0 ? (
              <div className="p-10 text-center bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl text-xs font-mono text-muted-foreground">
                No coordinated cluster yield rules configured.
              </div>
            ) : (
              (clusterYieldData || []).map((rule: any, idx: number) => (
                <Card key={rule.clusterRuleTag || idx} className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl shadow-none">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-sm font-mono">{rule.name}</span>
                      <p className="text-xs text-muted-foreground font-mono mt-1">
                        {rule.targetPropertiesCount || 0} properties • {rule.startDate?.slice(0, 10)} → {rule.endDate?.slice(0, 10)}
                      </p>
                    </div>
                    <Badge className="font-mono text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      {rule.adjustmentType === 'FIXED' ? `$${rule.adjustmentValue}` : `+${rule.adjustmentValue}%`}
                    </Badge>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      )}
      {/* New Rate Plan Dialog */}
      <Dialog open={newPlanModalOpen} onOpenChange={setNewPlanModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Rate Plan</DialogTitle>
            <DialogDescription>Configure base pricing rules and room type multiplier.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newPlanForm.name.trim()) return
              createRatePlan.mutate({
                name: newPlanForm.name.trim(),
                roomTypeId: newPlanForm.roomTypeId || roomTypesData?.[0]?.id,
                baseMultiplier: parseFloat(newPlanForm.baseMultiplier) || 1.0,
                isDefault: false,
              })
              setNewPlanModalOpen(false)
            }}
            className="space-y-4 mt-2"
          >
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1">Plan Name *</label>
              <input
                required
                value={newPlanForm.name}
                onChange={(e) => setNewPlanForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Non-Refundable"
                className="w-full h-10 px-3 rounded-lg bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1">Room Type</label>
                <select
                  value={newPlanForm.roomTypeId}
                  onChange={(e) => setNewPlanForm((f) => ({ ...f, roomTypeId: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {(roomTypesData || []).map((rt: any) => (
                    <option key={rt.id} value={rt.id}>{rt.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1">Base Multiplier *</label>
                <input
                  type="number"
                  step="0.05"
                  min="0.1"
                  required
                  value={newPlanForm.baseMultiplier}
                  onChange={(e) => setNewPlanForm((f) => ({ ...f, baseMultiplier: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setNewPlanModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createRatePlan.isPending}>
                {createRatePlan.isPending ? 'Creating...' : 'Create Plan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Seasonal Override Dialog */}
      <Dialog open={Boolean(seasonModalRatePlanId)} onOpenChange={(o) => !o && setSeasonModalRatePlanId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Seasonal Override</DialogTitle>
            <DialogDescription>Apply a 7-day seasonal multiplier starting today.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!seasonModalRatePlanId || !seasonForm.name.trim()) return
              createSeasonalRate.mutate({
                ratePlanId: seasonModalRatePlanId,
                name: seasonForm.name.trim(),
                startDate: format(new Date(), 'yyyy-MM-dd'),
                endDate: format(addDays(new Date(), 7), 'yyyy-MM-dd'),
                multiplier: parseFloat(seasonForm.multiplier) || 1.5,
              })
              setSeasonModalRatePlanId(null)
            }}
            className="space-y-4 mt-2"
          >
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1">Season Name *</label>
              <input
                required
                value={seasonForm.name}
                onChange={(e) => setSeasonForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Summer Peak"
                className="w-full h-10 px-3 rounded-lg bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1">Season Multiplier *</label>
              <input
                type="number"
                step="0.05"
                min="0.1"
                required
                value={seasonForm.multiplier}
                onChange={(e) => setSeasonForm((f) => ({ ...f, multiplier: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setSeasonModalRatePlanId(null)}>Cancel</Button>
              <Button type="submit" disabled={createSeasonalRate.isPending}>
                {createSeasonalRate.isPending ? 'Saving...' : 'Apply Season'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminPageShell>
  )
}
