"use client"

import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Users, Search, Crown, Star } from 'lucide-react'
import { PremiumSpinner } from '@/components/ui/premium-spinner'
import { Input } from '@/components/ui/input'
import { useState } from 'react'
import { Button } from '@/components/ui/button'

export default function CRMDashboard() {
  const router = useRouter()
  const [search, setSearch] = useState('')

  const { data: guests, isLoading } = useQuery({
    queryKey: ['crm-guests'],
    queryFn: async () => {
      const seed = await fetch('/api/crm/seed', { method: 'POST' })
      if (seed.ok) {
        const res = await fetch('/api/crm/guests')
        return res.json()
      }
      return []
    }
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <PremiumSpinner size="lg" text="Loading Guest Directory..." />
      </div>
    )
  }

  const filteredGuests = guests?.filter((g: any) => 
    g.name.toLowerCase().includes(search.toLowerCase()) || 
    g.email.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h1 className="text-3xl font-serif text-foreground dark:text-white tracking-tight flex items-center">
            <Users className="w-8 h-8 mr-3 text-primary" /> Guest Directory
          </h1>
          <p className="text-muted-foreground dark:text-zinc-400 mt-1">Unified profiles, loyalty status, and history.</p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto items-center">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground dark:text-zinc-500" />
            <Input 
              placeholder="Search by name or email..." 
              className="pl-9 bg-card dark:bg-[#121417] border-border dark:border-[#2B3037]"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <Button variant="outline" className="w-full sm:w-auto" onClick={() => router.push('/admin/crm/feedback')}>
            View Global Feedback
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredGuests?.map((guest: any) => (
          <Card 
            key={guest.id} 
            className="hover:border-primary/50 hover:shadow-md cursor-pointer transition-all bg-card dark:bg-[#121417] border-border dark:border-[#1E2227]"
            onClick={() => router.push(`/admin/crm/${guest.id}`)}
          >
            <CardHeader className="pb-3 border-b border-border dark:border-[#1E2227] bg-muted/40 dark:bg-[#141619]">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-lg text-foreground dark:text-white">{guest.name}</CardTitle>
                  <p className="text-xs text-muted-foreground dark:text-zinc-400 mt-1">{guest.email}</p>
                </div>
                {guest.vipStatus === 'VIP' && (
                  <Badge className="bg-amber-100 dark:bg-amber-500/10 text-amber-800 dark:text-amber-400 border-amber-200 dark:border-amber-500/20">
                    <Crown className="w-3 h-3 mr-1" /> VIP
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground dark:text-zinc-400">Lifetime Spend</span>
                <span className="font-semibold text-foreground dark:text-white">
                  ${(guest.guestHistory?.totalSpend || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground dark:text-zinc-400">Total Stays</span>
                <span className="font-medium text-foreground dark:text-zinc-200">
                  {guest.guestHistory?.totalStays || 0}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm pt-3 border-t border-border dark:border-[#1E2227]">
                <span className="text-muted-foreground dark:text-zinc-400">Loyalty Tier</span>
                <div className="flex items-center">
                  <Star className={`w-3 h-3 mr-1 ${guest.loyalty?.tier === 'PLATINUM' ? 'text-purple-500' : 'text-muted-foreground'}`} />
                  <span className="font-bold text-foreground dark:text-zinc-200">{guest.loyalty?.tier || 'NONE'}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
