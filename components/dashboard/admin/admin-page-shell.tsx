"use client"

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion } from 'framer-motion'
import { ChevronRight, RefreshCw } from 'lucide-react'

interface AdminPageShellProps {
  title: string
  subtitle: string
  children: React.ReactNode
  onRefresh?: () => void
  actions?: React.ReactNode
}

const SEGMENT_LABELS: Record<string, string> = {
  admin: 'Admin',
  accounting: 'Accounting',
  folios: 'Folios',
  payments: 'Payments',
  crm: 'CRM',
  guests: 'Guests',
  halls: 'Halls & Events',
  events: 'Events',
  hr: 'HR & Workforce',
  shifts: 'Shifts',
  leaves: 'Leaves',
  procurement: 'Procurement',
  vendors: 'Vendors',
  integrations: 'Integrations',
  'channel-manager': 'Channel Manager',
}

export function AdminPageShell({ 
  title, 
  subtitle, 
  children, 
  onRefresh,
  actions 
}: AdminPageShellProps) {
  const pathname = usePathname()
  const segments = (pathname || '').split('/').filter(Boolean)
  const showBreadcrumbs = segments.length >= 3 && segments[0] === 'admin'

  return (
    <div className="text-foreground pb-16 transition-colors duration-200 min-w-0">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-border dark:border-[#1C2025] pb-5 mb-6 gap-4 min-w-0">
        <div className="min-w-0">
          {showBreadcrumbs && (
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground mb-1.5">
              {segments.map((seg, idx) => {
                const href = '/' + segments.slice(0, idx + 1).join('/')
                const isLast = idx === segments.length - 1
                const label = SEGMENT_LABELS[seg] || (seg.length > 16 ? `${seg.slice(0, 8)}...` : seg.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
                return (
                  <span key={href} className="inline-flex items-center gap-1.5">
                    {idx > 0 && <ChevronRight className="w-3 h-3 text-muted-foreground/60" />}
                    {isLast ? (
                      <span className="font-medium text-foreground">{label}</span>
                    ) : (
                      <Link href={idx === 0 ? '/admin/dashboard' : href} className="hover:text-foreground transition-colors">
                        {label}
                      </Link>
                    )}
                  </span>
                )
              })}
            </nav>
          )}
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground dark:text-white">{title}</h1>
          <p className="text-xs text-muted-foreground dark:text-zinc-400 mt-1">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 mt-2 md:mt-0 min-w-0 max-w-full">
          {actions}
          {onRefresh && (
            <button 
              type="button"
              onClick={onRefresh} 
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card dark:bg-[#141619] hover:bg-muted dark:hover:bg-[#1A1D21] border border-border dark:border-[#2B3037] text-foreground dark:text-zinc-300 text-xs font-medium transition-colors shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1" /> Sync Data
            </button>
          )}
        </div>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {children}
      </motion.div>
    </div>
  )
}
