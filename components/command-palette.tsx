"use client"

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { 
  Terminal, 
  Search, 
  Navigation, 
  HelpCircle,
  Loader2,
  User,
  Calendar,
  Bed
} from 'lucide-react'
import toast from 'react-hot-toast'

interface CommandItem {
  id: string
  title: string
  shortcut?: string
  icon: React.ReactNode
  action: () => void
  category: 'NAVIGATION' | 'QUICK_ACTIONS' | 'SYSTEM'
}

interface CommandPaletteProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function CommandPalette({ open: controlledOpen, onOpenChange }: CommandPaletteProps = {}) {
  const router = useRouter()
  const [internalOpen, setInternalOpen] = useState(false)
  const isControlled = controlledOpen !== undefined
  const isOpen = isControlled ? controlledOpen : internalOpen

  const setIsOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const val = typeof next === 'function' ? next(isOpen) : next
    if (onOpenChange) {
      onOpenChange(val)
    }
    if (!isControlled) {
      setInternalOpen(val)
    }
  }

  const [query, setQuery] = useState("")
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [liveResults, setLiveResults] = useState<CommandItem[]>([])
  const [searchingLive, setSearchingLive] = useState(false)
  
  const paletteRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Listen for Cmd+K / Ctrl+K toggle and open-command-palette custom event
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault()
        setIsOpen(prev => !prev)
      }

      // Close on Esc
      if (e.key === 'Escape') {
        setIsOpen(false)
      }
    }

    const handleCustomOpen = () => setIsOpen(true)

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('open-command-palette', handleCustomOpen)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('open-command-palette', handleCustomOpen)
    }
  }, [isOpen])

  // Debounced live entity lookup across bookings, guests, and rooms
  useEffect(() => {
    const trimmed = query.trim()
    if (!isOpen || trimmed.startsWith('/') || trimmed.length < 2) {
      setLiveResults([])
      setSearchingLive(false)
      return
    }

    let cancelled = false
    const timer = setTimeout(async () => {
      setSearchingLive(true)
      try {
        const [bookingsRes, guestsRes, roomsRes] = await Promise.all([
          fetch(`/api/bookings?search=${encodeURIComponent(trimmed)}&limit=4`).catch(() => null),
          fetch(`/api/crm/guests?search=${encodeURIComponent(trimmed)}`).catch(() => null),
          fetch(`/api/rooms`).catch(() => null),
        ])

        if (cancelled) return
        const items: CommandItem[] = []

        if (bookingsRes?.ok) {
          const data = await bookingsRes.json().catch(() => ({}))
          const list = Array.isArray(data) ? data : data.bookings || data.items || []
          list.slice(0, 4).forEach((b: any) => {
            const label = `${b.confirmationCode || b.id?.slice(0, 8)} — ${b.guest?.name || b.user?.name || 'Guest'}`
            items.push({
              id: `booking-${b.id}`,
              title: `Reservation: ${label}`,
              shortcut: b.status || 'BOOKING',
              icon: <Calendar className="w-4 h-4 text-blue-500" />,
              action: () => router.push(`/admin/bookings?search=${encodeURIComponent(b.confirmationCode || b.guest?.name || trimmed)}`),
              category: 'QUICK_ACTIONS',
            })
          })
        }

        if (guestsRes?.ok) {
          const data = await guestsRes.json().catch(() => ({}))
          const list = Array.isArray(data) ? data : data.guests || []
          list.slice(0, 4).forEach((g: any) => {
            items.push({
              id: `guest-${g.id}`,
              title: `Guest: ${g.name || g.email}`,
              shortcut: g.vipStatus || 'CRM',
              icon: <User className="w-4 h-4 text-emerald-500" />,
              action: () => router.push(`/admin/crm/${g.id}`),
              category: 'QUICK_ACTIONS',
            })
          })
        }

        if (roomsRes?.ok) {
          const data = await roomsRes.json().catch(() => [])
          const list = Array.isArray(data) ? data : data.rooms || []
          list
            .filter((r: any) => String(r.number || '').toLowerCase().includes(trimmed.toLowerCase()))
            .slice(0, 4)
            .forEach((r: any) => {
              items.push({
                id: `room-${r.id}`,
                title: `Room ${r.number}${r.roomType?.name ? ` • ${r.roomType.name}` : ''}`,
                shortcut: r.status || 'ROOM',
                icon: <Bed className="w-4 h-4 text-amber-500" />,
                action: () => router.push(`/admin/rooms`),
                category: 'QUICK_ACTIONS',
              })
            })
        }

        setLiveResults(items)
      } finally {
        if (!cancelled) setSearchingLive(false)
      }
    }, 220)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, isOpen, router])

  // Auto focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50)
      setQuery("")
      setLiveResults([])
      setSelectedIndex(0)
    }
  }, [isOpen])

  // Handle click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (paletteRef.current && !paletteRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      const timer = setTimeout(() => {
        document.addEventListener('mousedown', handleClickOutside)
      }, 50)
      return () => {
        clearTimeout(timer)
        document.removeEventListener('mousedown', handleClickOutside)
      }
    }
  }, [isOpen])

  const handleCommandSelected = (item: CommandItem) => {
    item.action()
    setIsOpen(false)
  }

  // Handle direct command line submissions (Slash Commands)
  const handleCommandLineSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return

    const trimmed = query.trim()

    // 1. /clean command
    if (trimmed.startsWith('/clean ')) {
      const targetRoom = trimmed.replace('/clean ', '').trim()
      toast.success(`Housekeeping sweep dispatched to: ${targetRoom}`, { icon: '🧹' })
      setIsOpen(false)
      return
    }

    // 2. /incident command
    if (trimmed.startsWith('/incident ')) {
      const incidentTitle = trimmed.replace('/incident ', '').trim()
      try {
        const res = await fetch('/api/incidents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: incidentTitle,
            category: 'SECURITY',
            severity: 'CRITICAL',
            owner: 'SRE Command Line',
            message: 'Incident registered instantly via administrative command palette.'
          })
        }).then(r => r.json())

        if (res && res.success) {
          toast.success(`Critical incident registered: ${res.incident.id}`, { icon: '🚨' })
        }
      } catch {
        toast.error('Failed to dispatch command-line incident.')
      }
      setIsOpen(false)
      return
    }

    // 3. /chat command
    if (trimmed.startsWith('/chat ')) {
      const chatText = trimmed.replace('/chat ', '').trim()
      toast.success(`Dispatched operational memo: "${chatText}" to active channels.`)
      setIsOpen(false)
      return
    }

    // Fallback standard navigation trigger matching selectIndex
    if (filteredCommands[selectedIndex]) {
      handleCommandSelected(filteredCommands[selectedIndex])
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex(prev => (prev + 1) % Math.max(1, filteredCommands.length))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex(prev => (prev - 1 + filteredCommands.length) % Math.max(1, filteredCommands.length))
    }
  }

  const staticCommands: CommandItem[] = [
    { id: 'nav-dashboard', title: 'Admin Command Deck (Overview)', shortcut: 'G D', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/dashboard'), category: 'NAVIGATION' },
    { id: 'nav-reception', title: 'Front Desk Command', shortcut: 'Alt+C', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/receptionist'), category: 'NAVIGATION' },
    { id: 'nav-tape', title: 'Tape Chart', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/tape-chart'), category: 'NAVIGATION' },
    { id: 'nav-bookings', title: 'Bookings Master', shortcut: 'Alt+B', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/bookings'), category: 'NAVIGATION' },
    { id: 'nav-guests', title: 'Guest CRM & Deduplication', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/crm/guests'), category: 'NAVIGATION' },
    { id: 'nav-housekeeping', title: 'Housekeeping & Maintenance', shortcut: 'Alt+H', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/housekeeping'), category: 'NAVIGATION' },
    { id: 'nav-rooms', title: 'Room Directory', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/rooms'), category: 'NAVIGATION' },
    { id: 'nav-inventory', title: 'Master Inventory & Stock Transfers', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/inventory'), category: 'NAVIGATION' },
    { id: 'nav-incidents', title: 'Incident Control Room', shortcut: 'G I', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/incidents'), category: 'NAVIGATION' },
    { id: 'nav-pos', title: 'Point of Sale (POS)', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/pos'), category: 'NAVIGATION' },
    { id: 'nav-orders', title: 'Kitchen Orders (KDS)', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/orders'), category: 'NAVIGATION' },
    { id: 'nav-folios', title: 'Folios & Billing', shortcut: 'Alt+F', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/accounting/folios'), category: 'NAVIGATION' },
    { id: 'nav-accounting', title: 'HQ Financial Consolidation', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/accounting'), category: 'NAVIGATION' },
    { id: 'nav-night-audit', title: 'Night Audit', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/accounting/night-audit'), category: 'NAVIGATION' },
    { id: 'nav-cro', title: 'CRO Console (New Reservation Hold)', shortcut: 'Alt+N', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/cro'), category: 'NAVIGATION' },
    { id: 'nav-groups', title: 'Group Master Folios & Contracts', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/groups'), category: 'NAVIGATION' },
    { id: 'nav-channel', title: 'Channel Manager', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/integrations/channel-manager'), category: 'NAVIGATION' },
    { id: 'nav-pricing', title: 'Rates, Master Plans & Yield Engine', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/pricing'), category: 'NAVIGATION' },
    { id: 'nav-staff', title: 'Staff Roster & Compliance', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/staff'), category: 'NAVIGATION' },
    { id: 'nav-shifts', title: 'Shift Scheduling & Floating Roster', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/hr/shifts'), category: 'NAVIGATION' },
    { id: 'nav-analytics', title: 'Intelligence & Analytics', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/analytics'), category: 'NAVIGATION' },
    { id: 'nav-governance', title: 'Governance, Clusters & QA Audits', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/governance'), category: 'NAVIGATION' },
    { id: 'nav-settings', title: 'System Settings', icon: <Navigation className="w-4 h-4 text-primary" />, action: () => router.push('/admin/settings'), category: 'NAVIGATION' },
  ]

  const matchingStatic = staticCommands.filter(cmd =>
    cmd.title.toLowerCase().includes(query.toLowerCase()) ||
    cmd.shortcut?.toLowerCase().includes(query.toLowerCase())
  )
  const filteredCommands = [...liveResults, ...matchingStatic]

  if (!isOpen) return null

  const isSlashCommand = query.startsWith('/')

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Search"
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-start justify-center pt-[15vh] p-4"
    >
      
      <div 
        ref={paletteRef}
        className="w-full max-w-xl bg-card dark:bg-[#121417] border border-border dark:border-[#2B3037] shadow-2xl rounded-2xl relative flex flex-col font-sans overflow-hidden max-h-[55vh]"
      >
        
        {/* Search input bar */}
        <form onSubmit={handleCommandLineSubmit} className="flex items-center gap-3 p-4 border-b border-border dark:border-[#1E2227] bg-muted/40 dark:bg-[#141619] shrink-0">
          <Search className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Search reservations, guests, rooms, routes, or enter a slash command"
            value={query}
            onChange={e => { setQuery(e.target.value); setSelectedIndex(0) }}
            onKeyDown={handleKeyDown}
            placeholder="Search reservations, guests, rooms, modules, or /command..."
            className="flex-1 bg-transparent border-0 text-foreground dark:text-white placeholder-muted-foreground dark:placeholder-zinc-500 text-xs font-mono focus:outline-none focus:ring-0"
          />
          {searchingLive && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground shrink-0" />}
          <div className="shrink-0 text-[11px] text-muted-foreground dark:text-zinc-400 bg-muted/60 dark:bg-[#1C2025] border border-border dark:border-[#2B3037] px-1.5 py-0.5 rounded font-mono">
            ESC
          </div>
        </form>

        {/* Results/Command completion frame */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1 select-none min-h-0">
          {isSlashCommand ? (
            <div className="p-4 space-y-3">
              <span className="text-[10px] uppercase font-bold tracking-widest text-blue-500 dark:text-blue-400 flex items-center gap-1.5 font-mono">
                <Terminal className="w-4 h-4 text-blue-500 dark:text-blue-400" /> Administrative Slash Console
              </span>
              <div className="space-y-2 text-xs font-mono text-muted-foreground dark:text-zinc-400 leading-relaxed">
                <div className="p-2.5 rounded-lg border border-border dark:border-[#1E2227] bg-muted/20 dark:bg-[#141619]">
                  <strong className="text-foreground dark:text-white">/clean [room_number]</strong>
                  <p className="text-[10px] mt-0.5 text-muted-foreground dark:text-zinc-500">e.g. <span className="text-emerald-500 dark:text-emerald-400">/clean 102</span> - Dispatch urgent cleaning team</p>
                </div>
                <div className="p-2.5 rounded-lg border border-border dark:border-[#1E2227] bg-muted/20 dark:bg-[#141619]">
                  <strong className="text-foreground dark:text-white">/incident [title]</strong>
                  <p className="text-[10px] mt-0.5 text-muted-foreground dark:text-zinc-500">e.g. <span className="text-rose-500 dark:text-rose-400">/incident Lift Lockout</span> - Open critical SRE incident</p>
                </div>
                <div className="p-2.5 rounded-lg border border-border dark:border-[#1E2227] bg-muted/20 dark:bg-[#141619]">
                  <strong className="text-foreground dark:text-white">/chat [message]</strong>
                  <p className="text-[10px] mt-0.5 text-muted-foreground dark:text-zinc-500">e.g. <span className="text-blue-500 dark:text-blue-400">/chat Allergies 405</span> - Push message bulletin</p>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground dark:text-zinc-500 italic font-mono">Press <kbd className="font-bold text-foreground dark:text-zinc-300 bg-muted/60 dark:bg-[#181A1D] border border-border dark:border-[#2B3037] px-1.5 py-0.5 rounded text-[11px]">Enter</kbd> to execute arguments.</p>
            </div>
          ) : filteredCommands.length === 0 ? (
            <div className="text-muted-foreground dark:text-zinc-500 py-10 text-center text-xs flex flex-col items-center gap-1 font-mono">
              <HelpCircle className="w-6 h-6 text-muted-foreground/60 dark:text-zinc-600" /> No matching reservations, rooms, guests, or routes found.
            </div>
          ) : (
            filteredCommands.map((cmd, idx) => {
              const isSelected = idx === selectedIndex
              return (
                <button
                  type="button"
                  key={cmd.id}
                  onClick={() => handleCommandSelected(cmd)}
                  className={`w-full p-2.5 rounded-lg flex items-center justify-between gap-4 transition-all text-left border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isSelected 
                      ? 'bg-accent dark:bg-[#181A1D] border-border dark:border-[#2B3037] text-foreground dark:text-white shadow-sm' 
                      : 'bg-transparent border-transparent text-muted-foreground dark:text-zinc-400 hover:text-foreground dark:hover:text-zinc-200 hover:bg-accent/50 dark:hover:bg-[#16181B]'
                  }`}
                >
                  <div className="flex items-center gap-3 truncate">
                    {cmd.icon}
                    <span className="text-xs font-semibold truncate">{cmd.title}</span>
                  </div>
                  {cmd.shortcut && (
                    <div className="text-[11px] font-mono text-muted-foreground dark:text-zinc-400 uppercase font-semibold bg-muted/60 dark:bg-[#1C2025] border border-border dark:border-[#2B3037] px-1.5 py-0.5 rounded shrink-0">
                      {cmd.shortcut}
                    </div>
                  )}
                </button>
              )
            })
          )}
        </div>

        {/* Footnotes navigation hints */}
        <div className="p-3 border-t border-border dark:border-[#1C2025] bg-muted/40 dark:bg-[#141619] flex justify-between items-center text-[11px] text-muted-foreground dark:text-zinc-500 font-mono shrink-0">
          <div className="flex items-center gap-3">
            <span>↑↓ keys to navigate</span>
            <span>↵ Enter to execute</span>
          </div>
          <div className="text-muted-foreground font-mono text-[11px]">
            Command Search
          </div>
        </div>

      </div>

    </div>
  )
}
export default CommandPalette;
