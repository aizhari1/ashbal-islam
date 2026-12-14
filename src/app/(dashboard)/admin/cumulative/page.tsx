import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/courses'
import { currentMonthKey } from '@/lib/dues'
import { computeCumulative } from '@/lib/cumulative'

export const dynamic = 'force-dynamic'

export default async function CumulativePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>
}) {
  const auth = await requireAdmin()
  if (!auth.ok) redirect('/login')
  const sp = await searchParams
  const month = sp.month || currentMonthKey()
  const rows = await computeCumulative(month)

  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-16" style={{ background: '#eefdf6' }}>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href="/admin" className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined">arrow_forward</span>
        </Link>
        <div className="flex-1">
          <h1 className="text-[16px] font-bold">التقرير التراكمي</h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            {month} · اضغط اسم المعلم للتفاصيل الكاملة
          </p>
        </div>
      </header>

      <div className="px-4 mb-3">
        <div className="card p-3 text-[11px] leading-relaxed" style={{ color: '#3f4944', background: '#e8f7f0' }}>
          الترتيب من: تقييم الإدارة + تقييم الإشراف (جلسة/كاميرا) + أولياء الأمور + نسبة التوقف/الانسحاب.
          المعلم الأعلى درجة = الأنسب للاعتماد. اللي من غير تقييمات يظهر «—» وما بيتحسبش في الترتيب.
        </div>
      </div>

      <div className="px-4 space-y-2">
        {rows.map((r) => (
          <Link
            key={r.id}
            href={`/admin/cumulative/${r.id}?month=${month}`}
            className="card p-3.5 flex items-start gap-3 block"
          >
            <span
              className="w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0"
              style={
                r.rank == null
                  ? { background: '#f1f5f2', color: '#8b968f', border: '1px dashed #cde8dc' }
                  : { background: r.rank <= 3 ? '#176b52' : '#3d665a', color: '#fff' }
              }
            >
              {r.rank ?? '—'}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-[14px] truncate">{r.name}</p>
                <span
                  className="text-[18px] font-bold shrink-0"
                  style={{ color: r.composite == null ? '#8b968f' : '#176b52' }}
                >
                  {r.composite ?? '—'}
                </span>
              </div>
              <p className="text-[11px] mt-1 leading-relaxed" style={{ color: '#6f7974' }}>
                إدارة {r.admin ?? '—'} · إشراف {r.sup ?? '—'} · أولياء {r.parent ?? '—'}
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: '#6f7974' }}>
                {r.composite == null
                  ? r.rankBlocked === 'below_min'
                    ? `تقييماته ${r.evaluationCount} — أقل من الحد الأدنى (${r.minEvaluations}) فمش داخل الترتيب`
                    : 'بدون تقييم هذا الشهر — مش داخل الترتيب'
                  : `من ${r.usedCriteria.length} معايير: ${r.usedCriteria.join(' · ')} · ${r.evaluationCount} تقييم`}
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: '#6f7974' }}>
                انسحاب/إيقاف {r.lossRate}% · حصص {r.sessions}
                {r.cameraRate != null ? ` · كاميرا ${r.cameraRate}%` : ''}
              </p>
            </div>
            <span className="material-symbols-outlined text-[18px] shrink-0 mt-1" style={{ color: '#bec9c2' }}>
              chevron_left
            </span>
          </Link>
        ))}
        {rows.length === 0 && (
          <p className="card p-6 text-center text-[13px]" style={{ color: '#6f7974' }}>
            لا بيانات للشهر ده
          </p>
        )}
      </div>
    </div>
  )
}
