'use client'

import DashboardSidebar from '@/components/dashboard/dashboard-sidebar'
import { SessionProvider } from 'next-auth/react'
import { SidebarProvider, useSidebar } from '@/lib/sidebar-context'
import { PropertyProvider } from '@/contexts/property-context'
import { cn } from '@/lib/utils'

export const dynamic = 'force-dynamic'

function ReceptionLayoutContent({ children }: { children: React.ReactNode }) {
  const { isCollapsed } = useSidebar()

  return (
    <div className="min-h-screen bg-background dark:bg-[#090A0C] text-foreground dark:text-zinc-100 flex flex-col font-sans selection:bg-zinc-200 dark:selection:bg-zinc-800 selection:text-foreground dark:selection:text-white">
      <DashboardSidebar />
      <main className={cn(
        "transition-all duration-300 pt-14 lg:pt-0 min-h-screen",
        isCollapsed ? "lg:pl-20" : "lg:pl-64"
      )}>
        {children}
      </main>
    </div>
  )
}

export default function ReceptionLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <SessionProvider>
      <SidebarProvider>
        <PropertyProvider>
          <ReceptionLayoutContent>
            {children}
          </ReceptionLayoutContent>
        </PropertyProvider>
      </SidebarProvider>
    </SessionProvider>
  )
}
