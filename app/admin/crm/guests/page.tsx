"use client"

import { useState, useEffect, useCallback } from 'react'
import { AdminPageShell } from '@/components/dashboard/admin/admin-page-shell'
import { Button } from '@/components/ui/button'
import {
  Search,
  UserCheck,
  Star,
  Ban,
  Clock,
  CalendarDays,
  DollarSign,
  Edit,
  ShieldAlert,
  GitMerge,
  Globe2,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react'
import { PremiumSpinner } from '@/components/ui/premium-spinner'
import toast from 'react-hot-toast'
import * as Dialog from '@radix-ui/react-dialog'
import { useProperty } from '@/contexts/property-context'
import { useLuxuryConfirm } from '@/components/ui/luxury-confirm-dialog'
import { useTableSort, useTablePagination, SortableHeader, TablePagination } from '@/components/ui/data-table-controls'

export default function GuestCRMPage() {
  const { activePropertyId, properties } = useProperty()
  const confirm = useLuxuryConfirm()
  const [activeTab, setActiveTab] = useState<'PROFILES' | 'DEDUPLICATION' | 'SECURITY'>('PROFILES')

  // Directory State
  const [guests, setGuests] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [vipOnly, setVipOnly] = useState(false)
  const [selectedGuest, setSelectedGuest] = useState<any>(null)

  // Guest Edit + Cross-Property Dossier State
  const [editVip, setEditVip] = useState('')
  const [editBlacklist, setEditBlacklist] = useState(false)
  const [editReason, setEditReason] = useState('')
  const [dossier, setDossier] = useState<any | null>(null)
  const [dossierLoading, setDossierLoading] = useState(false)
  const [prefDietary, setPrefDietary] = useState('')
  const [prefAllergies, setPrefAllergies] = useState('')
  const [prefRooms, setPrefRooms] = useState('')
  const [prefNote, setPrefNote] = useState('')
  const [savingPrefs, setSavingPrefs] = useState(false)

  // Deduplication State
  const [duplicates, setDuplicates] = useState<any[]>([])
  const [loadingDupes, setLoadingDupes] = useState(false)
  const [mergingId, setMergingId] = useState<string | null>(null)

  // Security Clearance Lookup State
  const [secQuery, setSecQuery] = useState('')
  const [secResult, setSecResult] = useState<any | null>(null)
  const [secLoading, setSecLoading] = useState(false)
  const [secReason, setSecReason] = useState('')

  const {
    sortKey: guestSortKey,
    sortDir: guestSortDir,
    toggleSort: toggleGuestSort,
    sortedItems: sortedGuests,
  } = useTableSort(guests, (g, key) => {
    if (key === 'name') return g.name || ''
    if (key === 'vipStatus') return g.vipStatus || ''
    if (key === 'stays') return Number(g.guestHistory?.totalStays || 0)
    if (key === 'spend') return Number(g.guestHistory?.totalSpend || 0)
    return ''
  })
  const guestPagination = useTablePagination(sortedGuests, 15)

  const fetchGuests = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/crm/guests?search=${encodeURIComponent(search)}&vipOnly=${vipOnly}`)
      if (res.ok) {
        const data = await res.json()
        setGuests(data.guests || [])
      }
    } finally {
      setLoading(false)
    }
  }, [search, vipOnly])

  const fetchDuplicates = useCallback(async () => {
    setLoadingDupes(true)
    try {
      const res = await fetch('/api/crm/deduplication')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to scan duplicates')
      setDuplicates(data.duplicateCandidates || [])
    } catch (err: any) {
      toast.error(err.message || 'Deduplication scan failed')
    } finally {
      setLoadingDupes(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(fetchGuests, 300)
    return () => clearTimeout(timer)
  }, [fetchGuests])

  useEffect(() => {
    if (activeTab === 'DEDUPLICATION') {
      fetchDuplicates()
    }
  }, [activeTab, fetchDuplicates])

  const openGuestProfile = async (guest: any) => {
    setSelectedGuest(guest)
    setEditVip(guest.vipStatus)
    setEditBlacklist(guest.blacklistStatus)
    setEditReason(guest.blacklistReason || '')
    setDossier(null)
    setDossierLoading(true)
    try {
      const q = new URLSearchParams({
        userId: guest.id,
        ...(activePropertyId ? { propertyId: activePropertyId } : {}),
      })
      const res = await fetch(`/api/crm/guest-dossier?${q.toString()}`)
      if (res.ok) {
        const data = await res.json()
        const d = data.dossier
        setDossier(d)
        setPrefDietary((d?.preferences?.dietaryRestrictions || []).join(', '))
        setPrefAllergies((d?.preferences?.allergies || []).join(', '))
        setPrefRooms((d?.preferences?.roomPreferences || []).join(', '))
        setPrefNote(d?.preferences?.conciergeNotes?.latestNote || '')
      }
    } catch {
      // Non-blocking dossier fallback
    } finally {
      setDossierLoading(false)
    }
  }

  const saveGuestUpdates = async () => {
    if (!selectedGuest) return
    try {
      const flagPropertyId = activePropertyId || properties[0]?.id
      const res = await fetch('/api/admin/crm/guests', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedGuest.id,
          vipStatus: editVip,
          blacklistStatus: editBlacklist,
          blacklistReason: editBlacklist ? editReason : null,
        }),
      })

      if (!res.ok) {
        toast.error('Failed to update guest')
        return
      }

      if (flagPropertyId) {
        await fetch('/api/crm/security-alerts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            editBlacklist
              ? {
                  action: 'FLAG',
                  userId: selectedGuest.id,
                  blacklistStatus: true,
                  blacklistReason: editReason || 'Flagged via Guest CRM',
                  vipStatus: editVip,
                  flaggedByPropertyId: flagPropertyId,
                }
              : selectedGuest.blacklistStatus && !editBlacklist
              ? {
                  action: 'CLEAR',
                  userId: selectedGuest.id,
                  pardonReason: 'Cleared via Guest CRM review',
                }
              : {
                  action: 'FLAG',
                  userId: selectedGuest.id,
                  blacklistStatus: false,
                  vipStatus: editVip,
                  flaggedByPropertyId: flagPropertyId,
                }
          ),
        }).catch(() => {})
      }

      toast.success('Guest profile & chain flags updated')
      setSelectedGuest(null)
      fetchGuests()
    } catch {
      toast.error('Error updating guest')
    }
  }

  const saveCrossPropertyPreferences = async () => {
    if (!selectedGuest) return
    setSavingPrefs(true)
    try {
      const splitList = (val: string) =>
        val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      const res = await fetch('/api/crm/guest-dossier', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedGuest.id,
          dietaryRestrictions: splitList(prefDietary),
          allergies: splitList(prefAllergies),
          roomPreferences: splitList(prefRooms),
          conciergeNotes: prefNote ? { latestNote: prefNote } : undefined,
          updatedByPropertyId: activePropertyId || properties[0]?.id,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save preferences')
      toast.success('Cross-property preferences synced across chain')
    } catch (err: any) {
      toast.error(err.message || 'Failed to update preferences')
    } finally {
      setSavingPrefs(false)
    }
  }

  const handleMergeDuplicate = async (primaryId: string, secondaryId: string) => {
    const approved = await confirm({
      title: 'Merge Guest Profiles',
      description: 'This atomically merges the duplicate profile bookings, folios, and loyalty history into the Golden Record. This cannot be undone.',
      confirmText: 'Merge Records',
      variant: 'danger',
    })
    if (!approved) return
    setMergingId(secondaryId)
    try {
      const res = await fetch('/api/crm/deduplication', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ primaryId, secondaryId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || 'Merge failed')
      toast.success('Profiles merged into golden record')
      fetchDuplicates()
      fetchGuests()
    } catch (err: any) {
      toast.error(err.message || 'Merge failed')
    } finally {
      setMergingId(null)
    }
  }

  const handleSecurityLookup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!secQuery.trim()) return
    setSecLoading(true)
    try {
      const q = secQuery.trim()
      const params = new URLSearchParams()
      if (q.includes('@')) params.set('email', q)
      else if (/^[+\d\s()-]{6,}$/.test(q)) params.set('phone', q)
      else params.set('userId', q)
      if (activePropertyId) params.set('propertyId', activePropertyId)

      const res = await fetch(`/api/crm/security-alerts?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Lookup failed')
      setSecResult(data.clearance)
    } catch (err: any) {
      toast.error(err.message || 'Security lookup failed')
      setSecResult(null)
    } finally {
      setSecLoading(false)
    }
  }

  const handleQuickSecurityAction = async (action: 'FLAG' | 'CLEAR') => {
    if (!secResult?.guest?.id) return
    const propId = activePropertyId || properties[0]?.id
    if (action === 'FLAG' && !propId) {
      toast.error('Select an active property first')
      return
    }
    if (action === 'FLAG') {
      const approved = await confirm({
        title: 'Flag Guest on Chain Blacklist',
        description: `Flagging ${secResult.guest.name || 'this guest'} restricts bookings and alerts front desks across all properties.`,
        confirmText: 'Flag Blacklist',
        variant: 'danger',
      })
      if (!approved) return
    }
    try {
      const res = await fetch('/api/crm/security-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          action === 'CLEAR'
            ? { action: 'CLEAR', userId: secResult.guest.id, pardonReason: secReason || 'Cleared by Security Desk' }
            : {
                action: 'FLAG',
                userId: secResult.guest.id,
                blacklistStatus: true,
                blacklistReason: secReason || 'Security alert flagged across chain',
                flaggedByPropertyId: propId,
              }
        ),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || 'Security update failed')
      toast.success(action === 'CLEAR' ? 'Security block cleared' : 'Chain-wide security alert activated')
      setSecReason('')
      const refreshParams = new URLSearchParams({ userId: secResult.guest.id })
      if (propId) refreshParams.set('propertyId', propId)
      const r = await fetch(`/api/crm/security-alerts?${refreshParams.toString()}`)
      if (r.ok) setSecResult((await r.json()).clearance)
      fetchGuests()
    } catch (err: any) {
      toast.error(err.message || 'Action failed')
    }
  }

  return (
    <AdminPageShell
      title="Guest CRM & Profiles"
      subtitle="Manage guest relationships, loyalty tiers, golden-record deduplication & chain security alerts."
      onRefresh={activeTab === 'DEDUPLICATION' ? fetchDuplicates : fetchGuests}
      actions={
        <div className="flex items-center bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-lg p-1 overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('PROFILES')}
            className={`px-3 py-1.5 rounded-md text-xs font-mono transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activeTab === 'PROFILES'
                ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                : 'text-muted-foreground dark:text-zinc-400'
            }`}
          >
            Guest Profiles
          </button>
          <button
            onClick={() => setActiveTab('DEDUPLICATION')}
            className={`px-3 py-1.5 rounded-md text-xs font-mono transition whitespace-nowrap flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activeTab === 'DEDUPLICATION'
                ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                : 'text-muted-foreground dark:text-zinc-400'
            }`}
          >
            <GitMerge className="w-3.5 h-3.5" /> Deduplication
          </button>
          <button
            onClick={() => setActiveTab('SECURITY')}
            className={`px-3 py-1.5 rounded-md text-xs font-mono transition whitespace-nowrap flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activeTab === 'SECURITY'
                ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                : 'text-muted-foreground dark:text-zinc-400'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" /> Security Desk
          </button>
        </div>
      }
    >
      {activeTab === 'PROFILES' && (
        <>
          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground dark:text-zinc-500" />
              <input
                placeholder="Search guests by name, email, or guest ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-card dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs text-foreground dark:text-zinc-100 placeholder:text-muted-foreground dark:placeholder:text-zinc-500 rounded-lg pl-9 pr-3.5 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-ring dark:focus:border-zinc-400 font-mono transition-all shadow-sm"
              />
            </div>
            <button
              onClick={() => setVipOnly(!vipOnly)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono transition-all ${
                vipOnly
                  ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                  : 'bg-card dark:bg-[#181A1D] hover:bg-muted dark:hover:bg-[#20242A] border border-border dark:border-[#2B3037] text-foreground dark:text-zinc-300 shadow-sm'
              }`}
            >
              <Star className="w-3.5 h-3.5" /> VIP Only
            </button>
          </div>

          {loading ? (
            <div className="py-20 flex justify-center">
              <PremiumSpinner />
            </div>
          ) : (
            <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto max-h-[65vh]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-muted/95 dark:bg-[#141619]/95 backdrop-blur-sm border-b border-border dark:border-[#1E2227] text-muted-foreground dark:text-zinc-400 text-[11px] font-mono uppercase tracking-wider">
                    <tr>
                      <th className="p-3.5"><SortableHeader label="Guest Profile" sortKey="name" activeKey={guestSortKey} sortDir={guestSortDir} onSort={toggleGuestSort} /></th>
                      <th className="p-3.5"><SortableHeader label="Loyalty Tier" sortKey="vipStatus" activeKey={guestSortKey} sortDir={guestSortDir} onSort={toggleGuestSort} /></th>
                      <th className="p-3.5"><SortableHeader label="Total Stays" sortKey="stays" activeKey={guestSortKey} sortDir={guestSortDir} onSort={toggleGuestSort} /></th>
                      <th className="p-3.5"><SortableHeader label="Lifetime Value" sortKey="spend" activeKey={guestSortKey} sortDir={guestSortDir} onSort={toggleGuestSort} /></th>
                      <th className="p-3.5 text-right">Account Status & Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border dark:divide-[#1E2227]">
                    {guestPagination.paginatedItems.map((guest: any) => (
                      <tr
                        key={guest.id}
                        className="hover:bg-muted/40 dark:hover:bg-[#16181B] transition-colors group"
                      >
                        <td className="p-3.5">
                          <button
                            type="button"
                            onClick={() => openGuestProfile(guest)}
                            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                          >
                            <span className="block font-semibold text-foreground dark:text-zinc-100 group-hover:text-primary dark:group-hover:text-white transition-colors">
                              {guest.name}
                            </span>
                            <span className="block text-[11px] font-mono text-muted-foreground dark:text-zinc-400">{guest.email}</span>
                          </button>
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-medium ${
                              guest.vipStatus !== 'STANDARD'
                                ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                                : 'bg-muted dark:bg-[#181A1D] text-muted-foreground dark:text-zinc-400 border border-border dark:border-[#2B3037]'
                            }`}
                          >
                            {guest.vipStatus}
                          </span>
                        </td>
                        <td className="p-3.5 font-mono text-foreground dark:text-zinc-300">
                          {guest.guestHistory?.totalStays || 0} stays
                        </td>
                        <td className="p-3.5 font-mono font-bold text-foreground dark:text-zinc-100">
                          ${(guest.guestHistory?.totalSpend || 0).toFixed(2)}
                        </td>
                        <td className="p-3.5 text-right">
                          <div className="inline-flex items-center gap-2 justify-end">
                            {guest.blacklistStatus ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                <Ban className="w-3 h-3" /> BLACKLISTED
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                <UserCheck className="w-3 h-3" /> ACTIVE
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => openGuestProfile(guest)}
                              className="px-2.5 py-1 rounded-md border border-border dark:border-[#2B3037] bg-muted/40 dark:bg-[#181A1D] hover:bg-muted text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              Inspect
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {guests.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-12 text-center text-muted-foreground dark:text-zinc-500 font-mono">
                          No guests found matching search parameters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <TablePagination
                totalItems={sortedGuests.length}
                page={guestPagination.page}
                pageSize={guestPagination.pageSize}
                onPageChange={guestPagination.setPage}
                onPageSizeChange={guestPagination.setPageSize}
              />
            </div>
          )}
        </>
      )}

      {activeTab === 'DEDUPLICATION' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground dark:text-white flex items-center gap-2">
                <GitMerge className="w-4 h-4 text-blue-500" /> Golden Record Identity Resolution
              </h2>
              <p className="text-xs text-muted-foreground font-mono mt-0.5">
                Detects duplicate profiles across sister properties by email, phone, and normalized name.
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={fetchDuplicates} disabled={loadingDupes} className="font-mono text-xs">
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loadingDupes ? 'animate-spin' : ''}`} /> Rescan Chain
            </Button>
          </div>

          {loadingDupes ? (
            <div className="py-16 flex justify-center">
              <PremiumSpinner />
            </div>
          ) : duplicates.length === 0 ? (
            <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-12 text-center font-mono text-xs text-muted-foreground">
              <ShieldCheck className="w-8 h-8 mx-auto mb-2 text-emerald-500" />
              No duplicate guest clusters detected. All chain profiles are golden records.
            </div>
          ) : (
            <div className="space-y-3">
              {duplicates.map((dup, idx) => (
                <div
                  key={`${dup.primaryCandidate.id}-${dup.duplicateCandidate.id}-${idx}`}
                  className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
                    <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                      <span className="text-[10px] font-mono uppercase text-emerald-600 dark:text-emerald-400 font-bold">
                        Primary Golden Candidate ({dup.primaryCandidate.totalBookings} bookings)
                      </span>
                      <p className="font-semibold text-sm mt-1">{dup.primaryCandidate.name}</p>
                      <p className="text-xs font-mono text-muted-foreground">{dup.primaryCandidate.email}</p>
                      {dup.primaryCandidate.phone && (
                        <p className="text-xs font-mono text-muted-foreground">{dup.primaryCandidate.phone}</p>
                      )}
                    </div>
                    <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
                      <span className="text-[10px] font-mono uppercase text-amber-600 dark:text-amber-400 font-bold">
                        Duplicate Candidate ({dup.duplicateCandidate.totalBookings} bookings)
                      </span>
                      <p className="font-semibold text-sm mt-1">{dup.duplicateCandidate.name}</p>
                      <p className="text-xs font-mono text-muted-foreground">{dup.duplicateCandidate.email}</p>
                      {dup.duplicateCandidate.phone && (
                        <p className="text-xs font-mono text-muted-foreground">{dup.duplicateCandidate.phone}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="text-xs font-mono px-2.5 py-1 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                      {dup.confidenceScore}% Match • {dup.matchReason}
                    </span>
                    <Button
                      size="sm"
                      disabled={mergingId === dup.duplicateCandidate.id}
                      onClick={() => handleMergeDuplicate(dup.primaryCandidate.id, dup.duplicateCandidate.id)}
                      className="font-mono text-xs"
                    >
                      <GitMerge className="w-3.5 h-3.5 mr-1.5" />
                      {mergingId === dup.duplicateCandidate.id ? 'Merging...' : 'Merge into Golden Record'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'SECURITY' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSecurityLookup}
            className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-4 flex flex-col sm:flex-row gap-3"
          >
            <input
              value={secQuery}
              onChange={(e) => setSecQuery(e.target.value)}
              placeholder="Check clearance by guest email, phone, or user ID..."
              className="flex-1 bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3.5 py-2 text-xs font-mono"
            />
            <Button type="submit" disabled={secLoading} className="font-mono text-xs">
              <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
              {secLoading ? 'Checking...' : 'Check Chain Clearance'}
            </Button>
          </form>

          {secResult && (
            <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border dark:border-[#1E2227] pb-4">
                <div>
                  <h3 className="text-base font-bold text-foreground dark:text-white">{secResult.guest?.name}</h3>
                  <p className="text-xs font-mono text-muted-foreground">
                    {secResult.guest?.email} {secResult.guest?.phone ? `• ${secResult.guest.phone}` : ''}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-mono font-bold border ${
                    secResult.isCleared
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                      : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                  }`}
                >
                  {secResult.isCleared ? 'CLEARED FOR CHECK-IN' : 'SECURITY BLOCK ACTIVE'}
                </span>
              </div>

              {secResult.securityAlert && (
                <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs font-mono flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">{secResult.securityAlert.level}</p>
                    <p className="text-muted-foreground dark:text-zinc-300 mt-0.5">{secResult.securityAlert.message}</p>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  value={secReason}
                  onChange={(e) => setSecReason(e.target.value)}
                  placeholder="Security reason / incident reference or pardon notes..."
                  className="flex-1 bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                />
                {secResult.guest?.blacklistStatus ? (
                  <Button onClick={() => handleQuickSecurityAction('CLEAR')} variant="outline" className="font-mono text-xs">
                    Clear Security Block
                  </Button>
                ) : (
                  <Button
                    onClick={() => handleQuickSecurityAction('FLAG')}
                    className="bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs"
                  >
                    Flag Chain Blacklist
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Guest Profile & Cross-Property Dossier Dialog */}
      <Dialog.Root open={!!selectedGuest} onOpenChange={(open: boolean) => !open && setSelectedGuest(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/60 dark:bg-black/80 backdrop-blur-sm z-50" />
          <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-3xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl shadow-2xl p-6 z-50 max-h-[90vh] overflow-y-auto">
            {selectedGuest && (
              <div className="space-y-5 text-foreground dark:text-zinc-100">
                <div className="flex justify-between items-start border-b border-border dark:border-[#1E2227] pb-4">
                  <div>
                    <Dialog.Title className="text-base font-semibold text-foreground dark:text-zinc-100">{selectedGuest.name}</Dialog.Title>
                    <Dialog.Description className="text-xs font-mono text-muted-foreground dark:text-zinc-400 mt-0.5">
                      {selectedGuest.email} {selectedGuest.phone ? `• ${selectedGuest.phone}` : ''}
                    </Dialog.Description>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-medium ${
                      selectedGuest.vipStatus !== 'STANDARD'
                        ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                        : 'bg-muted dark:bg-[#181A1D] text-muted-foreground dark:text-zinc-400 border border-border dark:border-[#2B3037]'
                    }`}
                  >
                    {selectedGuest.vipStatus}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-muted/30 dark:bg-[#181A1D] p-3.5 rounded-lg border border-border dark:border-[#1E2227]">
                    <p className="text-[10px] font-mono uppercase text-muted-foreground dark:text-zinc-400 mb-1 flex items-center">
                      <CalendarDays className="w-3 h-3 mr-1" /> Total Stays
                    </p>
                    <p className="text-lg font-mono font-bold text-foreground dark:text-zinc-100">
                      {dossier?.chainMetrics?.totalChainStays ?? (selectedGuest.guestHistory?.totalStays || 0)}
                    </p>
                  </div>
                  <div className="bg-muted/30 dark:bg-[#181A1D] p-3.5 rounded-lg border border-border dark:border-[#1E2227]">
                    <p className="text-[10px] font-mono uppercase text-muted-foreground dark:text-zinc-400 mb-1 flex items-center">
                      <Clock className="w-3 h-3 mr-1" /> Properties Visited
                    </p>
                    <p className="text-lg font-mono font-bold text-foreground dark:text-zinc-100">
                      {dossier?.chainMetrics?.propertiesVisitedCount ?? 1}
                    </p>
                  </div>
                  <div className="bg-muted/30 dark:bg-[#181A1D] p-3.5 rounded-lg border border-border dark:border-[#1E2227]">
                    <p className="text-[10px] font-mono uppercase text-muted-foreground dark:text-zinc-400 mb-1 flex items-center">
                      <DollarSign className="w-3 h-3 mr-1" /> Chain Lifetime Value
                    </p>
                    <p className="text-lg font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      ${Number(dossier?.chainMetrics?.totalChainSpend ?? (selectedGuest.guestHistory?.totalSpend || 0)).toFixed(2)}
                    </p>
                  </div>
                </div>

                {/* Global Cross-Property Dossier Preferences */}
                <div className="bg-muted/20 dark:bg-[#181A1D] rounded-lg border border-border dark:border-[#1E2227] p-4 space-y-3">
                  <h3 className="font-mono text-xs uppercase tracking-wider font-semibold flex items-center gap-1.5">
                    <Globe2 className="w-3.5 h-3.5 text-blue-500" /> Global Cross-Property Preferences & Allergies
                  </h3>
                  {dossierLoading ? (
                    <p className="text-xs font-mono text-muted-foreground">Loading chain dossier...</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[10px] font-mono uppercase text-muted-foreground block mb-1">Dietary</label>
                          <input
                            value={prefDietary}
                            onChange={(e) => setPrefDietary(e.target.value)}
                            placeholder="Vegan, Halal..."
                            className="w-full bg-card dark:bg-[#121417] border border-border dark:border-[#2B3037] rounded-lg px-2.5 py-1.5 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-mono uppercase text-muted-foreground block mb-1">Allergies</label>
                          <input
                            value={prefAllergies}
                            onChange={(e) => setPrefAllergies(e.target.value)}
                            placeholder="Peanuts, Feather..."
                            className="w-full bg-card dark:bg-[#121417] border border-border dark:border-[#2B3037] rounded-lg px-2.5 py-1.5 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-mono uppercase text-muted-foreground block mb-1">Room Prefs</label>
                          <input
                            value={prefRooms}
                            onChange={(e) => setPrefRooms(e.target.value)}
                            placeholder="High Floor, Quiet..."
                            className="w-full bg-card dark:bg-[#121417] border border-border dark:border-[#2B3037] rounded-lg px-2.5 py-1.5 text-xs font-mono"
                          />
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          value={prefNote}
                          onChange={(e) => setPrefNote(e.target.value)}
                          placeholder="Cross-property concierge note..."
                          className="flex-1 bg-card dark:bg-[#121417] border border-border dark:border-[#2B3037] rounded-lg px-2.5 py-1.5 text-xs font-mono"
                        />
                        <Button size="sm" variant="outline" onClick={saveCrossPropertyPreferences} disabled={savingPrefs} className="font-mono text-xs">
                          {savingPrefs ? 'Syncing...' : 'Sync Preferences'}
                        </Button>
                      </div>
                    </>
                  )}
                </div>

                {/* Operational Overrides */}
                <div className="bg-muted/20 dark:bg-[#181A1D] rounded-lg border border-border dark:border-[#1E2227] p-4 space-y-4">
                  <h3 className="font-mono text-xs uppercase tracking-wider text-foreground dark:text-zinc-200 font-semibold flex items-center">
                    <Edit className="w-3.5 h-3.5 mr-1.5 text-muted-foreground dark:text-zinc-400" /> Operational Overrides & Chain Security
                  </h3>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 mb-1.5 block">
                        Loyalty Tier
                      </label>
                      <select
                        className="w-full bg-card dark:bg-[#121417] border border-border dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs text-foreground dark:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-ring dark:focus:border-zinc-400 font-mono shadow-sm"
                        value={editVip}
                        onChange={(e) => setEditVip(e.target.value)}
                      >
                        <option value="STANDARD">Standard</option>
                        <option value="SILVER">Silver</option>
                        <option value="GOLD">Gold</option>
                        <option value="PLATINUM">Platinum</option>
                        <option value="VIP">VIP</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 mb-1.5 block flex items-center">
                        <ShieldAlert className="w-3 h-3 mr-1 text-rose-500 dark:text-rose-400" /> Restriction Flag
                      </label>
                      <label className="flex items-center gap-2 text-xs p-2.5 bg-card dark:bg-[#121417] rounded-lg border border-border dark:border-[#2B3037] cursor-pointer shadow-sm">
                        <input
                          type="checkbox"
                          checked={editBlacklist}
                          onChange={(e) => setEditBlacklist(e.target.checked)}
                          className="w-4 h-4 rounded bg-background dark:bg-[#181A1D] border-border dark:border-[#2B3037] accent-rose-500"
                        />
                        <span className={`font-mono text-xs ${editBlacklist ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-foreground dark:text-zinc-300'}`}>
                          Blacklist Guest Record
                        </span>
                      </label>
                    </div>
                  </div>

                  {editBlacklist && (
                    <div className="space-y-1.5 pt-1">
                      <label className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 block">
                        Incident Justification
                      </label>
                      <input
                        value={editReason}
                        onChange={(e) => setEditReason(e.target.value)}
                        placeholder="e.g. Caused property damage / unauthorized disturbance during stay..."
                        className="w-full bg-card dark:bg-[#121417] border border-rose-500/30 text-foreground dark:text-zinc-100 text-xs rounded-lg px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-rose-500 font-mono shadow-sm"
                      />
                    </div>
                  )}

                  <div className="flex justify-end pt-3 border-t border-border dark:border-[#1E2227]">
                    <Button
                      onClick={saveGuestUpdates}
                      className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold text-xs font-mono uppercase tracking-wider rounded-lg h-9 px-4 shadow-sm"
                    >
                      Save Profile Updates
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AdminPageShell>
  )
}
