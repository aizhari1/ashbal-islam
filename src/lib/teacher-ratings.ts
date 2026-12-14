/**
 * مصدر واحد لتقييمات المعلم. أي شاشة بتعرض تقييم معلم بتقرأ من هنا،
 * عشان الإدارة والمعلم يشوفوا نفس الأرقام بالظبط.
 *
 * التقييم بيتسجّل في activity_log، وكل نوع تقييم ليه action مختلف:
 *   session_teacher_eval = تقييم حصة (إشراف أو إدارة): كاميرا · أداء · جودة · تفاعل
 *   admin_teacher_eval   = تقييم الإدارة بالمعايير: سرعة · التزام · حضور
 *   supervisor_eval      = نقاط إشراف قديمة (رقم واحد + ملاحظة)
 *   parent_evaluation    = تقييم ولي الأمر، مربوط بالطالب مش بالمعلم
 *
 * قاعدة العرض: مفيش تقييم = null، والشاشة تكتب «—». مفيش صفر بدل غياب البيانات.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

export type SessionRating = {
  id: string
  createdAt: string
  teacherId: string | null
  teacherName: string
  studentName: string | null
  sessionDate: string | null
  camera: string | null
  performance: number | null
  quality: number | null
  interaction: number | null
  score: number | null
  /** الملاحظة الأصلية زي ما اتخزنت */
  notes: string | null
  /** اللي فضل من الملاحظة بعد ما اتشال منها كل حاجة ليها خانه — جملة قصيرة */
  noteText: string | null
  /** معايير إضافية كانت مكتوبة في نص الملاحظة (الحفظ/التجويد/المراجعة/الواجب) */
  extraCriteria: { label: string; value: number }[]
  /** حضور المعلم/الطالب اللي كان متسجل في نص الملاحظة */
  presence: { teacher: string | null; student: string | null }
  /** التقييم فيه عمل طالب مخزّن كأرقام (score_version 2) */
  hasWork: boolean
  evaluatorName: string | null
  evaluatorRole: string | null
}

export type AdminRating = {
  id: string
  createdAt: string
  teacherId: string | null
  teacherName: string
  score: number | null
  criteria: { speed?: number; commitment?: number; attendance?: number } | null
  notes: string | null
}

export type SupervisionPoints = {
  id: string
  createdAt: string
  points: number | null
  notes: string | null
  month: string | null
}

export type ParentRating = {
  id: string
  createdAt: string
  studentId: string | null
  studentName: string
  parentName: string
  month: string | null
  answers: Record<string, string>
}

function num(v: unknown): number | null {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : null
}

function txt(v: unknown): string | null {
  const s = typeof v === 'string' ? v.trim() : ''
  return s ? s : null
}

/**
 * بيفصل نص الملاحظة القديم لخانات.
 * النسخة اللي في الإنتاج كانت بتحط التفاعل والمعايير الزيادة جوه نص الملاحظة،
 * فبنسيبها في الخانة بتاعتها ونشيلها من النص، عشان ما تظهرش مرتين بإجابتين مختلفتين.
 * اللي مالوش خانة (زي ملاحظة المشرف) بيفضل جملة قصيرة.
 */
export function parseNote(notes: string | null | undefined): {
  interaction: number | null
  extraCriteria: { label: string; value: number }[]
  presence: { teacher: string | null; student: string | null }
  rest: string | null
} {
  const raw = String(notes || '').trim()
  const parts = raw.split(/\s*·\s*/).map((x) => x.trim()).filter(Boolean)
  let interaction: number | null = null
  const extraCriteria: { label: string; value: number }[] = []
  let teacher: string | null = null
  let student: string | null = null
  const free: string[] = []

  for (const seg of parts) {
    const scored = seg.match(/^(.{2,24}?)\s*:?\s*(\d)\s*\/\s*5$/)
    if (scored) {
      const label = scored[1].trim()
      const value = Number(scored[2])
      if (/التفاعل/.test(label)) {
        if (interaction == null) interaction = value
      } else if (!extraCriteria.some((e) => e.label === label)) {
        extraCriteria.push({ label, value })
      }
      continue
    }
    const t = seg.match(/^(?:حضور\s+)?المعلم\s*:\s*(.+)$/)
    if (t) {
      teacher = t[1].trim()
      continue
    }
    const st = seg.match(/^(?:حضور\s+)?الطالب\s*:\s*(.+)$/)
    if (st) {
      student = st[1].trim()
      continue
    }
    free.push(seg)
  }

  const presenceSentence = [teacher ? `المعلم ${teacher}` : '', student ? `الطالب ${student}` : '']
    .filter(Boolean)
    .join('، و')
  const rest = [free.join(' · '), presenceSentence].filter(Boolean).join(' · ')

  return { interaction, extraCriteria, presence: { teacher, student }, rest: rest || null }
}

const WORK_LABELS: { key: string; label: string }[] = [
  { key: 'memorization', label: 'الحفظ' },
  { key: 'tajweed', label: 'التجويد' },
  { key: 'revision', label: 'المراجعة' },
  { key: 'homework', label: 'الواجب' },
]

/** عمل الطالب المخزّن كأرقام — الأولوية له على أي حاجة مكتوبة في نص الملاحظة */
function workCriteria(d: any): { label: string; value: number }[] {
  const out: { label: string; value: number }[] = []
  for (const w of WORK_LABELS) {
    const n = Number(d?.[w.key])
    if (Number.isFinite(n) && n > 0) out.push({ label: w.label, value: n })
  }
  return out
}

export function mapSessionRating(row: any): SessionRating {
  const d = (row?.details || {}) as any
  const parsed = parseNote(d.notes)
  const work = workCriteria(d)
  return {
    id: String(row?.id || ''),
    createdAt: String(row?.created_at || ''),
    teacherId: txt(row?.entity_id) || txt(d.teacher_id),
    teacherName: txt(d.teacher_name) || 'معلم',
    studentName: txt(d.student_name),
    sessionDate: txt(d.session_date),
    camera: txt(d.camera),
    performance: num(d.performance),
    quality: num(d.quality),
    // لو التقييم مخزّن التفاعل كرقم نستخدمه، وإلا نقراه من نص الملاحظة القديم
    interaction: num(d.interaction) ?? parsed.interaction,
    score: num(d.score),
    notes: txt(d.notes),
    noteText: parsed.rest,
    extraCriteria: work.length ? work : parsed.extraCriteria,
    presence: parsed.presence,
    hasWork: work.length > 0,
    evaluatorName: txt(d.evaluator_name),
    evaluatorRole: txt(d.evaluator_role),
  }
}

/** عدد تقييمات الحصص الكلي — عشان الرقم المعروض ما يبقاش حد قائمة */
export async function countSessionRatings(sb: SupabaseClient, teacherId?: string | null): Promise<number> {
  let q = sb.from('activity_log').select('id', { count: 'exact', head: true }).eq('action', 'session_teacher_eval')
  if (teacherId) q = q.eq('entity_id', teacherId)
  const { count } = await q
  return count ?? 0
}

/** تقييمات الحصص — لكل المعلمين، أو لمعلم واحد */
export async function loadSessionRatings(
  sb: SupabaseClient,
  opts: { teacherId?: string | null; limit?: number } = {}
): Promise<SessionRating[]> {
  let q = sb
    .from('activity_log')
    .select('id, entity_id, details, created_at')
    .eq('action', 'session_teacher_eval')
    .order('created_at', { ascending: false })
    .limit(opts.limit ?? 40)
  if (opts.teacherId) q = q.eq('entity_id', opts.teacherId)
  const { data } = await q
  return (data || []).map(mapSessionRating)
}

/** تقييمات الإدارة (سرعة/التزام/حضور) لمعلم واحد */
export async function loadAdminRatings(sb: SupabaseClient, teacherId: string, limit = 20): Promise<AdminRating[]> {
  const { data } = await sb
    .from('activity_log')
    .select('id, entity_id, details, created_at')
    .eq('action', 'admin_teacher_eval')
    .eq('entity_id', teacherId)
    .order('created_at', { ascending: false })
    .limit(limit)
  return (data || []).map((row: any) => {
    const d = (row?.details || {}) as any
    return {
      id: String(row?.id || ''),
      createdAt: String(row?.created_at || ''),
      teacherId: txt(row?.entity_id),
      teacherName: txt(d.teacher_name) || 'معلم',
      score: num(d.score),
      criteria: (d.criteria && typeof d.criteria === 'object' ? d.criteria : null) as AdminRating['criteria'],
      notes: txt(d.notes),
    }
  })
}

/** نقاط الإشراف القديمة لمعلم واحد */
export async function loadSupervisionPoints(
  sb: SupabaseClient,
  teacherId: string,
  limit = 20
): Promise<SupervisionPoints[]> {
  const { data } = await sb
    .from('activity_log')
    .select('id, entity_id, details, created_at')
    .eq('action', 'supervisor_eval')
    .eq('entity_id', teacherId)
    .order('created_at', { ascending: false })
    .limit(limit)
  return (data || []).map((row: any) => {
    const d = (row?.details || {}) as any
    return {
      id: String(row?.id || ''),
      createdAt: String(row?.created_at || ''),
      points: num(d.points) ?? num(d.score),
      notes: txt(d.notes),
      month: txt(d.month),
    }
  })
}

/** تقييمات أولياء الأمور لطلاب معلم واحد */
export async function loadParentRatings(
  sb: SupabaseClient,
  studentIds: string[],
  limit = 30
): Promise<ParentRating[]> {
  if (!studentIds.length) return []
  const { data } = await sb
    .from('activity_log')
    .select('id, entity_id, details, created_at')
    .eq('action', 'parent_evaluation')
    .in('entity_id', studentIds)
    .order('created_at', { ascending: false })
    .limit(limit)
  return (data || []).map((row: any) => {
    const d = (row?.details || {}) as any
    return {
      id: String(row?.id || ''),
      createdAt: String(row?.created_at || ''),
      studentId: txt(row?.entity_id),
      studentName: txt(d.student_name) || 'طالب',
      parentName: txt(d.parent_name) || 'ولي أمر',
      month: txt(d.month),
      answers: (d.answers && typeof d.answers === 'object' ? d.answers : {}) as Record<string, string>,
    }
  })
}

/** متوسط آمن: بيرجع null لو مفيش ولا قيمة */
export function average(values: (number | null | undefined)[]): number | null {
  const nums = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  if (!nums.length) return null
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10
}

/** نسبة فتح الكاميرا من التقييمات اللي فيها حالة كاميرا */
export function cameraRate(rows: SessionRating[]): { open: number; total: number; rate: number | null } {
  const withCam = rows.filter((r) => r.camera)
  const open = withCam.filter((r) => r.camera === 'مفتوحة').length
  return { open, total: withCam.length, rate: withCam.length ? Math.round((open / withCam.length) * 100) : null }
}
