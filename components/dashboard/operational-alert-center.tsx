"use client"

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Bell, ShieldAlert, CreditCard, RefreshCw, Star, Zap, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getBroadRole } from '@/lib/rbac-utils'

interface OperationalAlert {
  id: string
  type: 'CRITICAL' | 'WARNING' | 'INFO' | 'VIP'
  category: 'FINANCE' | 'SYSTEM' | 'GUEST' | 'MAINTENANCE'
  title: string
  message: string
  timestamp: string
  actionLabel?: string
  href: string
}

const STAFF_ROLES = new Set(['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING', 'MAINTENANCE', 'KITCHEN'])

export function OperationalAlertCenter() {
  const router = useRouter()
  const { data: session } = useSession()
  const [isOpen, setIsOpen] = useState(false)
  const [alerts, setAlerts] = useState<OperationalAlert[]>([])

  const roleName = (session?.user as any)?.roleName || (session?.user as any)?.role?.name
  const isStaff = Boolean(roleName && STAFF_ROLES.has(getBroadRole(roleName)))

  const loadAlerts = useCallback(async () => {
    if (!isStaff) return
    try {
      const res = await fetch('/api/incidents')
      if (!res.ok) return
      const data = await res.json()
      const openIncidents = (data.incidents || [])
        .filter((i: any) => !['RESOLVED', 'CLOSED'].includes(i.status))
        .slice(0, 8)
        .map((i: any): OperationalAlert => ({
          id: i.id,
          type: ['CRITICAL', 'EMERGENCY', 'HIGH'].includes(i.severity) ? 'CRITICAL' : 'WARNING',
          category:
            i.category === 'MAINTENANCE'
              ? 'MAINTENANCE'
              : i.category === 'RECEPTION'
                ? 'GUEST'
                : 'SYSTEM',
          title: i.title || 'Open Incident',
          message: i.message || `Department: ${i.category || 'Operations'}`,
          timestamp: i.createdAt ? new Date(i.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Active',
          actionLabel: 'Inspect Incident',
          href: '/admin/incidents',
        }))
      setAlerts(openIncidents)
    } catch {
      // Keep quiet on background poll failure
    }
  }, [])

  useEffect(() => {
    if (!isStaff) return
    loadAlerts()
  }, [isStaff, loadAlerts])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen])

  if (!isStaff) return null

  const removeAlert = (id: string) => {
    setAlerts(prev => prev.filter(a => a.id !== id))
  }

  const getAlertStyles = (type: string) => {
    switch (type) {
      case 'CRITICAL': return 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400'
      case 'WARNING': return 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
      case 'VIP': return 'bg-luxury-500/10 border-luxury-500/20 text-luxury-600 dark:text-luxury-400'
      default: return 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400'
    }
  }

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'FINANCE': return <CreditCard className="w-4 h-4" />
      case 'SYSTEM': return <RefreshCw className="w-4 h-4" />
      case 'GUEST': return <Star className="w-4 h-4" />
      case 'MAINTENANCE': return <Zap className="w-4 h-4" />
      default: return <Bell className="w-4 h-4" />
    }
  }

  return (
    <div className="relative z-50">
      <button 
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Operational alerts (${alerts.length} active)`}
        aria-expanded={isOpen}
        className={cn(
          "relative p-2.5 rounded-xl border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          alerts.length > 0 
            ? "bg-rose-500/10 border-rose-500/20 text-rose-500" 
            : "bg-muted/50 dark:bg-white/5 border-border dark:border-white/10 text-muted-foreground hover:text-foreground dark:text-zinc-400 dark:hover:text-white"
        )}
      >
        <ShieldAlert className="w-4 h-4" />
        {alerts.length > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center rounded-full border-2 border-background dark:border-[#090A0C]">
            {alerts.length}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
            />
            <motion.div 
              role="dialog"
              aria-modal="true"
              aria-label="Operational alert center"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              className="absolute right-0 mt-3 w-[calc(100vw-2rem)] sm:w-[400px] bg-card dark:bg-[#121417] border border-border dark:border-[#2B3037] rounded-2xl shadow-2xl overflow-hidden z-50 text-card-foreground"
            >
              <div className="p-5 border-b border-border dark:border-[#1E2227] bg-muted/30 dark:bg-[#141619] flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-foreground dark:text-white">Operational Alerts</h3>
                  <p className="text-muted-foreground text-[11px] uppercase tracking-wider font-mono">Live Incident Feed</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close alert center"
                  className="p-1.5 rounded-lg hover:bg-muted dark:hover:bg-[#1E2227] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="max-h-[420px] overflow-y-auto p-4 space-y-3 custom-scrollbar">
                {alerts.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <div className="w-12 h-12 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mx-auto border border-emerald-500/20">
                      <Bell className="w-6 h-6" />
                    </div>
                    <p className="text-muted-foreground text-xs font-mono">All clear — no active open incidents.</p>
                  </div>
                ) : (
                  alerts.map((alert) => (
                    <motion.div 
                      key={alert.id}
                      layout
                      className={cn("p-4 rounded-xl border relative group", getAlertStyles(alert.type))}
                    >
                      <div className="flex items-start gap-3">
                        <div className="p-2 rounded-lg bg-background/80 dark:bg-[#181A1D] border border-border dark:border-[#2B3037]">
                          {getCategoryIcon(alert.category)}
                        </div>
                        <div className="flex-1 min-w-0 space-y-1 pr-5">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-xs font-bold uppercase tracking-wider truncate">{alert.title}</h4>
                            <span className="text-[11px] font-mono text-muted-foreground shrink-0">{alert.timestamp}</span>
                          </div>
                          <p className="text-xs text-foreground/80 dark:text-zinc-300 leading-relaxed">
                            {alert.message}
                          </p>
                          {alert.actionLabel && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false)
                                router.push(alert.href)
                              }}
                              className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold py-1 px-2.5 bg-background/80 hover:bg-background border border-border dark:bg-[#181A1D] dark:hover:bg-[#22262B] dark:border-[#2B3037] rounded-lg transition-colors text-foreground dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {alert.actionLabel}
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); removeAlert(alert.id); }}
                        aria-label={`Dismiss ${alert.title}`}
                        className="absolute top-3 right-3 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </motion.div>
                  ))
                )}
              </div>

              <div className="p-3 bg-muted/30 dark:bg-[#141619] border-t border-border dark:border-[#1E2227]">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false)
                    router.push('/admin/incidents')
                  }}
                  className="w-full py-2 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
                >
                  View Full Incident Log
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
