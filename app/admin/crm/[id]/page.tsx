"use client"

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { 
  ArrowLeft, User, Phone, Mail, Crown, Star, Clock, Bed, 
  CreditCard, Activity, AlertTriangle, CheckCircle2 
} from 'lucide-react'
import { PremiumSpinner } from '@/components/ui/premium-spinner'
import toast from 'react-hot-toast'
import { useLuxuryConfirm } from '@/components/ui/luxury-confirm-dialog'

export default function GuestProfileDashboard() {
  const params = useParams()
  const router = useRouter()
  const queryClient = useQueryClient()
  const confirm = useLuxuryConfirm()
  const guestId = params?.id as string
  const [redeemOpen, setRedeemOpen] = useState(false)
  const [redeemForm, setRedeemForm] = useState({ folioId: '', points: '' })
  const [redeeming, setRedeeming] = useState(false)

  const { data: guest, isLoading } = useQuery({
    queryKey: ['crm-guest', guestId],
    queryFn: async () => {
      const res = await fetch(`/api/crm/guests/${guestId}`)
      if (!res.ok) throw new Error('Failed to fetch guest')
      return res.json()
    }
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <PremiumSpinner size="lg" text="Loading 360° Profile..." />
      </div>
    )
  }

  if (!guest) return <div>Guest not found</div>

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex justify-between items-center mb-2">
        <Button variant="ghost" className="-ml-4 text-muted-foreground hover:text-foreground dark:text-zinc-400 dark:hover:text-white" onClick={() => router.back()}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Directory
        </Button>
        <div className="flex gap-2">
          {guest.loyalty && guest.loyalty.points >= 100 && (
            <Button
              variant="outline"
              className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-500/30 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"
              onClick={() => {
                setRedeemForm({ folioId: '', points: '100' })
                setRedeemOpen(true)
              }}
            >
              <Star className="w-4 h-4 mr-2" /> Redeem Points
            </Button>
          )}
          <Button variant="destructive" className="bg-rose-600 hover:bg-rose-700" onClick={async () => {
            const approved = await confirm({
              title: 'GDPR Right to Be Forgotten',
              message: 'CRITICAL WARNING: This will permanently anonymize this user record under GDPR. All personal identifiable information will be erased. This action CANNOT be undone.',
              confirmText: 'Anonymize Record',
              isDestructive: true
            })
            if (approved) {
              const res = await fetch('/api/compliance/gdpr/forget-me', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: guest.id })
              })
              if (res.ok) {
                toast.success('User anonymized successfully.')
                router.replace('/admin/crm')
              } else {
                toast.error('Failed to anonymize user')
              }
            }
          }}>
            <AlertTriangle className="w-4 h-4 mr-2" /> GDPR Forget Me
          </Button>
        </div>
      </div>

      {/* Header Profile Card */}
      <div className="flex flex-col md:flex-row gap-6 items-start md:items-center bg-card dark:bg-[#121417] p-6 rounded-xl border border-border dark:border-[#1E2227] shadow-sm">
        <div className="w-24 h-24 rounded-full bg-muted dark:bg-[#181A1D] flex items-center justify-center flex-shrink-0">
          <User className="w-10 h-10 text-muted-foreground dark:text-zinc-400" />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-serif font-bold text-foreground dark:text-white">{guest.name}</h1>
            {guest.vipStatus === 'VIP' && (
              <Badge className="bg-amber-100 dark:bg-amber-500/10 text-amber-800 dark:text-amber-400 border-amber-200 dark:border-amber-500/20 uppercase tracking-widest text-[10px]">
                <Crown className="w-3 h-3 mr-1" /> VIP
              </Badge>
            )}
          </div>
          <div className="flex gap-6 mt-3 text-sm text-muted-foreground dark:text-zinc-400">
            <span className="flex items-center"><Mail className="w-4 h-4 mr-2 text-muted-foreground dark:text-zinc-500" /> {guest.email}</span>
            {guest.phone && <span className="flex items-center"><Phone className="w-4 h-4 mr-2 text-muted-foreground dark:text-zinc-500" /> {guest.phone}</span>}
          </div>
        </div>
        
        {guest.loyalty && (
          <div className="bg-muted/40 dark:bg-[#181A1D] p-4 rounded-lg border border-border dark:border-[#2B3037] text-center min-w-[200px]">
            <div className="text-xs font-semibold text-muted-foreground dark:text-zinc-400 uppercase tracking-wider mb-1">Loyalty Tier</div>
            <div className="text-xl font-bold text-indigo-700 dark:text-indigo-400 flex items-center justify-center">
              <Star className="w-5 h-5 mr-1 text-indigo-500 dark:text-indigo-400" fill="currentColor" /> {guest.loyalty.tier}
            </div>
            <div className="text-sm font-mono mt-1 text-muted-foreground dark:text-zinc-300">{guest.loyalty.points.toLocaleString()} Points</div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column - Preferences & Stats */}
        <div className="space-y-6">
          <Card className="bg-card dark:bg-[#121417] border-border dark:border-[#1E2227] shadow-sm">
            <CardHeader className="bg-muted/40 dark:bg-[#141619] border-b border-border dark:border-[#1E2227] pb-4">
              <CardTitle className="text-base flex items-center text-foreground dark:text-white">
                <Activity className="w-4 h-4 mr-2 text-primary" /> Lifetime Value
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground dark:text-zinc-400 text-sm">Total Spend</span>
                <span className="text-xl font-bold text-foreground dark:text-white font-mono">
                  ${(guest.guestHistory?.totalSpend || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground dark:text-zinc-400 text-sm">Total Stays</span>
                <span className="text-lg font-semibold text-foreground/90 dark:text-zinc-200">
                  {guest.guestHistory?.totalStays || 0}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground dark:text-zinc-400 text-sm">Total Nights</span>
                <span className="text-lg font-semibold text-foreground/90 dark:text-zinc-200">
                  {guest.guestHistory?.totalNights || 0}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card dark:bg-[#121417] border-border dark:border-[#1E2227] shadow-sm">
            <CardHeader className="bg-muted/40 dark:bg-[#141619] border-b border-border dark:border-[#1E2227] pb-4">
              <CardTitle className="text-base flex items-center text-foreground dark:text-white">
                <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-600 dark:text-emerald-400" /> Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              {guest.guestPreferences?.allergies?.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-muted-foreground dark:text-zinc-400 uppercase mb-2 flex items-center">
                    <AlertTriangle className="w-3 h-3 mr-1 text-red-500" /> Allergies
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {guest.guestPreferences.allergies.map((a: string) => (
                      <Badge key={a} variant="destructive" className="bg-red-100 dark:bg-red-500/10 text-red-800 dark:text-red-400 border-red-200 dark:border-red-500/20">
                        {a}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              
              {guest.guestPreferences?.dietaryRestrictions?.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-muted-foreground dark:text-zinc-400 uppercase mb-2">Dietary</h4>
                  <div className="flex flex-wrap gap-2">
                    {guest.guestPreferences.dietaryRestrictions.map((d: string) => (
                      <Badge key={d} variant="outline" className="bg-orange-50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-500/20">
                        {d}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {guest.guestPreferences?.roomPreferences?.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-muted-foreground dark:text-zinc-400 uppercase mb-2">Room Setup</h4>
                  <ul className="text-sm space-y-1 text-foreground/80 dark:text-zinc-300">
                    {guest.guestPreferences.roomPreferences.map((r: string) => (
                      <li key={r} className="flex items-center">
                        <Bed className="w-3 h-3 mr-2 text-muted-foreground" /> {r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Timelines */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="bg-card dark:bg-[#121417] border-border dark:border-[#1E2227] shadow-sm">
            <CardHeader className="bg-muted/40 dark:bg-[#141619] border-b border-border dark:border-[#1E2227] pb-4">
              <CardTitle className="text-base flex items-center text-foreground dark:text-white">
                <Clock className="w-4 h-4 mr-2 text-primary" /> Recent Stays
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              {guest.guestBookings?.length === 0 ? (
                <div className="text-muted-foreground text-sm text-center py-4">No recent bookings found.</div>
              ) : (
                <div className="space-y-4">
                  {guest.guestBookings?.map((booking: any) => (
                    <div key={booking.id} className="flex justify-between items-center p-4 border border-border dark:border-[#1E2227] rounded-lg hover:bg-muted/30 dark:hover:bg-[#16181B]">
                      <div>
                        <div className="font-semibold text-foreground dark:text-white">
                          {new Date(booking.checkIn).toLocaleDateString()} - {new Date(booking.checkOut).toLocaleDateString()}
                        </div>
                        <div className="text-sm text-muted-foreground dark:text-zinc-400 mt-1">
                          Conf: {booking.confirmationCode} • {booking.roomAssignments?.[0]?.room?.type?.name || 'Room'}
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge variant="outline" className={
                          booking.status === 'CHECKED_IN' ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20' : 
                          booking.status === 'COMPLETED' ? 'bg-muted text-muted-foreground' : ''
                        }>
                          {booking.status}
                        </Badge>
                        <div className="text-sm font-mono mt-2">${booking.totalAmount.toFixed(2)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {guest.loyalty && (
            <Card className="bg-card dark:bg-[#121417] border-border dark:border-[#1E2227] shadow-sm">
              <CardHeader className="bg-muted/40 dark:bg-[#141619] border-b border-border dark:border-[#1E2227] pb-4">
                <CardTitle className="text-base flex items-center text-foreground dark:text-white">
                  <CreditCard className="w-4 h-4 mr-2 text-primary" /> Recent Loyalty Activity
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="space-y-4">
                  {guest.loyalty.transactions?.map((tx: any) => (
                    <div key={tx.id} className="flex justify-between items-center text-sm border-b border-border dark:border-[#1E2227] pb-3 last:border-0 last:pb-0">
                      <div className="flex items-center">
                        <div className={`w-2 h-2 rounded-full mr-3 ${tx.type === 'earned' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                        <div>
                          <p className="font-medium text-foreground dark:text-zinc-200">{tx.description}</p>
                          <p className="text-xs text-muted-foreground dark:text-zinc-500">{new Date(tx.createdAt).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <span className={`font-mono font-bold ${tx.type === 'earned' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {tx.type === 'earned' ? '+' : '-'}{tx.points}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
        
      </div>

      <Dialog open={redeemOpen} onOpenChange={setRedeemOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Redeem Loyalty Points</DialogTitle>
            <DialogDescription>
              Apply point credit against an active folio (Available: {guest.loyalty?.points ?? 0} pts).
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (!redeemForm.folioId.trim() || !redeemForm.points) return
              setRedeeming(true)
              try {
                const res = await fetch('/api/loyalty/redeem', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    userId: guest.id,
                    folioId: redeemForm.folioId.trim(),
                    pointsToRedeem: parseInt(redeemForm.points, 10),
                  }),
                })
                if (res.ok) {
                  toast.success('Points redeemed successfully.')
                  setRedeemOpen(false)
                  queryClient.invalidateQueries({ queryKey: ['crm-guest', guestId] })
                } else {
                  const err = await res.json()
                  toast.error('Redemption failed: ' + (err.error || 'Unknown error'))
                }
              } catch {
                toast.error('Failed to redeem points')
              } finally {
                setRedeeming(false)
              }
            }}
            className="space-y-4 mt-2"
          >
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1">Active Folio ID *</label>
              <input
                required
                value={redeemForm.folioId}
                onChange={(e) => setRedeemForm((f) => ({ ...f, folioId: e.target.value }))}
                placeholder="Enter Folio UUID"
                className="w-full h-10 px-3 rounded-lg bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1">Points to Redeem *</label>
              <input
                type="number"
                min={1}
                max={guest.loyalty?.points ?? 0}
                required
                value={redeemForm.points}
                onChange={(e) => setRedeemForm((f) => ({ ...f, points: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setRedeemOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={redeeming}>
                {redeeming ? 'Redeeming...' : 'Apply Credit'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
