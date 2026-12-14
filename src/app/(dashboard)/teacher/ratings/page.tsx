import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  average,
  cameraRate,
  loadAdminRatings,
  loadParentRatings,
  loadSessionRatings,
  loadSupervisionPoints,
  type SessionRating,
} from '@/lib/teacher-ratings'
import { fmtDate } from '@/lib/format'

export const dynamic = 'force-dynamic'

const CAM_COLOR: Record<string, string> = {  'مفتوحة': '#176b52',
  'فتحت متأخر': '#b4762a',
  'جزئي': '#d49a35',
  'مغلقة': '#ba1a1a',
}

/** ملف المعلم المرتبط بالحساب — بالـ profile_id، وإلا بكود الحساب */
async function resolveTeacher(sb: SupabaseClient, userId: string): Promise<{ id: string; name: string } | null> {
  const { data: byProfile } = await sb.from('teachers').select('id, name').eq('profile_id', userId).maybeSingle()
  if (byProfile) return byProfile as { id: string; name: string }
  const { data: prof } = await sb.from('profiles').select('code').eq('id', userId).maybeSingle()
  const code = String((prof as any)?.code || '').trim()
  if (!code) return null
  const { data: byCode } = await sb.from('teachers').select('id, name').eq('code', code).maybeSingle()
  return (byCode as { id: string; name: string }) || null
}

function Crit({ label, value }: { label: string; value: number | null }) {  return (
    <div className="text-center">
      <p className="text-[15px] font-bold" style={{ color: value == null ? '#8b968f' : '#176b52' }}>
        {value == null ? '—' : `${value}/5`}
      </p>
      <p className="text-[10px]" style={{ color: '#6f7974' }}>
        {label}
      </p>
    </div>
  )
}

function RatingCard({ r }: { r: SessionRating }) {
  // الدرجة اللي بنسجّلها = متوسط الأداء والجودة. التقييمات القديمة (من نسخة تانية)
  // اتخزنت فيها معايير زيادة، فبنقول كده بس في الحالة اللي الأرقام مش متطابقة.
  const perfQual =
    r.performance != null && r.quality != null
      ? Math.round(((r.performance + r.quality) / 2) * 10) / 10
      : null
  const scoreMismatch = r.score != null && perfQual != null && Math.abs(r.score - perfQual) > 0.1
  return (
    <div className="card p-3 text-[13px]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold truncate">{r.studentName || 'بدون طالب محدد'}</p>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            حصة {fmtDate(r.sessionDate || r.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}
            {r.evaluatorName ? ` · ${r.evaluatorRole === 'admin' ? 'إدارة' : 'إشراف'}: ${r.evaluatorName}` : ''}
          </p>
        </div>
        <span
          className="text-[11px] font-bold rounded-lg px-2 py-1 shrink-0"
          style={{ background: '#f2f7f4', color: CAM_COLOR[r.camera || ''] || '#6f7974' }}
        >
          كاميرا: {r.camera || '—'}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1 mt-2 pt-2" style={{ borderTop: '1px solid #e3efe8' }}>
        <Crit label="أداء" value={r.performance} />
        <Crit label="جودة" value={r.quality} />
        <Crit label="تفاعل" value={r.interaction} />
        <Crit label="الدرجة" value={r.score} />
      </div>
      {r.hasWork ? (
        <p className="text-[10px] mt-1" style={{ color: '#8b968f' }}>
          الدرجة = نصف حصة ونصف عمل الطالب
        </p>
      ) : (
        scoreMismatch && (
          <p className="text-[10px] mt-1" style={{ color: '#8b968f' }}>
            الدرجة المسجّلة هنا من تقييم أقدم كان بيحسب معايير زيادة، مش متوسط الأداء والجودة
          </p>
        )
      )}
      {r.extraCriteria.length > 0 && (
        <p className="text-[11px] mt-2" style={{ color: '#755b1b' }}>
          ومعاها في التقييم: {r.extraCriteria.map((c) => `${c.label} ${c.value}/5`).join(' · ')}
        </p>
      )}
      {r.noteText && (
        <p className="text-[12px] mt-1" style={{ color: '#3f4944' }}>
          {r.noteText}
        </p>
      )}
    </div>
  )
}

export default async function TeacherRatingsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const resolved = await resolveTeacher(supabase, user.id)
  const teacher = resolved

  if (!teacher) {
    return (
      <div className="min-h-dvh max-w-lg mx-auto p-4" style={{ background: '#eefdf6' }}>
        <Link href="/teacher" className="text-[13px]" style={{ color: '#176b52' }}>
          ← رجوع
        </Link>
        <h1 className="text-[18px] font-bold mt-2">تقييمي</h1>
        <p className="card p-4 text-[13px] mt-3" style={{ color: '#6f7974' }}>
          مفيش ملف معلم مرتبط بحسابك، فمفيش تقييمات تتعرض. تواصل مع الإدارة.
        </p>
      </div>
    )
  }

  const { data: mine } = await supabase.from('students').select('id').eq('teacher_id', teacher.id)
  const studentIds = (mine || []).map((s: any) => s.id)

  const [sessions, adminRatings, supPoints, parentRatings] = await Promise.all([
    loadSessionRatings(supabase, { teacherId: teacher.id, limit: 40 }),
    loadAdminRatings(supabase, teacher.id),
    loadSupervisionPoints(supabase, teacher.id),
    loadParentRatings(supabase, studentIds),
  ])

  const avgSession = average(sessions.map((r) => r.score))
  const cam = cameraRate(sessions)
  const avgPerf = average(sessions.map((r) => r.performance))
  const avgQual = average(sessions.map((r) => r.quality))
  const avgInter = average(sessions.map((r) => r.interaction))
  const SCORE: Record<string, number> = { 'ممتاز': 5, 'جيد جداً': 4, 'جيد': 3, 'مقبول': 2, 'ضعيف': 1 }
  const avgParent = average(parentRatings.map((e) => SCORE[e.answers?.q2]))
  const hasAny = sessions.length > 0 || adminRatings.length > 0 || parentRatings.length > 0

  return (
    <div className="min-h-dvh max-w-lg mx-auto p-4 pb-16" style={{ background: '#eefdf6' }}>
      <Link href="/teacher" className="text-[13px]" style={{ color: '#176b52' }}>
        ← رجوع
      </Link>
      <h1 className="text-[18px] font-bold mt-2">تقييمي</h1>
      <p className="text-[12px] mt-1" style={{ color: '#6f7974' }}>
        كل تقييم اتسجل عليك — من الإشراف والإدارة وأولياء الأمور
      </p>

      {!hasAny && (
        <p className="card p-4 text-[13px] text-center mt-4" style={{ color: '#6f7974' }}>
          مفيش تقييمات مسجّلة عليك لسه.
        </p>
      )}

      {sessions.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <div className="card p-3 text-center">
              <p className="text-[22px] font-bold" style={{ color: '#176b52' }}>
                {avgSession == null ? '—' : avgSession.toFixed(1)}
              </p>
              <p className="text-[11px]" style={{ color: '#6f7974' }}>
                متوسط درجة الحصص (من 5)
              </p>
            </div>
            <div className="card p-3 text-center">
              <p className="text-[22px] font-bold" style={{ color: '#176b52' }}>
                {cam.rate == null ? '—' : `${cam.rate}%`}
              </p>
              <p className="text-[11px]" style={{ color: '#6f7974' }}>
                فتح الكاميرا ({cam.open}/{cam.total})
              </p>
            </div>
            <div className="card p-3 text-center">
              <p className="text-[22px] font-bold" style={{ color: '#176b52' }}>
                {sessions.length}
              </p>
              <p className="text-[11px]" style={{ color: '#6f7974' }}>
                عدد تقييمات الحصص
              </p>
            </div>
            <div className="card p-3 text-center">
              <p className="text-[16px] font-bold" style={{ color: '#176b52' }}>
                {avgInter == null ? 'مش مسجّل' : `${avgInter}/5`}
              </p>
              <p className="text-[11px]" style={{ color: '#6f7974' }}>
                متوسط التفاعل
              </p>
              {avgInter == null && (
                <p className="text-[9px] mt-0.5" style={{ color: '#8b968f' }}>
                  التقييمات القديمة مسجّلتش تفاعل
                </p>
              )}
            </div>
          </div>
          <p className="text-[11px] mt-2 text-center" style={{ color: '#6f7974' }}>
            أداء {avgPerf == null ? '—' : avgPerf} · جودة {avgQual == null ? '—' : avgQual} · تفاعل{' '}
            {avgInter == null ? '—' : avgInter}
          </p>

          <h2 className="text-[14px] font-bold mt-5 mb-1">تقييمات الحصص</h2>
          <p className="text-[11px] mb-2" style={{ color: '#6f7974' }}>
            كل تقييم سجّله الإشراف أو الإدارة لحصة معلم — الكاميرا والأداء والجودة والتفاعل
          </p>
          <div className="space-y-2">
            {sessions.map((r) => (
              <RatingCard key={r.id} r={r} />
            ))}
          </div>
        </>
      )}

      {adminRatings.length > 0 && (
        <>
          <h2 className="text-[14px] font-bold mt-6 mb-2">تقييم الإدارة بالمعايير</h2>
          <div className="space-y-2">
            {adminRatings.map((e) => (
              <div key={e.id} className="card p-3 text-[13px]">
                <p style={{ color: '#176b52' }} className="font-bold">
                  الدرجة: {e.score == null ? '—' : `${e.score.toFixed(1)}/5`}
                </p>
                <p className="text-[11px]" style={{ color: '#6f7974' }}>
                  سرعة {e.criteria?.speed ?? '—'} · التزام {e.criteria?.commitment ?? '—'} · حضور{' '}
                  {e.criteria?.attendance ?? '—'}
                </p>
                {e.notes && (
                  <p className="text-[12px] mt-1" style={{ color: '#3f4944' }}>
                    {e.notes}
                  </p>
                )}
                <p className="text-[11px] mt-1" style={{ color: '#6f7974' }}>
                  {e.createdAt.slice(0, 10)}
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      {supPoints.length > 0 && (
        <>
          <h2 className="text-[14px] font-bold mt-6 mb-2">نقاط الإشراف</h2>
          <div className="space-y-2">
            {supPoints.map((e) => (
              <div key={e.id} className="card p-3 text-[13px]">
                <p className="font-bold" style={{ color: '#176b52' }}>
                  النقاط: {e.points == null ? '—' : e.points}
                </p>
                {e.notes && (
                  <p className="text-[12px]" style={{ color: '#3f4944' }}>
                    {e.notes}
                  </p>
                )}
                <p className="text-[11px]" style={{ color: '#6f7974' }}>
                  {e.month || ''} · {e.createdAt.slice(0, 10)}
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      <h2 className="text-[14px] font-bold mt-6 mb-2">تقييمات أولياء الأمور</h2>
      <div className="grid grid-cols-2 gap-2 mb-2">
        <div className="card p-3 text-center">
          <p className="text-[20px] font-bold" style={{ color: '#176b52' }}>
            {parentRatings.length}
          </p>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            عدد التقييمات
          </p>
        </div>
        <div className="card p-3 text-center">
          <p className="text-[20px] font-bold" style={{ color: '#176b52' }}>
            {avgParent == null ? '—' : `${avgParent.toFixed(1)}/5`}
          </p>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            متوسط أداء الحصة
          </p>
        </div>
      </div>
      <div className="space-y-2">
        {parentRatings.map((e) => (
          <div key={e.id} className="card p-3 text-[13px]">
            <p className="font-bold">
              {e.studentName}
              {e.parentName ? ` · ${e.parentName}` : ''}
            </p>
            <p style={{ color: '#176b52' }}>
              أداء المعلم: {e.answers?.q2 || '—'} · رضا الطالب: {e.answers?.q3 || '—'}
            </p>
            <p style={{ color: '#6f7974' }}>
              التقدم: {e.answers?.q4 || '—'} · الالتزام بالمواعيد: {e.answers?.q6 || '—'}
            </p>
            <p className="text-[11px]" style={{ color: '#6f7974' }}>
              {e.month || ''} · {e.createdAt.slice(0, 10)}
            </p>
          </div>
        ))}
        {parentRatings.length === 0 && (
          <p className="card p-4 text-[13px] text-center" style={{ color: '#6f7974' }}>
            لا تقييمات من أولياء الأمور بعد
          </p>
        )}
      </div>

      <Link href="/evaluate" className="inline-block mt-4 text-[13px] font-bold" style={{ color: '#176b52' }}>
        فورم تقييم أولياء الأمور ←
      </Link>
    </div>
  )
}
