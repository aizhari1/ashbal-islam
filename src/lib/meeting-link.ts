/**
 * رابط الحلقة الثابت اللي الإشراف/الإدارة بيلزقه على الموعد.
 * https بس — أي حاجة تانية بترجع رسالة واضحة بدل ما تتخزن وتتكسر بعدين.
 */

/** url = الرابط بعد التحقق (أو null لو فاضي)، error = رسالة عربية لو الرابط مرفوض */
export type MeetingLinkResult = { url: string | null; error: string | null }

export const MAX_MEETING_URL = 500

export function normalizeMeetingLink(raw: unknown): MeetingLinkResult {
  const s = String(raw ?? '').trim()
  if (!s) return { url: null, error: null }
  if (s.length > MAX_MEETING_URL) {
    return { url: null, error: `الرابط طويل جدًا (الحد ${MAX_MEETING_URL} حرف)` }
  }
  // بنرفض أي بروتوكول غير https قبل أي parsing
  if (!/^https:\/\//i.test(s)) {
    return { url: null, error: 'الرابط لازم يبدأ بـ https:// (مش http ولا javascript ولا data)' }
  }
  let u: URL
  try {
    u = new URL(s)
  } catch {
    return { url: null, error: 'الرابط غير صالح — راجع إنه كامل زي https://zoom.us/j/123' }
  }
  if (u.protocol !== 'https:') return { url: null, error: 'الرابط لازم يكون https' }
  if (!u.hostname || !u.hostname.includes('.')) return { url: null, error: 'الرابط من غير نطاق صالح' }
  return { url: u.toString(), error: null }
}

/** رابط الموعد: العمود الأول، ولو مش موجود (قبل الـ migration) نقرأ الصيغة القديمة من notes */
export function meetingLinkOf(
  row: { meeting_url?: string | null; notes?: string | null },
  hasColumn = true
): string | null {
  const stored = hasColumn && row.meeting_url ? String(row.meeting_url).trim() : ''
  if (stored && /^https:\/\//i.test(stored)) return stored
  const m = String(row.notes || '').match(/ZOOM=(\S+)/)
  return m && /^https?:\/\//i.test(m[1]) ? m[1] : null
}

/**
 * بنقرأ بـ meeting_url، ولو العمود لسه مش موجود (migration ما اتنفذتش) بنرجع للقراءة
 * من غير العمود بدل ما الصفحة تقع.
 */
export async function selectWithMeetingLink<T>(
  run: (withLink: boolean) => PromiseLike<{ data: T[] | null; error: { message?: string } | null }>
): Promise<{ rows: T[]; hasColumn: boolean }> {
  const first = await run(true)
  if (!first.error) return { rows: first.data || [], hasColumn: true }
  const second = await run(false)
  return { rows: second.data || [], hasColumn: false }
}
