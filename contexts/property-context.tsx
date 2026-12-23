'use client'

import React, { createContext, useContext, useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'

export type Property = {
  id: string
  name: string
  code: string
  city?: string
  address?: string
  country?: string
}

type PropertyContextType = {
  activePropertyId: string | null
  setActivePropertyId: (id: string) => void
  properties: Property[]
  isLoading: boolean
  isLocked: boolean
}

const PropertyContext = createContext<PropertyContextType | undefined>(undefined)

export function PropertyProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession()
  const [activePropertyIdState, setActivePropertyIdState] = useState<string | null>(null)
  const [properties, setProperties] = useState<Property[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const userPropertyId = session?.user?.propertyId as string | undefined
  const roleName = (session?.user as any)?.roleName as string | undefined
  const isSuperAdmin = roleName === 'SUPER_ADMIN'
  const canListClusterProperties = roleName === 'SUPER_ADMIN' || roleName === 'MANAGER'

  useEffect(() => {
    if (status === 'loading') return

    if (userPropertyId && !isSuperAdmin) {
      setActivePropertyIdState(userPropertyId)
    }

    if (!session || !canListClusterProperties) {
      setIsLoading(false)
      return
    }

    async function fetchProperties() {
      try {
        const res = await fetch('/api/admin/corporate/properties')
        if (res.ok) {
          const data = await res.json()
          setProperties(data)
          
          // Determine the initial active property
          if (userPropertyId && !isSuperAdmin) {
            setActivePropertyIdState(userPropertyId)
          } else {
            const stored = localStorage.getItem('smarthotel_active_property')
            if (stored && data.some((p: Property) => p.id === stored)) {
              setActivePropertyIdState(stored)
            } else if (data.length > 0) {
              setActivePropertyIdState(data[0].id)
            }
          }
        }
      } catch (error) {
        console.error('Failed to fetch properties', error)
      } finally {
        setIsLoading(false)
      }
    }
    
    fetchProperties()
  }, [session, status, userPropertyId, isSuperAdmin, canListClusterProperties])

  const setActivePropertyId = (id: string) => {
    if (userPropertyId && !isSuperAdmin) return // Cannot change if locked

    setActivePropertyIdState(id)
    localStorage.setItem('smarthotel_active_property', id)
    window.dispatchEvent(new Event('propertyChange'))
  }

  return (
    <PropertyContext.Provider 
      value={{ 
        activePropertyId: activePropertyIdState, 
        setActivePropertyId, 
        properties, 
        isLoading,
        isLocked: !!(userPropertyId && !isSuperAdmin)
      }}
    >
      {children}
    </PropertyContext.Provider>
  )
}

export function useProperty() {
  const context = useContext(PropertyContext)
  if (context === undefined) {
    throw new Error('useProperty must be used within a PropertyProvider')
  }
  return context
}
