import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/courses'
import { currentMonthKey } from '@/lib/dues'
import { computeCumulative } from '@/lib/cumulative'

export const dynamic = 'force-dynamic'

export default async function CumulativeTeacherPage({
  params,
  searchParams,
}: {
  params: Promise<{ teacherId: string }>
  searchParams: Promise<{ month?: string }>
}) {
  const auth = await requireAdmin()
  if (!auth.ok) redirect('/login')
  const { teacherId } = await params
  const sp = await searchParams
  const month = sp.month || currentMonthKey()
  const rows = await computeCumulative(month)
  const r = rows.find((x) => x.id === teacherId)
  if (!r) redirect(`/admin/cumulative?month=${month}`)

  const ranked = rows.filter((x) => x.rank != null).length
  const items: { label: string; value: string; hint?: string }[] = [
    {
      label: 'تقييم الإدارة',
      value: r.admin != null ? `${r.admin}/5` : '—',
      hint: `${r.adminN} تقييم · سرعة ${r.crit.speed ?? '—'} · التزام ${r.crit.commitment ?? '—'} · حضور ${r.crit.attendance ?? '—'}`,
    },
    {
      label: 'تقييم الإشراف (حصص)',
      value: r.sup != null ? `${r.sup}/5` : '—',
      hint: `${r.supN} تقييم · أداء ${r.sessionCrit.performance ?? '—'} · جودة ${r.sessionCrit.quality ?? '—'} · تفاعل ${r.sessionCrit.interaction ?? '—'}`,
    },
    {
      label: 'فتح الكاميرا',
      value: r.cameraRate != null ? `${r.cameraRate}%` : '—',
      hint: r.cameraTotal
        ? `${r.cameraTotal} جلسة: ` +
          Object.entries(r.cameraCounts)
            .filter(([, n]) => n > 0)
            .map(([k, n]) => `${k} ${n}`)
            .join(' · ')
        : 'مفيش تسجيلات كاميرا',
    },
    {
      label: 'تقييم أولياء الأمور',
      value: r.parent != null ? `${r.parent}/5` : '—',
      hint: `${r.parentN} تقييم`,
    },
    {
      label: 'نسبة الانسحاب/الإيقاف',
      value: `${r.lossRate}%`,
      hint: `${r.withdrawn} منسحب · ${r.paused} موقوف من ${r.students} طالب`,
    },
    { label: 'حصص الشهر', value: String(r.sessions) },
  ]

  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-16" style={{ background: '#eefdf6' }}>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link
          href={`/admin/cumulative?month=${month}`}
          className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm"
        >
          <span className="material-symbols-outlined">arrow_forward</span>
        </Link>
        <div>
          <h1 className="text-[16px] font-bold">{r.name}</h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            {month}
            {r.rank != null
              ? ` · الترتيب ${r.rank} من ${ranked}`
              : r.rankBlocked === 'below_min'
                ? ` · ${r.evaluationCount} تقييم، والحد الأدنى ${r.minEvaluations}`
                : ' · بدون تقييم (مش في الترتيب)'}
          </p>
        </div>
      </header>

      <div className="px-4 space-y-3">
        <div className="card p-4 text-center">
          <p className="text-[12px]" style={{ color: '#6f7974' }}>
            الدرجة المركبة (كل المعايير)
          </p>
          {r.composite != null ? (
            <p className="text-[36px] font-bold" style={{ color: '#176b52' }}>
              {r.composite}
            </p>
          ) : (
            <p className="text-[20px] font-bold" style={{ color: '#8b968f' }}>
              بدون تقييم
            </p>
          )}
          {r.rank != null ? (
            <p className="text-[13px] font-bold" style={{ color: '#755b1b' }}>
              الترتيب {r.rank} من {ranked}
              {r.rank === 1 ? ' · المرشح المثالي هذا الشهر' : ''}
            </p>
          ) : (
            <p className="text-[12px] font-bold" style={{ color: '#8a5a12' }}>
              {r.rankBlocked === 'below_min'
                ? `تقييماته ${r.evaluationCount} والحد الأدنى ${r.minEvaluations}، فمفيش درجة ولا ترتيب — البيانات تحت للعرض بس`
                : 'مفيش تقييمات لهذا الشهر، فمفيش درجة ولا ترتيب — البيانات تحت للعرض بس'}
            </p>
          )}
          {r.usedCriteria.length > 0 && (
            <p className="text-[11px] mt-1" style={{ color: '#6f7974' }}>
              الدرجة محسوبة من: {r.usedCriteria.join(' · ')}
            </p>
          )}
        </div>

        <div className="card divide-y" style={{ borderColor: '#e3efe8' }}>
          {items.map((i) => (
            <div key={i.label} className="p-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-[13px] font-bold">{i.label}</p>
                {i.hint && (
                  <p className="text-[11px] mt-0.5" style={{ color: '#6f7974' }}>
                    {i.hint}
                  </p>
                )}
              </div>
              <span className="text-[16px] font-bold shrink-0" style={{ color: '#176b52' }}>
                {i.value}
              </span>
            </div>
          ))}
        </div>

        {r.supBreakdown.length > 0 && (
          <div className="card p-3">
            <p className="text-[13px] font-bold mb-1">درجة الإشراف من إيه؟</p>
            <p className="text-[11px] mb-2" style={{ color: '#6f7974' }}>
              كل معيار بقيمته ووزنه · اللي مالوش تقييم بيتشال من الحساب مش بيتحسب صفر
            </p>
            {r.supBreakdown.map((b) => (
              <div key={b.label} className="flex justify-between text-[12px] py-0.5">
                <span style={{ color: '#3f4944' }}>
                  {b.label} <span style={{ color: '#8b968f' }}>({Math.round(b.weight * 100)}%)</span>
                </span>
                <b style={{ color: '#176b52' }}>{b.value}/5</b>
              </div>
            ))}
          </div>
        )}

        {(r.notes.length > 0 || r.recentSessionNotes.length > 0) && (
          <div className="card p-3">
            <p className="text-[13px] font-bold mb-2">ملاحظات</p>
            {r.notes.map((n, i) => (
              <p key={`a-${i}`} className="text-[12px] mt-1" style={{ color: '#3f4944' }}>
                • إدارة: {n}
              </p>
            ))}
            {r.recentSessionNotes.map((n, i) => (
              <p key={`s-${i}`} className="text-[12px] mt-1" style={{ color: '#6f7974' }}>
                • إشراف: {n}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
