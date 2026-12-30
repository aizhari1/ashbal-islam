import { serviceClient } from '@/lib/supabase/service'
import { todayKey } from '@/lib/dues'
import { sendPushToUser } from '@/lib/push'

export type NotifKind =
  | 'missed_session'
  | 'today_sessions'
  | 'before_session'
  | 'admin'
  | 'system'
  | 'dues'
  | 'chat'

export type AppNotification = {
  id: string
  user_id: string
  kind: string
  title: string
  body: string
  url: string | null
  dedupe_key: string | null
  read_at: string | null
  created_at: string
}

export function cairoDayOfWeek(d = new Date()): number {
  const cairo = new Date(d.toLocaleString('en-US', { timeZone: 'Africa/Cairo' }))
  return cairo.getDay()
}

export function cairoNowParts(d = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]))
  const hour = Number(parts.hour)
  const minute = Number(parts.minute)
  const date = `${parts.year}-${parts.month}-${parts.day}`
  return { hour, minute, date, minutesOfDay: hour * 60 + minute }
}

function parseTimeToMinutes(t: string | null): number | null {
  if (!t) return null
  const m = String(t).match(/(\d{1,2}):(\d{2})/)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

/** إنشاء إشعار مع منع التكرار + Push خارجي عند الإنشاء */
export async function createNotification(input: {
  userId: string
  kind: NotifKind | string
  title: string
  body: string
  url?: string | null
  dedupeKey?: string | null
}) {
  const sb = serviceClient()
  if (input.dedupeKey && !input.dedupeKey.startsWith('chat:')) {
    const { data: existing } = await sb
      .from('notifications')
      .select('id')
      .eq('user_id', input.userId)
      .eq('dedupe_key', input.dedupeKey)
      .maybeSingle()
    if (existing?.id) return { id: existing.id, created: false }
  }
  const { data, error } = await sb
    .from('notifications')
    .insert({
      user_id: input.userId,
      kind: input.kind,
      title: input.title,
      body: input.body,
      url: input.url ?? null,
      dedupe_key: input.dedupeKey ?? null,
    })
    .select('id')
    .maybeSingle()
  if (error) {
    if (/duplicate|unique/i.test(error.message) && input.dedupeKey) {
      return { id: null, created: false }
    }
    throw new Error(error.message)
  }

  // Push: حصص مهمة + رسائل الشات
  if (
    input.kind === 'missed_session' ||
    input.kind === 'today_sessions' ||
    input.kind === 'before_session' ||
    input.kind === 'chat' ||
    input.kind === 'dues'
  ) {
    try {
      await sendPushToUser(input.userId, {
        title: input.title,
        body: input.body,
        url: input.url || undefined,
      })
    } catch {
      /* ignore push errors */
    }
  }

  return { id: data?.id || null, created: true }
}

export async function listUserNotifications(userId: string, limit = 50) {
  const sb = serviceClient()
  const { data, error } = await sb
    .from('notifications')
    .select('id, user_id, kind, title, body, url, dedupe_key, read_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw new Error(error.message)
  return (data || []) as AppNotification[]
}

export async function countUnread(userId: string) {
  const sb = serviceClient()
  const { count, error } = await sb
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null)
  if (error) throw new Error(error.message)
  return count || 0
}

/** تذكيرات حصص المعلمين — منطق موجود سابقًا */
export async function generateTeacherSessionReminders() {
  const sb = serviceClient()
  const today = todayKey()
  const dow = cairoDayOfWeek()
  const { minutesOfDay } = cairoNowParts()
  const stats = { todaySummaries: 0, missed: 0, upcoming: 0, teachers: 0, pushed: 0 }

  const { data: entries, error } = await sb
    .from('schedule_entries')
    .select(
      'id, teacher_id, student_id, day_of_week, session_date, start_time, duration_minutes, students(name, code), teachers(id, name, profile_id)'
    )
    .or(`day_of_week.eq.${dow},session_date.eq.${today}`)
    .limit(2000)
  if (error) throw new Error(error.message)

  const todayEntries = (entries || []).filter((e: any) => {
    if (e.session_date) return e.session_date === today
    return Number(e.day_of_week) === dow
  })

  const byTeacher = new Map<string, any[]>()
  for (const e of todayEntries) {
    const tid = e.teacher_id || e.teachers?.id
    if (!tid) continue
    if (!byTeacher.has(tid)) byTeacher.set(tid, [])
    byTeacher.get(tid)!.push(e)
  }
  stats.teachers = byTeacher.size

  for (const [, list] of byTeacher) {
    const profileId = list[0]?.teachers?.profile_id
    if (!profileId) continue

    // ملخص اليوم
    const names = list
      .map((e: any) => e.students?.name)
      .filter(Boolean)
      .slice(0, 5)
    await createNotification({
      userId: profileId,
      kind: 'today_sessions',
      title: `حصص اليوم: ${list.length}`,
      body: names.length ? names.join(' · ') : 'راجع جدولك',
      url: '/teacher/schedule',
      dedupeKey: `today_sessions:${profileId}:${today}`,
    })
    stats.todaySummaries++

    for (const e of list) {
      const start = parseTimeToMinutes(e.start_time)
      if (start == null) continue
      const studentName = e.students?.name || 'طالب'
      // قبل الحصة بـ 20 دقيقة (نافذة 20→5 دقايق عشان لو الجدولة الخارجية فاتت دورة)
      if (minutesOfDay >= start - 20 && minutesOfDay < start - 5) {
        await createNotification({
          userId: profileId,
          kind: 'before_session',
          title: 'حصة بعد قليل',
          body: `${studentName} · ${(e.start_time || '').slice(0, 5)}`,
          url: '/teacher/session',
          dedupeKey: `before:${e.id}:${today}`,
        })
        stats.upcoming++
      }
      // فاتت الحصة
      if (minutesOfDay > start + (e.duration_minutes || 30)) {
        await createNotification({
          userId: profileId,
          kind: 'missed_session',
          title: 'حصة لم تُسجَّل؟',
          body: `${studentName} · ${(e.start_time || '').slice(0, 5)}`,
          url: '/teacher/session',
          dedupeKey: `missed:${e.id}:${today}`,
        })
        stats.missed++
      }
    }
  }

  return stats
}
