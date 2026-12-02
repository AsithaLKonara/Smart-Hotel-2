'use client'

import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { 
  Users, 
  Shield, 
  Check, 
  X, 
  Plus, 
  Search, 
  Mail, 
  Phone, 
  UserCheck, 
  Lock, 
  ShieldCheck, 
  Sparkles,
  KeyRound,
  Filter,
  Award,
  RefreshCw
} from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { PremiumSpinner } from '@/components/ui/premium-spinner'
import { useProperty } from '@/contexts/property-context'
import { AdminPageShell } from '@/components/dashboard/admin/admin-page-shell'
import { useTablePagination, TablePagination } from '@/components/ui/data-table-controls'
import toast from 'react-hot-toast'

const ROLE_PRESETS = [
  { id: 'MANAGER', name: 'General Manager', color: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  { id: 'RECEPTIONIST', name: 'Front Desk / Receptionist', color: 'bg-sky-500/20 text-sky-300 border-sky-500/30' },
  { id: 'HOUSEKEEPING', name: 'Housekeeper', color: 'bg-teal-500/20 text-teal-300 border-teal-500/30' },
  { id: 'MAINTENANCE', name: 'Maintenance Technician', color: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  { id: 'KITCHEN', name: 'Kitchen / F&B Staff', color: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
]

export default function StaffDirectoryPage() {
  const queryClient = useQueryClient()
  const { activePropertyId } = useProperty()
  
  const [activeTab, setActiveTab] = useState<'DIRECTORY' | 'PERMISSIONS' | 'COMPLIANCE'>('DIRECTORY')
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('ALL')
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [certForm, setCertForm] = useState({
    employeeId: '',
    certificationType: 'FOOD_HYGIENE_HACCP',
    certificationName: '',
    issuingAuthority: 'Statutory Safety Board',
    licenseNumber: '',
    issueDate: new Date().toISOString().split('T')[0],
    expiryDate: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
  })

  // New staff form state
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    roleId: ''
  })

  // 1. Fetch Staff Users
  const { data: staffData, isLoading: loadingStaff } = useQuery({
    queryKey: ['staff-directory', activePropertyId],
    queryFn: async () => {
      const res = await fetch('/api/admin/users', {
        headers: { 'x-property-id': activePropertyId || 'all' }
      })
      if (!res.ok) throw new Error('Failed to fetch staff')
      return res.json()
    }
  })

  // 2. Fetch Roles & Permissions
  const { data: roleData, isLoading: loadingRoles } = useQuery({
    queryKey: ['staff-roles'],
    queryFn: async () => {
      await fetch('/api/staff/seed', { method: 'POST' })
      const res = await fetch('/api/staff/roles')
      if (!res.ok) throw new Error('Failed to fetch roles')
      return res.json()
    }
  })

  // 2b. Fetch HR Employees & Compliance Matrix
  const { data: hrEmployees = [] } = useQuery({
    queryKey: ['hr-employees-list', activePropertyId],
    queryFn: async () => {
      const res = await fetch('/api/admin/hr/employees', {
        headers: { 'x-property-id': activePropertyId || '' },
      })
      return res.ok ? res.json() : []
    },
    enabled: activeTab === 'COMPLIANCE',
  })

  const { data: complianceMatrix, refetch: refetchCompliance } = useQuery({
    queryKey: ['hr-compliance-matrix', activePropertyId],
    queryFn: async () => {
      const q = activePropertyId && activePropertyId !== 'all' ? `?propertyId=${activePropertyId}` : ''
      const res = await fetch(`/api/admin/hr/compliance-certifications${q}`)
      if (!res.ok) throw new Error('Failed to load compliance matrix')
      return res.json()
    },
    enabled: activeTab === 'COMPLIANCE',
  })

  const recordCertMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch('/api/admin/hr/compliance-certifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'RECORD', ...payload }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.details || data.error || 'Failed to record certification')
      return data
    },
    onSuccess: () => {
      toast.success('Compliance certification recorded')
      setCertForm((f) => ({ ...f, certificationName: '', licenseNumber: '' }))
      refetchCompliance()
    },
    onError: (err: any) => toast.error(err.message),
  })

  // 3. Create Staff Mutation
  const createStaffMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-property-id': activePropertyId || 'all'
        },
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create team member')
      return data
    },
    onSuccess: (data) => {
      toast.success(`Team member ${data.user?.name || ''} created successfully!`)
      setIsAddModalOpen(false)
      setFormData({ name: '', email: '', phone: '', password: '', roleId: '' })
      queryClient.invalidateQueries({ queryKey: ['staff-directory'] })
    },
    onError: (err: any) => {
      toast.error(err.message || 'Error creating user')
    }
  })

  const staff: any[] = staffData?.users || []
  const roles: any[] = roleData?.roles || []
  const allPermissions: any[] = roleData?.allPermissions || []

  // Filtered staff list
  const filteredStaff = useMemo(() => {
    return staff.filter(member => {
      if (roleFilter !== 'ALL') {
        const memberRole = (member.roleName || member.role?.name || '').toUpperCase()
        if (!memberRole.includes(roleFilter.toUpperCase())) return false
      }
      if (!searchQuery) return true
      const q = searchQuery.toLowerCase()
      const name = (member.name || '').toLowerCase()
      const email = (member.email || '').toLowerCase()
      const phone = (member.phone || '').toLowerCase()
      const role = (member.roleName || member.role?.name || '').toLowerCase()
      return name.includes(q) || email.includes(q) || phone.includes(q) || role.includes(q)
    })
  }, [staff, searchQuery, roleFilter])

  const staffPagination = useTablePagination(filteredStaff, 15)

  const roleHasPerm = (role: any, action: string) => {
    if (role.name === 'GENERAL_MANAGER' || role.name === 'SUPER_ADMIN') return true
    return role.permissions?.some((rp: any) => rp.permission?.action === action)
  }

  const getRoleBadgeStyle = (roleName: string) => {
    const norm = (roleName || '').toUpperCase()
    if (norm.includes('ADMIN') || norm.includes('MANAGER')) return 'bg-purple-500/10 text-purple-400 border-purple-500/20'
    if (norm.includes('RECEPTION')) return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
    if (norm.includes('HOUSE')) return 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20'
    if (norm.includes('MAINT')) return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
    if (norm.includes('KITCHEN') || norm.includes('CHEF')) return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
    return 'bg-muted dark:bg-[#181A1D] text-muted-foreground dark:text-zinc-400 border-border dark:border-[#2B3037]'
  }

  if (loadingStaff || loadingRoles) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] bg-background dark:bg-[#090A0C]">
        <PremiumSpinner size="lg" text="Loading Hotel Team..." />
      </div>
    )
  }

  return (
    <AdminPageShell
      title="Team Directory & Governance"
      subtitle="Create staff accounts, configure operational roles, and review granular security permissions."
      actions={
        <Button
          onClick={() => setIsAddModalOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs px-3.5 py-2 rounded-lg font-mono tracking-wider uppercase transition-all shadow-sm flex items-center gap-2 h-9"
        >
          <Plus className="w-3.5 h-3.5" /> Add Team Member
        </Button>
      }
    >
      <div className="space-y-6">
        {/* View Switcher Tabs */}
        <div className="flex items-center gap-2 border-b border-border dark:border-[#1E2227] pb-4 overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('DIRECTORY')}
            className={`text-xs font-mono uppercase tracking-wider px-3.5 py-2 rounded-lg transition-all flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activeTab === 'DIRECTORY'
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'bg-muted dark:bg-[#181A1D] hover:bg-muted/80 dark:hover:bg-[#20242A] border border-border dark:border-[#2B3037] text-foreground dark:text-zinc-300'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Team Directory ({staff.length})
          </button>
          <button
            onClick={() => setActiveTab('PERMISSIONS')}
            className={`text-xs font-mono uppercase tracking-wider px-3.5 py-2 rounded-lg transition-all flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activeTab === 'PERMISSIONS'
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'bg-muted dark:bg-[#181A1D] hover:bg-muted/80 dark:hover:bg-[#20242A] border border-border dark:border-[#2B3037] text-foreground dark:text-zinc-300'
            }`}
          >
            <Shield className="w-3.5 h-3.5" /> Role Permissions Matrix
          </button>
          <button
            onClick={() => setActiveTab('COMPLIANCE')}
            className={`text-xs font-mono uppercase tracking-wider px-3.5 py-2 rounded-lg transition-all flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activeTab === 'COMPLIANCE'
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'bg-muted dark:bg-[#181A1D] hover:bg-muted/80 dark:hover:bg-[#20242A] border border-border dark:border-[#2B3037] text-foreground dark:text-zinc-300'
            }`}
          >
            <Award className="w-3.5 h-3.5" /> Compliance Certifications
          </button>
        </div>

        {/* View 1: Team Directory */}
        {activeTab === 'DIRECTORY' && (
          <div className="space-y-6">
            {/* Quick KPI Stat Bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] p-4 rounded-xl shadow-sm">
                <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 font-medium">Total Staff</p>
                <p className="text-2xl font-mono font-bold text-foreground dark:text-zinc-100 mt-1">{staff.length}</p>
              </Card>
              <Card className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] p-4 rounded-xl shadow-sm">
                <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 font-medium">Front Desk</p>
                <p className="text-2xl font-mono font-bold text-blue-600 dark:text-blue-400 mt-1">
                  {staff.filter(s => (s.roleName || '').toUpperCase().includes('RECEPTION')).length}
                </p>
              </Card>
              <Card className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] p-4 rounded-xl shadow-sm">
                <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 font-medium">Housekeeping</p>
                <p className="text-2xl font-mono font-bold text-teal-600 dark:text-teal-400 mt-1">
                  {staff.filter(s => (s.roleName || '').toUpperCase().includes('HOUSE')).length}
                </p>
              </Card>
              <Card className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] p-4 rounded-xl shadow-sm">
                <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 font-medium">Management</p>
                <p className="text-2xl font-mono font-bold text-purple-600 dark:text-purple-400 mt-1">
                  {staff.filter(s => (s.roleName || '').toUpperCase().includes('ADMIN') || (s.roleName || '').toUpperCase().includes('MANAGER')).length}
                </p>
              </Card>
            </div>

            {/* Filter and Search Bar */}
            <div className="p-3 bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative w-full sm:w-80">
                <Search className="w-3.5 h-3.5 text-muted-foreground dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  placeholder="Search by name, email, or role..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs text-foreground dark:text-zinc-100 placeholder:text-muted-foreground dark:placeholder:text-zinc-500 rounded-lg pl-9 pr-3.5 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-zinc-400 font-mono transition-all"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto">
                <button
                  onClick={() => setRoleFilter('ALL')}
                  className={`text-xs h-8 px-3 rounded-lg font-mono transition-all ${
                    roleFilter === 'ALL' ? 'bg-primary text-primary-foreground font-semibold shadow-sm' : 'bg-muted dark:bg-[#181A1D] hover:bg-muted/80 dark:hover:bg-[#20242A] border border-border dark:border-[#2B3037] text-foreground dark:text-zinc-300'
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setRoleFilter('RECEPTION')}
                  className={`text-xs h-8 px-3 rounded-lg font-mono transition-all ${
                    roleFilter === 'RECEPTION' ? 'bg-blue-600 text-white dark:bg-blue-400 dark:text-black font-semibold shadow-sm' : 'bg-muted dark:bg-[#181A1D] hover:bg-muted/80 dark:hover:bg-[#20242A] border border-border dark:border-[#2B3037] text-foreground dark:text-zinc-300'
                  }`}
                >
                  Front Desk
                </button>
                <button
                  onClick={() => setRoleFilter('HOUSE')}
                  className={`text-xs h-8 px-3 rounded-lg font-mono transition-all ${
                    roleFilter === 'HOUSE' ? 'bg-teal-600 text-white dark:bg-teal-400 dark:text-black font-semibold shadow-sm' : 'bg-muted dark:bg-[#181A1D] hover:bg-muted/80 dark:hover:bg-[#20242A] border border-border dark:border-[#2B3037] text-foreground dark:text-zinc-300'
                  }`}
                >
                  Housekeeping
                </button>
                <button
                  onClick={() => setRoleFilter('MANAGER')}
                  className={`text-xs h-8 px-3 rounded-lg font-mono transition-all ${
                    roleFilter === 'MANAGER' ? 'bg-purple-600 text-white dark:bg-purple-400 dark:text-black font-semibold shadow-sm' : 'bg-muted dark:bg-[#181A1D] hover:bg-muted/80 dark:hover:bg-[#20242A] border border-border dark:border-[#2B3037] text-foreground dark:text-zinc-300'
                  }`}
                >
                  Management
                </button>
              </div>
            </div>

            {/* Staff Table */}
            <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto max-h-[65vh]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-muted/95 dark:bg-[#141619]/95 backdrop-blur-sm text-muted-foreground dark:text-zinc-400 text-[11px] font-mono uppercase tracking-wider border-b border-border dark:border-[#1E2227]">
                    <tr>
                      <th className="p-3.5">Team Member</th>
                      <th className="p-3.5">Assigned Role</th>
                      <th className="p-3.5">Contact Phone</th>
                      <th className="p-3.5">Account Created</th>
                      <th className="p-3.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border dark:divide-[#1E2227]">
                    {staffPagination.paginatedItems.map((user: any) => (
                      <tr key={user.id} className="hover:bg-muted/30 dark:hover:bg-[#16181B] transition-colors">
                        <td className="p-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-muted dark:bg-[#181A1D] border border-border dark:border-[#1E2227] flex items-center justify-center font-mono font-bold text-foreground dark:text-zinc-100 text-xs">
                              {(user.name || 'S').charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-foreground dark:text-zinc-100">{user.name || 'Unnamed Staff'}</p>
                              <p className="text-[11px] text-muted-foreground dark:text-zinc-400 font-mono flex items-center gap-1">
                                <Mail className="w-3 h-3 text-muted-foreground dark:text-zinc-500" /> {user.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-medium uppercase tracking-wider border ${getRoleBadgeStyle(user.roleName || user.role?.name)}`}>
                            {(user.roleName || user.role?.name || 'STAFF').replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="p-3.5 text-foreground/80 dark:text-zinc-300 text-xs font-mono">
                          {user.phone ? (
                            <span className="flex items-center gap-1.5"><Phone className="w-3 h-3 text-muted-foreground dark:text-zinc-500" /> {user.phone}</span>
                          ) : (
                            <span className="text-muted-foreground dark:text-zinc-600">—</span>
                          )}
                        </td>
                        <td className="p-3.5 text-xs text-muted-foreground dark:text-zinc-400 font-mono">
                          {user.createdAt ? new Date(user.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : 'N/A'}
                        </td>
                        <td className="p-3.5 text-right">
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                            <Check className="w-3 h-3" /> ACTIVE
                          </span>
                        </td>
                      </tr>
                    ))}
                    {filteredStaff.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-12 text-center text-muted-foreground dark:text-zinc-500 font-mono">
                          No team members found matching your search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <TablePagination
                totalItems={filteredStaff.length}
                page={staffPagination.page}
                pageSize={staffPagination.pageSize}
                onPageChange={staffPagination.setPage}
                onPageSizeChange={staffPagination.setPageSize}
              />
            </div>
          </div>
        )}

        {activeTab === 'PERMISSIONS' && (
          <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl overflow-hidden shadow-sm p-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground dark:text-zinc-100 flex items-center gap-2 font-mono">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Role Permissions Matrix
              </h2>
              <p className="text-xs text-muted-foreground dark:text-zinc-400 font-mono mt-0.5">
                Preset access privileges for each organizational role in the hotel.
              </p>
            </div>

            <div className="overflow-x-auto border border-border dark:border-[#1E2227] rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] font-mono text-muted-foreground dark:text-zinc-400 uppercase bg-muted/40 dark:bg-[#141619] border-b border-border dark:border-[#1E2227]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Permission / Action</th>
                    {roles.map((r: any) => (
                      <th key={r.id} className="px-4 py-3 font-semibold text-center text-foreground dark:text-zinc-200">
                        {r.name.replace(/_/g, ' ')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border dark:divide-[#1E2227]">
                  {allPermissions.map((perm: any) => (
                    <tr key={perm.id} className="hover:bg-muted/30 dark:hover:bg-[#16181B] transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-mono text-foreground dark:text-zinc-100 text-xs font-semibold">{perm.action}</div>
                        <div className="text-[11px] text-muted-foreground dark:text-zinc-400 font-mono mt-0.5">{perm.description}</div>
                      </td>
                      {roles.map((r: any) => {
                        const hasAccess = roleHasPerm(r, perm.action)
                        return (
                          <td key={r.id} className="px-4 py-3 text-center">
                            {hasAccess ? (
                              <div className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                                <Check className="w-3 h-3" />
                              </div>
                            ) : (
                              <div className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-muted dark:bg-[#181A1D] text-muted-foreground dark:text-zinc-600">
                                <X className="w-3 h-3" />
                              </div>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* View 3: Compliance Certifications */}
        {activeTab === 'COMPLIANCE' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl shadow-none">
              <CardContent className="p-5 space-y-4">
                <h3 className="text-xs font-mono uppercase tracking-wider font-semibold">Record Staff Certification</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    recordCertMutation.mutate(certForm)
                  }}
                  className="space-y-3"
                >
                  <select
                    required
                    value={certForm.employeeId}
                    onChange={(e) => setCertForm((f) => ({ ...f, employeeId: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  >
                    <option value="">Select employee...</option>
                    {hrEmployees.map((emp: any) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.firstName} {emp.lastName} ({emp.department})
                      </option>
                    ))}
                  </select>
                  <select
                    value={certForm.certificationType}
                    onChange={(e) => setCertForm((f) => ({ ...f, certificationType: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  >
                    <option value="FOOD_HYGIENE_HACCP">FOOD_HYGIENE_HACCP</option>
                    <option value="FIRE_SAFETY_FIRST_AID">FIRE_SAFETY_FIRST_AID</option>
                    <option value="LIFEGUARD_WATER_SAFETY">LIFEGUARD_WATER_SAFETY</option>
                    <option value="CHEMICAL_COSHH">CHEMICAL_COSHH</option>
                    <option value="SECURITY_SIA">SECURITY_SIA</option>
                    <option value="ALCOHOL_PERSONAL_LICENSE">ALCOHOL_PERSONAL_LICENSE</option>
                    <option value="BRAND_SERVICE_STANDARDS">BRAND_SERVICE_STANDARDS</option>
                  </select>
                  <input
                    required
                    placeholder="Certification Name (e.g. Level 3 HACCP)"
                    value={certForm.certificationName}
                    onChange={(e) => setCertForm((f) => ({ ...f, certificationName: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                  <input
                    required
                    placeholder="License / Certificate #"
                    value={certForm.licenseNumber}
                    onChange={(e) => setCertForm((f) => ({ ...f, licenseNumber: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      required
                      value={certForm.issueDate}
                      onChange={(e) => setCertForm((f) => ({ ...f, issueDate: e.target.value }))}
                      className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-2 py-2 text-xs font-mono"
                    />
                    <input
                      type="date"
                      required
                      value={certForm.expiryDate}
                      onChange={(e) => setCertForm((f) => ({ ...f, expiryDate: e.target.value }))}
                      className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-2 py-2 text-xs font-mono"
                    />
                  </div>
                  <Button type="submit" disabled={recordCertMutation.isPending} className="w-full font-mono text-xs">
                    {recordCertMutation.isPending ? 'Recording...' : 'Record Certification'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-4 text-xs font-mono">
                <span>Chain Compliance Overview</span>
                <Button size="sm" variant="outline" onClick={() => refetchCompliance()} className="h-7 text-xs font-mono">
                  <RefreshCw className="w-3 h-3 mr-1" /> Refresh Audit Matrix
                </Button>
              </div>
              <div className="space-y-3">
                {(complianceMatrix?.propertyScores || []).length === 0 ? (
                  <div className="p-10 text-center bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl text-xs font-mono text-muted-foreground">
                    No property compliance records yet. Record a staff certification to begin tracking.
                  </div>
                ) : (
                  (complianceMatrix?.propertyScores || []).map((ps: any) => (
                    <Card key={ps.propertyId} className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl shadow-none">
                      <CardContent className="p-4 flex items-center justify-between text-xs font-mono">
                        <div>
                          <p className="font-bold text-sm">{ps.propertyName} ({ps.propertyCode})</p>
                          <p className="text-muted-foreground mt-0.5">
                            Valid: {ps.validCount} • Expiring: {ps.expiringSoonCount} • Expired: {ps.expiredCount}
                          </p>
                        </div>
                        <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                          {ps.compliancePercentage}%
                        </span>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Team Member Modal */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] text-foreground dark:text-zinc-100 max-w-md rounded-xl p-6 shadow-2xl">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-sm font-semibold flex items-center gap-2 text-foreground dark:text-zinc-100 font-mono">
              <Plus className="w-4 h-4 text-foreground dark:text-zinc-100" /> Add New Team Member
            </DialogTitle>
            <DialogDescription className="text-muted-foreground dark:text-zinc-400 text-xs font-mono">
              Create a login account and assign a role for front desk, housekeeping, or management.
            </DialogDescription>
          </DialogHeader>

          <form 
            onSubmit={(e) => {
              e.preventDefault()
              if (!formData.name || !formData.email) {
                return toast.error("Name and email are required")
              }
              createStaffMutation.mutate(formData)
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 font-medium">
                Full Name *
              </label>
              <input
                placeholder="e.g. Maya Jayawardena"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs text-foreground dark:text-zinc-100 placeholder:text-muted-foreground dark:placeholder:text-zinc-500 rounded-lg px-3.5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-zinc-400 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 font-medium">
                Work Email Address *
              </label>
              <input
                type="email"
                placeholder="e.g. maya@hotel.com"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs text-foreground dark:text-zinc-100 placeholder:text-muted-foreground dark:placeholder:text-zinc-500 rounded-lg px-3.5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-zinc-400 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 font-medium">
                Phone Number (Optional)
              </label>
              <input
                type="tel"
                placeholder="+94 77 123 4567"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs text-foreground dark:text-zinc-100 placeholder:text-muted-foreground dark:placeholder:text-zinc-500 rounded-lg px-3.5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-zinc-400 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 font-medium">
                Assigned Role *
              </label>
              <select
                value={formData.roleId}
                onChange={(e) => setFormData({ ...formData, roleId: e.target.value })}
                className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3.5 py-2.5 text-foreground dark:text-zinc-100 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-zinc-400 font-mono"
              >
                <option value="" className="bg-card dark:bg-[#121417]">Select a Role</option>
                {roles.map((r: any) => (
                  <option key={r.id} value={r.id} className="bg-card dark:bg-[#121417]">
                    {r.name.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-muted-foreground dark:text-zinc-400 font-medium">
                Initial Password
              </label>
              <input
                type="password"
                placeholder="Default: Staff123!"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs text-foreground dark:text-zinc-100 placeholder:text-muted-foreground dark:placeholder:text-zinc-500 rounded-lg px-3.5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-zinc-400 font-mono"
              />
              <p className="text-[10px] text-muted-foreground dark:text-zinc-500 font-mono">Leave blank to use default temporary password (Staff123!).</p>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border dark:border-[#1E2227]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAddModalOpen(false)}
                className="bg-muted dark:bg-[#181A1D] hover:bg-muted/80 dark:hover:bg-[#20242A] border-border dark:border-[#2B3037] text-muted-foreground dark:text-zinc-300 font-mono text-xs rounded-lg h-9"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={createStaffMutation.isPending}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs font-mono uppercase tracking-wider rounded-lg h-9"
              >
                {createStaffMutation.isPending ? 'Creating...' : 'Create Account'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </AdminPageShell>
  )
}
