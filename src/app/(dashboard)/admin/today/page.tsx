import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { serviceClient } from '@/lib/supabase/service'
import { todayKey } from '@/lib/dues'

export const dynamic = 'force-dynamic'
const roomOf = (id: string | number) => `ashbal-${String(id).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24)}`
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

  const [{ data: entries }, { data: done }] = await Promise.all([
    sb
      .from('schedule_entries')
      .select('id, start_time, duration_minutes, notes, student_id, students(name, code), teachers(name)')
      .eq('day_of_week', dow)
      .order('start_time')
      .limit(500),
    sb.from('attendance').select('student_id, status').eq('session_date', today),
  ])
  const status = new Map((done || []).map((a: any) => [a.student_id, a.status]))
  const finished = (entries || []).filter((e: any) => status.has(e.student_id)).length
  const isSupervisor = role === 'supervisor'
  const back = isSupervisor ? '/supervisor' : '/admin'
  // مسار الإشراف منفصل عشان الـ middleware ما يرجعش للرئيسية
  const deskBase = isSupervisor ? '/supervisor/session-desk' : '/admin/session-desk'
  const evalHref = isSupervisor ? '/admin/session-eval' : '/admin/session-eval'
  const attendedHref = '/admin/attended'
  const absenceHref = '/admin/teacher-absences'
  const fixedHref = '/admin/fixed-schedule'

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
          const zoom = zoomOf(e.notes)
          const time = (e.start_time || '').slice(0, 5) || ''
          const deskHref = `${deskBase}?student=${e.student_id}${time ? `&time=${encodeURIComponent(time)}` : ''}`
          return (
            <div key={e.id} className="card p-3 text-[13px]">
              <Link href={deskHref} className="block">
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
                    حضور المعلم والطالب · تقييم ›
                  </span>
                </div>
              </Link>
              <div className="flex gap-4 mt-1.5">
                <Link href={`/meeting/${roomOf(e.id)}`} className="text-[12px] font-semibold" style={{ color: '#176b52' }}>
                  دخول الحلقة داخل التطبيق
                </Link>
                {zoom && (
                  <a href={zoom} target="_blank" rel="noreferrer" className="text-[12px] font-semibold" style={{ color: '#755b1b' }}>
                    رابط خارجي ↗
                  </a>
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

        <Link href={fixedHref} className="btn-primary block text-center py-2.5 mt-3 text-[13px]">
          تعديل المواعيد الثابتة
        </Link>

        <div className="mt-4 space-y-1 pt-2" style={{ borderTop: '1px solid #cde8dc' }}>
          <Link href={evalHref} className="block text-center py-2.5 text-[14px] font-semibold" style={{ color: '#755b1b' }}>
            تقييم حصة المعلم
          </Link>
          <Link href={attendedHref} className="block text-center py-2.5 text-[14px] font-semibold" style={{ color: '#176b52' }}>
            الحضور والتحضير (أرشيف الحصص)
          </Link>
          <Link href={absenceHref} className="block text-center py-2.5 text-[14px] font-semibold" style={{ color: '#755b1b' }}>
            تسجيل غياب معلم
          </Link>
        </div>
      </main>
    </div>
  )
}
