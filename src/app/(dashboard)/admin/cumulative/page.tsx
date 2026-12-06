import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/courses'
import { currentMonthKey } from '@/lib/dues'
import { computeCumulative } from '@/lib/cumulative'

export const dynamic = 'force-dynamic'

export default async function CumulativePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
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
        <div>
          <h1 className="text-[16px] font-bold">التقرير التراكمي</h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>{month} · اضغط معلم للتفاصيل</p>
        </div>
      </header>
      <div className="px-4 space-y-2">
        {rows.map((r) => (
          <Link key={r.id} href={`/admin/cumulative/${r.id}?month=${month}`} className="card p-3 flex items-center gap-3">
            <span className="w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-bold text-white" style={{ background: '#176b52' }}>{r.rank}</span>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-[14px] truncate">{r.name}</p>
              <p className="text-[11px]" style={{ color: '#6f7974' }}>
                إدارة {r.admin ?? '—'} · إشراف {r.sup ?? '—'} · أولياء {r.parent ?? '—'} · انسحاب {r.lossRate}%
              </p>
            </div>
            <span className="text-[16px] font-bold" style={{ color: '#176b52' }}>{r.composite ?? '—'}</span>
          </Link>
        ))}
        {rows.length === 0 && <p className="card p-6 text-center text-[13px]" style={{ color: '#6f7974' }}>لا بيانات للشهر ده</p>}
      </div>
    </div>
  )
}
