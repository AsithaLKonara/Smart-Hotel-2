'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import {
  LayoutDashboard, Bed, Calendar, Users, ClipboardList, UtensilsCrossed, 
  ShoppingCart, Package, Image as ImageIcon, QrCode, BarChart3, LogOut, 
  UserCheck, Menu, X, Settings as SettingsIcon, ChevronLeft, ChevronRight, 
  ChevronDown, MessageSquare, AlertTriangle, Home, User, CreditCard, Star, 
  Grid, Globe, ShieldCheck, Activity, History, Box, Gift, Building2, FileText, 
  Moon, Brush, Wrench, TrendingUp, CalendarDays, Plane, Truck, FileCheck,
  Briefcase, CalendarRange, Clock, CircleDollarSign, CalendarClock, ClipboardCheck, 
  Award, MessageCircle, PieChart, Link as LinkIcon, Palmtree, Layers, Network
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSidebar } from '@/lib/sidebar-context'
import { cn } from '@/lib/utils'
import { PropertySwitcher } from './property-switcher'

interface NavItem {
  name: string
  href: string
  icon: any
  roles: string[]
  group?: string
}

const EXACT_ONLY_ROUTES = new Set([
  '/admin/dashboard',
  '/dashboard',
  '/admin/accounting',
])

function getRoleHome(role?: string): string {
  switch (role) {
    case 'SUPER_ADMIN':
    case 'MANAGER':
      return '/admin/dashboard'
    case 'RECEPTIONIST':
      return '/admin/receptionist'
    case 'KITCHEN':
      return '/kitchen/dashboard'
    case 'HOUSEKEEPING':
      return '/admin/housekeeping'
    case 'MAINTENANCE':
      return '/admin/maintenance'
    default:
      return '/dashboard'
  }
}

export default function DashboardSidebar({ hideMobileBar = false }: { hideMobileBar?: boolean }) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const { isCollapsed, isMobileOpen, toggleSidebar, toggleMobileMenu, closeMobileMenu } = useSidebar()
  const navContainerRef = useRef<HTMLElement | null>(null)
  const activeItemRef = useRef<HTMLAnchorElement | null>(null)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'Front Desk': true,
    'Room Operations': true,
    'Billing & POS': true,
    'Events & Banquets': false,
    'Distribution & CRS': false,
    'HR & Workforce': false,
    'Management': false
  })

  const rawRole = session?.user?.roleName || (session?.user as any)?.role?.name || (session?.user as any)?.role;
  const role = rawRole === 'ADMIN' ? 'SUPER_ADMIN' : rawRole;
  const roleHome = getRoleHome(role);

  const isNavItemActive = (href: string, name?: string) => {
    if (name === 'Procurement' && pathname.startsWith('/admin/procurement')) return true
    if (EXACT_ONLY_ROUTES.has(href)) return pathname === href
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const toggleGroup = (group: string) => {
    setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }))
  }

  useEffect(() => {
    if (!isMobileOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMobileMenu()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isMobileOpen, closeMobileMenu])

  // Auto-scroll active item into view and ensure its group is open
  useEffect(() => {
    const activeItem = getNavigation().find(i => isNavItemActive(i.href, i.name))

    if (activeItem?.group) {
      setOpenGroups(prev => (prev[activeItem.group!] ? prev : { ...prev, [activeItem.group!]: true }))
    }

    const timer = setTimeout(() => {
      const activeEl = activeItemRef.current
      const navEl = navContainerRef.current

      if (activeEl && navEl) {
        const navRect = navEl.getBoundingClientRect()
        const activeRect = activeEl.getBoundingClientRect()
        if (activeRect.top < navRect.top || activeRect.bottom > navRect.bottom) {
          navEl.scrollTo({
            top: navEl.scrollTop + (activeRect.top - navRect.top) - (navRect.height / 2) + (activeRect.height / 2),
            behavior: 'smooth',
          })
        }
      }
    }, 150)
    return () => clearTimeout(timer)
  }, [pathname, role]) // eslint-disable-line react-hooks/exhaustive-deps

  const getNavigation = () => {
    const items: NavItem[] = [
      // 📊 CORE OVERVIEW (TOP OF SIDEBAR)
      { name: 'Overview', href: '/admin/dashboard', icon: LayoutDashboard, roles: ['MANAGER', 'SUPER_ADMIN'] },

      // 🌐 UNIFIED DASHBOARD LINKS FOR NON-ADMIN ROLES
      { name: 'Dashboard', href: '/dashboard', icon: Home, roles: ['GUEST'] },
      { name: 'Kitchen KDS', href: '/kitchen/dashboard', icon: UtensilsCrossed, roles: ['KITCHEN'] },

      // 🟢 GUEST SUITE (NO GROUP)
      { name: 'Dining Hub', href: '/dashboard/dining', icon: UtensilsCrossed, roles: ['GUEST'] },
      { name: 'Service Requests', href: '/dashboard/requests', icon: ClipboardList, roles: ['GUEST'] },
      { name: 'Resolution Desk', href: '/dashboard/complaints', icon: AlertTriangle, roles: ['GUEST'] },
      { name: 'Elite Rewards', href: '/dashboard/loyalty', icon: Gift, roles: ['GUEST'] },
      { name: 'Financials', href: '/dashboard/spending', icon: CreditCard, roles: ['GUEST'] },
      { name: 'Memories', href: '/dashboard/reviews', icon: Star, roles: ['GUEST'] },
      { name: 'Profile Settings', href: '/profile', icon: User, roles: ['GUEST'] },

      // 🟠 KITCHEN COMMAND (NO GROUP)
      { name: 'Kitchen POS', href: '/kitchen/pos', icon: ShoppingCart, roles: ['KITCHEN'] },
      {
        name: 'Menu Editor',
        href: '/admin/menu',
        icon: UtensilsCrossed,
        roles: ['KITCHEN', 'MANAGER', 'SUPER_ADMIN'],
        group: role === 'KITCHEN' ? undefined : 'Billing & POS',
      },
      
      // ==========================================
      // 5 LEAN OPERATIONAL PILLARS (MID-LEVEL PMS)
      // ==========================================

      // 1. 🛎️ FRONT DESK & RESERVATIONS
      { name: 'Front Desk', href: '/admin/receptionist', icon: UserCheck, roles: ['RECEPTIONIST', 'MANAGER', 'SUPER_ADMIN'], group: 'Front Desk' },
      { name: 'Tape Chart', href: '/admin/tape-chart', icon: CalendarRange, roles: ['RECEPTIONIST', 'MANAGER', 'SUPER_ADMIN'], group: 'Front Desk' },
      { name: 'Bookings Master', href: '/admin/bookings', icon: Calendar, roles: ['RECEPTIONIST', 'MANAGER', 'SUPER_ADMIN'], group: 'Front Desk' },
      { name: 'Guest CRM', href: '/admin/crm/guests', icon: Users, roles: ['RECEPTIONIST', 'MANAGER', 'SUPER_ADMIN'], group: 'Front Desk' },
      { name: 'Corporate Accounts', href: '/admin/crm/corporate', icon: Briefcase, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Front Desk' },
      { name: 'Travel Agents', href: '/admin/crm/travel-agents', icon: Plane, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Front Desk' },

      // 2. 🧹 ROOM OPERATIONS
      { name: 'Housekeeping & Maint', href: '/admin/housekeeping', icon: Brush, roles: ['HOUSEKEEPING', 'MAINTENANCE', 'RECEPTIONIST', 'MANAGER', 'SUPER_ADMIN'], group: 'Room Operations' },
      { name: 'Room Directory', href: '/admin/rooms', icon: Bed, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Room Operations' },
      { name: 'Master Inventory', href: '/admin/inventory', icon: Box, roles: ['MANAGER', 'SUPER_ADMIN', 'HOUSEKEEPING', 'MAINTENANCE'], group: 'Room Operations' },
      { name: 'Incident Dispatch', href: '/admin/incidents', icon: AlertTriangle, roles: ['RECEPTIONIST', 'MANAGER', 'SUPER_ADMIN', 'HOUSEKEEPING', 'MAINTENANCE'], group: 'Room Operations' },

      // 3. 💳 BILLING & POS
      { name: 'Point of Sale', href: '/admin/pos', icon: ShoppingCart, roles: ['RECEPTIONIST', 'MANAGER', 'SUPER_ADMIN'], group: 'Billing & POS' },
      { name: 'Kitchen Orders', href: '/admin/orders', icon: Clock, roles: ['KITCHEN', 'MANAGER', 'SUPER_ADMIN', 'RECEPTIONIST'], group: 'Billing & POS' },
      { name: 'Folios & Billing', href: '/admin/accounting/folios', icon: CreditCard, roles: ['RECEPTIONIST', 'MANAGER', 'SUPER_ADMIN'], group: 'Billing & POS' },
      { name: 'HQ Consolidation', href: '/admin/accounting', icon: CircleDollarSign, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Billing & POS' },
      { name: 'Night Audit', href: '/admin/accounting/night-audit', icon: Moon, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Billing & POS' },

      // 4. 🎪 EVENTS & BANQUETS
      { name: 'Events & BEO', href: '/admin/events/dashboard', icon: CalendarDays, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Events & Banquets' },
      { name: 'Banquet Halls', href: '/admin/halls', icon: Building2, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Events & Banquets' },

      // 5. 🌐 DISTRIBUTION & CRS
      { name: 'CRO Console', href: '/admin/cro', icon: Globe, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Distribution & CRS' },
      { name: 'Group Blocks', href: '/admin/groups', icon: Layers, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Distribution & CRS' },
      { name: 'Channel Manager', href: '/admin/integrations/channel-manager', icon: Network, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Distribution & CRS' },
      { name: 'Rates & Pricing', href: '/admin/pricing', icon: TrendingUp, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Distribution & CRS' },
      { name: 'Chain Properties', href: '/admin/corporate/properties', icon: Building2, roles: ['SUPER_ADMIN'], group: 'Distribution & CRS' },

      // 6. 👥 HR & WORKFORCE
      { name: 'Staff Roster', href: '/admin/staff', icon: ShieldCheck, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'HR & Workforce' },
      { name: 'Payroll Ledger', href: '/admin/hr/payroll', icon: CircleDollarSign, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'HR & Workforce' },
      { name: 'Shift Scheduling', href: '/admin/hr/shifts', icon: CalendarClock, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'HR & Workforce' },
      { name: 'Leave Approvals', href: '/admin/hr/leaves', icon: ClipboardCheck, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'HR & Workforce' },

      // 7. 📊 MANAGEMENT & GOVERNANCE
      { name: 'Website CMS', href: '/admin/cms', icon: Globe, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Management' },
      { name: 'SRE Health Cockpit', href: '/admin/sre', icon: Activity, roles: ['SUPER_ADMIN'], group: 'Management' },
      { name: 'Governance & Audits', href: '/admin/governance', icon: FileCheck, roles: ['SUPER_ADMIN'], group: 'Management' },
      { name: 'Audit Stream', href: '/admin/audit-logs', icon: History, roles: ['SUPER_ADMIN'], group: 'Management' },
      { name: 'System Settings', href: '/admin/settings', icon: SettingsIcon, roles: ['MANAGER', 'SUPER_ADMIN'], group: 'Management' }
    ]

    if (role === 'KITCHEN') {
      items.push({ name: 'Report Issue', href: '/kitchen/complain', icon: AlertTriangle, roles: ['KITCHEN'] })
    }

    return items.filter(item => item.roles.includes(role || ''))
  }

  const navigation = getNavigation()

  // Group items
  const ungroupedItems = navigation.filter(i => !i.group)
  const groupedItems = navigation.filter(i => i.group).reduce((acc, item) => {
    if (!acc[item.group!]) acc[item.group!] = []
    acc[item.group!].push(item)
    return acc
  }, {} as Record<string, NavItem[]>)

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-card dark:bg-[#090A0C] border-r border-border dark:border-[#1C2025] transition-colors duration-200">
      {/* Brand Header */}
      <div className={cn("h-16 px-4 border-b border-border dark:border-[#1C2025] flex items-center justify-between shrink-0", isCollapsed && "px-2 justify-center")}>
        <Link href={roleHome} onClick={closeMobileMenu} className="flex items-center space-x-2.5 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg">
          <div className="flex-shrink-0 w-8 h-8 bg-zinc-900 border border-zinc-700/60 rounded-lg flex items-center justify-center shadow-sm">
            <span className="text-white font-mono font-black text-xs">SH</span>
          </div>
          {!isCollapsed && (
            <div className="flex items-center gap-2 transition-all duration-300">
              <span className="text-sm font-bold text-zinc-900 dark:text-white tracking-tight">SmartHotel</span>
            </div>
          )}
        </Link>
      </div>

      {/* User Info / Property Switcher */}
      <div className={cn("p-3 border-b border-border dark:border-[#1C2025] transition-all duration-300 shrink-0", isCollapsed && "p-2 space-y-2")}>
        {!isCollapsed && (
          <div className="flex items-center space-x-2.5 p-2 rounded-lg bg-zinc-100 dark:bg-[#121417] border border-zinc-200 dark:border-[#1E2227]">
            <div className="w-7 h-7 bg-zinc-800 border border-zinc-700 rounded-full flex items-center justify-center flex-shrink-0 text-white font-mono font-bold text-xs">
              {session?.user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate leading-tight">{session?.user?.name || 'Administrator'}</p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate uppercase font-mono font-medium mt-0.5">{rawRole || 'Staff'}</p>
            </div>
          </div>
        )}
        {['MANAGER', 'SUPER_ADMIN'].includes(role) && (
          <div className={cn(!isCollapsed && "mt-2.5")}>
            <PropertySwitcher compact={isCollapsed} />
          </div>
        )}
      </div>

      {/* Nav List */}
      <nav ref={navContainerRef} id="sidebar-nav-container" aria-label="Main navigation" className="flex-1 p-3 space-y-3 overflow-y-auto custom-scrollbar">
        {/* Ungrouped Links (Dashboard, Guest Hub) */}
        {ungroupedItems.length > 0 && (
          <div className="space-y-1">
            {ungroupedItems.map((item) => {
              const Icon = item.icon
              const isActive = isNavItemActive(item.href, item.name)
              return (
                <Link
                  key={item.name}
                  ref={isActive ? activeItemRef : undefined}
                  href={item.href}
                  scroll={false}
                  onClick={closeMobileMenu}
                  title={item.name}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    "flex items-center space-x-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all group relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive 
                      ? 'bg-zinc-200 dark:bg-[#181A1D] text-zinc-900 dark:text-white border border-zinc-300 dark:border-[#2B3037] shadow-sm font-semibold' 
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#131518]',
                    isCollapsed && "justify-center px-0"
                  )}
                >
                  <Icon className={cn("w-4 h-4 flex-shrink-0", isActive ? "text-zinc-900 dark:text-white" : "text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-300")} />
                  {!isCollapsed && <span className="truncate">{item.name}</span>}
                </Link>
              )
            })}
          </div>
        )}

        {/* Grouped Accordions */}
        {!isCollapsed && Object.keys(groupedItems).map((groupName) => {
          const items = groupedItems[groupName]
          const isOpen = openGroups[groupName]
          return (
            <div key={groupName} className="space-y-1">
              <button 
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleGroup(groupName)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider hover:text-zinc-800 dark:hover:text-zinc-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
              >
                <span>{groupName}</span>
                <ChevronDown className={cn("w-3.5 h-3.5 text-zinc-400 dark:text-zinc-600 transition-transform", isOpen ? "rotate-180" : "rotate-0")} />
              </button>
              {isOpen && (
                <div className="space-y-1 pl-1.5 border-l border-zinc-200 dark:border-[#1C2025] ml-2">
                  {items.map((item) => {
                    const Icon = item.icon
                    const isActive = isNavItemActive(item.href, item.name)
                    return (
                      <Link
                        key={item.name}
                        ref={isActive ? activeItemRef : undefined}
                        href={item.href}
                        scroll={false}
                        onClick={closeMobileMenu}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          "flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isActive 
                            ? 'bg-zinc-200 dark:bg-[#181A1D] text-zinc-900 dark:text-white border border-zinc-300 dark:border-[#2B3037] shadow-sm font-semibold' 
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#131518]'
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Icon className={cn("w-3.5 h-3.5 flex-shrink-0", isActive ? "text-zinc-900 dark:text-white" : "text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-300")} />
                          <span className="truncate">{item.name}</span>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}

        {/* Collapsed view icons */}
        {isCollapsed && Object.keys(groupedItems).map((groupName) => (
          <div key={groupName} className="space-y-1 pt-2 border-t border-zinc-200 dark:border-[#1C2025]">
            {groupedItems[groupName].map((item) => {
              const Icon = item.icon
              const isActive = isNavItemActive(item.href, item.name)
              return (
                <Link
                  key={item.name}
                  ref={isActive ? activeItemRef : undefined}
                  href={item.href}
                  scroll={false}
                  onClick={closeMobileMenu}
                  title={item.name}
                  aria-label={item.name}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    "flex items-center justify-center p-2 rounded-lg transition-all duration-200 group relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive 
                      ? 'bg-zinc-200 dark:bg-[#181A1D] text-zinc-900 dark:text-white border border-zinc-300 dark:border-[#2B3037] shadow-sm' 
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#131518]'
                  )}
                >
                  <Icon className={cn("w-4 h-4 flex-shrink-0", isActive ? "text-zinc-900 dark:text-white" : "text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-zinc-200")} />
                </Link>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Footer Logout Bar */}
      <div className="p-3 border-t border-border dark:border-[#1C2025] shrink-0 bg-card dark:bg-[#090A0C]">
        {isCollapsed ? (
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/' })}
            className="w-full p-2 text-zinc-500 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            title="Sign out of System"
            aria-label="Sign out of system"
          >
            <LogOut size={16} />
          </button>
        ) : (
          <div className="flex items-center justify-between p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-[#131518] transition-colors">
            <div className="flex flex-col min-w-0 pr-2">
              <span className="text-xs font-semibold text-zinc-900 dark:text-white truncate leading-tight">
                {session?.user?.name || "Admin"}
              </span>
              <span className="text-[11px] text-zinc-500 truncate font-mono">
                {session?.user?.email || "admin@smarthotel.com"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: '/' })}
              className="p-1.5 text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-md transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Sign out of System"
              aria-label="Sign out of system"
            >
              <LogOut size={14} />
            </button>
          </div>
        )}
      </div>

      {/* Desktop Collapse Toggle */}
      <button
        type="button"
        onClick={toggleSidebar}
        className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 bg-card dark:bg-[#121417] border border-border dark:border-[#2B3037] rounded-full items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors z-50 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {isCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>
    </div>
  )

  return (
    <>
      {/* Mobile Top Bar (only when shell lacks AdminTopHeader) */}
      {!hideMobileBar && (
        <div className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14 bg-card/90 dark:bg-[#090A0C]/90 backdrop-blur-md border-b border-border dark:border-[#1C2025] px-4 flex items-center justify-between hide-on-print">
          <Link href={roleHome} className="flex items-center space-x-2">
            <div className="w-7 h-7 bg-zinc-900 border border-zinc-700 rounded-lg flex items-center justify-center">
              <span className="text-white font-mono font-bold text-xs">SH</span>
            </div>
            <span className="font-bold text-zinc-900 dark:text-white text-xs tracking-tight">SmartHotel</span>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={isMobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={isMobileOpen}
            onClick={toggleMobileMenu}
            className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#181A1D] h-8 w-8"
          >
            {isMobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </Button>
        </div>
      )}

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
          onClick={closeMobileMenu}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <div
            className="fixed inset-y-0 left-0 w-72 bg-card dark:bg-[#090A0C] border-r border-border dark:border-[#1C2025] shadow-2xl flex flex-col animate-in slide-in-from-left duration-300"
            onClick={(e: any) => e.stopPropagation()}
          >
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Desktop Aside */}
      <aside className={cn(
        "hidden lg:flex fixed left-0 top-0 bottom-0 bg-card dark:bg-[#090A0C] border-r border-border dark:border-[#1C2025] flex-col transition-all duration-300 z-40 hide-on-print",
        isCollapsed ? "w-20" : "w-64"
      )}>
        <SidebarContent />
      </aside>
    </>
  )
}
