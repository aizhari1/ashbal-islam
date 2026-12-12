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

function normRole(r: string) {
  return String(r || '')
    .trim()
    .toLowerCase()
}

/** مسارات عمل يومية — الإشراف والإدارة يدخلوها بدون أي منع */
function isOpenStaffPath(pathname: string): boolean {
  if (pathname.includes('session-desk')) return true
  if (pathname.includes('session-eval')) return true
  if (pathname.includes('teacher-absences')) return true
  if (pathname.includes('/admin/today')) return true
  if (pathname.includes('/admin/attended')) return true
  if (pathname.startsWith('/supervisor')) return true
  if (pathname.startsWith('/meeting')) return true
  const open = [
    '/admin/fixed-schedule',
    '/admin/schedule',
    '/admin/students',
    '/admin/student-hub',
    '/admin/certificates',
    '/admin/finance',
    '/admin/notes',
    '/admin/chat',
    '/admin/evaluations',
    '/admin/subscriptions-log',
    '/admin/edit-session',
    '/admin/sessions-detail',
    '/admin/session-settle',
    '/admin/teacher-eval',
    '/admin/bulk-fees',
    '/admin/families',
    '/admin/reports',
    '/admin/trials',
  ]
  return open.some((p) => pathname === p || pathname.startsWith(p + '/'))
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

    // مسارات مفتوحة للموظفين: لو فيه جلسة/كوكيز → سيّب يعدي (ما ترجعش الرئيسية)
    if (isOpenStaffPath(pathname)) {
      if (user || hasAuthCookie) {
        // حدّث كوكي الدور من البروفايل لو أمكن
        if (user) {
          try {
            const { data: profile } = await supabase
              .from('profiles')
              .select('role')
              .eq('id', user.id)
              .maybeSingle()
            const r = normRole(profile?.role || '')
            if (r) {
              supabaseResponse.cookies.set(ROLE_COOKIE, r, {
                maxAge: ROLE_MAX_AGE,
                sameSite: 'lax',
                path: '/',
                httpOnly: false,
              })
            }
          } catch {
            /* ignore */
          }
        }
        return supabaseResponse
      }
      // مفيش جلسة → لوجن
      if (!isPublic) {
        const redirectUrl = request.nextUrl.clone()
        redirectUrl.pathname = '/login'
        redirectUrl.search = ''
        return NextResponse.redirect(redirectUrl)
      }
    }

    const roleCookie = normRole(request.cookies.get(ROLE_COOKIE)?.value || '')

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

      // دائمًا نحدّث الدور من البروفايل (ما نعتمدش على كوكي قديم غلط)
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle()
        if (profile?.role) role = normRole(String(profile.role))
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
