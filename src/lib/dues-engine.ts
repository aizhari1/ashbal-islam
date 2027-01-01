/**
 * مصدر واحد لحساب المستحقات (Backend فقط).
 * لوحتا الإدارة والإشراف تستدعيان نفس الدوال هنا.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  computeDueReminders,
  type LastPay,
  type ReminderRow,
  type ReminderStudent,
} from './reminder-logic'
import { monthBounds, resolveMonthKey, currentMonthKey } from './dues'
import { isPrepaidCoveringMonth } from './prepaid'

const PAGE = 1000
const STUDENT_COLS =
  'id, code, name, phone, status, subscription_type, monthly_sessions, amount_due, last_session_num, last_session_date, price_per_session, prepaid_until, teachers(name)'

type PageResult<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>

export async function fetchAll<T>(build: (from: number, to: number) => PageResult<T>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    const rows = data ?? []
    out.push(...rows)
    if (rows.length < PAGE) break
  }
  return out
}

export function buildLastPay(
  pays: {
    student_id: string | null
    payment_date: string | null
    due_after?: number | null
    prepaid_months?: number | null
    created_at?: string | null
  }[]
): Record<string, LastPay> {
  const sorted = [...pays].sort((a, b) => {
    const da = String(a.payment_date || '').slice(0, 10)
    const db = String(b.payment_date || '').slice(0, 10)
    if (da !== db) return da < db ? 1 : -1
    const ca = String(a.created_at || '')
    const cb = String(b.created_at || '')
    return ca < cb ? 1 : ca > cb ? -1 : 0
  })
  const lastPay: Record<string, LastPay> = {}
  for (const p of sorted) {
    if (!p.student_id || !p.payment_date) continue
    if (lastPay[p.student_id]) continue
    const dueAfter = p.due_after === null || p.due_after === undefined ? null : Number(p.due_after)
    lastPay[p.student_id] = {
      day: String(p.payment_date).slice(0, 10),
      months: Math.max(1, Math.floor(Number(p.prepaid_months) || 1)),
      residual: dueAfter && dueAfter > 0 ? dueAfter : 0,
      settled: dueAfter !== null && dueAfter <= 0,
    }
  }
  return lastPay
}

export function buildAttendanceDays(
  att: { student_id: string | null; session_date: string | null }[]
): Record<string, string[]> {
  const attDays: Record<string, string[]> = {}
  const seen: Record<string, true> = {}
  for (const a of att) {
    if (!a.student_id || !a.session_date) continue
    const day = String(a.session_date).slice(0, 10)
    const k = a.student_id + '|' + day
    if (seen[k]) continue
    seen[k] = true
    ;(attDays[a.student_id] = attDays[a.student_id] || []).push(day)
  }
  for (const id of Object.keys(attDays)) attDays[id].sort()
  return attDays
}

type DuesInputs = {
  students: (ReminderStudent & { prepaid_until?: string | null })[]
  lastPay: Record<string, LastPay>
  attDays: Record<string, string[]>
}

export async function loadDuesInputs(supabase: SupabaseClient): Promise<DuesInputs> {
  let rawStudents: any[]
  try {
    rawStudents = await fetchAll<any>((from, to) =>
      supabase.from('students').select(`${STUDENT_COLS}, manual_due`).order('id').range(from, to)
    )
  } catch {
    try {
      rawStudents = await fetchAll<any>((from, to) =>
        supabase.from('students').select(STUDENT_COLS).order('id').range(from, to)
      )
    } catch {
      rawStudents = await fetchAll<any>((from, to) =>
        supabase
          .from('students')
          .select(
            'id, code, name, phone, status, subscription_type, monthly_sessions, amount_due, last_session_num, last_session_date, price_per_session, teachers(name)'
          )
          .order('id')
          .range(from, to)
      )
    }
  }

  const students: (ReminderStudent & { prepaid_until?: string | null })[] = rawStudents.map((s: any) => ({
    id: s.id,
    code: s.code,
    name: s.name,
    phone: s.phone,
    status: s.status || 'نشط',
    subscription_type: s.subscription_type,
    monthly_sessions: s.monthly_sessions,
    amount_due: Number(s.amount_due || 0),
    manual_due: Number(s.manual_due || 0),
    last_session_num: s.last_session_num,
    last_session_date: s.last_session_date,
    price_per_session: s.price_per_session,
    teacher_name: s.teachers?.name || '—',
    prepaid_until: s.prepaid_until || null,
  }))

  const payCols = [
    'id, student_id, payment_date, amount, due_after, prepaid_months, created_at',
    'id, student_id, payment_date, amount, due_after, created_at',
    'id, student_id, payment_date, amount, created_at',
  ]
  let pays: any[] = []
  let lastErr: unknown = null
  for (const cols of payCols) {
    try {
      pays = await fetchAll<any>((from, to) =>
        supabase
          .from('payments')
          .select(cols)
          .gt('amount', 0)
          .order('payment_date', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to)
      )
      lastErr = null
      break
    } catch (e) {
      lastErr = e
    }
  }
  if (lastErr) throw lastErr

  const att = await fetchAll<any>((from, to) =>
    supabase
      .from('attendance')
      .select('id, student_id, session_date, status')
      .in('status', ['حاضر', 'متأخر'])
      .order('session_date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)
  )

  return {
    students,
    lastPay: buildLastPay(pays),
    attDays: buildAttendanceDays(att),
  }
}

export type DuesResult = {
  dueList: ReminderRow[]
  /** إجمالي النشطين بس — ده اللي بيدخل «مستحق» في اللوحة */
  total: number
  count: number
  /** اللي وقفوا/انسحبوا وعليهم فلوس — بيتعرضوا في القائمة ومش داخل الإجمالي */
  stoppedTotal: number
  stoppedCount: number
  updated: number
  students: ReminderStudent[]
}

export async function computeAndSyncDues(
  supabase: SupabaseClient,
  opts: { write?: boolean } = {}
): Promise<DuesResult> {
  // افتراضي: حساب فقط بدون كتابة — الكتابة كانت بتمسح المستحق اليدوي
  const write = opts.write === true
  const { students, lastPay, attDays } = await loadDuesInputs(supabase)
  const monthKey = currentMonthKey()
  const prepaidIds = new Set(
    students.filter((s) => isPrepaidCoveringMonth(s.prepaid_until, monthKey)).map((s) => s.id)
  )
  let dueList = computeDueReminders(students, lastPay, attDays)
  dueList = dueList.filter((r) => !prepaidIds.has(r.id))

  /**
   * طلاب مسجّل عليهم مستحق في ملفهم (amount_due) بس المحرّك ما طلّعهمش:
   * المحرّك بيعدّ الحضور بعد آخر دفعة، ولو الباقة خلصت بالعدّاد (أو الحصص اتعدّلت
   * من «حصص المعلم عند الطالب») مكانش بيظهر الطالب خالص رغم إن عليه فلوس.
   * بنضيفهم بمبلغهم المسجّل، إلا لو آخر دفعة سدّدت بالكامل وبعد آخر حصة.
   */
  const listed = new Set(dueList.map((r) => r.id))
  for (const s of students) {
    const stored = Math.max(0, Number(s.amount_due || 0))
    if (stored <= 0 || listed.has(s.id) || prepaidIds.has(s.id)) continue
    const lp = lastPay[s.id]
    const lastSession = String(s.last_session_date || '').slice(0, 10)
    /**
     * آخر دفعة سدّدت بالكامل (due_after = 0) → الرقم المخزّن بقى قديم ومينفعش يرجّع
     * الطالب للقايمة. بعد السداد المستحق بيتحسب من المحرّك بس (حضور + باقات مكتملة)،
     * واللي بيدفع جزئي (residual > 0) بيفضل ظاهر بمتبقّيه.
     * بنشترط إن due_after مسجّل صفر صراحةً — القيمة الفاضية مش دليل على السداد.
     */
    if (lp && lp.settled) continue
    if (lp && lastSession && lp.day >= lastSession) continue
    dueList.push({
      id: s.id,
      code: s.code,
      name: s.name,
      phone: s.phone,
      status: s.status || 'نشط',
      outstanding: Math.round(stored * 100) / 100,
      sessions_taken: Number(s.last_session_num || 0),
      due_date: lastSession || lp?.day || '',
      teacher_name: s.teacher_name || '—',
      reason: 'مستحق مسجّل على الطالب (الباقة خلصت)',
    })
  }
  const isActive = (r: { status: string }) => (r.status === 'نشط' || r.status === 'active' ? 1 : 0)
  dueList.sort((a, b) => isActive(b) - isActive(a) || b.outstanding - a.outstanding)

  // الأساس = المستحق اليدوي (مش صفر) عشان المزامنة متمسحش manual_due من amount_due
  const dueById: Record<string, number> = {}
  for (const s of students) {
    dueById[s.id] = Math.max(0, Number(s.manual_due || 0))
  }
  // outstanding من المحرّك بيشمل manual_due أصلًا
  for (const r of dueList) dueById[r.id] = r.outstanding
  // الدفع المقدم: صفّر الظاهر بس متلمسش عمود manual_due
  for (const id of prepaidIds) dueById[id] = 0

  let updated = 0
  if (write) {
    const changes = students.filter((s) => Math.abs(Number(s.amount_due) - dueById[s.id]) >= 0.01)
    for (let i = 0; i < changes.length; i += 20) {
      const batch = changes.slice(i, i + 20)
      const results = await Promise.all(
        batch.map((s) => supabase.from('students').update({ amount_due: dueById[s.id] }).eq('id', s.id))
      )
      updated += results.filter((r) => !r.error).length
    }
  }

  /**
   * قاعدة الإدارة: «احنا مش بنحسب فلوس الموقوفين».
   * الموقوفين/المنسحبين بيفضلوا في القائمة عشان المتابعة، لكن الإجمالي المحسوب
   * (اللي بيظهر في اللوحة) بيحسب النشطين بس.
   */
  const activeRows = dueList.filter((r) => r.status === 'نشط' || r.status === 'active')
  const stoppedRows = dueList.filter((r) => !(r.status === 'نشط' || r.status === 'active'))
  return {
    dueList,
    total: activeRows.reduce((sum, r) => sum + r.outstanding, 0),
    count: activeRows.length,
    stoppedTotal: stoppedRows.reduce((sum, r) => sum + r.outstanding, 0),
    stoppedCount: stoppedRows.length,
    updated,
    students,
  }
}

export type DuesSummary = {
  monthKey: string
  collected: number
  paymentsCount: number
  dueTotal: number
  dueCount: number
  stoppedDueTotal: number
  stoppedDueCount: number
  topDues: { id: string; name: string; code: string; amount_due: number; phone: string | null }[]
}

/** ملخص موحّد: المحصّل حسب الشهر · المستحق رصيد مفتوح الآن */
export async function getDuesSummary(
  supabase: SupabaseClient,
  month?: string | null
): Promise<DuesSummary> {
  const monthKey = resolveMonthKey(month)
  const { start, end } = monthBounds(monthKey)

  const payments = await fetchAll<{ amount: number }>((from, to) =>
    supabase
      .from('payments')
      .select('amount')
      .gte('payment_date', start)
      .lte('payment_date', end)
      .order('payment_date')
      .order('id')
      .range(from, to)
  )

  const collected = payments.reduce((s, p) => s + Number(p.amount || 0), 0)

  try {
    const dues = await computeAndSyncDues(supabase, { write: false })
    return {
      monthKey,
      collected,
      paymentsCount: payments.length,
      dueTotal: dues.total,
      dueCount: dues.count,
      stoppedDueTotal: dues.stoppedTotal,
      stoppedDueCount: dues.stoppedCount,
      topDues: [...dues.dueList]
        .sort((a, b) => b.outstanding - a.outstanding)
        .slice(0, 8)
        .map((r) => ({
          id: r.id,
          name: r.name,
          code: r.code,
          amount_due: r.outstanding,
          phone: r.phone,
        })),
    }
  } catch {
    let stored: any[] = []
    try {
      stored = await fetchAll<any>((from, to) =>
        supabase
          .from('students')
          .select('id, name, code, amount_due, phone, prepaid_until, status')
          .gt('amount_due', 0)
          .order('id')
          .range(from, to)
      )
    } catch {
      stored = await fetchAll<any>((from, to) =>
        supabase
          .from('students')
          .select('id, name, code, amount_due, phone, status')
          .gt('amount_due', 0)
          .order('id')
          .range(from, to)
      )
    }
    const open = stored.filter((d) => !isPrepaidCoveringMonth(d.prepaid_until, monthKey))
    // نفس القاعدة هنا كمان: الإجمالي للنشطين بس
    const openActive = open.filter((d) => !d.status || d.status === 'نشط' || d.status === 'active')
    const openStopped = open.filter((d) => d.status && d.status !== 'نشط' && d.status !== 'active')
    return {
      monthKey,
      collected,
      paymentsCount: payments.length,
      dueTotal: openActive.reduce((s, d) => s + Number(d.amount_due || 0), 0),
      dueCount: openActive.length,
      stoppedDueTotal: openStopped.reduce((s, d) => s + Number(d.amount_due || 0), 0),
      stoppedDueCount: openStopped.length,
      topDues: [...open]
        .sort((a, b) => Number(b.amount_due) - Number(a.amount_due))
        .slice(0, 8)
        .map((d) => ({
          id: d.id,
          name: d.name,
          code: d.code,
          amount_due: Number(d.amount_due),
          phone: d.phone,
        })),
    }
  }
}

/**
 * بيحسب المستحق الفعلي لطالب واحد دلوقتي (نفس منطق القوائم) ويحدّث amount_due بيه.
 * بيتنادى قبل تسجيل الدفعة عشان المتبقي (due_after) ميتحسبش من رقم قديم متخزّن.
 */
export async function syncStudentDue(supabase: SupabaseClient, studentId: string): Promise<number | null> {
  try {
    let st: any = null
    const r1 = await supabase.from('students').select(`${STUDENT_COLS}, manual_due`).eq('id', studentId).maybeSingle()
    if (!r1.error) st = r1.data
    else {
      const r2 = await supabase.from('students').select(STUDENT_COLS).eq('id', studentId).maybeSingle()
      st = r2.data
    }
    if (!st) return null
    const { data: pays } = await supabase
      .from('payments')
      .select('student_id, payment_date, due_after, prepaid_months, created_at')
      .eq('student_id', studentId)
      .gt('amount', 0)
      .limit(500)
    const { data: att } = await supabase
      .from('attendance')
      .select('student_id, session_date')
      .eq('student_id', studentId)
      .in('status', ['حاضر', 'متأخر'])
      .limit(5000)
    const student: any = {
      id: st.id,
      code: st.code,
      name: st.name,
      phone: st.phone,
      status: st.status || 'نشط',
      subscription_type: st.subscription_type,
      monthly_sessions: st.monthly_sessions,
      amount_due: Number(st.amount_due || 0),
      manual_due: Number(st.manual_due || 0),
      last_session_num: st.last_session_num,
      last_session_date: st.last_session_date,
      price_per_session: st.price_per_session,
      teacher_name: '',
    }
    const rows = computeDueReminders([student], buildLastPay((pays as any[]) || []), buildAttendanceDays((att as any[]) || []))
    let due = rows[0]?.outstanding || 0
    if (isPrepaidCoveringMonth(st.prepaid_until, currentMonthKey())) due = 0
    if (Math.abs(due - Number(st.amount_due || 0)) >= 0.01) {
      await supabase.from('students').update({ amount_due: due }).eq('id', studentId)
    }
    return due
  } catch {
    return null
  }
}
