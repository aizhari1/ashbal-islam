import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { serviceClient } from '@/lib/supabase/service'
import { todayKey } from '@/lib/dues'
import CopyLinkButton from '@/components/CopyLinkButton'
import { meetingLinkOf, selectWithMeetingLink } from '@/lib/meeting-link'

export const dynamic = 'force-dynamic'
const zoomOf = (n: string | null) => (n ? (n.match(/ZOOM=(\S+)/) || [])[1] || null : null)

export default async function TodayPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  let role = ''
  try {
    const { data: profile } = await serviceClient().from('profiles').select('role').eq('id', user.id).maybeSingle()
    role = profile?.role || ''
  } catch {
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
    role = profile?.role || ''
  }
  if (role && !['admin', 'supervisor'].includes(role)) redirect(role === 'teacher' ? '/teacher' : '/login')
  if (!role) role = 'supervisor'

  const today = todayKey()
  const [y, m, d] = today.split('-').map(Number)
  const dow = new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay()

  let sb: any
  try {
    sb = serviceClient()
  } catch {
    sb = supabase
  }

  const cols = (withLink: boolean) =>
    `id, start_time, duration_minutes, notes${withLink ? ', meeting_url' : ''}, student_id, students(name, code), teachers(name)`
  const [schedule, { data: done }] = await Promise.all([
    selectWithMeetingLink<any>((withLink) =>
      sb.from('schedule_entries').select(cols(withLink)).eq('day_of_week', dow).order('start_time').limit(500)
    ),
    sb.from('attendance').select('student_id, status').eq('session_date', today),
  ])
  const entries = schedule.rows
  const hasLinkColumn = schedule.hasColumn
  // كام طالب على نفس الرابط
  const linkCounts = new Map<string, number>()
  for (const e of entries) {
    const l = meetingLinkOf(e, hasLinkColumn)
    if (l) linkCounts.set(l, (linkCounts.get(l) || 0) + 1)
  }
  const status = new Map((done || []).map((a: any) => [a.student_id, a.status]))
  const finished = (entries || []).filter((e: any) => status.has(e.student_id)).length
  const isSupervisor = role === 'supervisor'
  const back = isSupervisor ? '/supervisor' : '/admin'
  // الإشراف → مسار تحت /supervisor عشان ما يتقطعش من middleware الإدارة
  const hubBase = isSupervisor ? '/supervisor/student-hub' : '/admin/student-hub'

  return (
    <div className="min-h-dvh bg-[#eefdf6] max-w-lg mx-auto pb-12">
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href={back} className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined">arrow_forward</span>
        </Link>
        <div>
          <h1 className="text-[16px] font-bold">مواعيد حلقات اليوم</h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            {finished}/{(entries || []).length} مسجّلة اليوم
          </p>
        </div>
      </header>

      <main className="px-4 space-y-2">
        {(entries || []).map((e: any) => {
          const st = status.get(e.student_id) as string | undefined
          const zoom = meetingLinkOf(e, hasLinkColumn)
          const shared = zoom ? linkCounts.get(zoom) || 1 : 0
          const time = (e.start_time || '').slice(0, 5) || ''
          const studentId = e.student_id || ''
          return (
            <div key={e.id} className="card p-3 text-[13px]">
              <Link href={studentId ? `/admin/session-desk?student=${studentId}&time=${encodeURIComponent(time)}` : hubBase} className="block">
                <div className="flex justify-between items-start gap-2">
                  <p className="font-bold text-[14px]">{e.students?.name || '—'}</p>
                  <span className="font-bold shrink-0" style={{ color: '#176b52' }} dir="ltr">
                    {time || '—'}
                  </span>
                </div>
                <p className="text-[11px] mt-0.5" style={{ color: '#6f7974' }}>
                  {e.teachers?.name || 'بدون معلم'} · {e.duration_minutes || 30} دقيقة
                  {e.students?.code ? ` · ${e.students.code}` : ''}
                </p>
                <div className="flex items-center justify-between mt-1.5">
                  {st ? (
                    <span className={st === 'حاضر' || st === 'متأخر' ? 'badge-ok' : 'badge-err'}>{st}</span>
                  ) : (
                    <span className="badge-warn">لم تُسجَّل</span>
                  )}
                  <span className="text-[12px] font-semibold" style={{ color: '#176b52' }}>
                    تقييم الحلقة · حضور · غياب ›
                  </span>
                </div>
              </Link>
              <div className="flex gap-2 items-center flex-wrap mt-1.5">
                {zoom ? (
                  <>
                    <a
                      href={zoom}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[12px] font-bold px-3 py-1.5 rounded-full text-white"
                      style={{ background: '#176b52' }}
                    >
                      فتح الحلقة ↗
                    </a>
                    <CopyLinkButton url={zoom} />
                    {shared > 1 && (
                      <span className="text-[10px]" style={{ color: '#6f7974' }}>
                        رابط واحد لـ {shared} طلاب
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-[11px]" style={{ color: '#8b968f' }}>
                    مفيش رابط لسه
                  </span>
                )}
              </div>
            </div>
          )
        })}

        {(!entries || entries.length === 0) && (
          <p className="card p-6 text-center text-[13px]" style={{ color: '#6f7974' }}>
            لا حصص مجدولة النهاردة
          </p>
        )}

        <Link href="/admin/fixed-schedule" className="btn-primary block text-center py-2.5 mt-3 text-[13px]">
          تعديل المواعيد الثابتة
        </Link>

        <div className="mt-4 space-y-1 pt-2" style={{ borderTop: '1px solid #cde8dc' }}>
          <Link href="/admin/session-eval" className="block text-center py-2.5 text-[14px] font-semibold" style={{ color: '#755b1b' }}>
            تقييم حصة المعلم
          </Link>
          <Link href="/admin/attended" className="block text-center py-2.5 text-[14px] font-semibold" style={{ color: '#176b52' }}>
            الحضور والتحضير (أرشيف الحصص)
          </Link>
          <Link href="/admin/teacher-absences" className="block text-center py-2.5 text-[14px] font-semibold" style={{ color: '#755b1b' }}>
            تسجيل غياب معلم
          </Link>
        </div>
      </main>
    </div>
  )
}
