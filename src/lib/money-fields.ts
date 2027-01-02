/**
 * الحقول المالية في ملف الطالب.
 * القاعدة: الإشراف ممنوع يكتب أي حقل منها — الإدارة بس.
 * الحماية هنا (طبقة مشتركة) عشان تتطبق على السيرفر مش على الواجهة بس.
 */
export const STUDENT_MONEY_FIELDS = [
  'manual_due',
  'amount_due',
  'price_per_session',
  'teacher_session_rate',
  'ads_fee',
  'supervision_fee',
  'other_fee',
] as const

export type StudentMoneyField = (typeof STUDENT_MONEY_FIELDS)[number]

/**
 * الحقول المالية اللي وصلت في الطلب. وجود اسم الحقل = محاولة كتابة،
 * حتى لو قيمته فاضية أو null — عشان محدش يعدّي بالحيلة دي.
 */
export function moneyFieldsSent(body: Record<string, unknown>): StudentMoneyField[] {
  return STUDENT_MONEY_FIELDS.filter((f) => Object.prototype.hasOwnProperty.call(body, f))
}

/** نفس الفحص على FormData (سيرفر أكشن) */
export function moneyFieldsInFormData(fd: FormData): StudentMoneyField[] {
  return STUDENT_MONEY_FIELDS.filter((f) => fd.has(f))
}

export const MONEY_WRITE_DENIED =
  'الإشراف مش مسموح له بتعديل بيانات الفلوس (المستحق · أسعار الحصص · المصاريف). التعديل ده للإدارة بس.'

/**
 * القرار النهائي: هل الدور ده مسموح له يكتب حقول مالية؟
 * الإدارة بس. أي دور تاني (إشراف أو غيره) بيترفض لو الطلب فيه أي حقل مالي.
 */
export function canWriteMoney(
  role: string | null | undefined,
  body: Record<string, unknown>
): { allowed: boolean; deniedFields: StudentMoneyField[] } {
  const deniedFields = moneyFieldsSent(body)
  if (String(role || '') === 'admin') return { allowed: true, deniedFields: [] }
  return { allowed: deniedFields.length === 0, deniedFields }
}
