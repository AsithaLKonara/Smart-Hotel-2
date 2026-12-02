'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  Users,
  Search,
  Plus,
  Calendar,
  Building2,
  Layers,
  X,
  Trash2,
  Eye,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { AdminPageShell } from '@/components/dashboard/admin/admin-page-shell'
import { useLuxuryConfirm } from '@/components/ui/luxury-confirm-dialog'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { useTablePagination, useTableSort, SortableHeader, TablePagination } from '@/components/ui/data-table-controls'

interface GroupRow {
  id: string
  name: string
  code: string
  startDate: string
  endDate: string
  totalRooms: number
  pickedUpRooms: number
  masterFolioBalance: number
  status?: string
}

interface PropertyOption {
  id: string
  name: string
  code: string
  roomTypes: Array<{ id: string; name: string; baseRate?: number }>
}

interface MasterContractSummaryRow {
  contractCode: string
  contractName: string
  organizerName: string
  organizerEmail: string
  startDate: string
  endDate: string
  status: string
}

export function GroupsClient({
  initialGroups,
  properties,
}: {
  initialGroups: GroupRow[]
  properties: PropertyOption[]
}) {
  const confirm = useLuxuryConfirm()
  const [activeTab, setActiveTab] = useState<'MASTER_CONTRACTS' | 'ALLOTMENTS'>('MASTER_CONTRACTS')
  const [search, setSearch] = useState('')
  const [filterMode, setFilterMode] = useState<'ACTIVE' | 'PAST'>('ACTIVE')
  const [contracts, setContracts] = useState<MasterContractSummaryRow[]>([])
  const [loadingContracts, setLoadingContracts] = useState(true)
  const [selectedContract, setSelectedContract] = useState<any | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const [contractName, setContractName] = useState('')
  const [organizerName, setOrganizerName] = useState('')
  const [organizerEmail, setOrganizerEmail] = useState('')
  const [startDate, setStartDate] = useState('2026-12-15')
  const [endDate, setEndDate] = useState('2026-12-18')
  const [expectedAttendees, setExpectedAttendees] = useState(50)
  const [allocations, setAllocations] = useState<
    Array<{ propertyId: string; roomTypeId: string; blockedCount: number; contractedRate: number }>
  >(() => {
    const firstProp = properties[0]
    const firstRt = firstProp?.roomTypes?.[0]
    return firstProp && firstRt
      ? [{ propertyId: firstProp.id, roomTypeId: firstRt.id, blockedCount: 10, contractedRate: firstRt.baseRate || 180 }]
      : []
  })

  const fetchContracts = useCallback(async () => {
    setLoadingContracts(true)
    try {
      const res = await fetch('/api/crs/group-blocks')
      if (res.ok) {
        const data = await res.json()
        setContracts(data.contracts || [])
      }
    } catch {
      toast.error('Failed to load master contracts')
    } finally {
      setLoadingContracts(false)
    }
  }, [])

  useEffect(() => {
    fetchContracts()
  }, [fetchContracts])

  const inspectContract = async (code: string) => {
    try {
      const res = await fetch(`/api/crs/group-blocks/${encodeURIComponent(code)}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load contract')
      setSelectedContract(data.contract)
    } catch (err: any) {
      toast.error(err.message || 'Unable to load contract details')
    }
  }

  const releaseContract = async (code: string) => {
    const approved = await confirm({
      title: 'Release Master Group Contract',
      description: `This will permanently release all blocked room inventory across sister properties under contract ${code}. Type the contract code to confirm.`,
      confirmText: 'Release Contract',
      variant: 'danger',
      requireConfirmText: code,
    })
    if (!approved) return
    try {
      const res = await fetch(`/api/crs/group-blocks/${encodeURIComponent(code)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'RELEASE' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to release contract')
      toast.success(`Master contract ${code} released`)
      setSelectedContract(null)
      fetchContracts()
    } catch (err: any) {
      toast.error(err.message || 'Release failed')
    }
  }

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!contractName.trim() || !organizerName.trim() || !organizerEmail.trim()) {
      setFormError('Contract name, organizer name, and organizer email are required.')
      return
    }
    if (startDate && endDate && endDate < startDate) {
      setFormError('End date cannot be earlier than start date.')
      return
    }
    if (allocations.length === 0) {
      setFormError('Add at least one property allocation.')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/crs/group-blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractName,
          organizerName,
          organizerEmail,
          startDate,
          endDate,
          expectedAttendees: Number(expectedAttendees),
          allocations: allocations.map((a) => ({
            ...a,
            blockedCount: Number(a.blockedCount),
            contractedRate: Number(a.contractedRate),
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to create master contract')
      toast.success(`Master contract ${data.masterContract?.contractCode || ''} created`)
      setShowCreateModal(false)
      setContractName('')
      setOrganizerName('')
      setOrganizerEmail('')
      setFormError(null)
      fetchContracts()
    } catch (err: any) {
      const msg = err.message || 'Creation failed'
      setFormError(msg)
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const now = Date.now()
  const filteredGroups = initialGroups.filter((g) => {
    const matchesSearch =
      !search ||
      g.name.toLowerCase().includes(search.toLowerCase()) ||
      g.code.toLowerCase().includes(search.toLowerCase())
    const isPast = new Date(g.endDate).getTime() < now
    return matchesSearch && (filterMode === 'ACTIVE' ? !isPast : isPast)
  })

  const filteredContracts = contracts.filter(
    (c) =>
      !search ||
      c.contractName.toLowerCase().includes(search.toLowerCase()) ||
      c.contractCode.toLowerCase().includes(search.toLowerCase()) ||
      c.organizerName.toLowerCase().includes(search.toLowerCase())
  )

  const {
    sortKey: contractSortKey,
    sortDir: contractSortDir,
    toggleSort: toggleContractSort,
    sortedItems: sortedContracts,
  } = useTableSort(filteredContracts, (c, key) => {
    if (key === 'name') return c.contractName
    if (key === 'organizer') return c.organizerName
    if (key === 'startDate') return c.startDate ? new Date(c.startDate) : 0
    if (key === 'status') return c.status
    return ''
  })
  const contractsPagination = useTablePagination(sortedContracts, 15)
  const allotmentsPagination = useTablePagination(filteredGroups, 15)

  return (
    <AdminPageShell
      title="Group Master Folios"
      subtitle="Manage room blocks, allotments, and master accounts."
      onRefresh={fetchContracts}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-lg p-1 overflow-x-auto max-w-full">
            <button
              onClick={() => setActiveTab('MASTER_CONTRACTS')}
              className={`px-3 py-1.5 rounded-md text-xs font-mono transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                activeTab === 'MASTER_CONTRACTS'
                  ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground dark:text-zinc-400'
              }`}
            >
              Master Contracts ({contracts.length})
            </button>
            <button
              onClick={() => setActiveTab('ALLOTMENTS')}
              className={`px-3 py-1.5 rounded-md text-xs font-mono transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                activeTab === 'ALLOTMENTS'
                  ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground dark:text-zinc-400'
              }`}
            >
              Room Allotments ({initialGroups.length})
            </button>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="w-4 h-4" /> New Group Block
          </button>
        </div>
      }
    >
      <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-border dark:border-[#1E2227] bg-muted/30 dark:bg-[#141619] flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground dark:text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search groups, contracts, or organizers..."
              className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg pl-10 pr-4 py-2 text-xs font-mono text-foreground dark:text-zinc-100 placeholder:text-muted-foreground dark:placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-ring"
            />
          </div>
          {activeTab === 'ALLOTMENTS' && (
            <div className="flex gap-2 w-full sm:w-auto">
              <button
                onClick={() => setFilterMode('ACTIVE')}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-mono border transition ${
                  filterMode === 'ACTIVE'
                    ? 'bg-primary/10 border-primary/30 text-primary font-semibold'
                    : 'bg-background dark:bg-[#181A1D] border-border dark:border-[#2B3037] text-muted-foreground'
                }`}
              >
                Active Blocks
              </button>
              <button
                onClick={() => setFilterMode('PAST')}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-mono border transition ${
                  filterMode === 'PAST'
                    ? 'bg-primary/10 border-primary/30 text-primary font-semibold'
                    : 'bg-background dark:bg-[#181A1D] border-border dark:border-[#2B3037] text-muted-foreground'
                }`}
              >
                Past Blocks
              </button>
            </div>
          )}
        </div>

        {activeTab === 'MASTER_CONTRACTS' ? (
          <>
          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-muted/95 dark:bg-[#141619]/95 backdrop-blur-sm border-b border-border dark:border-[#1E2227]">
                <tr className="uppercase tracking-wider font-mono text-muted-foreground dark:text-zinc-400">
                  <th className="p-4"><SortableHeader label="Master Contract" sortKey="name" activeKey={contractSortKey} sortDir={contractSortDir} onSort={toggleContractSort} /></th>
                  <th className="p-4"><SortableHeader label="Organizer" sortKey="organizer" activeKey={contractSortKey} sortDir={contractSortDir} onSort={toggleContractSort} /></th>
                  <th className="p-4"><SortableHeader label="Stay Window" sortKey="startDate" activeKey={contractSortKey} sortDir={contractSortDir} onSort={toggleContractSort} /></th>
                  <th className="p-4"><SortableHeader label="Status" sortKey="status" activeKey={contractSortKey} sortDir={contractSortDir} onSort={toggleContractSort} /></th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-[#1E2227]">
                {loadingContracts ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center font-mono text-muted-foreground">
                      <RefreshCw className="w-4 h-4 animate-spin inline mr-2" />
                      Loading master group contracts...
                    </td>
                  </tr>
                ) : contractsPagination.paginatedItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center font-mono text-muted-foreground dark:text-zinc-500">
                      No multi-property master contracts found. Click &ldquo;New Group Block&rdquo; to create one.
                    </td>
                  </tr>
                ) : (
                  contractsPagination.paginatedItems.map((c) => (
                    <tr key={c.contractCode} className="hover:bg-muted/30 dark:hover:bg-[#16181B] transition-colors">
                      <td className="p-4">
                        <div className="font-semibold text-foreground dark:text-white">{c.contractName}</div>
                        <div className="font-mono text-[11px] text-blue-600 dark:text-blue-400">{c.contractCode}</div>
                      </td>
                      <td className="p-4">
                        <div className="font-medium text-foreground dark:text-zinc-200">{c.organizerName}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">{c.organizerEmail}</div>
                      </td>
                      <td className="p-4 font-mono text-foreground/80 dark:text-zinc-300">
                        <Calendar className="w-3.5 h-3.5 inline mr-1.5 text-muted-foreground" />
                        {new Date(c.startDate).toLocaleDateString()} – {new Date(c.endDate).toLocaleDateString()}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                            c.status === 'CONFIRMED'
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                              : 'bg-zinc-500/10 text-zinc-500 border-zinc-500/20'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="p-4 text-right space-x-2">
                        <button
                          onClick={() => inspectContract(c.contractCode)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-muted/60 hover:bg-muted dark:bg-[#181A1D] dark:hover:bg-[#22262B] border border-border dark:border-[#2B3037] font-mono text-xs"
                        >
                          <Eye className="w-3.5 h-3.5" /> Inspect
                        </button>
                        {c.status !== 'CANCELLED' && (
                          <button
                            onClick={() => releaseContract(c.contractCode)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-mono text-xs"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Release
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            totalItems={sortedContracts.length}
            page={contractsPagination.page}
            pageSize={contractsPagination.pageSize}
            onPageChange={contractsPagination.setPage}
            onPageSizeChange={contractsPagination.setPageSize}
          />
          </>
        ) : (
          <>
          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-muted/95 dark:bg-[#141619]/95 backdrop-blur-sm border-b border-border dark:border-[#1E2227]">
                <tr className="text-xs uppercase tracking-wider font-mono text-muted-foreground dark:text-zinc-400">
                  <th className="p-4 font-medium">Group Name</th>
                  <th className="p-4 font-medium">Dates</th>
                  <th className="p-4 font-medium">Allotment</th>
                  <th className="p-4 font-medium">Picked Up</th>
                  <th className="p-4 font-medium">Master Folio Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-[#1E2227]">
                {allotmentsPagination.paginatedItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground dark:text-zinc-500 font-mono text-xs">
                      No matching group blocks found.
                    </td>
                  </tr>
                ) : (
                  allotmentsPagination.paginatedItems.map((group) => (
                    <tr key={group.id} className="hover:bg-muted/30 dark:hover:bg-[#16181B] transition-colors">
                      <td className="p-4">
                        <div className="font-medium text-foreground dark:text-white">{group.name}</div>
                        <div className="text-xs font-mono text-muted-foreground dark:text-zinc-400">{group.code}</div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2 text-xs font-mono text-foreground/80 dark:text-zinc-300">
                          <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                          {new Date(group.startDate).toLocaleDateString()} - {new Date(group.endDate).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="p-4 text-xs font-mono text-foreground/80 dark:text-zinc-300">{group.totalRooms} Rooms</td>
                      <td className="p-4 text-xs font-mono text-foreground/80 dark:text-zinc-300">
                        <div className="w-full bg-muted dark:bg-[#181A1D] rounded-full h-1.5 mb-1 mt-1">
                          <div
                            className="bg-primary h-1.5 rounded-full"
                            style={{ width: `${Math.min(100, (group.pickedUpRooms / (group.totalRooms || 1)) * 100)}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-muted-foreground">{group.pickedUpRooms} / {group.totalRooms} Picked</span>
                      </td>
                      <td className="p-4 font-mono font-semibold text-foreground dark:text-white">
                        ${Number(group.masterFolioBalance || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            totalItems={filteredGroups.length}
            page={allotmentsPagination.page}
            pageSize={allotmentsPagination.pageSize}
            onPageChange={allotmentsPagination.setPage}
            onPageSizeChange={allotmentsPagination.setPageSize}
          />
          </>
        )}
      </div>

      {/* Inspect Master Contract Modal */}
      <Dialog open={Boolean(selectedContract)} onOpenChange={(o) => !o && setSelectedContract(null)}>
        <DialogContent className="max-w-2xl space-y-5">
          {selectedContract && (
            <>
              <DialogHeader className="border-b border-border dark:border-[#1E2227] pb-4 text-left">
                <span className="text-[11px] font-mono uppercase text-blue-600 dark:text-blue-400">
                  {selectedContract.contractCode}
                </span>
                <DialogTitle className="text-lg font-bold text-foreground dark:text-white">
                  {selectedContract.contractName}
                </DialogTitle>
                <DialogDescription className="text-xs font-mono">
                  {selectedContract.organizerName} ({selectedContract.organizerEmail})
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-3 gap-3 text-xs font-mono">
                <div className="p-3 rounded-lg bg-muted/30 dark:bg-[#181A1D] border border-border dark:border-[#22262B]">
                  <span className="text-muted-foreground block text-[11px] uppercase">Properties</span>
                  <span className="text-base font-bold text-foreground dark:text-white">{selectedContract.totalProperties}</span>
                </div>
                <div className="p-3 rounded-lg bg-muted/30 dark:bg-[#181A1D] border border-border dark:border-[#22262B]">
                  <span className="text-muted-foreground block text-[11px] uppercase">Total Blocked</span>
                  <span className="text-base font-bold text-foreground dark:text-white">{selectedContract.totalRoomsBlocked} Rooms</span>
                </div>
                <div className="p-3 rounded-lg bg-muted/30 dark:bg-[#181A1D] border border-border dark:border-[#22262B]">
                  <span className="text-muted-foreground block text-[11px] uppercase">Nightly Gross</span>
                  <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                    ${Number(selectedContract.consolidatedNightlyRate || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {(selectedContract.participatingProperties || []).map((prop: any) => (
                  <div
                    key={prop.propertyId}
                    className="p-4 rounded-xl bg-muted/20 dark:bg-[#181A1D] border border-border dark:border-[#22262B] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-blue-500" />
                        {prop.propertyName} ({prop.propertyCode})
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {prop.blocks.map((b: any) => (
                        <div key={b.blockId} className="flex justify-between text-xs font-mono text-muted-foreground dark:text-zinc-300">
                          <span>{b.roomTypeName}</span>
                          <span>
                            {b.blockedCount} rooms @ ${Number(b.contractedRate).toFixed(2)}/night
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create Master Contract Modal */}
      <Dialog
        open={showCreateModal}
        onOpenChange={async (o) => {
          if (!o) {
            const isDirty = Boolean(contractName.trim() || organizerName.trim() || organizerEmail.trim())
            if (isDirty) {
              const discard = await confirm({
                title: 'Discard Unsaved Group Contract?',
                description: 'You have unsaved master contract details. Discard changes and close?',
                confirmText: 'Discard',
                variant: 'warning',
              })
              if (!discard) return
            }
            setFormError(null)
            setShowCreateModal(false)
          }
        }}
      >
        <DialogContent className="max-w-2xl space-y-5">
          <DialogHeader className="border-b border-border dark:border-[#1E2227] pb-3 text-left">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-500" />
              <DialogTitle className="text-base font-bold text-foreground dark:text-white">
                Create Multi-Property Master Group Contract
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs font-mono">
              Block rooms and negotiate group rates across sister properties.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateContract} className="space-y-4">
              {formError && (
                <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-muted-foreground mb-1">Contract Name *</label>
                  <input
                    required
                    value={contractName}
                    onChange={(e) => setContractName(e.target.value)}
                    placeholder="e.g. Global FinTech Summit 2026"
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-muted-foreground mb-1">Expected Attendees</label>
                  <input
                    type="number"
                    min={1}
                    value={expectedAttendees}
                    onChange={(e) => setExpectedAttendees(Number(e.target.value))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-muted-foreground mb-1">Organizer Name *</label>
                  <input
                    required
                    value={organizerName}
                    onChange={(e) => setOrganizerName(e.target.value)}
                    placeholder="e.g. Apex Conferences"
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-muted-foreground mb-1">Organizer Email *</label>
                  <input
                    type="email"
                    required
                    value={organizerEmail}
                    onChange={(e) => setOrganizerEmail(e.target.value)}
                    placeholder="events@apex.org"
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-muted-foreground mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-muted-foreground mb-1">End Date *</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-border dark:border-[#1E2227] pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase font-semibold text-foreground dark:text-zinc-200">
                    Multi-Property Allocations
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const p = properties[0]
                      const rt = p?.roomTypes?.[0]
                      if (!p || !rt) return
                      setAllocations((prev) => [
                        ...prev,
                        { propertyId: p.id, roomTypeId: rt.id, blockedCount: 5, contractedRate: rt.baseRate || 150 },
                      ])
                    }}
                    className="text-xs font-mono text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Property Split
                  </button>
                </div>

                {allocations.map((alloc, idx) => {
                  const selectedProp = properties.find((p) => p.id === alloc.propertyId) || properties[0]
                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-end bg-muted/20 dark:bg-[#181A1D] p-3 rounded-lg border border-border dark:border-[#22262B]"
                    >
                      <div className="col-span-4">
                        <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">Property</label>
                        <select
                          value={alloc.propertyId}
                          onChange={(e) => {
                            const newProp = properties.find((p) => p.id === e.target.value)
                            const firstRt = newProp?.roomTypes?.[0]
                            setAllocations((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, propertyId: e.target.value, roomTypeId: firstRt?.id || '' }
                                  : item
                              )
                            )
                          }}
                          className="w-full bg-background dark:bg-[#121417] border border-input dark:border-[#2B3037] rounded-md px-2 py-1.5 text-xs font-mono"
                        >
                          {properties.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-3">
                        <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">Room Type</label>
                        <select
                          value={alloc.roomTypeId}
                          onChange={(e) =>
                            setAllocations((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, roomTypeId: e.target.value } : item))
                            )
                          }
                          className="w-full bg-background dark:bg-[#121417] border border-input dark:border-[#2B3037] rounded-md px-2 py-1.5 text-xs font-mono"
                        >
                          {(selectedProp?.roomTypes || []).map((rt) => (
                            <option key={rt.id} value={rt.id}>
                              {rt.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">Rooms</label>
                        <input
                          type="number"
                          min={1}
                          value={alloc.blockedCount}
                          onChange={(e) =>
                            setAllocations((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, blockedCount: Number(e.target.value) } : item))
                            )
                          }
                          className="w-full bg-background dark:bg-[#121417] border border-input dark:border-[#2B3037] rounded-md px-2 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">Rate ($)</label>
                        <input
                          type="number"
                          min={1}
                          value={alloc.contractedRate}
                          onChange={(e) =>
                            setAllocations((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, contractedRate: Number(e.target.value) } : item
                              )
                            )
                          }
                          className="w-full bg-background dark:bg-[#121417] border border-input dark:border-[#2B3037] rounded-md px-2 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          aria-label={`Remove allocation row ${idx + 1}`}
                          onClick={() => setAllocations((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border dark:border-[#1E2227]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg bg-muted dark:bg-[#181A1D] text-xs font-mono"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-mono font-semibold flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {submitting ? 'Creating...' : 'Create Master Contract'}
                </button>
              </div>
            </form>
        </DialogContent>
      </Dialog>
    </AdminPageShell>
  )
}
