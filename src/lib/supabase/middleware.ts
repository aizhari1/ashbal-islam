import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const ROLE_COOKIE = 'ashbal_role'
const ROLE_MAX_AGE = 60 * 60 * 24 * 30

function homeForRole(r: string) {
  if (r === 'teacher') return '/teacher'
  if (r === 'supervisor') return '/supervisor'
  if (r === 'parent') return '/parent'
  return '/admin'
}

/** أي مسار شغل يومي للإشراف — يعدي لو فيه جلسة */
function isStaffWorkPath(pathname: string): boolean {
  if (pathname.startsWith('/supervisor')) return true
  if (pathname.includes('session-desk')) return true
  if (pathname.includes('session-eval')) return true
  if (pathname.includes('session-settle')) return true
  if (pathname.includes('teacher-absences')) return true
  if (pathname.includes('teacher-eval')) return true
  if (pathname.includes('/admin/today')) return true
  if (pathname.includes('/admin/attended')) return true
  if (pathname.includes('/admin/students')) return true
  if (pathname.includes('/admin/student-hub')) return true
  if (pathname.includes('/admin/fixed-schedule')) return true
  if (pathname.includes('/admin/schedule')) return true
  if (pathname.includes('/admin/transfer')) return true
  if (pathname.includes('/admin/certificates')) return true
  if (pathname.includes('/admin/finance')) return true
  if (pathname.includes('/admin/notes')) return true
  if (pathname.includes('/admin/chat')) return true
  if (pathname.includes('/admin/evaluations')) return true
  if (pathname.includes('/admin/subscriptions-log')) return true
  if (pathname.includes('/admin/edit-session')) return true
  if (pathname.includes('/admin/sessions-detail')) return true
  if (pathname.includes('/admin/families')) return true
  if (pathname.includes('/admin/reports')) return true
  if (pathname.includes('/admin/trials')) return true
  if (pathname.includes('/admin/bulk-fees')) return true
  return false
}

function isAdminOnly(pathname: string): boolean {
  if (pathname === '/admin' || pathname === '/admin/') return true
  const blocked = [
    '/admin/users',
    '/admin/payroll',
    '/admin/cashbox',
    '/admin/income',
    '/admin/permissions',
    '/admin/landing',
    '/admin/features',
    '/admin/packages',
    '/admin/activity',
    '/admin/analytics',
    '/admin/monthly',
    '/admin/more',
    '/admin/settings',
    '/admin/courses',
  ]
  return blocked.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://bmemllsjduxlqmwnpfya.supabase.co'
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_LM3NJ51Ab6W1gLnE3fKxcQ_T0KOV0Ar'

  const pathname = request.nextUrl.pathname
  const isPublic =
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/auth') ||
    pathname.startsWith('/evaluate') ||
    pathname.startsWith('/student') ||
    pathname.startsWith('/app') ||
    pathname.startsWith('/meeting') ||
    pathname.startsWith('/api/student-portal') ||
    pathname.startsWith('/api/student-courses') ||
    pathname.startsWith('/api/course-subscribe') ||
    pathname.startsWith('/api/cron') ||
    pathname.startsWith('/api/cert-asset') ||
    pathname.startsWith('/certificate/')

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.match(/\.(ico|png|jpg|jpeg|svg|webp|css|js|woff2?)$/)
  ) {
    return supabaseResponse
  }

  try {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, {
              ...options,
              maxAge: options?.maxAge ?? ROLE_MAX_AGE,
              sameSite: 'lax',
              path: '/',
            })
          )
        },
      },
    })

    let user: { id: string } | null = null
    try {
      const { data } = await supabase.auth.getUser()
      user = data.user
    } catch {
      user = null
    }
    if (!user) {
      try {
        const { data } = await supabase.auth.getSession()
        user = data.session?.user ?? null
      } catch {
        user = null
      }
    }

    const hasAuthCookie = request.cookies
      .getAll()
      .some((c) => c.name.includes('auth-token') || c.name.startsWith('sb-'))
    const roleCookie = request.cookies.get(ROLE_COOKIE)?.value || ''

    // مسارات شغل الإشراف: لو فيه جلسة → عدّي مباشرة (ما ترجعش الرئيسية)
    if (isStaffWorkPath(pathname) && (user || hasAuthCookie)) {
      return supabaseResponse
    }

    if (!user && !isPublic) {
      if (hasAuthCookie || ['teacher', 'admin', 'supervisor', 'parent'].includes(roleCookie)) {
        return supabaseResponse
      }
      const redirectUrl = request.nextUrl.clone()
      redirectUrl.pathname = '/login'
      redirectUrl.search = ''
      return NextResponse.redirect(redirectUrl)
    }

    if (user && !isPublic) {
      let role = roleCookie

      const needsFreshRole =
        !role || !['admin', 'teacher', 'supervisor', 'parent'].includes(role)

      if (needsFreshRole) {
        try {
          const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .maybeSingle()
          if (profile?.role) role = String(profile.role)
          else if (!role) role = 'admin'
        } catch {
          if (!role) role = 'admin'
        }
        supabaseResponse.cookies.set(ROLE_COOKIE, role, {
          maxAge: ROLE_MAX_AGE,
          sameSite: 'lax',
          path: '/',
          httpOnly: false,
        })
      }

      const deny = () => {
        const redirectUrl = request.nextUrl.clone()
        redirectUrl.pathname = homeForRole(role)
        redirectUrl.search = ''
        const res = NextResponse.redirect(redirectUrl)
        res.cookies.set(ROLE_COOKIE, role, {
          maxAge: ROLE_MAX_AGE,
          sameSite: 'lax',
          path: '/',
        })
        return res
      }

      if (pathname.startsWith('/admin')) {
        if (role === 'admin') {
          // ok
        } else if (role === 'supervisor') {
          if (isAdminOnly(pathname)) return deny()
        } else {
          return deny()
        }
      }

      if (pathname.startsWith('/teacher') && role !== 'teacher' && role !== 'admin') {
        return deny()
      }

      if (pathname.startsWith('/supervisor') && role !== 'supervisor' && role !== 'admin') {
        return deny()
      }
    }
  } catch {
    return NextResponse.next({ request })
  }

  return supabaseResponse
}
