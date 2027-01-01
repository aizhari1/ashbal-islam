/**
 * تسجيل الدفعات — نقطة دخول واحدة لكل المسارات (الإدارة، التذكير المالي، الإشراف).
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { dueAfterPayment, todayKey } from './dues'
import { normalizeMethod } from './payment-methods'
import { computePrepaidUntil } from './prepaid'
import { syncStudentDue } from './dues-engine'

export type PaymentSource = 'admin' | 'supervisor'

export type PaymentResult =
  | { success: true; payment_id: string; prev_due: number; new_due: number; duplicate: boolean; prepaid_until?: string | null }
  | { success: false; error: string }

const ALLOWED_ROLES = ['admin', 'supervisor']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DUPLICATE_WINDOW_MS = 60_000

export async function requireFinanceRole(
  supabase: SupabaseClient
): Promise<{ ok: true; userId: string; role: string } | { ok: false; error: string }> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'غير مصرح' }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const role = String(profile?.role || '')
  if (!ALLOWED_ROLES.includes(role)) return { ok: false, error: 'غير مصرح بتسجيل الدفعات' }
  return { ok: true, userId: user.id, role }
}

export type ApplyPaymentInput = {
  student_id: string
  amount: number
  currency?: string
  method?: string | null
  notes?: string | null
  payment_date?: string | null
  clear_due?: boolean
  idempotency_key?: string | null
  receipt_url?: string | null
  prepaid_months?: number | null
  source: PaymentSource
}

async function clearManualDue(supabase: SupabaseClient, studentId: string) {
  try {
    await supabase.from('students').update({ manual_due: 0 }).eq('id', studentId)
  } catch {
    /* العمود مش موجود قبل migration 011 */
  }
}

export async function applyPayment(supabase: SupabaseClient, input: ApplyPaymentInput): Promise<PaymentResult> {
  const auth = await requireFinanceRole(supabase)
  if (!auth.ok) return { success: false, error: auth.error }
  const source: PaymentSource = auth.role === 'supervisor' ? 'supervisor' : input.source
  const actorId = auth.userId

  const amount = Number(input.amount)
  if (!UUID.test(input.student_id || '') || !Number.isFinite(amount) || amount <= 0) {
    return { success: false, error: 'بيانات غير صالحة' }
  }
  const currency = input.currency || 'EGP'
  const method = normalizeMethod(input.method || '')
  let notes = input.notes || null
  const receiptUrl = (input.receipt_url || '').trim() || null
  if (receiptUrl) {
    notes = notes ? `${notes}\nإيصال: ${receiptUrl}` : `إيصال: ${receiptUrl}`
  }
  const paymentDate = (input.payment_date || todayKey()).slice(0, 10)
  const prepaidMonths = Math.max(0, Math.min(24, Math.floor(Number(input.prepaid_months) || 0)))
  const isPrepaid = prepaidMonths >= 1
  let existingPrepaidUntil: string | null = null
  if (isPrepaid) {
    try {
      const { data: cur } = await supabase
        .from('students')
        .select('prepaid_until')
        .eq('id', input.student_id)
        .maybeSingle()
      existingPrepaidUntil = (cur as any)?.prepaid_until ? String((cur as any).prepaid_until).slice(0, 10) : null
    } catch {
      /* */
    }
  }
  const prepaidUntil = isPrepaid ? computePrepaidUntil(paymentDate, prepaidMonths, existingPrepaidUntil) : null
  if (isPrepaid && prepaidUntil) {
    const tag = `دفع مقدم ${prepaidMonths} شهر · حتى ${prepaidUntil}`
    notes = notes ? `${notes}\n${tag}` : tag
  }

  // نظبط amount_due على المستحق الفعلي قبل ما نحسب المتبقي بعد الدفعة (الرقم المتخزّن ممكن يكون قديم)
  await syncStudentDue(supabase, input.student_id)

  const clearDue = !!input.clear_due || isPrepaid
  const idem = (input.idempotency_key || '').trim() || null

  if (idem) {
    try {
      const { data, error } = await supabase.rpc('record_payment', {
        p_student_id: input.student_id,
        p_amount: amount,
        p_currency: currency,
        p_method: method,
        p_notes: notes,
        p_payment_date: paymentDate,
        p_clear_due: clearDue,
        p_idempotency_key: idem,
        p_source: source,
      })
      if (!error && data) {
        const row = Array.isArray(data) ? data[0] : data
        const paymentId = String(row.payment_id || row.id || '')
        if (paymentId) {
          const patch: Record<string, unknown> = {}
          if (receiptUrl) patch.receipt_url = receiptUrl
          if (isPrepaid) patch.prepaid_months = prepaidMonths
          if (Object.keys(patch).length) {
            await supabase.from('payments').update(patch).eq('id', paymentId)
          }
        }
        if (isPrepaid && prepaidUntil) {
          await supabase
            .from('students')
            .update({ amount_due: 0, prepaid_until: prepaidUntil })
            .eq('id', input.student_id)
        }
        // الدفعة بتسدد المستحق اليدوي كمان — مش بس amount_due.
        // الـRPC (004) بيكتب amount_due ومش بيعرف عمود manual_due (اتضاف في 011)،
        // فمن غير السطر ده الطالب اللي دفع بيفضل ظاهر في «اللي عليهم فلوس» للأبد.
        await clearManualDue(supabase, input.student_id)
        return {
          success: true,
          payment_id: paymentId,
          prev_due: Number(row.prev_due ?? row.due_before ?? 0),
          new_due: isPrepaid ? 0 : Number(row.new_due ?? row.due_after ?? 0),
          duplicate: !!row.duplicate,
          prepaid_until: prepaidUntil,
        }
      }
    } catch {
      /* fallback */
    }
  }

  const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString()
  const { data: recent } = await supabase
    .from('payments')
    .select('id')
    .eq('student_id', input.student_id)
    .eq('amount', amount)
    .eq('payment_date', paymentDate)
    .gte('created_at', since)
    .limit(1)
  if (recent && recent.length > 0) {
    const { data: st } = await supabase.from('students').select('amount_due').eq('id', input.student_id).maybeSingle()
    const due = Number(st?.amount_due || 0)
    return { success: true, payment_id: recent[0].id, prev_due: due, new_due: due, duplicate: true }
  }

  const { data: before, error: stErr } = await supabase
    .from('students')
    .select('amount_due, prepaid_until')
    .eq('id', input.student_id)
    .maybeSingle()
  if (stErr || !before) return { success: false, error: 'الطالب غير موجود' }
  const prev = Number(before.amount_due || 0)
  const next = clearDue ? 0 : dueAfterPayment(prev, amount)

  const insertRow: Record<string, unknown> = {
    student_id: input.student_id,
    amount,
    currency,
    status: 'مدفوع',
    payment_date: paymentDate,
    method,
    notes,
  }
  if (receiptUrl) insertRow.receipt_url = receiptUrl
  if (idem) insertRow.idempotency_key = idem
  if (isPrepaid) insertRow.prepaid_months = prepaidMonths
  insertRow.due_before = prev
  insertRow.due_after = next
  insertRow.recorded_by = actorId

  const { data: pay, error } = await supabase.from('payments').insert(insertRow).select('id').single()
  if (error || !pay) {
    delete insertRow.receipt_url
    delete insertRow.prepaid_months
    const { data: pay2, error: err2 } = await supabase.from('payments').insert(insertRow).select('id').single()
    if (err2 || !pay2) return { success: false, error: err2?.message || error?.message || 'تعذّر تسجيل الدفعة' }
    await afterPay(supabase, actorId, source, pay2.id, input.student_id, amount, method, paymentDate, prev, next, receiptUrl, prepaidMonths, prepaidUntil)
    return { success: true, payment_id: pay2.id, prev_due: prev, new_due: next, duplicate: false, prepaid_until: prepaidUntil }
  }

  await afterPay(supabase, actorId, source, pay.id, input.student_id, amount, method, paymentDate, prev, next, receiptUrl, prepaidMonths, prepaidUntil)

  return {
    success: true,
    payment_id: pay.id,
    prev_due: prev,
    new_due: next,
    duplicate: false,
    prepaid_until: prepaidUntil,
  }
}

async function afterPay(
  supabase: SupabaseClient,
  actorId: string,
  source: PaymentSource,
  paymentId: string,
  studentId: string,
  amount: number,
  method: string,
  paymentDate: string,
  prev: number,
  next: number,
  receiptUrl: string | null,
  prepaidMonths: number,
  prepaidUntil: string | null
) {
  const studentPatch: Record<string, unknown> = { amount_due: next }
  if (prepaidUntil) {
    studentPatch.amount_due = 0
    studentPatch.prepaid_until = prepaidUntil
  }
  await supabase.from('students').update(studentPatch).eq('id', studentId)
  await clearManualDue(supabase, studentId)

  await supabase.from('activity_log').insert({
    actor_id: actorId,
    action: source === 'supervisor' ? 'supervisor_payment' : 'record_payment',
    entity_type: 'payment',
    entity_id: paymentId,
    details: {
      student_id: studentId,
      amount,
      method,
      payment_date: paymentDate,
      prev_due: prev,
      new_due: prepaidUntil ? 0 : next,
      receipt_url: receiptUrl,
      prepaid_months: prepaidMonths || null,
      prepaid_until: prepaidUntil,
    },
  })
}
