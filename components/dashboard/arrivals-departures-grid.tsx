"use client"

import { Clock, DollarSign, Sparkles, CheckCircle2, LogOut, DoorOpen, User, ArrowRight, Wallet, AlertTriangle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'

import { NoResultsEmptyState } from '@/components/ui/premium-empty-state'

interface OperationalGuest {
  id: string
  guestName: string
  roomNumber: string
  roomType: string
  time: string
  vip?: boolean
  payment: string
  notes?: string
  isLate?: boolean
  isPending?: boolean
  balance?: number
}

interface ArrivalsDeparturesGridProps {
  arrivals: OperationalGuest[]
  departures: OperationalGuest[]
  onCheckIn: (roomNumber: string) => void
  onCheckOut: (roomNumber: string) => void
}

export function ArrivalsDeparturesGrid({
  arrivals,
  departures,
  onCheckIn,
  onCheckOut
}: ArrivalsDeparturesGridProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Arrivals Queue */}
      <div className="space-y-6">
        <div className="flex items-end justify-between px-2">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-2xl font-serif font-bold text-foreground dark:text-white tracking-tight">Arrivals Timeline</h3>
              <p className="text-muted-foreground dark:text-white/40 text-xs font-medium mt-1">Expected check-ins for current shift</p>
            </div>
          </div>
          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-none px-4 py-1.5 font-black uppercase tracking-widest text-[10px]">
            {arrivals.length} EXPECTED
          </Badge>
        </div>

        <Card className="bg-transparent border-none shadow-none">
          <CardContent className="p-0 space-y-4 max-h-[600px] overflow-y-auto custom-scrollbar pr-2">
            <AnimatePresence mode="popLayout">
              {arrivals.length === 0 ? (
                <NoResultsEmptyState />
              ) : (
                arrivals.map((arr, idx) => (
                  <motion.div
                    key={arr.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ delay: idx * 0.03 }}
                    className="group relative p-6 bg-card dark:bg-[#0c0c0c] border border-border dark:border-white/[0.05] hover:border-emerald-500/40 rounded-[32px] transition-all shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-6">
                      <div className="flex-1 space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-muted dark:bg-white/5 border border-border dark:border-white/10 flex items-center justify-center text-muted-foreground dark:text-white/40 font-bold text-xs uppercase">
                            {arr.guestName.split(' ').map(n => n[0]).join('')}
                          </div>
                          <div>
                            <h4 className="font-bold text-foreground dark:text-white text-lg tracking-tight flex items-center gap-2">
                              {arr.guestName}
                              {arr.vip && <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 animate-pulse" />}
                            </h4>
                            <p className="text-muted-foreground dark:text-white/30 text-[10px] font-black uppercase tracking-widest">
                              Room {arr.roomNumber} • {arr.roomType}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="p-3 rounded-2xl bg-muted/40 dark:bg-white/[0.02] border border-border dark:border-white/5">
                            <span className="text-[11px] font-bold text-muted-foreground dark:text-zinc-400 uppercase tracking-wider block mb-1">Check-in</span>
                            <span className={cn("text-xs font-bold", arr.isLate ? "text-rose-500 dark:text-rose-400" : "text-foreground/80 dark:text-zinc-200")}>
                              {arr.time} {arr.isLate && " (LATE)"}
                            </span>
                          </div>
                          <div className="p-3 rounded-2xl bg-muted/40 dark:bg-white/[0.02] border border-border dark:border-white/5">
                            <span className="text-[11px] font-bold text-muted-foreground dark:text-zinc-400 uppercase tracking-wider block mb-1">Status</span>
                            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Paid: {arr.payment}</span>
                          </div>
                        </div>

                        {arr.notes && (
                          <p className="text-xs text-muted-foreground dark:text-zinc-400 italic leading-relaxed px-1">&ldquo;{arr.notes}&rdquo;</p>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 shrink-0">
                        <button 
                          type="button"
                          onClick={() => onCheckIn(arr.roomNumber)}
                          aria-label={`Check in ${arr.guestName} to room ${arr.roomNumber}`}
                          className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span className="text-xs font-bold uppercase whitespace-nowrap">Check-In</span>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </CardContent>
        </Card>
      </div>

      {/* Departures Queue */}
      <div className="space-y-6">
        <div className="flex items-end justify-between px-2">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20 text-primary">
              <DoorOpen className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-2xl font-serif font-bold text-foreground dark:text-white tracking-tight">Departures List</h3>
              <p className="text-muted-foreground dark:text-white/40 text-xs font-medium mt-1">Pending check-outs and room releases</p>
            </div>
          </div>
          <Badge className="bg-primary/10 text-primary border-none px-4 py-1.5 font-black uppercase tracking-widest text-[10px]">
            {departures.length} PENDING
          </Badge>
        </div>

        <Card className="bg-transparent border-none shadow-none">
          <CardContent className="p-0 space-y-4 max-h-[600px] overflow-y-auto custom-scrollbar pr-2">
            <AnimatePresence mode="popLayout">
              {departures.length === 0 ? (
                <NoResultsEmptyState />
              ) : (
                departures.map((dep, idx) => {
                  const hasBalance = dep.balance && dep.balance > 0
                  return (
                    <motion.div
                      key={dep.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ delay: idx * 0.03 }}
                      className={cn(
                        "group relative p-6 bg-card dark:bg-[#0c0c0c] border rounded-[32px] transition-all shadow-sm",
                        hasBalance ? "border-rose-500/30 hover:border-rose-500/60" : "border-border dark:border-white/[0.05] hover:border-primary/40"
                      )}
                    >
                      <div className="flex items-start justify-between gap-6">
                        <div className="flex-1 space-y-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-muted dark:bg-white/5 border border-border dark:border-white/10 flex items-center justify-center text-muted-foreground dark:text-white/40 font-bold text-xs uppercase">
                              {dep.guestName.split(' ').map(n => n[0]).join('')}
                            </div>
                            <div>
                              <h4 className="font-bold text-foreground dark:text-white text-lg tracking-tight">{dep.guestName}</h4>
                              <p className="text-muted-foreground dark:text-white/30 text-[10px] font-black uppercase tracking-widest">
                                Room {dep.roomNumber} • {dep.roomType}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div className="p-3 rounded-2xl bg-muted/40 dark:bg-white/[0.02] border border-border dark:border-white/5">
                              <span className="text-[11px] font-bold text-muted-foreground dark:text-zinc-400 uppercase tracking-wider block mb-1">Check-out</span>
                              <span className="text-xs font-bold text-foreground/80 dark:text-zinc-200">{dep.time}</span>
                            </div>
                            <div className={cn("p-3 rounded-2xl border", hasBalance ? "bg-rose-500/10 border-rose-500/20" : "bg-muted/40 dark:bg-white/[0.02] border-border dark:border-white/5")}>
                              <span className="text-[11px] font-bold text-muted-foreground dark:text-zinc-400 uppercase tracking-wider block mb-1">Balance</span>
                              <div className="flex items-center gap-1.5">
                                <Wallet className={cn("w-3 h-3", hasBalance ? "text-rose-500" : "text-emerald-500")} />
                                <span className={cn("text-xs font-black", hasBalance ? "text-rose-500 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
                                  {hasBalance ? `$${dep.balance}` : 'Settled'}
                                </span>
                              </div>
                            </div>
                          </div>

                          {hasBalance && (
                            <div className="flex items-center gap-2 p-2 rounded-xl bg-rose-500/5 text-rose-500 border border-rose-500/10">
                              <AlertTriangle className="w-3 h-3" />
                              <span className="text-[11px] font-bold uppercase tracking-wider">Unpaid Folio: High priority follow-up</span>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 shrink-0">
                          <button 
                            type="button"
                            onClick={() => onCheckOut(dep.roomNumber)}
                            aria-label={`Check out ${dep.guestName} from room ${dep.roomNumber}`}
                            className={cn(
                              "h-11 px-4 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              hasBalance ? "bg-rose-600 hover:bg-rose-500 text-white" : "bg-primary hover:bg-primary/90 text-primary-foreground"
                            )}
                          >
                            <LogOut className="w-4 h-4 shrink-0" />
                            <span className="text-xs font-bold uppercase whitespace-nowrap">Check-Out</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )
                })
              )}
            </AnimatePresence>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
