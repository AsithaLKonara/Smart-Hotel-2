"use client"

import { LogOut } from 'lucide-react'
import { signOut } from 'next-auth/react'
import { OperationalAlertCenter } from './operational-alert-center'

interface DashboardHeaderProps {
  title: string
  subtitle: string
  role?: string
  unreadNotifications?: number
  onMarkRead?: () => void
  firstName?: string
  hideActions?: boolean
}

export function DashboardHeader({
  title,
  subtitle,
  role,
  unreadNotifications = 0,
  onMarkRead,
  firstName,
  hideActions = false
}: DashboardHeaderProps) {
  return (
    <div className="p-6 sm:p-8 rounded-2xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] text-foreground dark:text-white relative overflow-hidden mb-8 group hide-on-print shadow-sm">
      <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          {role && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-muted text-muted-foreground border border-border">
              {role}
            </span>
          )}
          
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-black text-foreground dark:text-white tracking-tight">
              {title}{firstName ? `, ${firstName}` : ''}
            </h1>
            
            <p className="text-muted-foreground dark:text-zinc-400 max-w-2xl text-xs sm:text-sm leading-relaxed">
              {subtitle}
            </p>
          </div>
        </div>

        {!hideActions && (
          <div className="flex items-center gap-3 shrink-0">
            <OperationalAlertCenter />
            
            <button
              type="button"
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 rounded-lg border border-border dark:border-[#2B3037] bg-secondary/50 dark:bg-[#141619] transition-all"
              onClick={() => signOut({ callbackUrl: '/' })}
            >
              <LogOut className="w-3.5 h-3.5" /> 
              Exit Session
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
