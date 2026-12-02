import prisma from '@/lib/db'
import { GroupsClient } from './groups-client'

export const dynamic = 'force-dynamic'

export default async function GroupsPage() {
  const [rawBlocks, rawProperties] = await Promise.all([
    prisma.groupBlock.findMany({
      include: {
        event: true,
        roomType: true,
        bookings: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.property.findMany({
      where: { status: 'ACTIVE' },
      include: {
        roomTypes: {
          select: { id: true, name: true, baseRate: true },
        },
      },
      orderBy: { name: 'asc' },
    }),
  ])

  const groups = rawBlocks.map((b: any) => ({
    id: b.id,
    name: b.event?.name || 'Group Block',
    code: b.event?.id ? `GRP-${b.event.id.slice(0, 6).toUpperCase()}` : 'GRP-STANDARD',
    startDate: b.event?.startDate ? new Date(b.event.startDate).toISOString() : new Date(b.createdAt).toISOString(),
    endDate: b.event?.endDate ? new Date(b.event.endDate).toISOString() : new Date(b.createdAt).toISOString(),
    totalRooms: b.blockedCount || 0,
    pickedUpRooms: b.bookings?.length || 0,
    masterFolioBalance: Number(b.contractedRate || 0) * (b.blockedCount || 0),
    status: b.event?.status || 'ACTIVE',
  }))

  const properties = rawProperties.map((p: any) => ({
    id: p.id,
    name: p.name,
    code: p.code,
    roomTypes: (p.roomTypes || []).map((rt: any) => ({
      id: rt.id,
      name: rt.name,
      baseRate: Number(rt.baseRate || 150),
    })),
  }))

  return <GroupsClient initialGroups={groups} properties={properties} />
}
