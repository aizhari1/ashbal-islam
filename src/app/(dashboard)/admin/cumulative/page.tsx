import Link from 'next/link'
import { redirect } from 'next/navigation'
import { serviceClient } from '@/lib/supabase/service'
import { requireAdmin } from '@/lib/courses'
import { currentMonthKey, monthBounds } from '@/lib/dues'

export const dynamic = 'force-dynamic'

function r1(n: number) {
  return Math.round(n * 10) / 10
}

async function fetchAll<T>(fn: (from: number, to: number) => Promise<{ data: T[] | null }>) {
  const out: T[] = []
  let from = 0
  while (true) {
    const to = from + 999
    const { data } = await fn(from, to)
    if (!data?.length) break
    out.push(...data)
    if (data.length < 1000) break
    from += 1000
  }
  return out
}

export default async function CumulativePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const auth = await requireAdmin()
  if (!auth.ok) redirect('/login')
  const sp = await searchParams
  const month = sp.month || currentMonthKey()
  const { start, end } = monthBounds(month)
  const from = `${start}T00:00:00+02:00`
  const to = `${end}T23:59:59+02:00`
  const sb = serviceClient()

  const [{ data: teachers }, { data: students }, { data: logs }, { data: sessions }] = await Promise.all([
    sb.from('teachers').select('id, name').eq('is_active', true),
    fetchAll<any>((f, t) => sb.from('students').select('id, teacher_id').order('id').range(f, t)).then((data) => ({ data })),
    fetchAll<any>((f, t) =>
      sb.from('activity_log').select('id, action, entity_id, details, created_at').in('action', ['parent_evaluation', 'supervisor_eval', 'session_teacher_eval', 'admin_teacher_eval', 'admin_supervisor_eval']).gte('created_at', from).lte('created_at', to).order('id').range(f, t)
    ).then((data) => ({ data })),
    fetchAll<any>((f, t) =>
      sb.from('attendance').select('id, teacher_id').in('status', ['حاضر', 'متأخر']).gte('session_date', start).lte('session_date', end).order('id').range(f, t)
    ).then((data) => ({ data })),
  ])

  const teacherOfStudent = new Map((students || []).map((s: any) => [s.id, s.teacher_id]))
  const T = new Map<string, any>((teachers || []).map((t: any) => [t.id, { id: t.id, name: t.name, pSum: 0, pN: 0, sPts: 0, sN: 0, eSum: 0, eN: 0, aSum: 0, aN: 0, sessions: 0 }]))
  for (const a of sessions || []) if (a.teacher_id && T.has(a.teacher_id)) T.get(a.teacher_id).sessions++

  const supervisors = new Map<string, { name: string; pts: number; n: number }>()
  for (const l of logs || []) {
    const d = (l.details || {}) as any
    if (l.action === 'parent_evaluation') {
      const tid = teacherOfStudent.get(l.entity_id) || d.teacher_id
      const t = tid && T.get(tid)
      if (t && Number(d.score)) { t.pSum += Number(d.score); t.pN++ }
    } else if (l.action === 'supervisor_eval') {
      const t = T.get(l.entity_id)
      if (t) { t.sPts += Number(d.points || 0); t.sN++ }
    } else if (l.action === 'session_teacher_eval') {
      const t = T.get(l.entity_id)
      if (t && Number(d.score)) { t.eSum += Number(d.score); t.eN++ }
    } else if (l.action === 'admin_teacher_eval') {
      const t = T.get(l.entity_id)
      if (t && Number(d.score)) { t.aSum += Number(d.score); t.aN++ }
    } else if (l.action === 'admin_supervisor_eval') {
      const name = d.supervisor_name || l.entity_id || 'مشرف'
      if (!supervisors.has(name)) supervisors.set(name, { name, pts: 0, n: 0 })
      const s = supervisors.get(name)!
      s.pts += Number(d.points || d.score || 0)
      s.n++
    }
  }

  const rows = [...T.values()].map((t) => {
    const parent = t.pN ? r1(t.pSum / t.pN) : null
    const sessN = t.sN + t.eN
    const sess = sessN ? r1((t.sPts / 4 + t.eSum) / sessN) : null
    const admin = t.aN ? r1(t.aSum / t.aN) : null
    let c = 0, w = 0
    if (parent != null) { c += parent * 0.4; w += 0.4 }
    if (sess != null) { c += sess * 0.35; w += 0.35 }
    if (admin) { c += admin * 0.25; w += 0.25 }
    return { ...t, sN: sessN, parent, sess, admin, composite: w ? r1(c / w) : null }
  }).sort((a, b) => (b.composite || 0) - (a.composite || 0))

  const total = (k: 'pN' | 'sN' | 'aN') => rows.reduce((a, r) => a + r[k], 0)

  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-16" style={{ background: '#eefdf6' }}>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href="/admin" className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined">arrow_forward</span>
        </Link>
        <div>
          <h1 className="text-[16px] font-bold">التقرير التراكمي</h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>{month}</p>
        </div>
      </header>
      <div className="px-4 space-y-2">
        {rows.map((r, i) => (
          <div key={r.id} className="card p-3 flex items-center gap-3">
            <span className="text-[14px] font-bold w-6" style={{ color: '#6f7974' }}>{i + 1}</span>
            <div className="flex-1">
              <p className="text-[14px] font-bold">{r.name}</p>
              <p className="text-[11px]" style={{ color: '#6f7974' }}>
                ولي {r.parent ?? '—'} · جلسة {r.sess ?? '—'} · إدارة {r.admin ?? '—'} · {r.sessions} حصة
              </p>
            </div>
            <span className="text-[16px] font-bold" style={{ color: '#176b52' }}>{r.composite ?? '—'}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
