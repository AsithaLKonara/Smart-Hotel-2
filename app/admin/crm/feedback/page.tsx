"use client"

import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MessageSquare, Star, Trash2, ArrowLeft } from 'lucide-react'
import { PremiumSpinner } from '@/components/ui/premium-spinner'
import { useRouter } from 'next/navigation'
import { useLuxuryConfirm } from '@/components/ui/luxury-confirm-dialog'

export default function FeedbackDashboard() {
  const router = useRouter()
  const confirm = useLuxuryConfirm()

  const { data: feedbacks, isLoading, refetch } = useQuery({
    queryKey: ['guest-feedback'],
    queryFn: async () => {
      const res = await fetch('/api/feedback')
      return res.json()
    }
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <PremiumSpinner size="lg" text="Loading Feedback..." />
      </div>
    )
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <Button variant="ghost" className="-ml-4 text-muted-foreground hover:text-foreground dark:text-zinc-400 dark:hover:text-white mb-2" onClick={() => router.push('/admin/crm')}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Directory
          </Button>
          <h1 className="text-3xl font-serif text-foreground dark:text-white tracking-tight flex items-center">
            <MessageSquare className="w-8 h-8 mr-3 text-primary" /> Guest Feedback
          </h1>
          <p className="text-muted-foreground dark:text-zinc-400 mt-1">Review and manage guest reviews and ratings.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {feedbacks?.map((fb: any) => (
          <Card key={fb.id} className="bg-card dark:bg-[#121417] border-border dark:border-[#1E2227] shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="pb-3 border-b border-border dark:border-[#1E2227] bg-muted/40 dark:bg-[#141619] flex flex-row items-start justify-between">
              <div>
                <CardTitle className="text-base font-bold text-foreground dark:text-white line-clamp-1">{fb.title || 'Untitled Review'}</CardTitle>
                <p className="text-xs text-muted-foreground dark:text-zinc-400 mt-1">{fb.user?.name || 'Anonymous Guest'}</p>
                <div className="flex items-center gap-1 mt-2">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className={`w-4 h-4 ${i < fb.overallRating ? 'text-amber-400 fill-amber-400' : 'text-muted dark:text-zinc-700'}`} />
                  ))}
                </div>
              </div>
              <Badge variant="outline" className="text-xs bg-background dark:bg-[#181A1D] text-muted-foreground dark:text-zinc-300">
                {fb.targetType}
              </Badge>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              <p className="text-sm text-foreground/80 dark:text-zinc-300 italic line-clamp-3">"{fb.comment}"</p>
              
              <div className="pt-4 border-t border-border dark:border-[#1E2227] flex justify-between items-center">
                <span className="text-xs text-muted-foreground dark:text-zinc-500">{new Date(fb.createdAt).toLocaleDateString()}</span>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-rose-500 hover:text-rose-600 hover:bg-rose-50 px-2 h-8"
                  onClick={async () => {
                    const approved = await confirm({
                      title: 'Delete Feedback',
                      message: 'Are you sure you want to permanently delete this guest review/feedback?',
                      confirmText: 'Delete Feedback',
                      isDestructive: true
                    })
                    if (approved) {
                      await fetch(`/api/feedback/${fb.id}`, { method: 'DELETE' })
                      refetch()
                    }
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {feedbacks?.length === 0 && (
          <div className="col-span-full p-12 text-center text-slate-400 border-2 border-dashed rounded-xl">
            No feedback found.
          </div>
        )}
      </div>
    </div>
  )
}
