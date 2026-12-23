import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { getBroadRole, getDefaultDashboardUrl } from '@/lib/rbac-utils'

// Centralized Route Protection Matrix
type RouteRule = { prefix: string; roles: string[]; permissions?: string[] };
const PROTECTED_ROUTES: RouteRule[] = [
  // 👑 SUPER ADMIN ONLY (SRE, Platform, Global)
  { prefix: '/admin/roles', roles: ['SUPER_ADMIN'], permissions: ['MANAGE_ROLES'] },
  { prefix: '/admin/audit-logs', roles: ['SUPER_ADMIN'], permissions: ['VIEW_REPORTS', 'MANAGE_ROLES'] },
  { prefix: '/api/audit-logs', roles: ['SUPER_ADMIN'], permissions: ['VIEW_REPORTS', 'MANAGE_ROLES'] },
  { prefix: '/admin/corporate', roles: ['SUPER_ADMIN'] }, // Global properties, Loyalty
  { prefix: '/admin/settings/integrations', roles: ['SUPER_ADMIN'] },

  // API equivalents for SUPER ADMIN ONLY
  { prefix: '/api/admin/roles', roles: ['SUPER_ADMIN'] },
  { prefix: '/api/admin/sre', roles: ['SUPER_ADMIN'] },
  { prefix: '/api/admin/settings/integrations', roles: ['SUPER_ADMIN'] },
  { prefix: '/api/admin/corporate/loyalty', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/admin/corporate', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/cms', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/api/admin/cms', roles: ['SUPER_ADMIN', 'MANAGER'] },

  // 🔴 MANAGER & SUPER ADMIN (Business Operations, HR, Finance)
  { prefix: '/admin/dashboard', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/hr', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/procurement', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/analytics', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/manager', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/yield', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/events', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/crm/corporate', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/crm/travel-agents', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/ota', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/accounting/night-audit', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/admin/settings', roles: ['SUPER_ADMIN', 'MANAGER'] }, // General system settings

  // 🔵 RECEPTIONIST (Front Office, Reservations, Billing, CRM, CRO)
  { prefix: '/admin/cro', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/admin/receptionist', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/admin/bookings', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/admin/pos', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/admin/accounting', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] }, // Folios
  { prefix: '/admin/resort', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/admin/crm', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] }, // Guest CRM

  // 🧹 HOUSEKEEPING & MAINTENANCE
  { prefix: '/admin/housekeeping', roles: ['SUPER_ADMIN', 'MANAGER', 'HOUSEKEEPING', 'MAINTENANCE'] },
  { prefix: '/mobile/housekeeping', roles: ['SUPER_ADMIN', 'MANAGER', 'HOUSEKEEPING'] },

  // 🔧 MAINTENANCE
  { prefix: '/admin/maintenance', roles: ['SUPER_ADMIN', 'MANAGER', 'MAINTENANCE', 'RECEPTIONIST'] },

  // 🟠 KITCHEN
  { prefix: '/kitchen', roles: ['SUPER_ADMIN', 'MANAGER', 'KITCHEN'] },
  { prefix: '/api/kitchen', roles: ['SUPER_ADMIN', 'MANAGER', 'KITCHEN'] },

  // SHARED & APIs
  { prefix: '/admin/tasks', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING', 'MAINTENANCE'] },
  { prefix: '/api/tasks', roles: ['GUEST', 'SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING', 'MAINTENANCE'] },
  { prefix: '/api/guest', roles: ['GUEST', 'SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/admin/events', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'KITCHEN', 'HOUSEKEEPING', 'MAINTENANCE'] },
  { prefix: '/api/admin/users', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/api/admin/settings/integrations', roles: ['SUPER_ADMIN'] },
  { prefix: '/api/settings', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/api/upload', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'KITCHEN'] },
  { prefix: '/api/admin/corporate/loyalty', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/admin/corporate', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/api/admin', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING', 'MAINTENANCE'] },
  { prefix: '/api/staff', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING', 'MAINTENANCE', 'KITCHEN'] },
  { prefix: '/api/housekeeping', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING'] },
  { prefix: '/api/folios', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/invoices', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/payments', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/incidents', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING', 'MAINTENANCE'] },
  { prefix: '/api/complaints', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING', 'MAINTENANCE'] },
  { prefix: '/admin/inventory', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING', 'MAINTENANCE', 'KITCHEN'] },
  { prefix: '/api/inventory', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING', 'MAINTENANCE', 'KITCHEN'] },
  { prefix: '/api/crm', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/accounting', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/room-types', roles: ['GUEST', 'SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'KITCHEN', 'HOUSEKEEPING', 'MAINTENANCE'] },
  { prefix: '/api/bookings', roles: ['GUEST', 'SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'KITCHEN'] },
  { prefix: '/api/restaurant', roles: ['GUEST', 'SUPER_ADMIN', 'MANAGER', 'KITCHEN', 'RECEPTIONIST'] },
  { prefix: '/api/pos', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'KITCHEN'] },
  { prefix: '/api/portals/b2b', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/api/analytics', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/api/night-audit', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/api/pricing', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/revenue', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/api/tape-chart', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/integrations', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/api/reservations', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/loyalty', roles: ['GUEST', 'SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { prefix: '/api/crs', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },

  // 🟢 GUEST SUITE & FALLBACKS
  { prefix: '/dashboard', roles: ['GUEST', 'SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/order', roles: ['GUEST', 'SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/dining', roles: ['GUEST', 'SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/my-bookings', roles: ['GUEST', 'SUPER_ADMIN', 'MANAGER'] },
  { prefix: '/profile', roles: ['GUEST', 'SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'KITCHEN', 'HOUSEKEEPING', 'MAINTENANCE'] },

  // GENERIC ADMIN FALLBACK (Blocks GUESTS/KITCHEN from randomly probing /admin/*)
  { prefix: '/admin', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING', 'MAINTENANCE'] },
].sort((a, b) => b.prefix.length - a.prefix.length)

export async function proxy(request: NextRequest) {
  // 0. Reject WebSocket upgrades to mitigate SSRF (CVE-2026-44578)
  const upgradeHeader = request.headers.get('upgrade')
  const connectionHeader = request.headers.get('connection')
  if (
    (upgradeHeader && upgradeHeader.toLowerCase() === 'websocket') ||
    (connectionHeader && connectionHeader.toLowerCase().includes('upgrade'))
  ) {
    return new NextResponse('WebSocket upgrades not allowed', { status: 400 })
  }

  const url = request.nextUrl
  const path = url.pathname

  // 0.5. CSRF Protection for state-changing internal Admin API requests (FAIL-CLOSED)
  //
  // SECURITY: Both Sec-Fetch-Site and Origin are REQUIRED.
  // Absence of either header is treated as a violation — classic HTML <form> CSRF
  // attacks omit Sec-Fetch-Site on older browsers and never send an Origin header.
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method) && path.startsWith('/api/admin')) {
    const secFetchSite = request.headers.get('sec-fetch-site')

    // Sec-Fetch-Site must be present AND same-origin/same-site
    if (!secFetchSite || (secFetchSite !== 'same-origin' && secFetchSite !== 'same-site')) {
      return NextResponse.json({ error: 'CSRF violation: Cross-origin or missing Sec-Fetch-Site header.' }, { status: 403 })
    }

    const origin = request.headers.get('origin')
    const host = request.headers.get('host')

    // Origin must be present for state-changing requests
    if (!origin) {
      return NextResponse.json({ error: 'CSRF violation: Origin header is required.' }, { status: 403 })
    }

    if (host) {
      try {
        const originHost = new URL(origin).host
        // Allow the configured NEXTAUTH_URL as a valid same-site origin (OAuth callbacks)
        const nextAuthHost = process.env.NEXTAUTH_URL ? new URL(process.env.NEXTAUTH_URL).host : null
        if (originHost !== host && originHost !== nextAuthHost) {
          return NextResponse.json({ error: 'CSRF violation: Origin mismatch.' }, { status: 403 })
        }
      } catch (e) {
        return NextResponse.json({ error: 'CSRF violation: Invalid Origin header.' }, { status: 403 })
      }
    }
  }

  const requestHeaders = new Headers(request.headers)
  const requestId = requestHeaders.get('x-request-id') ?? crypto.randomUUID()
  requestHeaders.set('x-request-id', requestId)

  // 1. Bypass Static Assets, Auth, and System Endpoints
  const isAuthPage = path.startsWith('/auth')
  const isUnauthorizedPage = path === '/unauthorized'

  if (
    path.startsWith('/_next') ||
    path.startsWith('/images') ||
    path.startsWith('/videos') ||
    path.startsWith('/favicon') ||
    path.startsWith('/icons') ||
    path === '/manifest.json' ||
    isAuthPage ||
    isUnauthorizedPage ||
    PUBLIC_API_PREFIXES.some(p => path.startsWith(p))
  ) {
    const response = NextResponse.next({
      request: { headers: requestHeaders }
    })
    response.headers.set('x-request-id', requestId)
    return response
  }

  // 2. Resolve Session
  let token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
    cookieName: 'next-auth.session-token'
  })
  if (!token && process.env.NODE_ENV === 'production') {
    token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET,
      cookieName: '__Secure-next-auth.session-token'
    })
  }

  // SECURITY (Fix 4): Treat an expired-but-present token as unauthenticated.
  if ((token as any)?.error === 'SessionExpired') {
    token = null
  }

  // Handle Root Redirect (Public web is disabled)
  if (path === '/') {
    if (token) {
      const rawRole = (token.roleName || token.role || 'SUPER_ADMIN') as string
      return NextResponse.redirect(new URL(getDefaultDashboardUrl(rawRole) || '/admin/dashboard', request.url))
    }
    return NextResponse.redirect(new URL('/auth/signin', request.url))
  }

  // 3. Enforce Authentication for ALL remaining /api routes (Default Deny)
  if (path.startsWith('/api') && !token) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }


  // 4. Identify applicable authorization rule
  const rule = PROTECTED_ROUTES.find(r => path.startsWith(r.prefix))

  if (rule) {
    // Check Authentication (for pages)
    if (!token) {
      return NextResponse.redirect(new URL('/auth/signin', request.url))
    }

    // Check Authorization
    const rawRole = (token.roleName || token.role || 'GUEST') as string
    const userRole = getBroadRole(rawRole)

    // Intelligent Routing: If staff hits guest dashboard, redirect them correctly
    if (path === '/dashboard' || path === '/dashboard/') {
      if (['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST', 'HOUSEKEEPING', 'MAINTENANCE', 'KITCHEN'].includes(userRole)) {
        return NextResponse.redirect(new URL(getDefaultDashboardUrl(rawRole), request.url))
      }
    }

    // Enforce Authorization
    const hasRole = rule.roles.includes(userRole);
    const userPermissions = (token.permissions as string[]) || [];
    const hasPermission = rule.permissions ? rule.permissions.some(p => userPermissions.includes(p)) : false;

    // A user is authorized if they have the broad role (fallback) OR the specific permission.
    // SUPER_ADMIN implicitly has access to everything in the dashboard.
    const isAuthorized = userRole === 'SUPER_ADMIN' || (rule.permissions ? hasPermission : hasRole);

    if (!isAuthorized) {
      const isApi = path.startsWith('/api')
      if (isApi) {
        return NextResponse.json({
          error: 'Forbidden',
          message: `Role [${userRole}] does not have permission to access this resource.`
        }, { status: 403 })
      }
      return NextResponse.redirect(new URL('/unauthorized', request.url))
    }
  } else {
    // FAIL CLOSED: Default Deny for omitted routes
    if (path.startsWith('/api')) {
      return NextResponse.json({ error: 'Forbidden', message: 'No authorization rule defined' }, { status: 403 })
    }
    return NextResponse.redirect(new URL('/auth/signin', request.url))
  }

  const finalResponse = NextResponse.next({
    request: { headers: requestHeaders }
  })
  finalResponse.headers.set('x-request-id', requestId)
  return finalResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|images|videos|uploads|favicon.ico|manifest.json|icons).*)',
  ],
}

// Routes that are explicitly PUBLIC and bypass middleware
const PUBLIC_API_PREFIXES = [
  '/api/auth',
  '/api/images',
  '/api/health',
  '/api/webhooks',
  '/api/channels/webhook',
  '/api/integrations/channel-manager',
  '/api/rooms',
  '/api/room-types',
  '/api/rooms/availability',
  '/api/rooms/check-availability',
  '/api/crs/availability',
  '/api/contact',
  '/api/settings/contact',
  '/api/faq',
  '/api/social-links',
  '/api/footer-links',
  '/api/chat/messages',
  '/api/performance/metrics',
  '/api/navigation',
  '/api/cms',
]
