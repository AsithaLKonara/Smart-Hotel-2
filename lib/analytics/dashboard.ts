import { endOfDay, startOfDay, startOfMonth, subDays, subMonths } from 'date-fns'
import type { Booking, Room, InternalOrder } from '@prisma/client'
import prisma from '@/lib/db'

const ALLOWED_ROLES = ['MANAGER', 'SUPER_ADMIN'] as const
export type DashboardRole = (typeof ALLOWED_ROLES)[number]

export interface DashboardSummary {
  totalBookings: number
  todayBookings: number
  monthlyBookings: number
  yearlyBookings: number
  totalRevenue: number
  todayRevenue: number
  monthlyRevenue: number
  yearlyRevenue: number
  roomRevenue: number
  restaurantRevenue: number
  restaurantOrdersToday: number
  monthlyOrders: number
  averageOrderValueToday: number
  occupancyRate: number
  totalRooms: number
  occupiedRooms: number
  avgBookingValue: number
  bookingGrowthRate: number | null
  revenueGrowthRate: number | null
  serviceScore: number | null
}

export interface DashboardCharts {
  occupancy: Array<{
    date: string
    occupied: number
    available: number
    occupancyRate: number
  }>
  roomStatus: Array<{
    status: string
    count: number
  }>
  dailyRevenue: Array<{
    label: string
    date: string
    value: number
    formatted: string
  }>
  revenue: {
    today: number
    month: number
    year: number
  }
}

export interface DashboardActivity {
  bookings: Array<{
    id: string
    guestName: string
    roomNumber: string
    roomType: string
    checkIn: string
    checkOut: string
    totalAmount: number
    status: string
    createdAt: string
  }>
  topRooms: Array<{
    rank: number
    roomNumber: string
    roomType: string
    bookingCount: number
    revenue: number
  }>
}

export interface DashboardGuestStats {
  totalGuests: number
  totalStaff: number
  totalAdmins: number
}

export interface DashboardComplaint {
  id: string
  subject: string
  description: string
  priority: string
  status: string
  createdAt: string
  roomNumber?: string | null
}

export interface DashboardAnalyticsPayload {
  summary: DashboardSummary
  charts: DashboardCharts
  recentActivity: DashboardActivity
  guestStats: DashboardGuestStats
  vipComplaints: DashboardComplaint[]
}

function calculateGrowthRate(current: number, previous: number): number | null {
  if (previous === 0) {
    return current > 0 ? null : 0
  }
  return Number((((current - previous) / previous) * 100).toFixed(1))
}

export async function computeDashboardAnalytics(referenceDate = new Date(), propertyId?: string | null): Promise<DashboardAnalyticsPayload> {
  const now = referenceDate
  const todayStart = startOfDay(now)
  const todayEnd = endOfDay(now)
  const monthStart = startOfMonth(now)
  const previousMonthStart = startOfMonth(subMonths(now, 1))
  const previousMonthEnd = subDays(monthStart, 1)
  const thirtyDaysAgo = subDays(todayStart, 29)

  // 1. Unified Parallel Fetching
  const [
    rooms,
    bookingsLast30Days,
    internalOrdersLast30Days,
    bookingsPreviousMonth,
    recentBookings,
    userStats,
    staffCount,
    feedbackStats,
    complaints
  ] = await Promise.all([
    prisma.room.findMany({ 
      where: propertyId ? { propertyId } : undefined,
      include: { roomType: true } 
    }),
    prisma.booking.findMany({
      where: {
        ...(propertyId ? { propertyId } : {}),
        OR: [
          { createdAt: { gte: previousMonthStart } },
          { checkIn: { lte: todayEnd }, checkOut: { gte: thirtyDaysAgo } }
        ]
      },
      include: { roomAssignments: { include: { room: { include: { roomType: true } } } }, guest: true }
    }),
    prisma.internalOrder.findMany({
      where: { 
        ...(propertyId ? { room: { propertyId } } : {}),
        createdAt: { gte: previousMonthStart }, 
        status: 'DELIVERED' 
      }
    }),
    prisma.booking.count({
      where: { 
        ...(propertyId ? { propertyId } : {}),
        createdAt: { gte: previousMonthStart, lte: previousMonthEnd }, 
        paymentStatus: 'completed' 
      }
    }),
    prisma.booking.findMany({
      where: propertyId ? { propertyId } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { roomAssignments: { include: { room: { include: { roomType: true } } } }, guest: true }
    }),
    prisma.user.findMany({ 
      where: propertyId ? { propertyId } : undefined,
      select: { id: true, role: { select: { name: true } } } 
    }),
    prisma.user.count({ 
      where: { 
        ...(propertyId ? { propertyId } : {}),
        role: { name: { in: ['RECEPTIONIST', 'HOUSEKEEPING', 'HOUSEKEEPER', 'MAINTENANCE', 'KITCHEN'] } } 
      } 
    }),
    prisma.feedback.aggregate({
      _avg: { overallRating: true },
      where: propertyId ? { booking: { propertyId } } : undefined
    }),
    prisma.complaint.findMany({
      where: {
        status: { not: 'RESOLVED' },
        priority: { in: ['URGENT', 'HIGH'] },
        ...(propertyId ? { booking: { propertyId } } : {})
      },
      include: { booking: { include: { roomAssignments: { include: { room: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 5
    })
  ])

  // 2. Summary Calculations (Room + Dining)
  const todayBookings = bookingsLast30Days.filter((b: Booking) => b.createdAt >= todayStart && b.createdAt <= todayEnd)
  const monthlyBookings = bookingsLast30Days.filter((b: Booking) => b.createdAt >= monthStart)
  
  // Strictly aggregate completed revenue
  const getRevenue = (list: Booking[], orders: InternalOrder[], start: Date, end: Date) => {
    const roomRev = list.filter((b: Booking) => b.createdAt >= start && b.createdAt <= end && b.paymentStatus === 'completed')
                       .reduce((sum: number, b: Booking) => sum + Number(b.totalAmount || 0), 0)
    const foodRev = orders.filter((o: InternalOrder) => o.createdAt >= start && o.createdAt <= end)
                         .reduce((sum: number, o: InternalOrder) => sum + Number(o.totalAmount || 0), 0)
    return roomRev + foodRev
  }

  const todayRevenue = getRevenue(bookingsLast30Days, internalOrdersLast30Days, todayStart, todayEnd)
  const monthlyRevenue = getRevenue(bookingsLast30Days, internalOrdersLast30Days, monthStart, todayEnd)
  const previousMonthRevenue = getRevenue(bookingsLast30Days, internalOrdersLast30Days, previousMonthStart, previousMonthEnd)

  const monthlyRoomRevenue = bookingsLast30Days
    .filter((b: Booking) => b.createdAt >= monthStart && b.createdAt <= todayEnd && b.paymentStatus === 'completed')
    .reduce((sum: number, b: Booking) => sum + Number(b.totalAmount || 0), 0)
  const monthlyRestaurantRevenue = internalOrdersLast30Days
    .filter((o: InternalOrder) => o.createdAt >= monthStart && o.createdAt <= todayEnd)
    .reduce((sum: number, o: InternalOrder) => sum + Number(o.totalAmount || 0), 0)
  const todayOrders = internalOrdersLast30Days.filter((o: InternalOrder) => o.createdAt >= todayStart && o.createdAt <= todayEnd)
  const monthlyOrdersList = internalOrdersLast30Days.filter((o: InternalOrder) => o.createdAt >= monthStart && o.createdAt <= todayEnd)
  const todayFoodRev = todayOrders.reduce((sum: number, o: InternalOrder) => sum + Number(o.totalAmount || 0), 0)

  const currentYearStart = new Date(now.getFullYear(), 0, 1)
  const yearlyBookings = bookingsLast30Days.filter((b: Booking) => b.createdAt >= currentYearStart).length
  const yearlyRevenue = getRevenue(bookingsLast30Days, internalOrdersLast30Days, currentYearStart, todayEnd)

  const bookingGrowthRate = calculateGrowthRate(monthlyBookings.length, bookingsPreviousMonth)
  const revenueGrowthRate = calculateGrowthRate(monthlyRevenue, previousMonthRevenue)

  // 3. Occupancy & Charts
  const totalRooms = rooms.length
  const occupiedRooms = rooms.filter((r: Room) => r.status === 'OCCUPIED').length
  const roomStatusBreakdown = [
    { status: 'AVAILABLE', count: rooms.filter((r: Room) => r.status === 'AVAILABLE').length },
    { status: 'OCCUPIED', count: occupiedRooms },
    { status: 'MAINTENANCE', count: rooms.filter((r: Room) => r.status === 'MAINTENANCE').length },
    { status: 'DIRTY', count: rooms.filter((r: Room) => r.status === 'DIRTY').length },
  ].filter((s: { status: string, count: number }) => s.count > 0)

  const occupancyChartData: any[] = []
  const dailyRevenueSeries: DashboardCharts['dailyRevenue'] = []
  for (let i = 29; i >= 0; i--) {
    const date = subDays(todayStart, i)
    const dayEnd = endOfDay(date)
    const dateStr = date.toISOString().split('T')[0]
    const activeOnDate = bookingsLast30Days.filter((b: Booking) => {
      const bIn = new Date(b.checkIn)
      const bOut = new Date(b.checkOut)
      return bIn <= date && bOut >= date && b.status !== 'CANCELLED'
    }).length

    occupancyChartData.push({
      date: dateStr,
      occupied: activeOnDate,
      available: Math.max(0, totalRooms - activeOnDate),
      occupancyRate: totalRooms > 0 ? Number(((activeOnDate / totalRooms) * 100).toFixed(1)) : 0
    })

    if (i < 14) {
      const dayRev = getRevenue(bookingsLast30Days, internalOrdersLast30Days, date, dayEnd)
      dailyRevenueSeries.push({
        label: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        date: dateStr,
        value: Number(dayRev.toFixed(2)),
        formatted: `LKR ${Math.round(dayRev).toLocaleString()}`,
      })
    }
  }

  // 4. Performance Leaderboard (Top Rooms)
  const roomPerformanceMap = new Map<string, { number: string; type: string; count: number; revenue: number }>()
  bookingsLast30Days.forEach((b: any) => {
    const assignment = b.roomAssignments?.[0]
    if (!assignment?.room) return
    const roomId = assignment.roomId
    const existing = roomPerformanceMap.get(roomId) || { 
      number: assignment.room.number, 
      type: assignment.room.roomType.name, 
      count: 0, 
      revenue: 0 
    }
    roomPerformanceMap.set(roomId, {
      ...existing,
      count: existing.count + 1,
      revenue: existing.revenue + Number(b.totalAmount || 0)
    })
  })

  const topRooms = Array.from(roomPerformanceMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)
    .map((r: any, i: number) => ({
      rank: i + 1,
      roomNumber: r.number,
      roomType: r.type,
      bookingCount: r.count,
      revenue: Number(r.revenue.toFixed(2))
    }))

  // 5. Activity Transformation
  const recentActivityBookings = recentBookings.map((b: any) => {
    const assignment = b.roomAssignments?.[0]
    return {
      id: b.id,
      guestName: b.guest?.name || 'Guest',
      roomNumber: assignment?.room?.number || 'N/A',
      roomType: assignment?.room?.roomType?.name || 'Standard',
      checkIn: b.checkIn.toISOString(),
      checkOut: b.checkOut.toISOString(),
      totalAmount: b.totalAmount || 0,
      status: b.status,
      createdAt: b.createdAt.toISOString()
    }
  })

  // 6. Guest Stats
  const getRoleCount = (roleName: string) => userStats.filter((u: any) => u.role?.name === roleName).length
  const guestStats = {
    totalGuests: getRoleCount('GUEST'),
    totalStaff: staffCount,
    totalAdmins: getRoleCount('SUPER_ADMIN') + getRoleCount('MANAGER')
  }

  const serviceScoreAvg = feedbackStats?._avg?.overallRating ?? null;
  const serviceScore = serviceScoreAvg !== null ? Number(((serviceScoreAvg / 5) * 100).toFixed(1)) : null;

  const vipComplaints = complaints.map((c: any) => ({
    id: c.id,
    subject: c.subject,
    description: c.description,
    priority: c.priority,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
    roomNumber: c.booking?.roomAssignments?.[0]?.room?.number || null,
  }));

  return {
    summary: {
      totalBookings: monthlyBookings.length,
      todayBookings: todayBookings.length,
      monthlyBookings: monthlyBookings.length,
      yearlyBookings: yearlyBookings,
      totalRevenue: Number(monthlyRevenue.toFixed(2)),
      todayRevenue: Number(todayRevenue.toFixed(2)),
      monthlyRevenue: Number(monthlyRevenue.toFixed(2)),
      yearlyRevenue: Number(yearlyRevenue.toFixed(2)),
      roomRevenue: Number(monthlyRoomRevenue.toFixed(2)),
      restaurantRevenue: Number(monthlyRestaurantRevenue.toFixed(2)),
      restaurantOrdersToday: todayOrders.length,
      monthlyOrders: monthlyOrdersList.length,
      averageOrderValueToday: todayOrders.length > 0 ? Number((todayFoodRev / todayOrders.length).toFixed(2)) : 0,
      occupancyRate: Number(occupancyChartData[29].occupancyRate),
      totalRooms,
      occupiedRooms,
      avgBookingValue: monthlyBookings.length > 0 ? Number((monthlyRevenue / monthlyBookings.length).toFixed(2)) : 0,
      bookingGrowthRate,
      revenueGrowthRate,
      serviceScore
    },
    charts: {
      occupancy: occupancyChartData,
      roomStatus: roomStatusBreakdown,
      dailyRevenue: dailyRevenueSeries,
      revenue: {
        today: Number(todayRevenue.toFixed(2)),
        month: Number(monthlyRevenue.toFixed(2)),
        year: Number(yearlyRevenue.toFixed(2))
      }
    },
    recentActivity: {
      bookings: recentActivityBookings,
      topRooms
    },
    guestStats,
    vipComplaints
  }
}

export function userHasDashboardAccess(role?: string | null): role is DashboardRole {
  return role != null && ALLOWED_ROLES.includes(role as DashboardRole)
}
