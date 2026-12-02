"use client"

import { useState, useEffect, useRef } from 'react'
import {
  X,
  User,
  Phone,
  Mail,
  Search,
  CheckCheck,
  Loader2,
  CalendarDays,
  CreditCard
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'react-hot-toast'
import { useMutation, useQueryClient } from '@tanstack/react-query'

interface Room {
  id: string
  number: string
  status: string
}

interface ExpressCheckInModalProps {
  rooms: Room[]
  onClose: () => void
  onCreateWalkIn: (data: any) => Promise<void>
}

export function ExpressCheckInModal({ rooms, onClose, onCreateWalkIn }: ExpressCheckInModalProps) {
  const [roomQuery, setRoomQuery] = useState('')
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null)
  
  const [guestName, setGuestName] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [nights, setNights] = useState('1')
  
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // Focus the first input on mount
    setTimeout(() => {
      inputRef.current?.focus()
    }, 50)
  }, [])

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        handleSubmit()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedRoom, guestName, guestPhone, guestEmail, nights])

  const availableRooms = rooms.filter(r => r.status === 'AVAILABLE' && r.number.toLowerCase().includes(roomQuery.toLowerCase()))

  const handleSubmit = async () => {
    setFormError(null)
    if (!selectedRoom) {
      const msg = "Please select an available room."
      setFormError(msg)
      toast.error(msg)
      return
    }
    if (!guestName.trim()) {
      const msg = "Guest name is required."
      setFormError(msg)
      toast.error(msg)
      return
    }
    
    setIsSubmitting(true)
    try {
      await onCreateWalkIn({
        roomId: selectedRoom.id,
        roomNumber: selectedRoom.number,
        guestName: guestName.trim(),
        guestPhone,
        guestEmail: guestEmail || `${guestName.trim().toLowerCase().replace(/\s+/g, '.')}@walkin.smarthotel.com`,
        nights: parseInt(nights)
      })
      onClose()
    } catch (err: any) {
      setFormError(err?.message || 'Unable to complete express check-in.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Express Check-in"
    >
      <div
        className="relative w-full max-w-2xl bg-card dark:bg-[#0d0d0d] border border-border dark:border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-card-foreground"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent */}
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent" />
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border dark:border-white/5 bg-muted/40 dark:bg-white/[0.02]">
          <div>
            <h2 className="text-xl font-bold text-foreground dark:text-white flex items-center gap-2">
              Express Check-in <span className="px-2 py-0.5 rounded bg-muted dark:bg-white/10 text-xs font-mono text-muted-foreground dark:text-white/50 border border-border dark:border-white/5">Alt+C</span>
            </h2>
            <p className="text-sm text-muted-foreground dark:text-white/40 mt-1">Walk-in reservation workflow</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close express check-in modal"
            className="p-2 rounded-lg hover:bg-muted dark:hover:bg-white/10 text-muted-foreground hover:text-foreground dark:text-white/50 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          
          {/* Room Selection */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-muted-foreground dark:text-white/40 uppercase tracking-widest">1. Select Room</label>
            {!selectedRoom ? (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground dark:text-white/30" />
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Type room number to search..."
                  value={roomQuery}
                  onChange={(e) => setRoomQuery(e.target.value)}
                  className="w-full bg-background dark:bg-white/5 border border-input dark:border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-foreground dark:text-white placeholder-muted-foreground dark:placeholder-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-primary/50"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && availableRooms.length > 0) {
                      setSelectedRoom(availableRooms[0])
                    }
                  }}
                />
                
                {roomQuery && (
                  <div className="absolute z-10 w-full mt-2 bg-popover dark:bg-[#1a1a1a] border border-border dark:border-white/10 rounded-xl max-h-48 overflow-y-auto shadow-xl">
                    {availableRooms.length === 0 ? (
                      <div className="p-4 text-sm text-muted-foreground dark:text-white/40 text-center">No available rooms match</div>
                    ) : (
                      availableRooms.map((room, idx) => (
                        <button
                          key={room.id}
                          onClick={() => setSelectedRoom(room)}
                          className={cn(
                            "w-full text-left px-4 py-3 text-sm hover:bg-muted dark:hover:bg-white/5 flex items-center justify-between border-b border-border dark:border-white/5 last:border-0",
                            idx === 0 && "bg-muted/50 dark:bg-white/5"
                          )}
                        >
                          <span className="font-bold text-foreground dark:text-white">Room {room.number}</span>
                          <span className="text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded">Available</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl">
                <div>
                  <p className="text-emerald-600 dark:text-emerald-400 text-xs font-bold uppercase tracking-widest mb-1">Selected Room</p>
                  <p className="text-foreground dark:text-white font-bold text-lg">{selectedRoom.number}</p>
                </div>
                <button 
                  onClick={() => { setSelectedRoom(null); setRoomQuery(''); setTimeout(() => inputRef.current?.focus(), 50) }}
                  className="text-xs text-muted-foreground hover:text-foreground dark:text-white/50 dark:hover:text-white underline"
                >
                  Change
                </button>
              </div>
            )}
          </div>

          {/* Guest Details */}
          <div className={cn("space-y-4 transition-opacity duration-300", !selectedRoom ? "opacity-30 pointer-events-none" : "opacity-100")}>
            <label className="text-xs font-bold text-muted-foreground dark:text-white/40 uppercase tracking-widest">2. Guest Details</label>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="relative col-span-2">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground dark:text-white/30" />
                <input
                  type="text"
                  placeholder="Full Name *"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full bg-background dark:bg-white/5 border border-input dark:border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-foreground dark:text-white placeholder-muted-foreground dark:placeholder-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-primary/50"
                  autoFocus={!!selectedRoom}
                />
              </div>

              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground dark:text-white/30" />
                <input
                  type="text"
                  placeholder="Phone"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  className="w-full bg-background dark:bg-white/5 border border-input dark:border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-foreground dark:text-white placeholder-muted-foreground dark:placeholder-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-primary/50"
                />
              </div>

              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground dark:text-white/30" />
                <input
                  type="email"
                  placeholder="Email (Optional)"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="w-full bg-background dark:bg-white/5 border border-input dark:border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-foreground dark:text-white placeholder-muted-foreground dark:placeholder-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-primary/50"
                />
              </div>
              
              <div className="relative col-span-2">
                <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground dark:text-white/30" />
                <select
                  value={nights}
                  onChange={(e) => setNights(e.target.value)}
                  className="w-full bg-background dark:bg-white/5 border border-input dark:border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-foreground dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-primary/50 appearance-none"
                >
                  {[1, 2, 3, 4, 5, 7, 10, 14, 21].map(n => (
                    <option key={n} value={n} className="bg-popover dark:bg-[#1a1a1a] text-popover-foreground dark:text-white">{n} {n === 1 ? 'Night' : 'Nights'}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          
          {formError && (
            <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-border dark:border-white/5 bg-muted/40 dark:bg-white/[0.02] flex items-center justify-between">
          <p className="text-xs text-muted-foreground dark:text-white/30 font-mono">
            Press <kbd className="px-1.5 py-0.5 rounded bg-muted dark:bg-white/10 text-foreground dark:text-white/70 mx-1 border border-border dark:border-white/10">Ctrl</kbd> + <kbd className="px-1.5 py-0.5 rounded bg-muted dark:bg-white/10 text-foreground dark:text-white/70 mx-1 border border-border dark:border-white/10">Enter</kbd> to submit
          </p>
          <button
            disabled={!selectedRoom || !guestName || isSubmitting}
            onClick={handleSubmit}
            className="flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground font-bold rounded-xl transition-all shadow-lg shadow-primary/20 text-sm"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCheck className="w-4 h-4" />}
            Confirm Walk-in
          </button>
        </div>
      </div>
    </div>
  )
}
