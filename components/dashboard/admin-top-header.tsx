"use client"

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Menu,
  Search,
  Plus,
} from 'lucide-react'
import { useSidebar } from '@/lib/sidebar-context'
import { OperationalAlertCenter } from './operational-alert-center'
import { ThemeToggle } from '@/components/theme-toggle'

interface AdminTopHeaderProps {
  onOpenCommandPalette?: () => void
}

export function AdminTopHeader({ onOpenCommandPalette }: AdminTopHeaderProps) {
  const { toggleSidebar, toggleMobileMenu } = useSidebar()
  const [clusterStatus, setClusterStatus] = useState<'online' | 'degraded'>('online')

  useEffect(() => {
    let cancelled = false
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/health/ready', { cache: 'no-store' })
        if (!cancelled) {
          setClusterStatus(res.ok ? 'online' : 'degraded')
        }
      } catch {
        if (!cancelled) setClusterStatus('degraded')
      }
    }
    checkHealth()
    const timer = setInterval(checkHealth, 60000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  const handleOpenSearch = () => {
    if (onOpenCommandPalette) {
      onOpenCommandPalette()
    } else {
      window.dispatchEvent(new CustomEvent('open-command-palette'))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }))
    }
  }

  return (
    <header className="h-14 lg:h-16 px-4 sm:px-8 border-b border-border dark:border-[#1C2025] bg-card/90 dark:bg-[#090A0C]/90 backdrop-blur-md sticky top-0 z-40 flex items-center justify-between gap-3 sm:gap-4 hide-on-print transition-colors duration-200">
      {/* Left Area: Toggle & Omni-Search */}
      <div className="flex items-center gap-3 sm:gap-4 flex-1 max-w-xl min-w-0">
        <button
          type="button"
          onClick={toggleMobileMenu}
          className="lg:hidden p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#181A1D] transition-colors border border-transparent hover:border-zinc-200 dark:hover:border-[#2B3037] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          title="Open Navigation Menu"
          aria-label="Open Navigation Menu"
        >
          <Menu size={18} />
        </button>

        <button
          type="button"
          onClick={handleOpenSearch}
          aria-label="Open command palette"
          className="relative flex-1 min-w-0 h-9 pl-9 pr-14 rounded-lg bg-zinc-100 dark:bg-[#121417] border border-zinc-200 dark:border-[#22262B] text-left text-xs text-zinc-500 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors flex items-center"
        >
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400 dark:text-zinc-500">
            <Search size={14} />
          </span>
          <span className="truncate">Jump to module, reservation, folio, guest...</span>
          <span className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none">
            <kbd className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-[#1C2025] text-zinc-600 dark:text-zinc-400 border border-zinc-300 dark:border-[#2B3037]">
              ⌘K
            </kbd>
          </span>
        </button>
      </div>

      {/* Right Area: Status & Primary Actions */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Live Cluster Pill */}
        <div
          className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium font-mono ${
            clusterStatus === 'online'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
              : 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
          }`}
          title={clusterStatus === 'online' ? 'Cluster health check passing' : 'Cluster health check degraded'}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              clusterStatus === 'online' ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-amber-500 animate-pulse'
            }`}
          />
          <span>{clusterStatus === 'online' ? 'Cluster Online' : 'Cluster Degraded'}</span>
        </div>

        {/* Operational Alert Center */}
        <div className="flex items-center">
          <OperationalAlertCenter />
        </div>

        {/* Theme Switcher Toggle */}
        <div className="flex items-center">
          <ThemeToggle />
        </div>

        {/* Primary Action Button */}
        <Link
          href="/admin/cro"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs transition-all shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus size={14} className="stroke-[2.5]" />
          <span className="hidden sm:inline">New Reservation</span>
        </Link>
      </div>
    </header>
  )
}
