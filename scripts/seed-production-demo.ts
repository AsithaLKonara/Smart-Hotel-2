/// <reference types="node" />
import 'dotenv/config'
import { PrismaClient, BookingStatus, BookingSource, PaymentStatus, RoomStatus, StayStatus, TaskType, TaskStatus, Priority } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

function addDays(base: Date, days: number): Date {
  const d = new Date(base)
  d.setDate(d.getDate() + days)
  return d
}

function atTime(base: Date, hours: number, minutes = 0): Date {
  const d = new Date(base)
  d.setHours(hours, minutes, 0, 0)
  return d
}

async function main() {
  console.log('🚀 Starting SmartHotel comprehensive sample data seed...')
  const now = new Date()
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))

  // 1. Properties (Preserve SH01, add sister properties for CRS/CRO & cluster analytics)
  const propertySpecs = [
    {
      name: 'Xonit SmartHotel',
      code: 'SH01',
      address: '45 Galle Face Promenade',
      city: 'Colombo',
      country: 'Sri Lanka',
      phone: '+94 11 255 0100',
      email: 'concierge@hotel.xonitspace.com',
      timezone: 'Asia/Colombo',
      totalRooms: 12,
    },
    {
      name: 'Grand Ocean Resort',
      code: 'GOR',
      address: '100 Oceanfront Way',
      city: 'Galle',
      country: 'Sri Lanka',
      phone: '+94 91 224 8800',
      email: 'gor@hotel.xonitspace.com',
      timezone: 'Asia/Colombo',
      totalRooms: 6,
    },
    {
      name: 'Mountain View Lodge',
      code: 'MVL',
      address: '28 Ridgecrest Drive',
      city: 'Nuwara Eliya',
      country: 'Sri Lanka',
      phone: '+94 52 222 4100',
      email: 'mvl@hotel.xonitspace.com',
      timezone: 'Asia/Colombo',
      totalRooms: 6,
    },
    {
      name: 'City Center Hotel',
      code: 'CCH',
      address: '18 Financial Square',
      city: 'Kandy',
      country: 'Sri Lanka',
      phone: '+94 81 223 9000',
      email: 'cch@hotel.xonitspace.com',
      timezone: 'Asia/Colombo',
      totalRooms: 4,
    },
  ]

  const propsByCode: Record<string, { id: string; code: string; name: string }> = {}
  for (const spec of propertySpecs) {
    const p = await prisma.property.upsert({
      where: { code: spec.code },
      update: {
        name: spec.name,
        address: spec.address,
        city: spec.city,
        country: spec.country,
        phone: spec.phone,
        email: spec.email,
        timezone: spec.timezone,
        businessDate: today,
        totalRooms: spec.totalRooms,
        status: 'ACTIVE',
      },
      create: {
        ...spec,
        businessDate: today,
        status: 'ACTIVE',
      },
    })
    propsByCode[spec.code] = p
  }
  const sh01 = propsByCode['SH01']
  const gor = propsByCode['GOR']
  const mvl = propsByCode['MVL']
  const cch = propsByCode['CCH']
  console.log(`✅ Properties ready: ${Object.keys(propsByCode).join(', ')}`)

  // 2. Permissions & Roles Matrix
  const permissionList = [
    { action: 'analytics:read', module: 'ANALYTICS', displayName: 'View Analytics & BI' },
    { action: 'pos:read', module: 'POS', displayName: 'View POS & Live Rack' },
    { action: 'pos:write', module: 'POS', displayName: 'Post POS & SLA Charges' },
    { action: 'VIEW_REPORTS', module: 'GOVERNANCE', displayName: 'View Audit Reports' },
    { action: 'MANAGE_ROLES', module: 'GOVERNANCE', displayName: 'Manage Roles & Permissions' },
    { action: 'manage:bookings', module: 'RESERVATIONS', displayName: 'Manage Bookings' },
    { action: 'manage:folios', module: 'FINANCE', displayName: 'Manage Folios & Payments' },
    { action: 'manage:housekeeping', module: 'OPERATIONS', displayName: 'Manage Housekeeping & Rooms' },
    { action: 'manage:channels', module: 'DISTRIBUTION', displayName: 'Manage OTA Channels' },
    { action: 'run:night_audit', module: 'FINANCE', displayName: 'Execute Night Audit' },
    { action: 'view:reports', module: 'ANALYTICS', displayName: 'View Executive Reports' },
  ]

  const permIdByAction: Record<string, string> = {}
  for (const p of permissionList) {
    const rec = await prisma.permission.upsert({
      where: { action: p.action },
      update: { module: p.module, displayName: p.displayName },
      create: p,
    })
    permIdByAction[p.action] = rec.id
  }

  const roleConfig: Array<{ name: string; description: string; perms: string[] }> = [
    {
      name: 'SUPER_ADMIN',
      description: 'Global cluster super administrator',
      perms: permissionList.map((p) => p.action),
    },
    {
      name: 'MANAGER',
      description: 'General & property operations manager',
      perms: ['analytics:read', 'pos:read', 'pos:write', 'VIEW_REPORTS', 'manage:bookings', 'manage:folios', 'manage:housekeeping', 'manage:channels', 'run:night_audit', 'view:reports'],
    },
    {
      name: 'RECEPTIONIST',
      description: 'Front office desk & reservations agent',
      perms: ['pos:read', 'pos:write', 'manage:bookings', 'manage:folios'],
    },
    {
      name: 'HOUSEKEEPING',
      description: 'Housekeeping supervisor & attendant',
      perms: ['manage:housekeeping'],
    },
    {
      name: 'MAINTENANCE',
      description: 'Facilities & engineering technician',
      perms: ['manage:housekeeping'],
    },
    {
      name: 'KITCHEN',
      description: 'Culinary KDS & dining outlet staff',
      perms: ['pos:read', 'pos:write'],
    },
    {
      name: 'GUEST',
      description: 'Registered guest & loyalty member',
      perms: [],
    },
  ]

  const roleIdByName: Record<string, string> = {}
  for (const rc of roleConfig) {
    const role = await prisma.role.upsert({
      where: { name: rc.name },
      update: { description: rc.description, isCustom: false, status: 'ACTIVE' },
      create: { name: rc.name, description: rc.description, isCustom: false, status: 'ACTIVE' },
    })
    roleIdByName[rc.name] = role.id

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } })
    const links = rc.perms.map((action) => ({
      roleId: role.id,
      permissionId: permIdByAction[action],
    }))
    if (links.length > 0) {
      await prisma.rolePermission.createMany({ data: links })
    }
  }
  console.log('✅ Roles & granular permissions matrix synchronized.')

  // 3. Role-Based Demo Users (Preserving existing superadmin@hotel.xonitspace.com)
  const existingPrimarySuperAdmin = await prisma.user.findFirst({
    where: { email: 'superadmin@hotel.xonitspace.com' },
  })
  if (existingPrimarySuperAdmin) {
    await prisma.user.update({
      where: { id: existingPrimarySuperAdmin.id },
      data: { roleId: roleIdByName['SUPER_ADMIN'], propertyId: sh01.id, deletedAt: null },
    })
  } else {
    const hash = await bcrypt.hash('SH@e76ef4373899!9', 12)
    await prisma.user.create({
      data: {
        email: 'superadmin@hotel.xonitspace.com',
        name: 'Super Admin',
        password: hash,
        roleId: roleIdByName['SUPER_ADMIN'],
        propertyId: sh01.id,
      },
    })
  }

  interface DemoAccount {
    email: string
    name: string
    password: string
    role: string
    propertyId: string
    phone: string
    department?: string
    position?: string
    salary?: number
    vipStatus?: string
  }

  const demoAccounts: DemoAccount[] = [
    {
      email: 'manager@hotel.xonitspace.com',
      name: 'Nadia Perera (Manager)',
      password: 'Manager@Hotel2026!',
      role: 'MANAGER',
      propertyId: sh01.id,
      phone: '+94 77 100 0002',
      department: 'MANAGEMENT',
      position: 'Hotel General Manager',
      salary: 120000,
    },
    {
      email: 'reception@hotel.xonitspace.com',
      name: 'Kasun Jayawardena (Front Desk)',
      password: 'Reception@Hotel2026!',
      role: 'RECEPTIONIST',
      propertyId: sh01.id,
      phone: '+94 77 100 0003',
      department: 'FRONT_DESK',
      position: 'Senior Front Desk Officer',
      salary: 62000,
    },
    {
      email: 'housekeeping@hotel.xonitspace.com',
      name: 'Dilani Fernando (Housekeeping)',
      password: 'Housekeeping@Hotel2026!',
      role: 'HOUSEKEEPING',
      propertyId: sh01.id,
      phone: '+94 77 100 0004',
      department: 'HOUSEKEEPING',
      position: 'Executive Housekeeper',
      salary: 54000,
    },
    {
      email: 'maintenance@hotel.xonitspace.com',
      name: 'Rohan Wijesinghe (Engineering)',
      password: 'Maintenance@Hotel2026!',
      role: 'MAINTENANCE',
      propertyId: sh01.id,
      phone: '+94 77 100 0005',
      department: 'MAINTENANCE',
      position: 'Chief Maintenance Engineer',
      salary: 68000,
    },
    {
      email: 'kitchen@hotel.xonitspace.com',
      name: 'Chef Amal Gunasekara',
      password: 'Kitchen@Hotel2026!',
      role: 'KITCHEN',
      propertyId: sh01.id,
      phone: '+94 77 100 0006',
      department: 'CULINARY',
      position: 'Executive Sous Chef',
      salary: 78000,
    },
    {
      email: 'manager.gor@hotel.xonitspace.com',
      name: 'Sahan De Silva (GOR Manager)',
      password: 'Manager@Hotel2026!',
      role: 'MANAGER',
      propertyId: gor.id,
      phone: '+94 77 100 0010',
      department: 'MANAGEMENT',
      position: 'Resort Manager',
      salary: 95000,
    },
    {
      email: 'manager.mvl@hotel.xonitspace.com',
      name: 'Tharushi Senanayake (MVL Manager)',
      password: 'Manager@Hotel2026!',
      role: 'MANAGER',
      propertyId: mvl.id,
      phone: '+94 77 100 0020',
      department: 'MANAGEMENT',
      position: 'Lodge Manager',
      salary: 92000,
    },
    {
      email: 'guest@hotel.xonitspace.com',
      name: 'Alex Mercer',
      password: 'Guest@Hotel2026!',
      role: 'GUEST',
      propertyId: sh01.id,
      phone: '+94 77 555 0101',
      vipStatus: 'VIP',
    },
    {
      email: 'elena.rostova@guest.local',
      name: 'Elena Rostova',
      password: 'Guest@Hotel2026!',
      role: 'GUEST',
      propertyId: sh01.id,
      phone: '+44 7700 900123',
      vipStatus: 'PLATINUM',
    },
    {
      email: 'marcus.chen@guest.local',
      name: 'Marcus Chen',
      password: 'Guest@Hotel2026!',
      role: 'GUEST',
      propertyId: sh01.id,
      phone: '+65 8123 4567',
      vipStatus: 'GOLD',
    },
    {
      email: 'priya.nair@guest.local',
      name: 'Priya Nair',
      password: 'Guest@Hotel2026!',
      role: 'GUEST',
      propertyId: gor.id,
      phone: '+91 98201 55432',
      vipStatus: 'STANDARD',
    },
    {
      email: 'david.silva@guest.local',
      name: 'David Silva',
      password: 'Guest@Hotel2026!',
      role: 'GUEST',
      propertyId: mvl.id,
      phone: '+94 71 234 5678',
      vipStatus: 'GOLD',
    },
  ]

  const usersByEmail: Record<string, { id: string; email: string; name: string }> = {}
  if (existingPrimarySuperAdmin) {
    usersByEmail['superadmin@hotel.xonitspace.com'] = existingPrimarySuperAdmin
  } else {
    const sa = await prisma.user.findFirstOrThrow({ where: { email: 'superadmin@hotel.xonitspace.com' } })
    usersByEmail[sa.email] = sa
  }

  const employeesByEmail: Record<string, { id: string; email: string }> = {}
  for (const acc of demoAccounts) {
    const hashedPassword = await bcrypt.hash(acc.password, 10)
    const existing = await prisma.user.findFirst({ where: { email: acc.email } })
    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: {
            name: acc.name,
            password: hashedPassword,
            roleId: roleIdByName[acc.role],
            propertyId: acc.propertyId,
            phone: acc.phone,
            vipStatus: acc.vipStatus || 'STANDARD',
            deletedAt: null,
          },
        })
      : await prisma.user.create({
          data: {
            email: acc.email,
            name: acc.name,
            password: hashedPassword,
            roleId: roleIdByName[acc.role],
            propertyId: acc.propertyId,
            phone: acc.phone,
            vipStatus: acc.vipStatus || 'STANDARD',
          },
        })
    usersByEmail[acc.email] = user

    if (acc.role !== 'GUEST') {
      const nameParts = acc.name.replace(/\s*\(.*\)/, '').split(' ')
      const emp = await prisma.employee.upsert({
        where: { email: acc.email },
        update: {
          userId: user.id,
          department: acc.department || acc.role,
          position: acc.position || acc.role,
          propertyId: acc.propertyId,
          status: 'ACTIVE',
        },
        create: {
          userId: user.id,
          email: acc.email,
          firstName: nameParts[0] || 'Staff',
          lastName: nameParts.slice(1).join(' ') || 'Member',
          phone: acc.phone,
          department: acc.department || acc.role,
          position: acc.position || acc.role,
          baseSalary: acc.salary || 55000,
          hireDate: addDays(today, -365),
          status: 'ACTIVE',
          propertyId: acc.propertyId,
        },
      })
      employeesByEmail[acc.email] = emp
    }
  }
  console.log(`✅ Users & Staff Employee records ready (${Object.keys(usersByEmail).length} accounts).`)

  // 4. Corporate Accounts, Travel Agents & Guest CRM Enrichments
  const corpNexus = await prisma.corporateAccount.upsert({
    where: { companyName: 'Nexus Global Holdings' },
    update: {},
    create: {
      companyName: 'Nexus Global Holdings',
      contactName: 'Sarah Jenkins',
      contactEmail: 'travel@nexusglobal.com',
      contactPhone: '+1 212 555 0140',
      negotiatedRate: 195,
      isActive: true,
    },
  })
  await prisma.corporateAccount.upsert({
    where: { companyName: 'Apex FinTech Partners' },
    update: {},
    create: {
      companyName: 'Apex FinTech Partners',
      contactName: 'Liam OConnor',
      contactEmail: 'bookings@apexfintech.io',
      contactPhone: '+44 20 7946 0812',
      negotiatedRate: 210,
      isActive: true,
    },
  })

  const agentVoyage = await prisma.travelAgent.upsert({
    where: { agencyName: 'LuxeVoyage Concierge' },
    update: {},
    create: {
      agencyName: 'LuxeVoyage Concierge',
      iataNumber: 'IATA-882194',
      contactName: 'Claire Moreau',
      contactEmail: 'desk@luxevoyage.com',
      contactPhone: '+33 1 42 68 55 00',
      commissionRate: 10,
      isActive: true,
    },
  })

  const demoGuest = usersByEmail['guest@hotel.xonitspace.com']
  const elenaGuest = usersByEmail['elena.rostova@guest.local']
  const marcusGuest = usersByEmail['marcus.chen@guest.local']
  const priyaGuest = usersByEmail['priya.nair@guest.local']
  const davidGuest = usersByEmail['david.silva@guest.local']

  await prisma.user.update({
    where: { id: demoGuest.id },
    data: { corporateAccountId: corpNexus.id },
  })
  await prisma.user.update({
    where: { id: elenaGuest.id },
    data: { travelAgentId: agentVoyage.id },
  })

  for (const [guestObj, pts, tier, stays, spend] of [
    [demoGuest, 18500, 'PLATINUM', 12, 9450],
    [elenaGuest, 24200, 'DIAMOND', 18, 14800],
    [marcusGuest, 8400, 'GOLD', 6, 4200],
  ] as const) {
    await prisma.guestHistory.upsert({
      where: { userId: guestObj.id },
      update: { totalStays: stays, totalNights: stays * 3, totalSpend: spend, lastStayDate: addDays(today, -10) },
      create: { userId: guestObj.id, totalStays: stays, totalNights: stays * 3, totalSpend: spend, lastStayDate: addDays(today, -10) },
    })
    await prisma.guestPreference.upsert({
      where: { userId: guestObj.id },
      update: {},
      create: {
        userId: guestObj.id,
        dietaryRestrictions: ['Gluten-Free'],
        allergies: [],
        roomPreferences: ['High Floor', 'Ocean View', 'Foam Pillows'],
      },
    })
    const lp = await prisma.loyaltyPoint.upsert({
      where: { userId: guestObj.id },
      update: { points: pts, totalEarned: pts + 3000, totalSpent: 3000, tier },
      create: { userId: guestObj.id, points: pts, totalEarned: pts + 3000, totalSpent: 3000, tier },
    })
    const lpTxCount = await prisma.loyaltyTransaction.count({ where: { loyaltyPointId: lp.id } })
    if (lpTxCount === 0) {
      await prisma.loyaltyTransaction.createMany({
        data: [
          { loyaltyPointId: lp.id, type: 'earned', points: 2500, description: 'Executive Suite Stay Reward' },
          { loyaltyPointId: lp.id, type: 'earned', points: 650, description: 'Fine Dining & Spa Spend' },
          { loyaltyPointId: lp.id, type: 'spent', points: 3000, description: 'Airport Limousine Redemption' },
        ],
      })
    }
  }

  // 5. Room Types & Rooms across all 4 Properties + Rate Plans + Yield Rules
  const sh01Types: Record<string, { id: string; baseRate: number }> = {}
  const sh01RoomTypeDefs = [
    { name: 'Standard King', description: 'Refined city-view king room with smart climate & workspace.', baseRate: 165, capacity: 2, amenities: ['WiFi', 'Smart TV', 'Rain Shower', 'Espresso Bar'], totalRooms: 4 },
    { name: 'Deluxe Ocean View', description: 'Spacious waterfront corner room with balcony and lounge seating.', baseRate: 245, capacity: 2, amenities: ['WiFi', 'Balcony', 'Soaking Tub', 'Mini-Bar'], totalRooms: 4 },
    { name: 'Executive Suite', description: 'Separate living parlor, lounge access, and panoramic views.', baseRate: 390, capacity: 3, amenities: ['Lounge Access', 'Butler Service', 'Bathtub', 'Espresso Bar'], totalRooms: 3 },
    { name: 'Presidential Suite', description: 'Top-floor flagship residence with private terrace & dining room.', baseRate: 720, capacity: 4, amenities: ['Private Terrace', 'Dining Room', 'Chauffeur', 'Butler Service'], totalRooms: 1 },
  ]

  for (const rtDef of sh01RoomTypeDefs) {
    const rt = await prisma.roomType.upsert({
      where: { propertyId_name: { propertyId: sh01.id, name: rtDef.name } },
      update: { baseRate: rtDef.baseRate, capacity: rtDef.capacity, totalRooms: rtDef.totalRooms, amenities: rtDef.amenities },
      create: { ...rtDef, images: [], propertyId: sh01.id },
    })
    sh01Types[rtDef.name] = { id: rt.id, baseRate: rtDef.baseRate }
  }

  const sh01RoomsDef: Array<{ number: string; floor: number; type: string; status: RoomStatus; size: number }> = [
    { number: '101', floor: 1, type: 'Standard King', status: 'OCCUPIED', size: 32 },
    { number: '102', floor: 1, type: 'Standard King', status: 'AVAILABLE', size: 32 },
    { number: '103', floor: 1, type: 'Standard King', status: 'DIRTY', size: 32 },
    { number: '104', floor: 1, type: 'Standard King', status: 'CLEANING', size: 34 },
    { number: '201', floor: 2, type: 'Deluxe Ocean View', status: 'OCCUPIED', size: 44 },
    { number: '202', floor: 2, type: 'Deluxe Ocean View', status: 'OCCUPIED', size: 44 },
    { number: '203', floor: 2, type: 'Deluxe Ocean View', status: 'AVAILABLE', size: 44 },
    { number: '204', floor: 2, type: 'Deluxe Ocean View', status: 'MAINTENANCE', size: 44 },
    { number: '301', floor: 3, type: 'Executive Suite', status: 'OCCUPIED', size: 68 },
    { number: '302', floor: 3, type: 'Executive Suite', status: 'AVAILABLE', size: 68 },
    { number: '303', floor: 3, type: 'Executive Suite', status: 'INSPECTION_PENDING', size: 70 },
    { number: '401', floor: 4, type: 'Presidential Suite', status: 'OCCUPIED', size: 120 },
  ]

  const sh01RoomsByNumber: Record<string, { id: string; number: string; roomTypeId: string }> = {}
  for (const rDef of sh01RoomsDef) {
    const existingRoom = await prisma.room.findFirst({ where: { propertyId: sh01.id, number: rDef.number, deletedAt: null } })
    const room = existingRoom
      ? await prisma.room.update({
          where: { id: existingRoom.id },
          data: { status: rDef.status, floor: rDef.floor, size: rDef.size, roomTypeId: sh01Types[rDef.type].id },
        })
      : await prisma.room.create({
          data: {
            number: rDef.number,
            floor: rDef.floor,
            size: rDef.size,
            capacity: rDef.type.includes('Suite') ? 4 : 2,
            status: rDef.status,
            roomTypeId: sh01Types[rDef.type].id,
            propertyId: sh01.id,
          },
        })
    sh01RoomsByNumber[rDef.number] = room
  }

  // Sister properties rooms & types for multi-property CRO / Group Blocks
  const sisterRoomTypes: Record<string, string> = {}
  for (const [prop, prefix, base] of [
    [gor, 'Ocean Villa', 290],
    [mvl, 'Alpine Chalet', 220],
    [cch, 'Metro Business King', 175],
  ] as const) {
    const rt = await prisma.roomType.upsert({
      where: { propertyId_name: { propertyId: prop.id, name: prefix } },
      update: { baseRate: base, totalRooms: 4 },
      create: {
        name: prefix,
        description: `Signature accommodation at ${prop.name}`,
        baseRate: base,
        capacity: 2,
        amenities: ['WiFi', 'Breakfast Included'],
        images: [],
        totalRooms: 4,
        propertyId: prop.id,
      },
    })
    sisterRoomTypes[prop.code] = rt.id

    for (const num of ['101', '102', '201', '202']) {
      const exists = await prisma.room.findFirst({ where: { propertyId: prop.id, number: num, deletedAt: null } })
      if (!exists) {
        await prisma.room.create({
          data: {
            number: num,
            floor: Number(num[0]),
            capacity: 2,
            size: 38,
            status: num === '102' ? 'OCCUPIED' : 'AVAILABLE',
            roomTypeId: rt.id,
            propertyId: prop.id,
          },
        })
      }
    }
  }

  // Rate Plans, Seasonal Rates & Yield Rules
  for (const [rtName, rtInfo] of Object.entries(sh01Types)) {
    const barPlan = await prisma.ratePlan.upsert({
      where: { name_roomTypeId: { name: 'Best Available Rate (BAR)', roomTypeId: rtInfo.id } },
      update: {},
      create: {
        name: 'Best Available Rate (BAR)',
        description: 'Flexible refundable standard rate',
        roomTypeId: rtInfo.id,
        baseMultiplier: 1.0,
        isDefault: true,
        active: true,
        cancelPolicy: 'FLEXIBLE',
        propertyId: sh01.id,
      },
    })
    await prisma.ratePlan.upsert({
      where: { name_roomTypeId: { name: 'Advance Purchase Non-Ref', roomTypeId: rtInfo.id } },
      update: {},
      create: {
        name: 'Advance Purchase Non-Ref',
        description: '15% off prepaid booking 14 days ahead',
        roomTypeId: rtInfo.id,
        baseMultiplier: 0.85,
        isDefault: false,
        active: true,
        cancelPolicy: 'NON_REFUNDABLE',
        nonRefundable: true,
        propertyId: sh01.id,
      },
    })

    const seasonCount = await prisma.seasonalRate.count({ where: { ratePlanId: barPlan.id } })
    if (seasonCount === 0 && rtName === 'Deluxe Ocean View') {
      await prisma.seasonalRate.create({
        data: {
          ratePlanId: barPlan.id,
          name: 'Festive Peak Holiday',
          startDate: today,
          endDate: addDays(today, 20),
          multiplier: 1.25,
        },
      })
    }
  }

  const existingYield = await prisma.yieldRule.count({ where: { propertyId: sh01.id } })
  if (existingYield === 0) {
    await prisma.yieldRule.createMany({
      data: [
        {
          name: 'High Occupancy Weekend Surge',
          description: 'Increase BAR by 18% when occupancy exceeds 75%',
          startDate: today,
          endDate: addDays(today, 60),
          minOccupancy: 75,
          maxOccupancy: 100,
          adjustmentType: 'PERCENTAGE',
          adjustmentValue: 18,
          isActive: true,
          propertyId: sh01.id,
        },
        {
          name: 'Early Bird Corporate Offset',
          description: '10% discount on shoulder dates below 45% occupancy',
          startDate: addDays(today, 15),
          endDate: addDays(today, 90),
          minOccupancy: 0,
          maxOccupancy: 45,
          adjustmentType: 'PERCENTAGE',
          adjustmentValue: -10,
          isActive: true,
          propertyId: sh01.id,
        },
      ],
    })
  }
  console.log('✅ Rooms, Rate Plans & Yield Rules populated.')

  // 6. Transaction Codes & Historical + Live + Future Bookings, Folios, Payments & Night Audits
  for (const tc of [
    { id: '100-RM-CHG', description: 'Room Accommodation Charge', type: 'CHARGE' },
    { id: '200-FB-REV', description: 'Food & Beverage Outlet Posting', type: 'CHARGE' },
    { id: '300-SPA-REV', description: 'Wellness & Spa Treatment', type: 'CHARGE' },
    { id: '400-MINI-REV', description: 'Minibar Consumption', type: 'CHARGE' },
    { id: '900-PAY-CRD', description: 'Credit Card Settlement', type: 'PAYMENT' },
  ]) {
    await prisma.transactionCode.upsert({
      where: { id: tc.id },
      update: {},
      create: tc,
    })
  }

  const existingBookingsCount = await prisma.booking.count({ where: { propertyId: sh01.id } })
  if (existingBookingsCount === 0) {
    // A) Historical 14-day settled stays for dailyRevenue timeline & reports
    const histSpecs: Array<{
      code: string
      daysAgoStart: number
      nights: number
      guestId: string
      roomNum: string
      roomCharge: number
      fbCharge: number
      spaCharge: number
      source: BookingSource
    }> = [
      { code: 'SH-HIST-01', daysAgoStart: 13, nights: 2, guestId: elenaGuest.id, roomNum: '201', roomCharge: 490, fbCharge: 120, spaCharge: 160, source: 'WEBSITE' },
      { code: 'SH-HIST-02', daysAgoStart: 11, nights: 3, guestId: marcusGuest.id, roomNum: '301', roomCharge: 1170, fbCharge: 240, spaCharge: 0, source: 'BOOKING_COM' },
      { code: 'SH-HIST-03', daysAgoStart: 9, nights: 2, guestId: demoGuest.id, roomNum: '202', roomCharge: 490, fbCharge: 185, spaCharge: 140, source: 'WEBSITE' },
      { code: 'SH-HIST-04', daysAgoStart: 7, nights: 2, guestId: priyaGuest.id, roomNum: '102', roomCharge: 330, fbCharge: 95, spaCharge: 0, source: 'AGODA' },
      { code: 'SH-HIST-05', daysAgoStart: 5, nights: 3, guestId: davidGuest.id, roomNum: '302', roomCharge: 1170, fbCharge: 310, spaCharge: 220, source: 'EXPEDIA' },
      { code: 'SH-HIST-06', daysAgoStart: 3, nights: 2, guestId: elenaGuest.id, roomNum: '401', roomCharge: 1440, fbCharge: 420, spaCharge: 280, source: 'WEBSITE' },
      { code: 'SH-HIST-07', daysAgoStart: 1, nights: 1, guestId: marcusGuest.id, roomNum: '103', roomCharge: 165, fbCharge: 64, spaCharge: 0, source: 'WALK_IN' },
    ]

    for (const h of histSpecs) {
      const checkIn = addDays(today, -h.daysAgoStart)
      const checkOut = addDays(checkIn, h.nights)
      const total = h.roomCharge + h.fbCharge + h.spaCharge
      const room = sh01RoomsByNumber[h.roomNum]

      const b = await prisma.booking.create({
        data: {
          confirmationCode: h.code,
          checkIn,
          checkOut,
          status: 'CHECKED_OUT',
          source: h.source,
          primaryGuestId: h.guestId,
          guests: 2,
          totalAmount: total,
          paymentStatus: 'completed',
          paymentMethod: 'card',
          propertyId: sh01.id,
          createdAt: checkIn,
          checkoutFinalizedAt: checkOut,
          roomAssignments: {
            create: { roomId: room.id, startDate: checkIn, endDate: checkOut, status: 'COMPLETED' },
          },
          stay: {
            create: { roomId: room.id, status: 'CHECKED_OUT', checkInTime: atTime(checkIn, 14), checkOutTime: atTime(checkOut, 11) },
          },
        },
      })

      const folio = await prisma.folio.create({
        data: {
          bookingId: b.id,
          type: 'GUEST',
          status: 'PAID',
          propertyId: sh01.id,
          createdAt: checkOut,
        },
      })

      const items: Array<{ folioId: string; transactionCodeId: string; description: string; amount: number; category: string; createdAt: Date }> = [
        { folioId: folio.id, transactionCodeId: '100-RM-CHG', description: `Room Stay ${h.roomNum} (${h.nights}n)`, amount: h.roomCharge, category: 'ROOM_CHARGE', createdAt: checkOut },
      ]
      if (h.fbCharge > 0) items.push({ folioId: folio.id, transactionCodeId: '200-FB-REV', description: 'Restaurant & Dining Posting', amount: h.fbCharge, category: 'FOOD_AND_BEVERAGE', createdAt: checkOut })
      if (h.spaCharge > 0) items.push({ folioId: folio.id, transactionCodeId: '300-SPA-REV', description: 'Infinity Spa Package', amount: h.spaCharge, category: 'SPA', createdAt: checkOut })
      await prisma.folioLineItem.createMany({ data: items })

      await prisma.payment.create({
        data: {
          bookingId: b.id,
          folioId: folio.id,
          userId: h.guestId,
          amount: total,
          currency: 'LKR',
          paymentMethod: 'card',
          paymentProvider: 'stripe',
          status: 'completed',
          capturedAt: checkOut,
          createdAt: checkOut,
        },
      })
    }

    // B) Active In-House Bookings (Checked In now) + Today's Arrivals & Departures
    const activeSpecs: Array<{
      code: string
      inOffset: number
      outOffset: number
      status: BookingStatus
      stayStatus: StayStatus
      guestId: string
      roomNum: string
      total: number
      paid: number
      paymentStatus: PaymentStatus
      source: BookingSource
    }> = [
      { code: 'SH-STAY-101', inOffset: -2, outOffset: 0, status: 'CHECKED_IN', stayStatus: 'CHECKED_IN', guestId: davidGuest.id, roomNum: '101', total: 330, paid: 0, paymentStatus: 'unpaid', source: 'BOOKING_COM' }, // Departure due today!
      { code: 'SH-STAY-201', inOffset: -1, outOffset: 3, status: 'CHECKED_IN', stayStatus: 'CHECKED_IN', guestId: demoGuest.id, roomNum: '201', total: 980, paid: 400, paymentStatus: 'partial', source: 'WEBSITE' },
      { code: 'SH-STAY-202', inOffset: -1, outOffset: 2, status: 'CHECKED_IN', stayStatus: 'CHECKED_IN', guestId: priyaGuest.id, roomNum: '202', total: 735, paid: 735, paymentStatus: 'completed', source: 'AGODA' },
      { code: 'SH-STAY-301', inOffset: -2, outOffset: 4, status: 'CHECKED_IN', stayStatus: 'CHECKED_IN', guestId: marcusGuest.id, roomNum: '301', total: 2340, paid: 1000, paymentStatus: 'partial', source: 'EXPEDIA' },
      { code: 'SH-STAY-401', inOffset: -1, outOffset: 5, status: 'CHECKED_IN', stayStatus: 'CHECKED_IN', guestId: elenaGuest.id, roomNum: '401', total: 4320, paid: 2000, paymentStatus: 'partial', source: 'WEBSITE' },
      // Today's expected Arrivals
      { code: 'SH-ARR-102', inOffset: 0, outOffset: 3, status: 'CONFIRMED', stayStatus: 'EXPECTED', guestId: demoGuest.id, roomNum: '102', total: 495, paid: 0, paymentStatus: 'unpaid', source: 'WEBSITE' },
      { code: 'SH-ARR-203', inOffset: 0, outOffset: 2, status: 'CONFIRMED', stayStatus: 'EXPECTED', guestId: elenaGuest.id, roomNum: '203', total: 490, paid: 490, paymentStatus: 'completed', source: 'BOOKING_COM' },
      // Upcoming reservations next 10 days (for Tape Chart & calendar)
      { code: 'SH-FUT-302', inOffset: 2, outOffset: 6, status: 'CONFIRMED', stayStatus: 'EXPECTED', guestId: marcusGuest.id, roomNum: '302', total: 1560, paid: 0, paymentStatus: 'unpaid', source: 'WEBSITE' },
      { code: 'SH-FUT-102', inOffset: 4, outOffset: 7, status: 'PENDING', stayStatus: 'EXPECTED', guestId: priyaGuest.id, roomNum: '102', total: 495, paid: 0, paymentStatus: 'unpaid', source: 'AGODA' },
    ]

    for (const a of activeSpecs) {
      const checkIn = addDays(today, a.inOffset)
      const checkOut = addDays(today, a.outOffset)
      const room = sh01RoomsByNumber[a.roomNum]

      const b = await prisma.booking.create({
        data: {
          confirmationCode: a.code,
          checkIn,
          checkOut,
          status: a.status,
          source: a.source,
          primaryGuestId: a.guestId,
          guests: 2,
          totalAmount: a.total,
          paymentStatus: a.paymentStatus,
          propertyId: sh01.id,
          roomAssignments: {
            create: { roomId: room.id, startDate: checkIn, endDate: checkOut, status: 'ACTIVE' },
          },
          stay: {
            create: {
              roomId: room.id,
              status: a.stayStatus,
              checkInTime: a.stayStatus === 'CHECKED_IN' ? atTime(checkIn, 14) : null,
            },
          },
        },
      })

      const folioStatus = a.paymentStatus === 'completed' ? 'PAID' : 'OPEN'
      const folio = await prisma.folio.create({
        data: {
          bookingId: b.id,
          type: 'GUEST',
          status: folioStatus,
          propertyId: sh01.id,
        },
      })

      await prisma.folioLineItem.createMany({
        data: [
          { folioId: folio.id, transactionCodeId: '100-RM-CHG', description: `Room ${a.roomNum} Accommodation`, amount: a.total - (a.total > 600 ? 140 : 0), category: 'ROOM_CHARGE' },
          ...(a.total > 600 ? [{ folioId: folio.id, transactionCodeId: '400-MINI-REV', description: 'In-Room Champagne & Minibar', amount: 140, category: 'MINIBAR' }] : []),
        ],
      })

      if (a.paid > 0) {
        await prisma.payment.create({
          data: {
            bookingId: b.id,
            folioId: folio.id,
            userId: a.guestId,
            amount: a.paid,
            currency: 'LKR',
            paymentMethod: 'card',
            status: 'completed',
            capturedAt: now,
          },
        })
      }
    }

    // Night Audit & Journal Entry logs
    const naCount = await prisma.nightAuditLog.count()
    if (naCount === 0) {
      const adminId = usersByEmail['superadmin@hotel.xonitspace.com'].id
      const na = await prisma.nightAuditLog.create({
        data: {
          businessDate: addDays(today, -1),
          totalRevenue: 2140,
          roomsProcessed: 12,
          status: 'COMPLETED',
          runByUserId: adminId,
          revenuePostings: {
            create: [
              { category: 'ROOM', amount: 1620 },
              { category: 'FOOD_AND_BEVERAGE', amount: 380 },
              { category: 'SPA', amount: 140 },
            ],
          },
        },
      })
      await prisma.journalEntry.createMany({
        data: [
          { transactionId: na.id, accountId: '1100-AR-GUEST', debit: 2140, credit: 0, description: 'Night Audit Daily Receivables Roll-Up', postingDate: addDays(today, -1) },
          { transactionId: na.id, accountId: '4000-REV-ROOMS', debit: 0, credit: 1620, description: 'Room Revenue Recognized', postingDate: addDays(today, -1) },
          { transactionId: na.id, accountId: '4100-REV-FNB', debit: 0, credit: 520, description: 'F&B + Spa Revenue Recognized', postingDate: addDays(today, -1) },
        ],
      })
    }
  }
  console.log('✅ Bookings, Stays, Folios, Payments & Night Audits populated.')

  // 7. Events, Banquet Halls, Group Blocks & BEOs
  const ballroom = await prisma.eventSpace.upsert({
    where: { propertyId_name: { propertyId: sh01.id, name: 'Grand Colombo Ballroom' } },
    update: {},
    create: {
      name: 'Grand Colombo Ballroom',
      description: 'Pillarless waterfront ballroom equipped with 4K LED walls and Dolby acoustic array.',
      type: 'BALLROOM',
      capacity: 450,
      floorNumber: 2,
      hourlyRate: 450,
      dailyRate: 3200,
      amenities: ['4K LED Wall', 'Stage', 'Acoustic Array', 'Bridal Suite'],
      propertyId: sh01.id,
    },
  })
  const boardroom = await prisma.eventSpace.upsert({
    where: { propertyId_name: { propertyId: sh01.id, name: 'Executive Boardroom Alpha' } },
    update: {},
    create: {
      name: 'Executive Boardroom Alpha',
      description: 'Private boardroom with hybrid telepresence suite and private pantry.',
      type: 'BOARDROOM',
      capacity: 24,
      floorNumber: 3,
      hourlyRate: 120,
      dailyRate: 850,
      amenities: ['Polycom Video', 'Interactive Display', 'Coffee Station'],
      propertyId: sh01.id,
    },
  })

  const pkgCount = await prisma.eventPackage.count({ where: { propertyId: sh01.id } })
  let galaPkg = await prisma.eventPackage.findFirst({ where: { propertyId: sh01.id } })
  if (pkgCount === 0) {
    galaPkg = await prisma.eventPackage.create({
      data: {
        propertyId: sh01.id,
        name: 'Enterprise Summit Full-Day Package',
        description: 'Full ballroom setup, morning & afternoon tea, international buffet lunch, and AV concierge.',
        pricePerPax: 65,
        flatFee: 1500,
        includesSpaceId: ballroom.id,
      },
    })
  }

  const eventCount = await prisma.banquetingEvent.count({ where: { propertyId: sh01.id } })
  if (eventCount === 0) {
    const ev = await prisma.banquetingEvent.create({
      data: {
        name: 'Asia FinTech Summit 2026',
        type: 'CORPORATE',
        status: 'CONFIRMED',
        startDate: addDays(today, 3),
        endDate: addDays(today, 5),
        expectedAttendees: 220,
        organizerName: 'Apex FinTech Partners',
        organizerEmail: 'events@apexfintech.io',
        propertyId: sh01.id,
      },
    })

    await prisma.eventBooking.createMany({
      data: [
        {
          confirmationCode: 'EVT-FINTECH-26',
          eventId: ev.id,
          spaceId: ballroom.id,
          startTime: atTime(addDays(today, 3), 8, 30),
          endTime: atTime(addDays(today, 3), 18, 0),
          status: 'CONFIRMED',
          contactName: 'Liam OConnor',
          contactEmail: 'events@apexfintech.io',
          contactPhone: '+44 20 7946 0812',
          purpose: 'Annual FinTech Keynote & Gala',
          guestCount: 220,
          totalAmount: 15800,
          paymentStatus: 'PARTIAL',
        },
        {
          confirmationCode: 'EVT-BOARD-26',
          spaceId: boardroom.id,
          startTime: atTime(addDays(today, 1), 10, 0),
          endTime: atTime(addDays(today, 1), 16, 0),
          status: 'CONFIRMED',
          contactName: 'Sarah Jenkins',
          contactEmail: 'travel@nexusglobal.com',
          purpose: 'Q1 Executive Strategy Review',
          guestCount: 16,
          totalAmount: 850,
          paymentStatus: 'PAID',
        },
      ],
    })

    if (galaPkg) {
      await prisma.bEO.create({
        data: {
          eventId: ev.id,
          packageId: galaPkg.id,
          guaranteedPax: 220,
          agreedPricePerPax: 65,
          agreedHallFee: 1500,
          totalAmount: 15800,
          status: 'CONFIRMED',
        },
      })
    }

    await prisma.groupBlock.createMany({
      data: [
        { eventId: ev.id, roomTypeId: sh01Types['Deluxe Ocean View'].id, blockedCount: 18, contractedRate: 215 },
        { eventId: ev.id, roomTypeId: sisterRoomTypes['GOR'], blockedCount: 10, contractedRate: 260 },
      ],
    })
  }
  console.log('✅ Events, Halls, BEOs & Multi-Property Group Blocks populated.')

  // 8. Food Menu, POS Outlets, POS Products & Today's Live Kitchen Orders
  let mainRest = await prisma.pOSOutlet.findFirst({ where: { propertyId: sh01.id, name: 'Main Dining Room' } })
  if (!mainRest) {
    mainRest = await prisma.pOSOutlet.create({
      data: { name: 'Main Dining Room', type: 'RESTAURANT', description: 'All-day international dining & room service hub.', propertyId: sh01.id },
    })
  }
  let skyBar = await prisma.pOSOutlet.findFirst({ where: { propertyId: sh01.id, name: 'Eclipse Rooftop Bar' } })
  if (!skyBar) {
    skyBar = await prisma.pOSOutlet.create({
      data: { name: 'Eclipse Rooftop Bar', type: 'BAR', description: 'Craft cocktails and sunset tapas.', propertyId: sh01.id },
    })
  }

  const posProdCount = await prisma.pOSProduct.count({ where: { outletId: mainRest.id } })
  if (posProdCount === 0) {
    await prisma.pOSProduct.createMany({
      data: [
        { outletId: mainRest.id, name: 'Wagyu Ribeye Steak', category: 'MAIN', price: 48, imageUrls: [] },
        { outletId: mainRest.id, name: 'Grilled Lagoon Prawns', category: 'MAIN', price: 32, imageUrls: [] },
        { outletId: mainRest.id, name: 'Truffle Caesar Salad', category: 'STARTER', price: 16, imageUrls: [] },
        { outletId: mainRest.id, name: 'Artisanal Club Sandwich', category: 'LIGHT_BITE', price: 18, imageUrls: [] },
        { outletId: skyBar.id, name: 'Smoked Negroni', category: 'COCKTAIL', price: 15, imageUrls: [] },
        { outletId: skyBar.id, name: 'Single Origin Espresso', category: 'BEVERAGE', price: 6, imageUrls: [] },
      ],
    })
  }

  const menuCount = await prisma.foodMenu.count()
  if (menuCount === 0) {
    await prisma.foodMenu.createMany({
      data: [
        { name: 'Ceylon Crab Curry & Roast Paan', description: 'Mud crab simmered in roasted spices and coconut cream.', category: 'MAIN_COURSE', price: 34, available: true, preparationTime: 25, images: [] },
        { name: 'Prime Wagyu Tenderloin', description: 'Char-grilled 250g tenderloin with truffle jus.', category: 'MAIN_COURSE', price: 52, available: true, preparationTime: 22, images: [] },
        { name: 'Avocado & Smoked Salmon Toast', description: 'Sourdough, poached eggs, capers, citrus hollandaise.', category: 'BREAKFAST', price: 19, available: true, preparationTime: 12, images: [] },
        { name: 'Burrata & Heirloom Tomato', description: 'Fresh Pugliese burrata with aged balsamic reduction.', category: 'APPETIZER', price: 17, available: true, preparationTime: 10, images: [] },
        { name: 'Warm Valrhona Fondant', description: '70% dark chocolate lava cake with vanilla bean gelato.', category: 'DESSERT', price: 14, available: true, preparationTime: 15, images: [] },
        { name: 'Passionfruit Mojito Zero-Proof', description: 'Fresh passionfruit, mint, sparkling botanicals.', category: 'BEVERAGE', price: 9, available: true, preparationTime: 5, images: [] },
      ],
    })
  }

  const menuItems = await prisma.foodMenu.findMany()
  const posProds = await prisma.pOSProduct.findMany({ where: { outletId: mainRest.id } })
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const todayOrderCount = await prisma.internalOrder.count({ where: { createdAt: { gte: todayStart } } })
  if (todayOrderCount === 0 && menuItems.length >= 3) {
    const kOrders: Array<{ status: string; roomNum: string; guestId: string; notes: string; mIdx: number; qty: number }> = [
      { status: 'PENDING', roomNum: '201', guestId: demoGuest.id, notes: 'Extra hot, allergy: no peanuts', mIdx: 0, qty: 2 },
      { status: 'PREPARING', roomNum: '401', guestId: elenaGuest.id, notes: 'Medium rare tenderloin, serve with sparkling water', mIdx: 1, qty: 1 },
      { status: 'READY', roomNum: '301', guestId: marcusGuest.id, notes: 'Deliver to Suite 301 reception parlor', mIdx: 2, qty: 2 },
      { status: 'DELIVERED', roomNum: '202', guestId: priyaGuest.id, notes: 'Morning breakfast tray', mIdx: 3, qty: 1 },
    ]
    for (let i = 0; i < kOrders.length; i++) {
      const ko = kOrders[i]
      const mi = menuItems[ko.mIdx % menuItems.length]
      const pp = posProds[ko.mIdx % posProds.length]
      const amt = Number(mi.price) * ko.qty
      await prisma.internalOrder.create({
        data: {
          orderType: i % 2 === 0 ? 'IN_ROOM_DINING' : 'RESTAURANT_DINE_IN',
          status: ko.status,
          totalAmount: amt,
          guestId: ko.guestId,
          roomId: sh01RoomsByNumber[ko.roomNum].id,
          outletId: mainRest.id,
          specialRequests: ko.notes,
          estimatedPrepTime: mi.preparationTime,
          items: {
            create: [
              {
                menuItemId: mi.id,
                productId: pp?.id,
                quantity: ko.qty,
                price: mi.price,
                subtotal: amt,
                notes: ko.notes,
              },
            ],
          },
        },
      })
    }
  }
  console.log('✅ Menu, POS Outlets/Products & Today Kitchen Orders populated.')

  // 9. Inventory, Vendors & Procurement
  const invCount = await prisma.inventory.count({ where: { propertyId: sh01.id } })
  if (invCount === 0) {
    await prisma.inventory.createMany({
      data: [
        { name: 'Egyptian Cotton King Sheets', description: '800TC Percale', category: 'Linen', unit: 'sets', minQuantity: BigInt(30), status: 'IN_STOCK', propertyId: sh01.id },
        { name: 'Plush Bath Towels (700gsm)', description: 'Monogrammed luxury bath sheet', category: 'Linen', unit: 'pcs', minQuantity: BigInt(40), status: 'IN_STOCK', propertyId: sh01.id },
        { name: 'Botanical Spa Amenities Kit', description: 'Sandalwood shampoo & lotion set', category: 'Toiletries', unit: 'kits', minQuantity: BigInt(25), status: 'LOW_STOCK', propertyId: sh01.id },
        { name: 'Espresso Coffee Capsules', description: 'Organic single-estate pods', category: 'Food & Beverage', unit: 'boxes', minQuantity: BigInt(20), status: 'IN_STOCK', propertyId: sh01.id },
        { name: 'Vintage Champagne 750ml', description: 'VIP welcome & minibar reserve', category: 'Food & Beverage', unit: 'bottles', minQuantity: BigInt(10), status: 'OUT_OF_STOCK', propertyId: sh01.id },
      ],
    })
  }

  let vendorLinen = await prisma.vendor.findFirst({ where: { name: 'Ceylon Fine Textiles Ltd' } })
  if (!vendorLinen) {
    vendorLinen = await prisma.vendor.create({
      data: { name: 'Ceylon Fine Textiles Ltd', contactPerson: 'Ranil Mendis', email: 'supply@ceylonlinens.lk', phone: '+94 11 450 2200', address: '12 Industrial Park, Colombo' },
    })
  }
  let vendorFood = await prisma.vendor.findFirst({ where: { name: 'Colombo Gourmet Provisions' } })
  if (!vendorFood) {
    vendorFood = await prisma.vendor.create({
      data: { name: 'Colombo Gourmet Provisions', contactPerson: 'Anushka Dias', email: 'orders@gourmetprovisions.lk', phone: '+94 11 288 7700', address: '88 Port Access Rd' },
    })
  }

  const catalogItems = [
    { name: 'King Duvet Insert 800TC', sku: 'LIN-DUV-001', category: 'LINEN', unit: 'pcs', unitPrice: 85, parLevel: 40, qty: 58, vendorId: vendorLinen.id },
    { name: 'Luxury Bathrobe Unisex', sku: 'LIN-ROB-002', category: 'LINEN', unit: 'pcs', unitPrice: 42, parLevel: 50, qty: 32, vendorId: vendorLinen.id },
    { name: 'Sandalwood Amenity Travel Pack', sku: 'AMN-SAN-003', category: 'AMENITIES', unit: 'packs', unitPrice: 6.5, parLevel: 100, qty: 28, vendorId: vendorLinen.id },
    { name: 'Imported Wagyu Striploin A4', sku: 'FNB-WAG-004', category: 'F_AND_B', unit: 'kg', unitPrice: 95, parLevel: 15, qty: 18, vendorId: vendorFood.id },
    { name: 'Arabica Single-Origin Beans', sku: 'FNB-COF-005', category: 'F_AND_B', unit: 'kg', unitPrice: 28, parLevel: 25, qty: 44, vendorId: vendorFood.id },
  ]

  const itemBySku: Record<string, { id: string; unitPrice: number }> = {}
  for (const ci of catalogItems) {
    const item = await prisma.inventoryItem.upsert({
      where: { sku: ci.sku },
      update: {},
      create: {
        name: ci.name,
        sku: ci.sku,
        category: ci.category,
        unit: ci.unit,
        unitPrice: ci.unitPrice,
        parLevel: ci.parLevel,
        vendorId: ci.vendorId,
      },
    })
    itemBySku[ci.sku] = { id: item.id, unitPrice: ci.unitPrice }

    await prisma.inventoryStock.upsert({
      where: { itemId_propertyId_location: { itemId: item.id, propertyId: sh01.id, location: 'MAIN_STOREROOM' } },
      update: { quantity: ci.qty },
      create: { itemId: item.id, propertyId: sh01.id, location: 'MAIN_STOREROOM', quantity: ci.qty },
    })
  }

  const poCount = await prisma.purchaseOrder.count()
  if (poCount === 0) {
    await prisma.purchaseOrder.create({
      data: {
        orderNumber: 'PO-2026-0101',
        vendorId: vendorLinen.id,
        status: 'ORDERED',
        totalAmount: 1930,
        expectedDate: addDays(today, 2),
        notes: 'Restock low-par bathrobes and amenity kits prior to summit',
        items: {
          create: [
            { itemId: itemBySku['LIN-ROB-002'].id, quantity: 30, unitPrice: 42, totalPrice: 1260 },
            { itemId: itemBySku['AMN-SAN-003'].id, quantity: 100, unitPrice: 6.7, totalPrice: 670 },
          ],
        },
      },
    })
  }
  console.log('✅ Inventory & Procurement populated.')

  // 10. HR Schedules (Shifts, Attendance, Leave Requests & Payroll)
  const shiftCount = await prisma.shift.count()
  const hkEmp = employeesByEmail['housekeeping@hotel.xonitspace.com']
  const recEmp = employeesByEmail['reception@hotel.xonitspace.com']
  const mntEmp = employeesByEmail['maintenance@hotel.xonitspace.com']
  const kitEmp = employeesByEmail['kitchen@hotel.xonitspace.com']
  const mgrEmp = employeesByEmail['manager@hotel.xonitspace.com']

  if (shiftCount === 0) {
    const shiftDefs = [
      { emp: recEmp, dayOffset: 0, startH: 7, endH: 15, role: 'Morning Front Desk', status: 'ACTIVE' },
      { emp: hkEmp, dayOffset: 0, startH: 8, endH: 16, role: 'Floor Inspection Lead', status: 'ACTIVE' },
      { emp: mntEmp, dayOffset: 0, startH: 8, endH: 17, role: 'Engineering Duty', status: 'ACTIVE' },
      { emp: kitEmp, dayOffset: 0, startH: 6, endH: 15, role: 'Executive Kitchen Service', status: 'ACTIVE' },
      { emp: mgrEmp, dayOffset: 0, startH: 9, endH: 18, role: 'Duty Manager', status: 'ACTIVE' },
      { emp: recEmp, dayOffset: 1, startH: 7, endH: 15, role: 'Morning Front Desk', status: 'SCHEDULED' },
      { emp: hkEmp, dayOffset: 1, startH: 8, endH: 16, role: 'Housekeeping Lead', status: 'SCHEDULED' },
      { emp: kitEmp, dayOffset: 1, startH: 14, endH: 22, role: 'Dinner Banquet Prep', status: 'SCHEDULED' },
      { emp: mntEmp, dayOffset: 2, startH: 8, endH: 16, role: 'Preventive PM Round', status: 'SCHEDULED' },
    ]
    for (const s of shiftDefs) {
      if (!s.emp) continue
      const d = addDays(today, s.dayOffset)
      await prisma.shift.create({
        data: {
          employeeId: s.emp.id,
          startTime: atTime(d, s.startH),
          endTime: atTime(d, s.endH),
          role: s.role,
          status: s.status,
          notes: `${s.role} coverage`,
        },
      })
    }

    for (const emp of [recEmp, hkEmp, mntEmp, kitEmp, mgrEmp].filter(Boolean)) {
      await prisma.attendance.create({
        data: {
          employeeId: emp.id,
          date: today,
          clockIn: atTime(today, 8, 5),
          status: 'PRESENT',
        },
      })
    }

    await prisma.leaveRequest.createMany({
      data: [
        { employeeId: hkEmp.id, type: 'ANNUAL', startDate: addDays(today, 10), endDate: addDays(today, 12), reason: 'Family travel', status: 'PENDING' },
        { employeeId: recEmp.id, type: 'SICK', startDate: addDays(today, -6), endDate: addDays(today, -5), reason: 'Medical checkup', status: 'APPROVED', approvedBy: mgrEmp.id },
      ],
    })

    const prRun = await prisma.payrollRun.create({
      data: {
        periodStart: addDays(today, -30),
        periodEnd: addDays(today, -1),
        status: 'COMPLETED',
        totalAmount: 382000,
      },
    })
    for (const emp of [mgrEmp, recEmp, hkEmp, mntEmp, kitEmp].filter(Boolean)) {
      await prisma.payrollRecord.create({
        data: {
          employeeId: emp.id,
          periodStart: addDays(today, -30),
          periodEnd: addDays(today, -1),
          baseAmount: 65000,
          overtimeAmount: 3200,
          deductions: 1800,
          bonuses: 2500,
          netPay: 68900,
          status: 'PAID',
          paidAt: addDays(today, -1),
        },
      })
      await prisma.payrollLineItem.create({
        data: {
          payrollRunId: prRun.id,
          employeeId: emp.id,
          basePay: 65000,
          overtimePay: 3200,
          deductions: 1800,
          netPay: 66400,
        },
      })
    }
  }
  console.log('✅ HR Shifts, Attendance, Leaves & Payroll populated.')

  // 11. Housekeeping Tasks, Maintenance Assets/Work Orders, Incidents, Feedback & Resort
  const taskCount = await prisma.task.count({ where: { propertyId: sh01.id } })
  if (taskCount === 0) {
    const saId = usersByEmail['superadmin@hotel.xonitspace.com'].id
    const taskDefs: Array<{ title: string; desc: string; type: TaskType; status: TaskStatus; priority: Priority; roomNum?: string; empId?: string; dueDays: number }> = [
      { title: 'Checkout Deep Clean — Room 103', desc: 'Sanitize bath, replace king linens, restock minibar tray', type: 'HOUSEKEEPING', status: 'PENDING', priority: 'HIGH', roomNum: '103', empId: hkEmp?.id, dueDays: 0 },
      { title: 'Turn-down & Steam Clean — Room 104', desc: 'In progress housekeeping prep before 2 PM arrival', type: 'HOUSEKEEPING', status: 'IN_PROGRESS', priority: 'MEDIUM', roomNum: '104', empId: hkEmp?.id, dueDays: 0 },
      { title: 'QA Supervisor Inspection — Suite 303', desc: 'Verify VIP amenities, HVAC calibration, balcony glass', type: 'HOUSEKEEPING', status: 'PENDING', priority: 'HIGH', roomNum: '303', empId: hkEmp?.id, dueDays: 0 },
      { title: 'HVAC Thermostat Calibration — Room 204', desc: 'Replace digital wall sensor and test cooling loop', type: 'MAINTENANCE', status: 'IN_PROGRESS', priority: 'URGENT', roomNum: '204', empId: mntEmp?.id, dueDays: 0 },
      { title: 'Presidential Suite Welcome Set-Up', desc: 'Chilled champagne bucket and floral arrangement', type: 'ROOM_SERVICE', status: 'COMPLETED', priority: 'HIGH', roomNum: '401', empId: recEmp?.id, dueDays: -1 },
    ]
    for (const t of taskDefs) {
      await prisma.task.create({
        data: {
          title: t.title,
          description: t.desc,
          type: t.type,
          status: t.status,
          priority: t.priority,
          roomId: t.roomNum ? sh01RoomsByNumber[t.roomNum]?.id : undefined,
          assignedTo: t.empId,
          createdBy: saId,
          dueDate: addDays(today, t.dueDays),
          propertyId: sh01.id,
        },
      })
    }
  }

  const assetCount = await prisma.asset.count({ where: { propertyId: sh01.id } })
  if (assetCount === 0) {
    const chiller = await prisma.asset.create({
      data: { name: 'Central HVAC Chiller Plant A', category: 'HVAC', location: 'Rooftop Mechanical Bay', serialNumber: 'TRN-8840-CH', status: 'OPERATIONAL', propertyId: sh01.id },
    })
    const elevator = await prisma.asset.create({
      data: { name: 'Main Guest Elevator #1', category: 'ELEVATOR', location: 'Atrium Core', serialNumber: 'OTIS-4029-EL', status: 'MAINTENANCE_REQUIRED', propertyId: sh01.id },
    })
    await prisma.maintenanceSchedule.createMany({
      data: [
        { assetId: chiller.id, taskName: 'Quarterly Coil & Pressure Inspection', frequencyDays: 90, lastRun: addDays(today, -30), nextRun: addDays(today, 60), assignedToRole: 'MAINTENANCE', propertyId: sh01.id },
        { assetId: elevator.id, taskName: 'Monthly Safety Brake & Cable Audit', frequencyDays: 30, lastRun: addDays(today, -28), nextRun: addDays(today, 2), assignedToRole: 'MAINTENANCE', propertyId: sh01.id },
      ],
    })
    await prisma.inspectionLog.create({
      data: { assetId: chiller.id, technicianName: 'Rohan Wijesinghe', status: 'PASSED', notes: 'Glycol loop nominal at 6.8°C supply', propertyId: sh01.id },
    })
    await prisma.maintenanceWorkOrder.createMany({
      data: [
        { roomId: sh01RoomsByNumber['204'].id, assetId: chiller.id, issue: 'Room 204 thermostat fault code E4 — Urgent inspection', status: 'IN_PROGRESS', propertyId: sh01.id },
        { assetId: elevator.id, issue: 'Elevator #1 floor-3 leveling recalibration scheduled', status: 'OPEN', propertyId: sh01.id },
        { roomId: sh01RoomsByNumber['102'].id, issue: 'Balcony door seal lubricated and verified', status: 'RESOLVED', propertyId: sh01.id },
      ],
    })
  }

  const incidentCount = await prisma.incident.count()
  if (incidentCount === 0) {
    await prisma.incident.createMany({
      data: [
        {
          title: 'Room 204 HVAC Compressor Fault',
          category: 'INFRASTRUCTURE',
          severity: 'CRITICAL',
          status: 'OPEN',
          owner: 'Engineering Duty',
          slaMinutesRemaining: 45,
          message: 'Room 204 climate zone offline — guest relocated to Room 203 pending thermistor swap.',
        },
        {
          title: 'VIP Platinum Arrival — Presidential Suite 401',
          category: 'VIP_SERVICE',
          severity: 'HIGH',
          status: 'OPEN',
          owner: 'Front Desk Lead',
          slaMinutesRemaining: 90,
          message: 'Confirm chauffeur dispatch and allergy-verified welcome platter prior to 14:00 arrival.',
        },
      ],
    })
  }

  // Channel Manager Connections
  const providerBcom = await prisma.channelProvider.upsert({
    where: { code: 'BOOKING_COM' },
    update: {},
    create: { code: 'BOOKING_COM', name: 'Booking.com' },
  })
  const providerAgoda = await prisma.channelProvider.upsert({
    where: { code: 'AGODA' },
    update: {},
    create: { code: 'AGODA', name: 'Agoda YCS' },
  })
  const connCount = await prisma.channelConnection.count({ where: { propertyId: sh01.id } })
  if (connCount === 0) {
    const conn = await prisma.channelConnection.create({
      data: {
        providerId: providerBcom.id,
        propertyId: sh01.id,
        environment: 'PRODUCTION',
        status: 'HEALTHY',
        lastSyncAt: now,
        lastSuccessAt: now,
      },
    })
    await prisma.channelRoomMapping.create({
      data: {
        connectionId: conn.id,
        localRoomTypeId: sh01Types['Deluxe Ocean View'].id,
        externalRoomId: 'BCOM-DLX-9012',
        syncAvailability: true,
      },
    })
    await prisma.channelSyncEvent.create({
      data: {
        connectionId: conn.id,
        eventType: 'AVAILABILITY_PUSH',
        entityType: 'ROOM',
        direction: 'OUTBOUND',
        status: 'SUCCESS',
        completedAt: now,
      },
    })
    await prisma.channelConnection.create({
      data: {
        providerId: providerAgoda.id,
        propertyId: sh01.id,
        environment: 'PRODUCTION',
        status: 'HEALTHY',
        lastSyncAt: now,
        lastSuccessAt: now,
      },
    })
  }

  // Resort Facilities, Experiences & Guest Feedback
  const facCount = await prisma.resortFacility.count({ where: { propertyId: sh01.id } })
  if (facCount === 0) {
    const spa = await prisma.resortFacility.create({
      data: {
        name: 'Aurelia Botanical Spa',
        type: 'SPA',
        subtitle: 'Holistic Ayurvedic & Hot Stone Sanctuary',
        operatingHours: '08:00-21:00',
        status: 'ACTIVE',
        featured: true,
        propertyId: sh01.id,
      },
    })
    await prisma.resortFacility.create({
      data: {
        name: 'Skyline Infinity Pool',
        type: 'POOL',
        subtitle: 'Heated rooftop salt-water infinity deck',
        operatingHours: '06:30-22:00',
        status: 'ACTIVE',
        featured: true,
        propertyId: sh01.id,
      },
    })
    await prisma.resortBooking.create({
      data: {
        facilityId: spa.id,
        guestId: demoGuest.id,
        startTime: atTime(addDays(today, 1), 16, 0),
        endTime: atTime(addDays(today, 1), 17, 30),
        status: 'CONFIRMED',
        notes: '90-min Deep Tissue Signature Ritual',
      },
    })
  }

  const fbCount = await prisma.feedback.count()
  if (fbCount === 0) {
    await prisma.feedback.createMany({
      data: [
        { userId: elenaGuest.id, targetType: 'HOTEL', rating: 5, overallRating: 5, serviceRating: 5, cleanlinessRating: 5, valueRating: 5, title: 'Seamless VIP Check-In & Ocean Suite', comment: 'Impeccable butler service and stunning sunset views from Suite 401.', verified: true },
        { userId: demoGuest.id, targetType: 'HOTEL', rating: 5, overallRating: 5, serviceRating: 5, cleanlinessRating: 5, valueRating: 4, title: 'Quiet rooms & ultra-fast room service', comment: 'Great workspace ergonomics and culinary team accommodated dietary requests quickly.', verified: true },
      ],
    })
  }

  const auditCount = await prisma.auditLog.count()
  if (auditCount === 0) {
    const adminId = usersByEmail['superadmin@hotel.xonitspace.com'].id
    await prisma.auditLog.createMany({
      data: [
        { userId: adminId, actor: 'superadmin@hotel.xonitspace.com', action: 'SYSTEM_CLUSTER_BOOTSTRAP', resource: 'Property', resourceId: sh01.id, details: { property: 'SH01', domain: 'hotel.xonitspace.com' }, createdAt: addDays(today, -1) },
        { userId: adminId, actor: 'superadmin@hotel.xonitspace.com', action: 'NIGHT_AUDIT_COMPLETED', resource: 'NightAuditLog', details: { businessDate: addDays(today, -1).toISOString().slice(0, 10), totalRevenue: 2140 }, createdAt: addDays(today, -1) },
        { userId: usersByEmail['reception@hotel.xonitspace.com'].id, actor: 'reception@hotel.xonitspace.com', action: 'BOOKING_CHECK_IN', resource: 'Booking', details: { room: '401', guest: 'Elena Rostova' }, createdAt: now },
      ],
    })
  }

  console.log('\n🎉 Complete sample production dataset seeded successfully!')
}

main()
  .catch((err) => {
    console.error('❌ Seed failed:', err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
