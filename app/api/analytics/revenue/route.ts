import { NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { startOfMonth, endOfDay } from 'date-fns'
import { getEffectivePropertyId, requirePermission } from '@/lib/server-rbac'

export async function GET(req: Request) {
  try {
    const authError = await requirePermission('analytics:read')
    if (authError) return authError

    const effectivePropertyId = await getEffectivePropertyId(req as any)
    const property = await prisma.property.findFirst({
      where: effectivePropertyId ? { id: effectivePropertyId } : {},
    })
    if (!property) {
      return NextResponse.json({ period: 'MTD', totalRevenue: 0, breakdown: [] })
    }

    const businessDate = property.businessDate || new Date()
    const monthStart = startOfMonth(businessDate)
    const currentEnd = endOfDay(businessDate)

    const folioItems = await prisma.folioLineItem.findMany({
      where: {
        createdAt: { gte: monthStart, lte: currentEnd },
        category: { notIn: ['PAYMENT', 'ADJUSTMENT'] },
        ...(effectivePropertyId ? { folio: { propertyId: effectivePropertyId } } : {}),
      },
      select: {
        amount: true,
        category: true,
      },
    })

    const distribution = {
      ROOM_CHARGE: 0,
      FOOD_AND_BEVERAGE: 0,
      SPA: 0,
      MINIBAR: 0,
      OTHER: 0,
    }

    folioItems.forEach((item: { amount: unknown; category: string }) => {
      const amt = Number(item.amount || 0)
      if (amt <= 0) return
      const cat = (item.category || '').toUpperCase()
      if (cat === 'ROOM' || cat === 'ROOM_CHARGE' || cat === 'ROOM_REVENUE') {
        distribution.ROOM_CHARGE += amt
      } else if (cat === 'FOOD_AND_BEVERAGE' || cat === 'F_AND_B' || cat === 'FNB' || cat === 'POS' || cat === 'POS_CHARGE') {
        distribution.FOOD_AND_BEVERAGE += amt
      } else if (cat === 'SPA') {
        distribution.SPA += amt
      } else if (cat === 'MINIBAR') {
        distribution.MINIBAR += amt
      } else {
        distribution.OTHER += amt
      }
    })

    const totalRevenue = Object.values(distribution).reduce((a, b) => a + b, 0)

    const breakdown = Object.entries(distribution)
      .map(([key, value]) => ({
        department: key.replace(/_/g, ' '),
        amount: value,
        percentage: totalRevenue > 0 ? (value / totalRevenue) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount)

    return NextResponse.json({
      period: 'MTD',
      totalRevenue,
      breakdown,
    })
  } catch (error: any) {
    console.error('Revenue Analytics Error:', error)
    return NextResponse.json({ error: 'Failed to generate revenue distribution' }, { status: 500 })
  }
}
