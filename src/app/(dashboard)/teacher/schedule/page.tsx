import { formatTime12 } from '@/lib/time-format'
import { createClient } from '@/lib/supabase/server'
import { serviceClient } from '@/lib/supabase/service'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import CopyLinkButton from '@/components/CopyLinkButton'
import { meetingLinkOf, selectWithMeetingLink } from '@/lib/meeting-link'

export const dynamic = 'force-dynamic'

const DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const zoomOf = (n: string | null) => (n ? (n.match(/ZOOM=(\S+)/) || [])[1] || null : null)
const plain = (n: string | null) => (n ? n.replace(/\s*\|?\s*ZOOM=\S+/, '').trim() : '')

export default async function TeacherSchedulePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: teacher } = await supabase.from('teachers').select('id, name').eq('profile_id', user.id).maybeSingle()

  let entries: any[] = []
  let hasLinkColumn = true
  if (teacher) {
    const cols = (withLink: boolean) =>
      `id, day_of_week, session_date, start_time, duration_minutes, status, notes${withLink ? ', meeting_url' : ''}, students(name, code, phone)`
    const r = await selectWithMeetingLink<any>((withLink) =>
      serviceClient()
        .from('schedule_entries')
        .select(cols(withLink))
        .eq('teacher_id', teacher.id)
        .order('day_of_week')
        .order('start_time')
        .limit(500)
    )
    entries = r.rows
    hasLinkColumn = r.hasColumn
  }
  // كام طالب على نفس الرابط — الموعد اللي فيه أكتر من طالب بيشاركوا نفس اللينك
  const linkCounts = new Map<string, number>()
  for (const e of entries) {
    const l = meetingLinkOf(e, hasLinkColumn)
    if (l) linkCounts.set(l, (linkCounts.get(l) || 0) + 1)
  }

  // اليوم بتوقيت القاهرة — لو الجمعة تظهر مواعيد الجمعة تلقائي
  const cairoNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Cairo' }))
  const todayDow = cairoNow.getDay()
  const todayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())

  // مواعيد اليوم فقط (أسبوعي بنفس يوم الأسبوع أو بتاريخ اليوم)
  const todaySessions = entries.filter((e) => {
    if (e.session_date && String(e.session_date).slice(0, 10) === todayStr) return true
    if (e.day_of_week != null && Number(e.day_of_week) === todayDow) {
      if (!e.session_date) return true
      return Number(e.day_of_week) === todayDow
    }
    return false
  })

  const byDay = new Map<number, any[]>()
  for (const e of entries) {
    let d: number | null = e.day_of_week != null ? Number(e.day_of_week) : null
    if (d == null && e.session_date) {
      d = new Date(String(e.session_date).slice(0, 10) + 'T12:00:00').getDay()
    }
    if (d == null || d < 0 || d > 6) continue
    byDay.set(d, [...(byDay.get(d) || []), e])
  }

  function SessionCard({ e }: { e: any }) {
    const zoom = meetingLinkOf(e, hasLinkColumn)
    const shared = zoom ? linkCounts.get(zoom) || 1 : 0
    const student = e.students?.name || '—'
    const code = e.students?.code || ''
    return (
      <div className="card p-3.5 text-[13px]">
        <div className="flex justify-between items-start gap-2">
          <div>
            <p className="font-bold text-[14px]" style={{ color: '#00513c' }}>
              {student}
            </p>
            {code && (
              <p className="text-[11px]" style={{ color: '#6f7974' }}>
                {code}
              </p>
            )}
          </div>
          <span className="font-bold text-[15px]" style={{ color: '#176b52' }} dir="ltr">
            {formatTime12(e.start_time)}
          </span>
        </div>
        <div className="mt-2 text-[12px] space-y-0.5" style={{ color: '#3f4944' }}>
          <p>
            <b>المدة:</b> {e.duration_minutes || 30} دقيقة
          </p>
          {e.session_date && (
            <p>
              <b>التاريخ:</b> {String(e.session_date).slice(0, 10)}
            </p>
          )}
          {e.status && (
            <p>
              <b>الحالة:</b> {e.status}
            </p>
          )}
          {plain(e.notes) && (
            <p>
              <b>تفاصيل:</b> {plain(e.notes)}
            </p>
          )}
        </div>
        {zoom ? (
          <div className="mt-2 flex items-center gap-2 flex-wrap">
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
          </div>
        ) : (
          <p className="text-[11px] mt-2" style={{ color: '#8b968f' }}>
            مفيش رابط لسه — الإشراف بيضيفه من المواعيد الثابتة
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="min-h-dvh max-w-lg mx-auto p-4 pb-20" style={{ background: '#eefdf6' }}>
      <Link href="/teacher" className="text-[13px]" style={{ color: '#176b52' }}>
        ← رجوع
      </Link>
      <h1 className="text-[18px] font-bold mt-2">جدولي</h1>
      <p className="text-[12px] mt-1" style={{ color: '#6f7974' }}>
        ديناميكي: النهاردة {DAYS[todayDow]} — تظهر مواعيد {DAYS[todayDow]} تلقائي
      </p>

      <section className="mt-4">
        <h2 className="text-[14px] font-bold mb-2" style={{ color: '#00513c' }}>
          اليوم — {DAYS[todayDow]} {todayStr}
        </h2>
        {todaySessions.length === 0 ? (
          <p className="card p-4 text-center text-[13px]" style={{ color: '#6f7974' }}>
            مفيش حصص مجدولة النهاردة
          </p>
        ) : (
          <div className="space-y-2">
            {todaySessions
              .sort((a, b) => String(a.start_time || '').localeCompare(String(b.start_time || '')))
              .map((e) => (
                <SessionCard key={e.id + '-today'} e={e} />
              ))}
          </div>
        )}
      </section>

      <section className="mt-6">
        <h2 className="text-[14px] font-bold mb-2" style={{ color: '#00513c' }}>
          الجدول الأسبوعي
        </h2>
        <div className="space-y-4">
          {[0, 1, 2, 3, 4, 5, 6].map((d) => {
            const list = byDay.get(d) || []
            if (!list.length) return null
            return (
              <div key={d}>
                <h3
                  className="text-[13px] font-bold mb-1.5 px-1"
                  style={{ color: d === todayDow ? '#176b52' : '#3f4944' }}
                >
                  {DAYS[d]}
                  {d === todayDow ? ' · اليوم' : ''}
                  <span className="font-normal text-[11px]" style={{ color: '#6f7974' }}>
                    {' '}
                    ({list.length} حصة)
                  </span>
                </h3>
                <div className="space-y-2">
                  {list
                    .sort((a, b) => String(a.start_time || '').localeCompare(String(b.start_time || '')))
                    .map((e) => (
                      <SessionCard key={e.id} e={e} />
                    ))}
                </div>
              </div>
            )
          })}
          {entries.length === 0 && (
            <p className="card p-4 text-center text-[13px]" style={{ color: '#6f7974' }}>
              لا مواعيد ثابتة بعد — اطلب من الإشراف إضافة جدولك
            </p>
          )}
        </div>
      </section>
    </div>
  )
}
