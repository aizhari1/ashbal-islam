import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { countSessionRatings, loadSessionRatings } from '@/lib/teacher-ratings'
import { fmtDate } from '@/lib/format'

export const dynamic = 'force-dynamic'

const CAM_COLOR: Record<string, string> = {
  'مفتوحة': '#176b52',
  'فتحت متأخر': '#b4762a',
  'جزئي': '#d49a35',
  'مغلقة': '#ba1a1a',
}

export default async function EvaluationsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!['admin', 'supervisor'].includes(String(profile?.role || ''))) redirect('/login')

  const [sessionRatings, sessionTotal, parentEvalsRes, adminEvalsRes] = await Promise.all([
    loadSessionRatings(supabase, { limit: 40 }),
    countSessionRatings(supabase),
    supabase
      .from('activity_log')
      .select('*')
      .eq('action', 'parent_evaluation')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('activity_log')
      .select('*')
      .eq('action', 'admin_teacher_eval')
      .order('created_at', { ascending: false })
      .limit(30),
  ])

  const parentEvals = parentEvalsRes.data || []
  const adminEvals = adminEvalsRes.data || []

  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-24" style={{ background: '#eefdf6' }}>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href="/admin" className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined">arrow_forward</span>
        </Link>
        <div>
          <h1 className="text-[16px] font-bold">التقييمات</h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            تقييم الحصص + الإدارة + أولياء الأمور
          </p>
        </div>
      </header>

      <main className="px-4 space-y-4">
        <div className="flex gap-2">
          <Link href="/evaluate" className="btn-primary flex-1 text-center py-2.5 text-[13px]">
            فورم ولي الأمر
          </Link>
          <Link href="/admin/session-eval" className="btn-gold flex-1 text-center py-2.5 text-[13px]">
            تقييم حصة
          </Link>
        </div>

        <section>
          <h2 className="text-[14px] font-bold mb-2">تقييمات الحصص ({sessionTotal})</h2>
          <p className="text-[11px] mb-2" style={{ color: '#6f7974' }}>
            كل تقييم سجّله الإشراف أو الإدارة لحصة معلم — الكاميرا والأداء والجودة والتفاعل
            {sessionTotal > sessionRatings.length
              ? ` · بترتيب الأحدث، وبيظهر ${sessionRatings.length} من ${sessionTotal}`
              : ''}
          </p>
          <p className="text-[11px] mb-2" style={{ color: '#6f7974' }}>
            الدرجة = متوسط الأداء والجودة
          </p>
          <div className="space-y-2">
            {sessionRatings.map((r) => (
              <div key={r.id} className="card p-3.5 text-[13px]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{r.teacherName}</p>
                    <p className="text-[11px]" style={{ color: '#6f7974' }}>
                      {r.studentName ? `${r.studentName} · ` : ''}
                      حصة {fmtDate(r.sessionDate || r.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}
                      {r.evaluatorName
                        ? ` · ${r.evaluatorRole === 'admin' ? 'إدارة' : 'إشراف'}: ${r.evaluatorName}`
                        : ''}
                    </p>
                  </div>
                  <span
                    className="text-[11px] font-bold rounded-lg px-2 py-1 shrink-0"
                    style={{ background: '#f2f7f4', color: CAM_COLOR[r.camera || ''] || '#6f7974' }}
                  >
                    كاميرا: {r.camera || '—'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 mt-2 pt-2 text-center" style={{ borderTop: '1px solid #e3efe8' }}>
                  {[
                    { l: 'أداء', v: r.performance },
                    { l: 'جودة', v: r.quality },
                    { l: 'تفاعل', v: r.interaction },
                    { l: 'الدرجة', v: r.score },
                  ].map((c) => (
                    <div key={c.l}>
                      <p className="text-[14px] font-bold" style={{ color: c.v == null ? '#8b968f' : '#176b52' }}>
                        {c.v == null ? '—' : `${c.v}/5`}
                      </p>
                      <p className="text-[10px]" style={{ color: '#6f7974' }}>
                        {c.l}
                      </p>
                    </div>
                  ))}
                </div>
                {r.hasWork ? (
                  <p className="text-[10px] mt-1" style={{ color: '#8b968f' }}>
                    الدرجة = نصف حصة ونصف عمل الطالب
                  </p>
                ) : (
                  r.score != null &&
                  r.performance != null &&
                  r.quality != null &&
                  Math.abs(r.score - Math.round(((r.performance + r.quality) / 2) * 10) / 10) > 0.1 && (
                    <p className="text-[10px] mt-1" style={{ color: '#8b968f' }}>
                      الدرجة المسجّلة من تقييم أقدم كان بيحسب معايير زيادة
                    </p>
                  )
                )}
                {r.extraCriteria.length > 0 && (
                  <p className="text-[11px] mt-2" style={{ color: '#755b1b' }}>
                    ومعاها في التقييم: {r.extraCriteria.map((c) => `${c.label} ${c.value}/5`).join(' · ')}
                  </p>
                )}
                {r.noteText && (
                  <p className="text-[12px] mt-2" style={{ color: '#3f4944' }}>
                    {r.noteText}
                  </p>
                )}
              </div>
            ))}
            {sessionRatings.length === 0 && (
              <p className="card p-4 text-center text-[13px]" style={{ color: '#6f7974' }}>
                مفيش تقييمات حصص بعد — من «تقييم حصة»
              </p>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-[14px] font-bold mb-2">تقييمات أولياء الأمور ({parentEvals.length})</h2>
          <div className="space-y-2">
            {parentEvals.map((e: any) => {
              const d = e.details || {}
              const answers = d.answers || {}
              return (
                <div key={e.id} className="card p-3.5 text-[13px]">
                  <p className="font-bold">{d.student_name || 'طالب'}</p>
                  <p className="text-[11px]" style={{ color: '#6f7974' }}>
                    {d.parent_name || 'ولي أمر'} · {d.month || ''} · {e.created_at?.slice(0, 10)}
                  </p>
                  <div className="mt-2 space-y-1">
                    {Object.entries(answers).map(([k, v]) => (
                      <p key={k} className="text-[11px]">
                        <span style={{ color: '#6f7974' }}>{k}:</span> {String(v)}
                      </p>
                    ))}
                  </div>
                </div>
              )
            })}
            {parentEvals.length === 0 && (
              <p className="card p-4 text-center text-[13px]" style={{ color: '#6f7974' }}>
                لا تقييمات بعد — شارك رابط /evaluate
              </p>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-[14px] font-bold mb-2">تقييمات الإدارة بالمعايير ({adminEvals.length})</h2>
          <div className="space-y-2">
            {adminEvals.map((e: any) => {
              const d = e.details || {}
              return (
                <div key={e.id} className="card p-3.5 text-[13px]">
                  <p className="font-bold">{d.teacher_name || d.supervisor_name || '—'}</p>
                  <p style={{ color: '#176b52' }}>
                    الدرجة: {Number(d.score || 0) > 0 ? `${Number(d.score).toFixed(1)}/5` : '—'}
                  </p>
                  {d.criteria && (
                    <p className="text-[11px]" style={{ color: '#6f7974' }}>
                      سرعة {d.criteria.speed ?? '—'} · التزام {d.criteria.commitment ?? '—'} · حضور{' '}
                      {d.criteria.attendance ?? '—'}
                    </p>
                  )}
                  {d.notes && (
                    <p className="text-[12px]" style={{ color: '#6f7974' }}>
                      {d.notes}
                    </p>
                  )}
                  <p className="text-[11px] mt-1" style={{ color: '#6f7974' }}>
                    {e.created_at?.slice(0, 10)}
                  </p>
                </div>
              )
            })}
            {adminEvals.length === 0 && (
              <p className="card p-4 text-center text-[13px]" style={{ color: '#6f7974' }}>
                مفيش تقييمات إدارة بالمعايير بعد
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
