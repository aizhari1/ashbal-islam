/** منطق تذكير المستحقات — بدون I/O (قابل للاختبار). */

export type ReminderStudent = {
  id: string
  code: string
  name: string
  phone: string | null
  status: string | null
  subscription_type: string | null
  monthly_sessions?: number | null
  amount_due: number
  manual_due?: number | null
  last_session_num: number | null
  last_session_date: string | null
  price_per_session: number | null
  teacher_name?: string | null
}

export type LastPay = {
  day: string
  months: number
  residual: number
  /** true لما الدفعة مسجّلة إنها سدّدت بالكامل (due_after = 0 صراحةً، مش قيمة فاضية) */
  settled?: boolean
}

export type ReminderRow = {
  id: string
  code: string
  name: string
  phone: string | null
  /** حالة الطالب — بنعرضها في الصف عشان يبان الموقوف/المنسحب */
  status: string
  outstanding: number
  sessions_taken: number
  due_date: string
  teacher_name: string
  reason: string
}

function packageSize(s: ReminderStudent): number {
  const n = Number(s.monthly_sessions)
  if (n > 0) return n
  const m = String(s.subscription_type || '').match(/(\d+)/)
  return m ? parseInt(m[1], 10) : 0
}

function packagePrice(s: ReminderStudent): number {
  const per = Number(s.price_per_session || 0)
  const size = packageSize(s)
  if (per > 0 && size > 0) return Math.round(per * size * 100) / 100
  return Number(s.amount_due || 0)
}

/**
 * يحسب من يجب تذكيرهم بالدفع:
 * - خلّصوا حصص الباقة بعد آخر دفعة → مستحق باقة جديدة
 * - أو عندهم متبقٍّ من دفعة جزئية (due_after > 0)
 * - المستحق اليدوي يُحسب فقط لو مفيش متبقٍّ من دفعة (عشان متتكررش الفلوس)
 * - لو آخر دفعة سدّدت بالكامل (residual = 0) والحصص بعد الدفع أقل من الباقة → مش في القائمة
 */
export function computeDueReminders(
  students: ReminderStudent[],
  lastPay: Record<string, LastPay>,
  attDays: Record<string, string[]>
): ReminderRow[] {
  const out: ReminderRow[] = []

  for (const s of students) {
    /**
     * مفيش فلترة بالحالة هنا.
     * الطالب اللي خلّص اشتراكه بيتحوّل «موقوف» في أغلب الأحيان، وكان بيتشال من
     * القائمة وهو عليه فلوس. بنحسبه زي أي حد، وبعدين لو مفيش مستحق خالص بيتشال
     * من القائمة تحت (outstanding <= 0)، وبنرجّع حالته مع الصف عشان تبان.
     */
    const size = packageSize(s)
    const lp = lastPay[s.id]
    const days = attDays[s.id] || []

    let sessionsAfterPay = 0
    if (lp?.day) {
      sessionsAfterPay = days.filter((d) => d > lp.day).length
    } else {
      sessionsAfterPay = days.length
    }

    const residual = Math.max(0, Number(lp?.residual || 0))
    let packagesOwed = 0
    let packageDue = false
    let dueDate = ''
    let reason = ''

    if (size > 0 && sessionsAfterPay >= size) {
      packagesOwed = Math.floor(sessionsAfterPay / size)
      packageDue = packagesOwed > 0
      const idx = size * packagesOwed - 1
      const after = lp?.day ? days.filter((d) => d > lp.day) : days
      dueDate = after[idx] || after[after.length - 1] || s.last_session_date || ''
      reason = `أكمل ${packagesOwed} باقة (${sessionsAfterPay}/${size} حصة بعد آخر دفعة)`
    }

    const price = packageDue ? packagePrice(s) * packagesOwed : 0

    /**
     * المستحق اليدوي:
     * - لو فيه متبقٍّ من دفعة جزئية → المتبقّي هو المصدر (متضيفش manual فوقه)
     * - لو الباقة اتخلصت → سعر الباقة هو المصدر
     * - يدوي بس لو مفيش باقة مستحقة ومفيش residual
     */
    const manualRaw = Math.max(0, Number(s.manual_due || 0))
    const manual =
      !packageDue && residual <= 0 ? manualRaw : 0

    /**
     * لو آخر دفعة سدّدت بالكامل ومش مكمّل باقة جديدة ومفيش يدوي فعّال → مش محتاج تذكير
     */
    if (lp && residual <= 0 && !packageDue && manual <= 0) {
      continue
    }

    const outstanding = price + residual + manual
    if (outstanding <= 0) continue

    if (manual > 0) {
      const m = `مستحق مسجّل يدويًا ${manual}`
      reason = reason ? `${reason} · ${m}` : m
      if (!dueDate) dueDate = lp?.day || s.last_session_date || ''
    }

    if (residual > 0) {
      const partial = `متبقٍّ ${residual} بعد دفعة جزئية (${lp?.day})`
      reason = reason ? `${reason} · ${partial}` : partial
      if (!dueDate) dueDate = lp?.day || ''
    }

    out.push({
      id: s.id,
      code: s.code,
      name: s.name,
      phone: s.phone,
      status: s.status || 'نشط',
      outstanding: Math.round(outstanding * 100) / 100,
      sessions_taken: sessionsAfterPay,
      due_date: dueDate,
      teacher_name: s.teacher_name || '—',
      reason: reason || 'مستحق',
    })
  }

  // النشط الأول، وبعديه اللي وقفوا/انسحبوا وعليهم مستحق — كل جوه مجموعته بالأكبر مستحق
  const active = (r: ReminderRow) => (r.status === 'نشط' || r.status === 'active' ? 1 : 0)
  return out.sort((a, b) => active(b) - active(a) || b.outstanding - a.outstanding)
}
