"use client"

import { useState, useEffect, useRef } from 'react'
import {
  X,
  User,
  Phone,
  Mail,
  BedDouble,
  CheckCircle,
  LogOut,
  Wrench,
  Sparkles,
  ClipboardList,
  CalendarDays,
  Clock,
  Star,
  Receipt,
  ShoppingCart,
  ChevronRight,
  Zap,
  AlertCircle,
  CheckCheck,
  Loader2,
  Scan,
  QrCode,
  KeyRound,
  Camera
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { WebcamCapture } from '@/components/dashboard/webcam-capture'
import { AgodaVccViewer } from '@/components/dashboard/agoda-vcc-viewer'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

interface Room {
  id: string
  number: string
  status: string
  vip?: boolean
  guestName?: string
}

interface BookingGuest {
  id?: string
  name?: string
  email?: string
  phone?: string
  vipStatus?: string
  vip?: boolean
}

interface Booking {
  id: string
  checkIn: string
  checkOut: string
  status: string
  confirmationCode?: string
  totalAmount?: number | string
  folioBalance?: number
  guests?: number
  specialRequests?: string
  guest?: BookingGuest
  user?: BookingGuest
}

interface RoomActionDeskProps {
  room: Room
  isVip: boolean
  onToggleVip: (val: boolean) => void
  notes: string
  onNotesChange: (val: string) => void
  onUpdateMetadata: () => void
  onStatusTransition: (roomNumber: string, status: string) => void
  onCheckIn: (roomNumber: string) => void
  onCheckOut: (roomNumber: string) => void
  onCreateBooking: (data: any) => Promise<void>
  roomBookings?: Booking[]
  onClose: () => void
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  AVAILABLE:          { label: 'Available',   color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', dot: 'bg-emerald-400' },
  OCCUPIED:           { label: 'Occupied',    color: 'text-rose-400',    bg: 'bg-rose-500/10 border-rose-500/20',       dot: 'bg-rose-400' },
  CLEANING:           { label: 'Cleaning',    color: 'text-amber-400',   bg: 'bg-amber-500/10 border-amber-500/20',     dot: 'bg-amber-400' },
  MAINTENANCE:        { label: 'Maintenance', color: 'text-slate-400',   bg: 'bg-slate-500/10 border-slate-500/20',     dot: 'bg-slate-400' },
  DIRTY:              { label: 'Needs Clean', color: 'text-orange-400',  bg: 'bg-orange-500/10 border-orange-500/20',   dot: 'bg-orange-400' },
  INSPECTION_PENDING: { label: 'Inspection',  color: 'text-blue-400',    bg: 'bg-blue-500/10 border-blue-500/20',       dot: 'bg-blue-400' },
  OUT_OF_ORDER:       { label: 'Out of Order',color: 'text-red-400',     bg: 'bg-red-500/10 border-red-500/20',         dot: 'bg-red-400' },
}

type Tab = 'actions' | 'guest' | 'booking'

export function RoomActionDesk({
  room,
  isVip,
  onToggleVip,
  notes,
  onNotesChange,
  onUpdateMetadata,
  onStatusTransition,
  onCheckIn,
  onCheckOut,
  onCreateBooking,
  roomBookings = [],
  onClose
}: RoomActionDeskProps) {
  const [activeTab, setActiveTab] = useState<Tab>('actions')
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [contact, setContact] = useState('')
  const [nights, setNights] = useState('1')
  const [isCreating, setIsCreating] = useState(false)
  const [isCheckingIn, setIsCheckingIn] = useState(false)
  const [isCheckingOut, setIsCheckingOut] = useState(false)
  const [receiptModalOpen, setReceiptModalOpen] = useState(false)
  const [invoiceIdInput, setInvoiceIdInput] = useState('')
  const [mobileKeyModalOpen, setMobileKeyModalOpen] = useState(false)
  const [deviceIdInput, setDeviceIdInput] = useState('')
  const [issuingKey, setIssuingKey] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [showWebcam, setShowWebcam] = useState(false)

  const handleCapturedImage = async (base64Data: string) => {
    setShowWebcam(false)
    setIsScanning(true)
    try {
      const res = await fetch('/api/integrations/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64Image: base64Data, documentType: 'PASSPORT' })
      })
      const data = await res.json()
      if (res.ok) {
        setGuestName(`${data.parsedData.firstName} ${data.parsedData.lastName}`)
        toast.success(`Scanned successfully: ${data.parsedData.firstName} ${data.parsedData.lastName}`)
      } else {
        toast.error('Scan failed: ' + (data.error || 'Invalid image format'))
      }
    } catch (err) {
      toast.error('Scan failed to process')
    } finally {
      setIsScanning(false)
    }
  }

  const getBookingGuest = (b: any): BookingGuest | null => b?.guest || b?.user || null

  const currentStatus = STATUS_CONFIG[room.status] ?? STATUS_CONFIG['AVAILABLE']
  const currentBooking =
    roomBookings.find(b => b.status === 'CHECKED_IN') ||
    roomBookings.find(b => b.status === 'CONFIRMED' && (
      room.status === 'OCCUPIED' || 
      (new Date(b.checkIn).getTime() <= Date.now() && new Date(b.checkOut).getTime() >= Date.now())
    )) ||
    (room.status === 'OCCUPIED' && roomBookings.length > 0 ? roomBookings[0] : undefined)

  const currentGuest = currentBooking ? getBookingGuest(currentBooking) : null
  const fallbackGuestName = currentGuest?.name || (room as any).guestName || (room.status === 'OCCUPIED' ? 'In-House Resident' : null)

  const upcomingBookings = roomBookings
    .filter(b => b.id !== currentBooking?.id && (b.status === 'CONFIRMED' || b.status === 'PENDING'))
    .sort((a, b) => new Date(a.checkIn).getTime() - new Date(b.checkIn).getTime())

  // Lock body scroll and close on Escape when open
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  const handleCheckIn = async () => {
    setIsCheckingIn(true)
    try { await onCheckIn(room.number) }
    finally { setIsCheckingIn(false) }
  }

  const handleCheckOut = async () => {
    setIsCheckingOut(true)
    try {
      if (currentBooking) {
        const res = await fetch(`/api/admin/bookings/${currentBooking.id}/checkout`, { method: 'POST' })
        if (!res.ok) {
          const err = await res.json()
          toast.error(`Checkout failed: ${err.error || 'Unknown error'}`)
          return
        }
      }
      await onCheckOut(room.number)
    } finally { 
      setIsCheckingOut(false) 
    }
  }

  const handleQuickReserve = async () => {
    if (!guestName) return
    setIsCreating(true)
    try {
      await onCreateBooking({
        guestName,
        guestEmail: guestEmail || `${guestName.toLowerCase().replace(/\s+/g, '.')}.${Date.now().toString().slice(-4)}@walkin.smarthotel.com`,
        guestPhone: contact,
        nights: parseInt(nights),
        roomId: room.id,
        roomNumber: room.number
      })
      setGuestName(''); setGuestEmail(''); setContact('')
    } finally { setIsCreating(false) }
  }

  const ROOM_STATUS_BUTTONS = [
    {
      label: 'Mark Available',
      sublabel: 'Room is ready for guests',
      status: 'AVAILABLE',
      icon: CheckCircle,
      style: 'border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300',
      activeStyle: 'ring-2 ring-emerald-500/50 bg-emerald-500/20',
    },
    {
      label: 'Mark Occupied',
      sublabel: 'Guest is currently staying',
      status: 'OCCUPIED',
      icon: BedDouble,
      style: 'border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300',
      activeStyle: 'ring-2 ring-rose-500/50 bg-rose-500/20',
    },
    {
      label: 'Send for Cleaning',
      sublabel: 'Housekeeping team will be notified',
      status: 'CLEANING',
      icon: Sparkles,
      style: 'border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300',
      activeStyle: 'ring-2 ring-amber-500/50 bg-amber-500/20',
    },
    {
      label: 'Mark Maintenance',
      sublabel: 'Room needs a repair',
      status: 'MAINTENANCE',
      icon: Wrench,
      style: 'border-slate-400/30 bg-slate-500/10 hover:bg-slate-500/20 text-slate-300',
      activeStyle: 'ring-2 ring-slate-400/50 bg-slate-500/20',
    },
  ]

  const TABS = [
    { id: 'actions' as Tab, label: 'Room Actions', icon: BedDouble },
    { id: 'guest'   as Tab, label: 'Guest Info',   icon: User },
    { id: 'booking' as Tab, label: 'Walk-in',      icon: Zap },
  ]

  return (
    // Full-screen overlay
    <div
      data-testid="room-action-desk"
      role="dialog"
      aria-modal="true"
      aria-label={`Suite ${room.number} Action Desk`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/80 backdrop-blur-md" />

      {/* Modal */}
      <div className="relative w-full max-w-3xl max-h-[95vh] flex flex-col bg-card dark:bg-[#0d0d0d] border border-border dark:border-white/10 rounded-3xl shadow-2xl overflow-hidden text-card-foreground">

        {/* Gold top line */}
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-primary/70 to-transparent" />

        {/* ─── HEADER ─── */}
        <div className="flex items-center justify-between p-6 border-b border-border dark:border-white/5 bg-muted/40 dark:bg-white/[0.02] flex-shrink-0">
          <div className="flex items-center gap-4">
            {/* Status pill */}
            <div className={cn('flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-sm font-semibold', currentStatus.bg)}>
              <div className={cn('w-2 h-2 rounded-full animate-pulse', currentStatus.dot)} />
              <span className={currentStatus.color}>{currentStatus.label}</span>
            </div>
            <div>
              <p className="text-xs text-muted-foreground dark:text-white/40 uppercase tracking-widest font-medium">Room</p>
              <h2 className="text-2xl font-bold text-foreground dark:text-white leading-tight">
                Suite <span className="text-primary">{room.number}</span>
              </h2>
            </div>
          </div>

          {/* Close */}
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close Suite ${room.number} desk`}
            className="w-10 h-10 flex items-center justify-center rounded-xl border border-border dark:border-white/10 text-muted-foreground hover:text-foreground hover:bg-muted dark:text-white/40 dark:hover:text-white dark:hover:bg-white/10 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ─── TABS ─── */}
        <div className="flex border-b border-border dark:border-white/5 flex-shrink-0 bg-muted/20 dark:bg-transparent">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-semibold transition-all',
                activeTab === tab.id
                  ? 'text-primary border-b-2 border-primary bg-primary/5'
                  : 'text-muted-foreground hover:text-foreground dark:text-white/40 dark:hover:text-white/60 border-b-2 border-transparent'
              )}
            >
              <tab.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* ─── CONTENT ─── */}
        <div className="flex-1 overflow-y-auto">

          {/* ── TAB: ROOM ACTIONS ── */}
          {activeTab === 'actions' && (
            <div className="p-6 space-y-6">

              {/* Primary action banner */}
              {(room.status === 'AVAILABLE' || room.status === 'OCCUPIED' || room.status === 'CHECKOUT_PENDING') && (
                <div className={cn(
                  'rounded-2xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4',
                  room.status === 'AVAILABLE'
                    ? 'bg-emerald-500/10 border-emerald-500/20'
                    : 'bg-primary/10 border-primary/20'
                )}>
                  <div>
                    <p className={cn('text-xs font-bold uppercase tracking-widest mb-0.5', room.status === 'AVAILABLE' ? 'text-emerald-600 dark:text-emerald-400' : 'text-primary')}>
                      {room.status === 'AVAILABLE' ? 'Room Ready' : 'Guest Staying'}
                    </p>
                    <p className="text-foreground dark:text-white font-semibold text-sm">
                      {room.status === 'AVAILABLE'
                        ? 'This room is clean and ready to accept a guest.'
                        : fallbackGuestName
                          ? `${fallbackGuestName} is currently checked in.`
                          : 'A guest is currently checked in to this room.'}
                    </p>
                  </div>
                  {room.status === 'AVAILABLE' ? (
                    <button
                      onClick={handleCheckIn}
                      disabled={isCheckingIn}
                      className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold rounded-xl transition-all shadow-lg shadow-emerald-900/30 whitespace-nowrap text-sm"
                    >
                      {isCheckingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCheck className="w-4 h-4" />}
                      Check In Guest
                    </button>
                  ) : (
                    <button
                      onClick={handleCheckOut}
                      disabled={isCheckingOut}
                      className="flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 disabled:opacity-60 text-black font-bold rounded-xl transition-all shadow-lg shadow-primary/20 whitespace-nowrap text-sm"
                    >
                      {isCheckingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                      Check Out & Settle Bill
                    </button>
                  )}
                </div>
              )}

              {/* Status change section */}
              <div>
                <p className="text-xs text-muted-foreground dark:text-zinc-400 font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5" /> Change Room Status
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {ROOM_STATUS_BUTTONS.map(btn => {
                    const isActive = room.status === btn.status
                    return (
                      <button
                        key={btn.status}
                        onClick={() => onStatusTransition(room.number, btn.status)}
                        className={cn(
                          'flex items-center gap-3 p-4 rounded-2xl border text-left transition-all',
                          btn.style,
                          isActive && btn.activeStyle
                        )}
                      >
                        <div className="w-9 h-9 rounded-xl bg-background/60 dark:bg-white/10 flex items-center justify-center flex-shrink-0">
                          <btn.icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm leading-tight">{btn.label}</p>
                          <p className="text-[11px] opacity-60 mt-0.5 truncate">{btn.sublabel}</p>
                        </div>
                        {isActive && <CheckCircle className="w-4 h-4 ml-auto flex-shrink-0 opacity-80" />}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Quick links & Payments */}
              <div>
                <p className="text-xs text-white/40 font-bold uppercase tracking-widest mb-3">Billing & Payments</p>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <button
                    onClick={async () => {
                      if (!currentBooking) return window.location.href = '/admin/accounting/folios'
                      try {
                        const res = await fetch(`/api/bookings/${currentBooking.id}/folios`)
                        const folios = await res.json()
                        if (res.ok) toast.success(`Loaded ${folios.length} folios${folios[0]?.id ? ` (Primary: ${folios[0].id.slice(0, 8).toUpperCase()})` : ''}`)
                        else toast.error('Failed to load folios.')
                      } catch {
                        toast.error('Failed to load folios.')
                      }
                    }}
                    className="flex items-center gap-3 p-4 rounded-2xl border border-border dark:border-white/10 bg-muted/40 dark:bg-white/[0.03] hover:bg-muted dark:hover:bg-white/[0.07] text-foreground dark:text-zinc-200 transition-all text-left"
                  >
                    <Receipt className="w-5 h-5" />
                    <div>
                      <p className="font-semibold text-sm">View Folios</p>
                      <p className="text-[11px] text-muted-foreground">Guest bills & windows</p>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      setInvoiceIdInput('')
                      setReceiptModalOpen(true)
                    }}
                    className="flex items-center gap-3 p-4 rounded-2xl border border-border dark:border-white/10 bg-muted/40 dark:bg-white/[0.03] hover:bg-muted dark:hover:bg-white/[0.07] text-foreground dark:text-zinc-200 transition-all text-left"
                  >
                    <Receipt className="w-5 h-5" />
                    <div>
                      <p className="font-semibold text-sm">Download Receipt</p>
                      <p className="text-[11px] text-muted-foreground">Generate PDF invoice</p>
                    </div>
                  </button>
                </div>
                {currentBooking && (
                  <div className="mb-3">
                    <AgodaVccViewer bookingId={currentBooking.id} />
                  </div>
                )}
                {currentBooking && (
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      onClick={async () => {
                        const res = await fetch('/api/payments/pre-auth', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ bookingId: currentBooking.id, paymentMethodId: 'pm_card_mock', amount: 100 })
                        })
                        if (res.ok) toast.success('Pre-Auth of $100 placed successfully.')
                        else toast.error('Pre-Auth request failed.')
                      }}
                      className="flex items-center gap-2 p-3 rounded-xl border border-blue-500/20 bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 transition-all text-left justify-center"
                    >
                      <p className="font-semibold text-xs text-center">Pre-Auth Card<br/>($100)</p>
                    </button>
                    <button
                      onClick={async () => {
                        const res = await fetch('/api/payments/terminal', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ bookingId: currentBooking.id, amount: 50, currency: 'USD', readerId: 'tmr_mock' })
                        })
                        if (res.ok) toast.success('Sent $50 charge to physical terminal.')
                        else toast.error('Terminal charge failed.')
                      }}
                      className="flex items-center gap-2 p-3 rounded-xl border border-purple-500/20 bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 transition-all text-left justify-center"
                    >
                      <p className="font-semibold text-xs text-center">Terminal<br/>($50)</p>
                    </button>
                    <button
                      onClick={async () => {
                        const res = await fetch('/api/integrations/door-locks', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ 
                            bookingId: currentBooking.id, 
                            roomId: room.id, 
                            provider: 'ASSA_ABLOY', 
                            action: 'ENCODE', 
                            validFrom: new Date().toISOString(),
                            validUntil: currentBooking.checkOut,
                            keyCount: 1
                          })
                        })
                        const payload = await res.json().catch(() => ({}))
                        if (res.ok) toast.success(`Keycard encoded (UID: ${payload.uid})`)
                        else toast.error('Encoding failed: ' + (payload.error || 'Unknown error'))
                      }}
                      className="flex items-center gap-2 p-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition-all text-left justify-center"
                    >
                      <p className="font-semibold text-xs text-center">Encode<br/>Keycard</p>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TAB: GUEST INFO ── */}
          {activeTab === 'guest' && (
            <div className="p-6 space-y-5">

              {/* Current guest */}
              {(currentBooking || fallbackGuestName) ? (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-emerald-400 uppercase tracking-widest">
                      {currentBooking?.status === 'CHECKED_IN' ? 'Current In-House Guest' : 'Assigned Guest'}
                    </p>
                    {(currentGuest?.vipStatus === 'VIP' || currentGuest?.vip || isVip) && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500 text-black flex items-center gap-1 shadow-sm">
                        <Star className="w-3 h-3 fill-black" /> VIP
                      </span>
                    )}
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                      <User className="w-7 h-7 text-emerald-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-foreground dark:text-white font-bold text-lg truncate">
                        {currentGuest?.name || fallbackGuestName || 'In-House Resident'}
                      </p>
                      <p className="text-muted-foreground dark:text-zinc-300 text-sm truncate">
                        {currentGuest?.email || 'No email on file'}
                      </p>
                      {currentGuest?.phone && (
                        <p className="text-muted-foreground dark:text-zinc-400 text-xs mt-0.5 font-mono">
                          {currentGuest.phone}
                        </p>
                      )}
                      {currentBooking?.checkOut && (
                        <p className="text-emerald-600 dark:text-emerald-400 text-xs mt-2 font-semibold">
                          {currentBooking.status === 'CHECKED_IN' ? 'Checked in' : 'Reserved'} · Departure {format(new Date(currentBooking.checkOut), 'MMM dd, yyyy')}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Stay details grid */}
                  {currentBooking && (
                    <div className="pt-3 border-t border-emerald-500/20 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      {currentBooking.confirmationCode && (
                        <div className="bg-background/80 dark:bg-black/30 rounded-xl p-2.5 border border-emerald-500/15">
                          <span className="text-muted-foreground dark:text-zinc-400 text-[11px] block font-bold uppercase tracking-wider">Confirmation</span>
                          <span className="text-foreground dark:text-white font-mono font-bold">{currentBooking.confirmationCode}</span>
                        </div>
                      )}
                      {currentBooking.checkIn && (
                        <div className="bg-background/80 dark:bg-black/30 rounded-xl p-2.5 border border-emerald-500/15">
                          <span className="text-muted-foreground dark:text-zinc-400 text-[11px] block font-bold uppercase tracking-wider">Arrival</span>
                          <span className="text-foreground dark:text-white font-semibold">{format(new Date(currentBooking.checkIn), 'MMM dd, yyyy')}</span>
                        </div>
                      )}
                      {currentBooking.totalAmount !== undefined && (
                        <div className="bg-background/80 dark:bg-black/30 rounded-xl p-2.5 border border-emerald-500/15">
                          <span className="text-muted-foreground dark:text-zinc-400 text-[11px] block font-bold uppercase tracking-wider">Total Folio</span>
                          <span className="text-emerald-600 dark:text-emerald-300 font-bold font-mono">
                            ${Number(currentBooking.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Email dispatch */}
                  {currentBooking?.id && (
                    <div className="pt-3 border-t border-emerald-500/20">
                      <p className="text-xs text-emerald-600 dark:text-emerald-400/80 font-semibold uppercase tracking-widest mb-2">Send Operational Notice</p>
                      <div className="flex flex-wrap gap-2">
                        {(['PRE_ARRIVAL', 'BOOKING_CONFIRMATION', 'PAYMENT_RECEIPT', 'POST_DEPARTURE'] as const).map(template => (
                          <button
                            key={template}
                            onClick={async () => {
                              try {
                                const res = await fetch('/api/communications/email', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ bookingId: currentBooking.id, template })
                                })
                                const data = await res.json()
                                if (res.ok) toast.success(`Email sent: ${template.replace(/_/g, ' ')}`)
                                else toast.error('Failed: ' + (data.error || 'Server error'))
                              } catch {
                                toast.error('Failed to send email')
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold hover:bg-emerald-500/20 transition-all"
                          >
                            {template.replace(/_/g, ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl bg-muted/40 dark:bg-white/[0.03] border border-border dark:border-white/10 p-5 text-center">
                  <User className="w-8 h-8 text-muted-foreground dark:text-zinc-500 mx-auto mb-2" />
                  <p className="text-muted-foreground dark:text-zinc-400 text-sm font-medium">No guest currently assigned to this room</p>
                </div>
              )}

              {/* VIP toggle */}
              <button
                onClick={() => onToggleVip(!isVip)}
                className={cn(
                  'w-full flex items-center gap-4 p-5 rounded-2xl border transition-all text-left',
                  isVip
                    ? 'bg-amber-500/10 border-amber-500/30 shadow-lg shadow-amber-950/20'
                    : 'bg-muted/40 dark:bg-white/[0.03] border-border dark:border-white/10 hover:border-border/80'
                )}
              >
                <div className={cn(
                  'w-12 h-12 rounded-2xl flex items-center justify-center transition-all flex-shrink-0',
                  isVip ? 'bg-amber-500 text-black' : 'bg-muted dark:bg-white/10 text-muted-foreground dark:text-zinc-400'
                )}>
                  <Star className={cn('w-6 h-6', isVip && 'fill-black')} />
                </div>
                <div className="flex-1">
                  <p className={cn('font-bold text-sm', isVip ? 'text-amber-600 dark:text-amber-400' : 'text-foreground dark:text-zinc-200')}>
                    VIP Treatment
                  </p>
                  <p className="text-xs text-muted-foreground dark:text-zinc-400 mt-0.5">
                    {isVip ? 'Active — extra care and perks enabled' : 'Tap to mark this guest as VIP'}
                  </p>
                </div>
                <div className={cn(
                  'w-12 h-6 rounded-full transition-all relative flex-shrink-0',
                  isVip ? 'bg-amber-500' : 'bg-muted-foreground/30 dark:bg-white/10'
                )}>
                  <div className={cn(
                    'absolute top-1 w-4 h-4 rounded-full bg-white transition-all shadow',
                    isVip ? 'right-1' : 'left-1'
                  )} />
                </div>
              </button>

              {/* Upcoming arrivals */}
              {upcomingBookings.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground dark:text-zinc-400 font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
                    <CalendarDays className="w-3.5 h-3.5" /> Upcoming Arrivals
                  </p>
                  <div className="space-y-2">
                    {upcomingBookings.slice(0, 3).map(booking => (
                      <div key={booking.id} className="flex items-center gap-3 p-4 rounded-2xl bg-muted/40 dark:bg-white/[0.03] border border-border dark:border-white/10 hover:bg-muted dark:hover:bg-white/[0.05] transition-all group">
                        <div className="w-10 h-10 rounded-xl bg-muted dark:bg-white/5 flex items-center justify-center text-muted-foreground dark:text-zinc-400 group-hover:text-primary transition-colors">
                          <Clock className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground dark:text-white truncate">{getBookingGuest(booking)?.name || 'Guest'}</p>
                          <p className="text-xs text-muted-foreground dark:text-zinc-400">
                            Arrives {format(new Date(booking.checkIn), 'MMM dd')} · Leaves {format(new Date(booking.checkOut), 'MMM dd')}
                          </p>
                        </div>
                        <button
                          onClick={() => onCheckIn(room.number)}
                          className="text-xs font-semibold text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
                        >
                          Check In <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Digital Guest Actions — only when guest is checked in */}
              {currentBooking && (
                <div>
                  <p className="text-xs text-white/40 font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5" /> Digital Guest Tools
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={async () => {
                        const res = await fetch(`/api/guest/qr-compendium?roomId=${room.id}`)
                        const data = await res.json()
                        if (res.ok) {
                          window.open(data.data.link, '_blank')
                        } else {
                          toast.error('Failed to generate QR link: ' + (data.error || 'Unknown error'))
                        }
                      }}
                      className="flex items-center gap-3 p-4 rounded-2xl border border-border dark:border-white/10 bg-muted/40 dark:bg-white/[0.03] hover:bg-muted dark:hover:bg-white/[0.07] text-foreground dark:text-zinc-200 transition-all text-left"
                    >
                      <QrCode className="w-5 h-5 flex-shrink-0" />
                      <div>
                        <p className="font-semibold text-sm">QR Compendium</p>
                        <p className="text-[11px] text-muted-foreground">Open guest portal link</p>
                      </div>
                    </button>
                    <button
                      onClick={() => {
                        setDeviceIdInput('')
                        setMobileKeyModalOpen(true)
                      }}
                      className="flex items-center gap-3 p-4 rounded-2xl border border-border dark:border-white/10 bg-muted/40 dark:bg-white/[0.03] hover:bg-muted dark:hover:bg-white/[0.07] text-foreground dark:text-zinc-200 transition-all text-left"
                    >
                      <KeyRound className="w-5 h-5 flex-shrink-0" />
                      <div>
                        <p className="font-semibold text-sm">Issue Digital Key</p>
                        <p className="text-[11px] text-muted-foreground">Send mobile key to phone</p>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Notes */}
              <div>
                <label className="text-xs text-muted-foreground dark:text-zinc-400 font-bold uppercase tracking-widest mb-2 flex items-center gap-2 ml-1">
                  <ClipboardList className="w-3.5 h-3.5" /> Notes & Special Requests
                </label>
                <textarea
                  value={notes}
                  onChange={(e: any) => onNotesChange(e.target.value)}
                  onBlur={onUpdateMetadata}
                  placeholder="e.g. Guest is allergic to nuts, prefers extra pillows, celebrating anniversary..."
                  rows={4}
                  className="w-full bg-background dark:bg-white/[0.03] border border-input dark:border-white/10 text-sm text-foreground dark:text-white p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl placeholder:text-muted-foreground dark:placeholder:text-zinc-500 resize-none transition-all leading-relaxed"
                />
                <p className="text-xs text-muted-foreground dark:text-zinc-500 mt-1 ml-1">Saved automatically when you click away</p>
              </div>
            </div>
          )}

          {/* ── TAB: WALK-IN BOOKING ── */}
          {activeTab === 'booking' && (
            <div className="p-6 space-y-5">

              {room.status !== 'AVAILABLE' ? (
                <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-5 flex gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-amber-700 dark:text-amber-400 font-bold text-sm">Room is Not Available</p>
                    <p className="text-muted-foreground dark:text-zinc-300 text-xs mt-1">You can only add a walk-in booking when the room status is <strong>Available</strong>. Change the room status first in the <strong>Room Actions</strong> tab.</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl bg-primary/10 border border-primary/20 p-4 flex gap-3">
                    <Zap className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-foreground/80 dark:text-zinc-200">
                      Use this for <strong className="text-foreground dark:text-white">walk-in guests</strong> who arrive without a prior reservation. Fill in their details and confirm the booking in one step.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {/* OCR Scan Component */}
                    {showWebcam ? (
                      <WebcamCapture 
                        onCapture={handleCapturedImage} 
                        onCancel={() => setShowWebcam(false)} 
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowWebcam(true)}
                        disabled={isScanning}
                        className="w-full flex justify-center items-center gap-2 p-3 bg-muted/40 dark:bg-white/5 border border-border dark:border-white/10 hover:bg-muted dark:hover:bg-white/10 rounded-xl text-sm text-foreground dark:text-white transition-all mb-4 disabled:opacity-50"
                      >
                        {isScanning ? (
                          <><Loader2 className="w-4 h-4 animate-spin" /> Processing Image...</>
                        ) : (
                          <><Camera className="w-4 h-4" /> Open Desktop WebCam (OCR)</>
                        )}
                      </button>
                    )}

                    {/* Guest Name */}
                    <div>
                      <label className="text-xs text-muted-foreground dark:text-zinc-400 font-semibold uppercase tracking-wider ml-1 mb-1.5 block">Guest Name *</label>
                      <div className="relative">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                          type="text"
                          placeholder="Full name of the guest"
                          value={guestName}
                          onChange={(e: any) => setGuestName(e.target.value)}
                          className="w-full bg-background dark:bg-white/5 border border-input dark:border-white/10 h-12 pl-11 pr-4 rounded-xl text-sm text-foreground dark:text-white placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none transition-all"
                        />
                      </div>
                    </div>

                    {/* Phone */}
                    <div>
                      <label className="text-xs text-muted-foreground dark:text-zinc-400 font-semibold uppercase tracking-wider ml-1 mb-1.5 block">Phone Number</label>
                      <div className="relative">
                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                          type="text"
                          placeholder="Phone or WhatsApp"
                          value={contact}
                          onChange={(e: any) => setContact(e.target.value)}
                          className="w-full bg-background dark:bg-white/5 border border-input dark:border-white/10 h-12 pl-11 pr-4 rounded-xl text-sm text-foreground dark:text-white placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none transition-all"
                        />
                      </div>
                    </div>

                    {/* Email */}
                    <div>
                      <label className="text-xs text-muted-foreground dark:text-zinc-400 font-semibold uppercase tracking-wider ml-1 mb-1.5 block">Email <span className="normal-case opacity-70">(optional)</span></label>
                      <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                          type="email"
                          placeholder="guest@email.com"
                          value={guestEmail}
                          onChange={(e: any) => setGuestEmail(e.target.value)}
                          className="w-full bg-background dark:bg-white/5 border border-input dark:border-white/10 h-12 pl-11 pr-4 rounded-xl text-sm text-foreground dark:text-white placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none transition-all"
                        />
                      </div>
                    </div>

                    {/* Nights */}
                    <div>
                      <label className="text-xs text-muted-foreground dark:text-zinc-400 font-semibold uppercase tracking-wider ml-1 mb-1.5 block">How Many Nights?</label>
                      <div className="relative">
                        <CalendarDays className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <select
                          value={nights}
                          onChange={(e: any) => setNights(e.target.value)}
                          className="w-full bg-background dark:bg-white/5 border border-input dark:border-white/10 h-12 pl-11 pr-4 rounded-xl text-sm text-foreground dark:text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none appearance-none transition-all"
                        >
                          {[1, 2, 3, 4, 5, 7, 10, 14, 21, 28].map(n => (
                            <option key={n} value={n} className="bg-popover text-popover-foreground dark:bg-slate-900 dark:text-white">
                              {n} {n === 1 ? 'Night' : 'Nights'}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <button
                    disabled={!guestName || isCreating}
                    onClick={handleQuickReserve}
                    className="w-full h-14 bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold rounded-xl transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2 text-sm"
                  >
                    {isCreating
                      ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating Booking...</>
                      : <><CheckCheck className="w-5 h-5" /> Confirm Walk-in Booking</>
                    }
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Invoice Receipt Lookup Dialog */}
      <Dialog open={receiptModalOpen} onOpenChange={setReceiptModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Download PDF Receipt</DialogTitle>
            <DialogDescription>Enter the Invoice ID to generate and open the guest PDF receipt.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!invoiceIdInput.trim()) return
              window.open(`/api/invoices/${encodeURIComponent(invoiceIdInput.trim())}/receipt`, '_blank')
              setReceiptModalOpen(false)
            }}
            className="space-y-4 mt-2"
          >
            <input
              required
              value={invoiceIdInput}
              onChange={(e) => setInvoiceIdInput(e.target.value)}
              placeholder="Invoice ID"
              className="w-full h-10 px-3 rounded-lg bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setReceiptModalOpen(false)}>Cancel</Button>
              <Button type="submit">Open Receipt</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Issue Mobile Digital Key Dialog */}
      <Dialog open={mobileKeyModalOpen} onOpenChange={setMobileKeyModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue Mobile Digital Key</DialogTitle>
            <DialogDescription>Provision an encrypted mobile key to the guest&apos;s device.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (!currentBooking || !deviceIdInput.trim()) return
              setIssuingKey(true)
              try {
                const res = await fetch('/api/guest/digital-key', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ bookingId: currentBooking.id, deviceId: deviceIdInput.trim() }),
                })
                const data = await res.json()
                if (res.ok) {
                  toast.success(`Mobile key issued (Token: ${data.keyData?.token || 'Ready'})`)
                  setMobileKeyModalOpen(false)
                } else {
                  toast.error(data.error || 'Failed to issue mobile key')
                }
              } catch {
                toast.error('Network error issuing digital key')
              } finally {
                setIssuingKey(false)
              }
            }}
            className="space-y-4 mt-2"
          >
            <input
              required
              value={deviceIdInput}
              onChange={(e) => setDeviceIdInput(e.target.value)}
              placeholder="Guest Device ID"
              className="w-full h-10 px-3 rounded-lg bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setMobileKeyModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={issuingKey}>
                {issuingKey ? 'Issuing...' : 'Issue Mobile Key'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
