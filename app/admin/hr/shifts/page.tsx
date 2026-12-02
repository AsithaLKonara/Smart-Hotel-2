"use client"

import { useState, useEffect } from 'react'
import { AdminPageShell } from '@/components/dashboard/admin/admin-page-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PremiumSpinner } from '@/components/ui/premium-spinner'
import * as Dialog from '@radix-ui/react-dialog'
import { Plus, Clock, Calendar as CalendarIcon, X, AlertTriangle, Globe2, DollarSign } from 'lucide-react'
import toast from 'react-hot-toast'
import { useProperty } from '@/contexts/property-context'
import { useTablePagination, TablePagination } from '@/components/ui/data-table-controls'

function ModalShell({ open, onClose, title, children }: { open: boolean, onClose: () => void, title: string, children: React.ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={(o: boolean) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-card dark:bg-[#0a0a0f] border border-border dark:border-white/10 rounded-2xl shadow-2xl p-6 z-50 text-foreground dark:text-white">
          <div className="flex justify-between items-center mb-6">
            <Dialog.Title className="text-xl font-bold text-foreground dark:text-white">{title}</Dialog.Title>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title} dialog`}
              className="text-muted-foreground hover:text-foreground dark:text-white/40 dark:hover:text-white transition-colors rounded-lg p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export default function ShiftsPage() {
  const [shifts, setShifts] = useState<any[]>([])
  const [employees, setEmployees] = useState<any[]>([])
  const [activeAttendances, setActiveAttendances] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const { activePropertyId, properties } = useProperty()
  const [activeTab, setActiveTab] = useState<'ROSTER' | 'FLOATING'>('ROSTER')
  const [floatingForm, setFloatingForm] = useState({
    employeeId: '',
    targetPropertyId: '',
    startTime: '',
    endTime: '',
    role: '',
    hourlyRate: '25',
    reliefReason: 'Cross-property operational relief coverage',
  })
  const [splitRange, setSplitRange] = useState({
    periodStart: new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0],
    periodEnd: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
  })
  const [payrollAllocation, setPayrollAllocation] = useState<any[]>([])
  const [loadingSplit, setLoadingSplit] = useState(false)
  const [showShiftModal, setShowShiftModal] = useState(false)
  const [showClockOutModal, setShowClockOutModal] = useState(false)
  const [clockOutAttId, setClockOutAttId] = useState('')
  const [clockingOut, setClockingOut] = useState(false)
  const [showClockInModal, setShowClockInModal] = useState(false)
  const [clockInEmpId, setClockInEmpId] = useState('')
  const [clockInTime, setClockInTime] = useState('')
  const [clockingIn, setClockingIn] = useState(false)

  const [formData, setFormData] = useState({
    employeeId: '', startTime: '', endTime: '', role: '', notes: ''
  })

  const fetchData = async () => {
    if (!activePropertyId) return
    setLoading(true)
    try {
      const headers = { 'x-property-id': activePropertyId }
      const [sr, er, ar] = await Promise.all([
        fetch('/api/admin/hr/shifts', { headers }),
        fetch('/api/admin/hr/employees', { headers }),
        fetch('/api/admin/hr/attendance/active', { headers })
      ])
      if (sr.ok) setShifts(await sr.json())
      if (er.ok) setEmployees(await er.json())
      if (ar.ok) setActiveAttendances(await ar.json())
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  useEffect(() => { fetchData() }, [activePropertyId])

  const fetchPayrollSplit = async () => {
    setLoadingSplit(true)
    try {
      const res = await fetch(
        `/api/admin/hr/floating-roster?type=payroll-split&periodStart=${splitRange.periodStart}&periodEnd=${splitRange.periodEnd}`
      )
      if (res.ok) {
        const data = await res.json()
        setPayrollAllocation(data.allocation || [])
      }
    } finally {
      setLoadingSplit(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'FLOATING') fetchPayrollSplit()
  }, [activeTab])

  const shiftsPagination = useTablePagination(shifts, 15)

  const handleAssignFloatingShift = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch('/api/admin/hr/floating-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...floatingForm,
          hourlyRate: Number(floatingForm.hourlyRate),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.details || data.error || 'Failed to assign floating shift')
      toast.success('Cross-property floating shift assigned')
      setFloatingForm((f) => ({ ...f, employeeId: '', startTime: '', endTime: '' }))
      fetchPayrollSplit()
      fetchData()
    } catch (err: any) {
      toast.error(err.message || 'Floating shift assignment failed')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch('/api/admin/hr/shifts', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-property-id': activePropertyId || ''
        },
        body: JSON.stringify(formData)
      })
      if (res.ok) {
        toast.success("Shift assigned")
        setShowShiftModal(false)
        setFormData({ employeeId: '', startTime: '', endTime: '', role: '', notes: '' })
        fetchData()
      } else {
        toast.error("Failed to assign shift")
      }
    } catch { toast.error("Error submitting form") }
  }

  const handleForceClockOut = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!clockOutAttId.trim()) return
    setClockingOut(true)
    try {
      const res = await fetch(`/api/admin/hr/attendance/${clockOutAttId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clockOut: new Date().toISOString(), status: 'COMPLETED' })
      })
      if (res.ok) {
        toast.success('Forced clock-out successful')
        setShowClockOutModal(false)
        setClockOutAttId('')
      } else if (res.status === 423) {
        toast.error('Cannot modify: Payroll period finalized')
      } else {
        toast.error('Failed to update attendance')
      }
    } catch { toast.error('Error during clock-out') }
    finally { setClockingOut(false) }
  }

  const handleManualClockIn = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!clockInEmpId || !clockInTime) return
    setClockingIn(true)
    try {
      const res = await fetch('/api/admin/hr/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId: clockInEmpId, clockInTime })
      })
      if (res.ok) {
        toast.success('Successfully clocked in employee manually')
        setShowClockInModal(false)
        setClockInEmpId('')
        setClockInTime('')
        fetchData()
      } else {
        const err = await res.json()
        toast.error(err.error || 'Failed to manually clock in')
      }
    } catch { toast.error('Error during manual clock-in') }
    finally { setClockingIn(false) }
  }

  return (
    <AdminPageShell
      title="Shift Roster"
      subtitle="Schedule staff across departments and manage attendance."
      onRefresh={activeTab === 'ROSTER' ? fetchData : fetchPayrollSplit}
      actions={
        <div className="flex items-center bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-lg p-1">
          <button
            onClick={() => setActiveTab('ROSTER')}
            className={`px-3 py-1.5 rounded-md text-xs font-mono transition ${
              activeTab === 'ROSTER'
                ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                : 'text-muted-foreground'
            }`}
          >
            Property Shifts
          </button>
          <button
            onClick={() => setActiveTab('FLOATING')}
            className={`px-3 py-1.5 rounded-md text-xs font-mono transition flex items-center gap-1.5 ${
              activeTab === 'FLOATING'
                ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                : 'text-muted-foreground'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" /> Floating Roster &amp; Split Payroll
          </button>
        </div>
      }
    >

      {activeTab === 'ROSTER' ? (
      <>
      <div className="flex gap-3 justify-end mb-8">
        <Button variant="outline" onClick={() => setShowClockInModal(true)}
          className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 font-medium">
          <Clock className="w-4 h-4 mr-2" /> Manual Clock-In
        </Button>
        <Button variant="outline" onClick={() => setShowClockOutModal(true)}
          className="border-rose-500/30 text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 font-medium">
          <AlertTriangle className="w-4 h-4 mr-2" /> Emergency Clock-Out
        </Button>
        <Button onClick={() => setShowShiftModal(true)} className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold shadow-sm">
          <Plus className="w-4 h-4 mr-2" /> Assign Shift
        </Button>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center"><PremiumSpinner /></div>
      ) : (
        <div className="bg-card dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl overflow-hidden shadow-md">
          <div className="overflow-x-auto max-h-[65vh]">
          <table className="w-full text-left text-sm text-foreground dark:text-white">
            <thead className="sticky top-0 z-10 bg-muted/95 dark:bg-[#121417]/95 backdrop-blur-sm border-b border-border dark:border-white/10">
              <tr>
                <th className="p-4 text-muted-foreground dark:text-white/50 text-xs uppercase font-medium">Employee</th>
                <th className="p-4 text-muted-foreground dark:text-white/50 text-xs uppercase font-medium">Date</th>
                <th className="p-4 text-muted-foreground dark:text-white/50 text-xs uppercase font-medium">Time</th>
                <th className="p-4 text-muted-foreground dark:text-white/50 text-xs uppercase font-medium">Role</th>
                <th className="p-4 text-muted-foreground dark:text-white/50 text-xs uppercase font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border dark:divide-white/10">
              {shiftsPagination.paginatedItems.map(shift => (
                <tr key={shift.id} className="hover:bg-muted/30 dark:hover:bg-white/5 transition-colors">
                  <td className="p-4 font-medium">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-xs flex-shrink-0">
                        {shift.employee?.firstName?.[0]}{shift.employee?.lastName?.[0]}
                      </div>
                      <span className="text-foreground dark:text-white font-medium">{shift.employee?.firstName} {shift.employee?.lastName}</span>
                    </div>
                  </td>
                  <td className="p-4 text-foreground/80 dark:text-white/70">
                    <div className="flex items-center gap-2"><CalendarIcon className="w-4 h-4 text-muted-foreground dark:text-white/30" />
                      {new Date(shift.startTime).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="p-4 text-foreground/80 dark:text-white/70 font-mono text-xs">
                    {new Date(shift.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {new Date(shift.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="p-4 text-muted-foreground dark:text-white/60">{shift.role || shift.employee?.position}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded text-[10px] font-bold ${
                      shift.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 
                      shift.status === 'IN_PROGRESS' ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400' : 
                      'bg-slate-500/20 text-slate-600 dark:text-slate-400'
                    }`}>
                      {shift.status.replace('_', ' ')}
                    </span>
                  </td>
                </tr>
              ))}
              {shifts.length === 0 && (
                <tr><td colSpan={5} className="p-12 text-center text-muted-foreground dark:text-white/40">No shifts scheduled.</td></tr>
              )}
            </tbody>
          </table>
          </div>
          <TablePagination
            totalItems={shifts.length}
            page={shiftsPagination.page}
            pageSize={shiftsPagination.pageSize}
            onPageChange={shiftsPagination.setPage}
            onPageSizeChange={shiftsPagination.setPageSize}
          />
        </div>
      )}
      </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-2xl p-5 space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-wider font-semibold">Assign Floating Relief Shift</h3>
            <form onSubmit={handleAssignFloatingShift} className="space-y-3">
              <select
                required
                value={floatingForm.employeeId}
                onChange={(e) => setFloatingForm((f) => ({ ...f, employeeId: e.target.value }))}
                className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
              >
                <option value="">Select home-property employee...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.firstName} {emp.lastName} ({emp.department})
                  </option>
                ))}
              </select>
              <select
                required
                value={floatingForm.targetPropertyId}
                onChange={(e) => setFloatingForm((f) => ({ ...f, targetPropertyId: e.target.value }))}
                className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
              >
                <option value="">Select target sister property...</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="datetime-local"
                  required
                  value={floatingForm.startTime}
                  onChange={(e) => setFloatingForm((f) => ({ ...f, startTime: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-2 py-2 text-xs font-mono"
                />
                <input
                  type="datetime-local"
                  required
                  value={floatingForm.endTime}
                  onChange={(e) => setFloatingForm((f) => ({ ...f, endTime: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-2 py-2 text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Role (e.g. Relief Night Auditor)"
                  value={floatingForm.role}
                  onChange={(e) => setFloatingForm((f) => ({ ...f, role: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                />
                <input
                  type="number"
                  step="0.5"
                  value={floatingForm.hourlyRate}
                  onChange={(e) => setFloatingForm((f) => ({ ...f, hourlyRate: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>
              <input
                placeholder="Relief reason..."
                value={floatingForm.reliefReason}
                onChange={(e) => setFloatingForm((f) => ({ ...f, reliefReason: e.target.value }))}
                className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
              />
              <Button type="submit" className="w-full font-mono text-xs">Assign Cross-Property Shift</Button>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-2xl p-4 flex flex-wrap items-center gap-3">
              <DollarSign className="w-4 h-4 text-emerald-500" />
              <span className="text-xs font-mono font-semibold">Split-Payroll Period:</span>
              <input
                type="date"
                value={splitRange.periodStart}
                onChange={(e) => setSplitRange((r) => ({ ...r, periodStart: e.target.value }))}
                className="bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-2.5 py-1 text-xs font-mono"
              />
              <input
                type="date"
                value={splitRange.periodEnd}
                onChange={(e) => setSplitRange((r) => ({ ...r, periodEnd: e.target.value }))}
                className="bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-2.5 py-1 text-xs font-mono"
              />
              <Button size="sm" variant="outline" onClick={fetchPayrollSplit} className="font-mono text-xs">
                Recalculate Split
              </Button>
            </div>

            {loadingSplit ? (
              <div className="py-12 flex justify-center"><PremiumSpinner /></div>
            ) : (
              <div className="space-y-3">
                {payrollAllocation.length === 0 ? (
                  <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-2xl p-10 text-center font-mono text-xs text-muted-foreground">
                    No cross-property payroll splits recorded for this window.
                  </div>
                ) : (
                  payrollAllocation.map((item) => (
                    <div key={item.employeeId} className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-4 space-y-2 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-bold">{item.employeeName} (Home: {item.homeProperty?.code})</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                          {item.totalHours}h • ${Number(item.totalGrossPay || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(item.propertyBreakdown || []).map((pb: any) => (
                          <span key={pb.propertyId} className="px-2 py-1 rounded bg-muted/40 dark:bg-[#181A1D] font-mono">
                            {pb.propertyCode}: {pb.hoursWorked}h (${pb.allocatedCost})
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Assign Shift Modal */}
      <ModalShell open={showShiftModal} onClose={() => setShowShiftModal(false)} title="Schedule New Shift">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground dark:text-white/60 uppercase font-bold tracking-wider mb-2 block">Employee</label>
            <select required value={formData.employeeId} onChange={e => setFormData({ ...formData, employeeId: e.target.value })}
              className="w-full bg-background dark:bg-[#1a1a24] border border-input dark:border-white/10 rounded-lg p-2.5 text-sm text-foreground dark:text-white">
              <option value="">Select employee...</option>
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName} ({emp.department})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground dark:text-white/60 uppercase font-bold tracking-wider mb-2 block">Start Time</label>
              <Input type="datetime-local" required value={formData.startTime} onChange={e => setFormData({ ...formData, startTime: e.target.value })} className="bg-background dark:bg-[#1a1a24] border border-input dark:border-white/10 text-foreground dark:text-white" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground dark:text-white/60 uppercase font-bold tracking-wider mb-2 block">End Time</label>
              <Input type="datetime-local" required value={formData.endTime} onChange={e => setFormData({ ...formData, endTime: e.target.value })} className="bg-background dark:bg-[#1a1a24] border border-input dark:border-white/10 text-foreground dark:text-white" />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground dark:text-white/60 uppercase font-bold tracking-wider mb-2 block">Role Override (Optional)</label>
            <Input value={formData.role} onChange={e => setFormData({ ...formData, role: e.target.value })} placeholder="e.g. Night Manager" className="bg-background dark:bg-[#1a1a24] border border-input dark:border-white/10 text-foreground dark:text-white" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground dark:text-white/60 uppercase font-bold tracking-wider mb-2 block">Notes</label>
            <Input value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} className="bg-background dark:bg-[#1a1a24] border border-input dark:border-white/10 text-foreground dark:text-white" />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-border dark:border-white/10">
            <Button type="button" variant="ghost" onClick={() => setShowShiftModal(false)}>Cancel</Button>
            <Button type="submit" className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold shadow-sm">Schedule Shift</Button>
          </div>
        </form>
      </ModalShell>

      {/* Emergency Clock-Out Modal */}
      <ModalShell open={showClockOutModal} onClose={() => setShowClockOutModal(false)} title="Emergency Clock-Out">
        <div className="flex items-start gap-3 p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl mb-5">
          <AlertTriangle className="w-5 h-5 text-rose-500 dark:text-rose-400 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-rose-600 dark:text-rose-300">This will force clock-out an attendance record immediately using the current server time. Use only in emergencies.</p>
        </div>
        <form onSubmit={handleForceClockOut} className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground dark:text-white/60 uppercase font-bold tracking-wider mb-2 block">Select Employee to Clock-Out</label>
            <select required value={clockOutAttId} onChange={e => setClockOutAttId(e.target.value)}
              className="w-full bg-background dark:bg-[#1a1a24] border border-input dark:border-white/10 rounded-lg p-2.5 text-sm text-foreground dark:text-white">
              <option value="" disabled>
                {activeAttendances.length === 0 ? "No employees currently clocked in" : "Select an active shift..."}
              </option>
              {activeAttendances.map(att => (
                <option key={att.id} value={att.id}>
                  {att.employee.firstName} {att.employee.lastName} ({att.employee.department}) - Clocked In: {new Date(att.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-border dark:border-white/10">
            <Button type="button" variant="ghost" onClick={() => setShowClockOutModal(false)}>Cancel</Button>
            <Button type="submit" disabled={clockingOut} className="bg-rose-600 hover:bg-rose-500 text-white font-semibold shadow-sm">
              {clockingOut ? 'Processing...' : 'Force Clock-Out'}
            </Button>
          </div>
        </form>
      </ModalShell>

      {/* Manual Clock-In Modal */}
      <ModalShell open={showClockInModal} onClose={() => setShowClockInModal(false)} title="Manual Clock-In">
        <div className="flex items-start gap-3 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl mb-5">
          <Clock className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-emerald-600 dark:text-emerald-300">Manually clock-in an employee who forgot to punch in. This will bypass normal restrictions.</p>
        </div>
        <form onSubmit={handleManualClockIn} className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground dark:text-white/60 uppercase font-bold tracking-wider mb-2 block">Employee</label>
            <select required value={clockInEmpId} onChange={e => setClockInEmpId(e.target.value)}
              className="w-full bg-background dark:bg-[#1a1a24] border border-input dark:border-white/10 rounded-lg p-2.5 text-sm text-foreground dark:text-white">
              <option value="">Select an employee...</option>
              {employees.filter(emp => !activeAttendances.some(att => att.employeeId === emp.id)).map(emp => (
                <option key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName} ({emp.department})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground dark:text-white/60 uppercase font-bold tracking-wider mb-2 block">Clock-In Time</label>
            <Input type="datetime-local" required value={clockInTime} onChange={e => setClockInTime(e.target.value)} className="bg-background dark:bg-[#1a1a24] border border-input dark:border-white/10 text-foreground dark:text-white" />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-border dark:border-white/10">
            <Button type="button" variant="ghost" onClick={() => setShowClockInModal(false)}>Cancel</Button>
            <Button type="submit" disabled={clockingIn} className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-sm">
              {clockingIn ? 'Processing...' : 'Clock In Manually'}
            </Button>
          </div>
        </form>
      </ModalShell>

    </AdminPageShell>
  )
}
