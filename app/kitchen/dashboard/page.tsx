"use client"

export const dynamic = 'force-dynamic'

import { useState, useEffect, Suspense, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import {
  ChefHat,
  AlertTriangle,
  Truck,
  ClipboardList,
  Plus,
  ThermometerSnowflake,
  CheckCircle2,
} from 'lucide-react'
import { QueryKeys } from '@/lib/query-keys'
import toast from 'react-hot-toast'
import { PremiumSpinner } from '@/components/ui/premium-spinner'
import { AdminPageShell } from '@/components/dashboard/admin/admin-page-shell'
import { useQuery } from '@tanstack/react-query'
import { useProperty } from '@/contexts/property-context'

interface OrderItem {
  id: string
  quantity: number
  specialInstructions?: string
  menu: {
    id: string
    name: string
    category: string
    preparationTime: number
  }
}

interface Order {
  id: string
  orderNumber: string
  status: string
  totalAmount: number
  kitchenNotes?: string
  createdAt: string
  roomNumber?: string
  user: {
    id: string
    name: string
  }
  items: OrderItem[]
}

interface KitchenData {
  orders: Order[]
  ordersByStatus: {
    PENDING: Order[]
    CONFIRMED: Order[]
    PREPARING: Order[]
    READY: Order[]
    DELIVERED: Order[]
  }
}

function KitchenDashboardContent() {
  const { status } = useSession()
  const router = useRouter()
  const { properties, activePropertyId } = useProperty()
  const [activeTab, setActiveTab] = useState<'KDS' | 'COMMISSARY'>('KDS')
  const [updatingOrder, setUpdatingOrder] = useState<string | null>(null)

  // Commissary State
  const [indents, setIndents] = useState<any[]>([])
  const [schedule, setSchedule] = useState<any | null>(null)
  const [loadingCommissary, setLoadingCommissary] = useState(false)
  const [deliveryDate, setDeliveryDate] = useState(() => new Date(Date.now() + 86400000).toISOString().split('T')[0])
  const [indentForm, setIndentForm] = useState({
    orderingPropertyId: '',
    commissaryPropertyId: '',
    itemName: '',
    category: 'BAKERY',
    quantity: '50',
    unit: 'pcs',
    unitCost: '1.5',
    notes: '',
  })

  useEffect(() => {
    if (properties.length >= 2 && !indentForm.orderingPropertyId && !indentForm.commissaryPropertyId) {
      setIndentForm((f) => ({
        ...f,
        commissaryPropertyId: properties[0].id,
        orderingPropertyId: properties[1].id,
      }))
    }
  }, [properties, indentForm.orderingPropertyId, indentForm.commissaryPropertyId])

  const { data: kitchenData, isLoading, refetch: fetchKitchenData } = useQuery<KitchenData>({
    queryKey: QueryKeys.orders.kitchenToday,
    queryFn: async () => {
      const response = await fetch('/api/kitchen/orders?today=true', { cache: 'no-store' })
      if (response.status === 401) {
        router.push('/auth/signin')
        throw new Error('Unauthorized')
      }
      const data = await response.json()
      return {
        orders: data.orders || [],
        ordersByStatus: data.ordersByStatus || {
          PENDING: [],
          CONFIRMED: [],
          PREPARING: [],
          READY: [],
          DELIVERED: [],
        },
      }
    },
    refetchInterval: 10000,
    enabled: status === 'authenticated',
  })

  const fetchCommissary = useCallback(async () => {
    setLoadingCommissary(true)
    try {
      const hubId = indentForm.commissaryPropertyId || activePropertyId || properties[0]?.id
      const [indRes, schedRes] = await Promise.all([
        fetch('/api/kitchen/commissary'),
        hubId
          ? fetch(`/api/kitchen/commissary?type=schedule&commissaryPropertyId=${hubId}&deliveryDate=${deliveryDate}`)
          : Promise.resolve(null),
      ])
      if (indRes.ok) {
        const d = await indRes.json()
        setIndents(d.indents || [])
      }
      if (schedRes && schedRes.ok) {
        const s = await schedRes.json()
        setSchedule(s.schedule || null)
      }
    } finally {
      setLoadingCommissary(false)
    }
  }, [indentForm.commissaryPropertyId, activePropertyId, properties, deliveryDate])

  useEffect(() => {
    if (activeTab === 'COMMISSARY') {
      fetchCommissary()
    }
  }, [activeTab, fetchCommissary])

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    setUpdatingOrder(orderId)
    try {
      const response = await fetch('/api/kitchen/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: newStatus }),
      })

      if (response.ok) {
        toast.success(`Order updated to ${newStatus.toLowerCase()}`)
        fetchKitchenData()
      }
    } catch {
      toast.error('Failed to update order')
    } finally {
      setUpdatingOrder(null)
    }
  }

  const handleCreateIndent = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch('/api/kitchen/commissary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE_INDENT',
          orderingPropertyId: indentForm.orderingPropertyId,
          commissaryPropertyId: indentForm.commissaryPropertyId,
          deliveryDate,
          notes: indentForm.notes,
          items: [
            {
              name: indentForm.itemName,
              category: indentForm.category,
              quantity: Number(indentForm.quantity),
              unit: indentForm.unit,
              unitCost: Number(indentForm.unitCost),
            },
          ],
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.details || data.error || 'Failed to create indent')
      toast.success(`Commissary indent ${data.indent?.indentNumber || ''} submitted`)
      setIndentForm((f) => ({ ...f, itemName: '', notes: '' }))
      fetchCommissary()
    } catch (err: any) {
      toast.error(err.message || 'Indent submission failed')
    }
  }

  const handleDispatchIndent = async (indentId: string) => {
    try {
      const res = await fetch('/api/kitchen/commissary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DISPATCH',
          indentId,
          dispatchTempC: 3.5,
          driverName: 'Cold-Chain Courier',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.details || data.error || 'Dispatch failed')
      toast.success('Dispatched with HACCP cold-chain telemetry (3.5°C)')
      fetchCommissary()
    } catch (err: any) {
      toast.error(err.message || 'Dispatch failed')
    }
  }

  const handleReceiveIndent = async (indent: any) => {
    try {
      const res = await fetch('/api/kitchen/commissary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RECEIVE',
          indentId: indent.id,
          receivingTempC: 4.0,
          acceptedItems: (indent.items || []).map((i: any) => ({ name: i.name, quantity: i.quantity })),
          qualityRating: 5,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.details || data.error || 'Receive failed')
      toast.success('Delivery accepted into satellite outlet')
      fetchCommissary()
    } catch (err: any) {
      toast.error(err.message || 'Receiving failed')
    }
  }

  if (isLoading && !kitchenData) {
    return (
      <div className="flex items-center justify-center py-20">
        <PremiumSpinner size="lg" text="Loading Kitchen Orders..." />
      </div>
    )
  }

  const { ordersByStatus } = kitchenData || {
    ordersByStatus: { PENDING: [], CONFIRMED: [], PREPARING: [], READY: [], DELIVERED: [] },
  }

  return (
    <AdminPageShell
      title="Kitchen Control & Commissary"
      subtitle="Manage real-time room service orders, central commissary production, and cold-chain branch dispatches."
      onRefresh={activeTab === 'KDS' ? fetchKitchenData : fetchCommissary}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-lg p-1">
            <button
              onClick={() => setActiveTab('KDS')}
              className={`px-3 py-1.5 rounded-md text-xs font-mono transition ${
                activeTab === 'KDS'
                  ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground dark:text-zinc-400'
              }`}
            >
              Live KDS
            </button>
            <button
              onClick={() => setActiveTab('COMMISSARY')}
              className={`px-3 py-1.5 rounded-md text-xs font-mono transition flex items-center gap-1.5 ${
                activeTab === 'COMMISSARY'
                  ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground dark:text-zinc-400'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" /> Commissary Hub
            </button>
          </div>
          <button
            type="button"
            onClick={() => router.push('/kitchen/complain')}
            className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 h-9 px-3.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <AlertTriangle className="w-3.5 h-3.5" /> Report Issue
          </button>
        </div>
      }
    >
      {activeTab === 'KDS' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { key: 'PENDING', title: 'New Orders', list: ordersByStatus.PENDING, badge: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20', next: 'CONFIRMED', btnLabel: 'Accept Order', empty: 'No pending orders' },
            { key: 'CONFIRMED', title: 'Confirmed', list: ordersByStatus.CONFIRMED, badge: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20', next: 'PREPARING', btnLabel: 'Start Preparation', empty: 'No confirmed orders' },
            { key: 'PREPARING', title: 'Preparing', list: ordersByStatus.PREPARING, badge: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20', next: 'READY', btnLabel: 'Mark as Ready', empty: 'No orders in preparation' },
            { key: 'READY', title: 'Ready', list: ordersByStatus.READY, badge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20', next: 'DELIVERED', btnLabel: 'Finish & Deliver', empty: 'No orders ready' },
          ].map((col) => (
            <div key={col.key} className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-2xl overflow-hidden flex flex-col">
              <div className="p-4 border-b border-border dark:border-[#1E2227] flex justify-between items-center bg-muted/40 dark:bg-[#141619]">
                <span className="font-semibold text-foreground dark:text-white uppercase tracking-wider text-[11px]">
                  {col.title}
                </span>
                <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border ${col.badge}`}>
                  {col.list.length}
                </span>
              </div>
              <div className="p-3.5 space-y-3 flex-1 overflow-y-auto max-h-[calc(100vh-280px)] custom-scrollbar">
                {col.list.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3.5 bg-background dark:bg-[#181A1D] border border-border dark:border-[#2B3037] rounded-xl space-y-3 hover:border-primary/40 dark:hover:border-zinc-500 transition-colors"
                  >
                    <div className="flex justify-between items-center font-mono">
                      <span className="text-xs text-muted-foreground dark:text-zinc-400 flex items-center gap-1.5">
                        {col.key === 'PREPARING' && <ChefHat className="w-3.5 h-3.5 text-violet-500 dark:text-violet-400" />}
                        #{ord.orderNumber}
                      </span>
                      <span className="text-xs font-bold text-foreground dark:text-white">Room {ord.roomNumber}</span>
                    </div>
                    {ord.items?.length > 0 && (
                      <div className="space-y-1">
                        {ord.items.map((it) => (
                          <div key={it.id} className="text-xs text-foreground/80 dark:text-zinc-300 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground dark:bg-zinc-500 flex-shrink-0" />
                            <span>{it.quantity}x {it.menu.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(ord.id, col.next)}
                      className="w-full h-8 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-all shadow-sm disabled:opacity-50"
                      disabled={updatingOrder === ord.id}
                    >
                      {col.btnLabel}
                    </button>
                  </div>
                ))}
                {col.list.length === 0 && (
                  <div className="py-12 text-center text-muted-foreground dark:text-zinc-500 font-mono text-xs">
                    {col.empty}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-2xl p-5 space-y-4">
              <h3 className="text-xs font-mono uppercase tracking-wider font-semibold flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-blue-500" /> Submit Satellite Bakery/Prep Indent
              </h3>
              <form onSubmit={handleCreateIndent} className="space-y-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">Ordering Satellite Property</label>
                  <select
                    required
                    value={indentForm.orderingPropertyId}
                    onChange={(e) => setIndentForm((f) => ({ ...f, orderingPropertyId: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  >
                    <option value="">Select outlet property...</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">Central Commissary Hub</label>
                  <select
                    required
                    value={indentForm.commissaryPropertyId}
                    onChange={(e) => setIndentForm((f) => ({ ...f, commissaryPropertyId: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  >
                    <option value="">Select central kitchen...</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                  <select
                    value={indentForm.category}
                    onChange={(e) => setIndentForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  >
                    <option value="BAKERY">BAKERY</option>
                    <option value="PASTRY">PASTRY</option>
                    <option value="BUTCHERY">BUTCHERY</option>
                    <option value="SAUCE_PREP">SAUCE_PREP</option>
                    <option value="READY_TO_COOK">READY_TO_COOK</option>
                  </select>
                </div>
                <input
                  required
                  placeholder="Item Name (e.g. Artisan Butter Croissant)"
                  value={indentForm.itemName}
                  onChange={(e) => setIndentForm((f) => ({ ...f, itemName: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={1}
                    required
                    value={indentForm.quantity}
                    onChange={(e) => setIndentForm((f) => ({ ...f, quantity: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-2 py-2 text-xs font-mono"
                  />
                  <input
                    required
                    value={indentForm.unit}
                    onChange={(e) => setIndentForm((f) => ({ ...f, unit: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-2 py-2 text-xs font-mono"
                  />
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={indentForm.unitCost}
                    onChange={(e) => setIndentForm((f) => ({ ...f, unitCost: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-2 py-2 text-xs font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-primary text-primary-foreground text-xs font-mono font-semibold"
                >
                  Submit Commissary Indent
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 space-y-4">
              {schedule && (
                <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="font-semibold uppercase">Aggregated Production Schedule ({deliveryDate})</span>
                    <span className="text-emerald-600 dark:text-emerald-400">{schedule.totalIndents || 0} indents batched</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(schedule.productionItems || []).map((pi: any, i: number) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-lg bg-muted/40 dark:bg-[#181A1D] border border-border dark:border-[#2B3037] text-xs font-mono"
                      >
                        {pi.name}: <strong>{pi.totalQuantity} {pi.unit}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-2xl overflow-hidden">
                {loadingCommissary ? (
                  <div className="py-12 flex justify-center"><PremiumSpinner /></div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/40 dark:bg-[#141619] border-b border-border dark:border-[#1E2227] font-mono uppercase text-muted-foreground">
                      <tr>
                        <th className="p-3.5">Indent #</th>
                        <th className="p-3.5">Route</th>
                        <th className="p-3.5">Delivery</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5 text-right">HACCP Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border dark:divide-[#1E2227]">
                      {indents.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-8 text-center font-mono text-muted-foreground">
                            No commissary indents queued.
                          </td>
                        </tr>
                      ) : (
                        indents.map((ind) => (
                          <tr key={ind.id}>
                            <td className="p-3.5 font-mono font-bold">{ind.indentNumber}</td>
                            <td className="p-3.5 font-mono">
                              {ind.commissaryProperty?.code || 'HUB'} → {ind.orderingProperty?.code || 'OUTLET'}
                            </td>
                            <td className="p-3.5 font-mono">{ind.deliveryDate}</td>
                            <td className="p-3.5 font-mono">
                              {ind.status}
                              {ind.dispatchTempC != null && (
                                <span className="ml-2 text-sky-500 inline-flex items-center gap-0.5">
                                  <ThermometerSnowflake className="w-3 h-3" /> {ind.dispatchTempC}°C
                                </span>
                              )}
                            </td>
                            <td className="p-3.5 text-right space-x-2">
                              {ind.status === 'SUBMITTED' && (
                                <button
                                  onClick={() => handleDispatchIndent(ind.id)}
                                  className="px-2.5 py-1 rounded bg-blue-600 text-white font-mono text-xs inline-flex items-center gap-1"
                                >
                                  <Truck className="w-3 h-3" /> Dispatch (3.5°C)
                                </button>
                              )}
                              {ind.status === 'DISPATCHED' && (
                                <button
                                  onClick={() => handleReceiveIndent(ind)}
                                  className="px-2.5 py-1 rounded bg-emerald-600 text-white font-mono text-xs inline-flex items-center gap-1"
                                >
                                  <CheckCircle2 className="w-3 h-3" /> Receive
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminPageShell>
  )
}

export default function KitchenDashboard() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-transparent flex items-center justify-center">
          <PremiumSpinner size="lg" text="Loading..." />
        </div>
      }
    >
      <KitchenDashboardContent />
    </Suspense>
  )
}
