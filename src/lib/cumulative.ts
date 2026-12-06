import { serviceClient } from '@/lib/supabase/service'
import { monthBounds } from '@/lib/dues'

const r1 = (n: number) => Math.round(n * 10) / 10

async function fetchAll<T>(fn: (from: number, to: number) => PromiseLike<{ data: T[] | null }>) {
  const out: T[] = []
  let from = 0
  while (true) {
    const { data } = await fn(from, from + 999)
    if (!data?.length) break
    out.push(...data)
    if (data.length < 1000) break
    from += 1000
  }
  return out
}

export type CumRow = {
  id: string
  name: string
  parent: number | null; parentN: number
  sup: number | null; supN: number
  admin: number | null; adminN: number
  crit: { speed: number | null; commitment: number | null; attendance: number | null }
  sessions: number
  students: number; withdrawn: number; paused: number
  lossRate: number
  composite: number | null
  rank: number
  notes: string[]
}

/** تقرير تراكمي بمعايير متعددة (ولي أمر · إشراف · إدارة · انسحاب/إيقاف) */
export async function computeCumulative(month: string): Promise<CumRow[]> {
  const { start, end } = monthBounds(month)
  const from = `${start}T00:00:00+02:00`
  const to = `${end}T23:59:59+02:00`
  const sb = serviceClient()
  const [{ data: teachers }, students, logs, sessions] = await Promise.all([
    sb.from('teachers').select('id, name').eq('is_active', true),
    fetchAll<any>((f, t) => sb.from('students').select('id, teacher_id, status').order('id').range(f, t)),
    fetchAll<any>((f, t) =>
      sb.from('activity_log').select('id, action, entity_id, details, created_at')
        .in('action', ['parent_evaluation', 'supervisor_eval', 'session_teacher_eval', 'admin_teacher_eval'])
        .gte('created_at', from).lte('created_at', to).order('id').range(f, t)),
    fetchAll<any>((f, t) =>
      sb.from('attendance').select('id, teacher_id').in('status', ['حاضر', 'متأخر']).gte('session_date', start).lte('session_date', end).order('id').range(f, t)),
  ])

  const teacherOfStudent = new Map(students.map((s: any) => [s.id, s.teacher_id]))
  const T = new Map<string, any>((teachers || []).map((t: any) => [t.id, {
    id: t.id, name: t.name, pSum: 0, pN: 0, sPts: 0, sN: 0, eSum: 0, eN: 0, aSum: 0, aN: 0,
    cs: { speed: [0, 0], commitment: [0, 0], attendance: [0, 0] }, sessions: 0, students: 0, withdrawn: 0, paused: 0, notes: [] as string[],
  }]))
  for (const a of sessions) if (a.teacher_id && T.has(a.teacher_id)) T.get(a.teacher_id).sessions++
  for (const s of students) {
    const t = s.teacher_id && T.get(s.teacher_id)
    if (!t) continue
    t.students++
    if (s.status === 'منسحب') t.withdrawn++
    else if (s.status === 'موقوف') t.paused++
  }
  for (const l of logs) {
    const d = (l.details || {}) as any
    if (l.action === 'parent_evaluation') {
      const t = T.get(teacherOfStudent.get(l.entity_id) || d.teacher_id)
      if (t && Number(d.score)) { t.pSum += Number(d.score); t.pN++ }
    } else if (l.action === 'supervisor_eval') {
      const t = T.get(l.entity_id)
      if (t) { t.sPts += Number(d.points || 0); t.sN++ }
    } else if (l.action === 'session_teacher_eval') {
      const t = T.get(l.entity_id)
      if (t && Number(d.score)) { t.eSum += Number(d.score); t.eN++ }
    } else if (l.action === 'admin_teacher_eval') {
      const t = T.get(l.entity_id)
      if (t && Number(d.score)) {
        t.aSum += Number(d.score); t.aN++
        for (const k of ['speed', 'commitment', 'attendance'] as const) {
          const v = Number(d.criteria?.[k])
          if (v) { t.cs[k][0] += v; t.cs[k][1]++ }
        }
        if (d.notes) t.notes.push(String(d.notes))
      }
    }
  }

  const rows = [...T.values()].map((t) => {
    const parent = t.pN ? r1(t.pSum / t.pN) : null
    const supN = t.sN + t.eN
    const sup = supN ? r1((t.sPts / 4 + t.eSum) / supN) : null
    const admin = t.aN ? r1(t.aSum / t.aN) : null
    let c = 0, w = 0
    if (parent != null) { c += parent * 0.4; w += 0.4 }
    if (sup != null) { c += sup * 0.35; w += 0.35 }
    if (admin) { c += admin * 0.25; w += 0.25 }
    const avg = (p: number[]) => (p[1] ? r1(p[0] / p[1]) : null)
    return {
      id: t.id, name: t.name,
      parent, parentN: t.pN, sup, supN, admin, adminN: t.aN,
      crit: { speed: avg(t.cs.speed), commitment: avg(t.cs.commitment), attendance: avg(t.cs.attendance) },
      sessions: t.sessions, students: t.students, withdrawn: t.withdrawn, paused: t.paused,
      lossRate: t.students ? Math.round(((t.withdrawn + t.paused) / t.students) * 100) : 0,
      composite: w ? r1(c / w) : null, rank: 0, notes: t.notes.slice(0, 5),
    } as CumRow
  }).sort((a, b) => (b.composite || 0) - (a.composite || 0))
  rows.forEach((r, i) => { r.rank = i + 1 })
  return rows
}
