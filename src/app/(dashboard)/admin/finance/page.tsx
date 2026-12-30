import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ReminderRow } from './ReminderRow'
import { computeAndSyncDues } from '@/lib/dues-engine'
import { serviceClient } from '@/lib/supabase/service'
import { waLink } from '@/lib/whatsapp'

const DUE_MSG = `السلام عليكم ورحمة الله وبركاته 🌷
أهلًا بحضرتكم، نشكركم على ثقتكم بأكاديمية أشبال الإسلام وعلى متابعتكم الكريمة.
نودّ إخباركم بلطف أن حصص الباقة الحالية قد اكتملت بحمد الله، ويسعدنا جدًا استمرار ابنكم معنا. 🤍
إن رغبتم في تجديد الاشتراك فيُرجى التواصل معنا لتنسيق ذلك في الوقت الذي يناسبكم، وإن كان قد تم السداد فنعتذر عن الإزعاج ونرجو إفادتنا.
جزاكم الله خيرًا ✨
أكاديمية أشبال الإسلام`

/** تاريخ الاستحقاق الأحدث الأول — اللي خلّص باقته قريب يبان فوق */
const byDueDateDesc = (a: { due_date: string }, b: { due_date: string }) => {
  const da = String(a.due_date || '')
  const db = String(b.due_date || '')
  if (!da && !db) return 0
  if (!da) return 1
  if (!db) return -1
  return da < db ? 1 : da > db ? -1 : 0
}

export default async function FinanceReminderPage({
  searchParams,
}: {
  searchParams: Promise<{ hidden?: string }>
}) {
  const sp = await searchParams
  const showHidden = sp.hidden === '1'

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const role = profile?.role || ''
  const backHref = role === 'supervisor' ? '/supervisor' : '/admin'

  const { dueList: allDue } = await computeAndSyncDues(supabase, { write: false })
  let resetAt = ''
  try {
    const { data } = await serviceClient().from('settings').select('value').eq('key', 'due_list_reset_at').maybeSingle()
    resetAt = String(data?.value || '').slice(0, 10)
  } catch {
    /* ignore */
  }
  const dueList = resetAt ? allDue.filter((s) => !s.due_date || String(s.due_date).slice(0, 10) >= resetAt) : allDue

  const { data: reminders } = await supabase
    .from('activity_log')
    .select('entity_id, created_at')
    .eq('action', 'payment_reminder')
    .order('created_at', { ascending: false })
    .limit(300)

  // علامات «تم» — لكل طالب آخر تاريخ استحقاق اتشال عليه
  const { data: clearedRows } = await supabase
    .from('activity_log')
    .select('entity_id, details, created_at')
    .eq('action', 'reminder_cleared')
    .order('created_at', { ascending: false })
    .limit(500)

  const lastReminder: Record<string, string> = {}
  for (const r of reminders ?? []) {
    if (r.entity_id && !lastReminder[r.entity_id]) lastReminder[r.entity_id] = r.created_at?.slice(0, 10) || ''
  }
  const clearedAt: Record<string, string> = {}
  for (const c of clearedRows ?? []) {
    if (c.entity_id && !clearedAt[c.entity_id]) clearedAt[c.entity_id] = String((c.details as any)?.due_date || '')
  }
  const isCleared = (s: { id: string; due_date: string }) =>
    clearedAt[s.id] !== undefined && clearedAt[s.id] === String(s.due_date || '')

  const shown = dueList.filter((s) => (showHidden ? isCleared(s) : !isCleared(s)))
  const hiddenCount = dueList.filter((s) => isCleared(s)).length

  // اللي وقفوا أو انسحبوا وعليهم مستحق — كانوا بيتشالوا من القائمة قبل كده
  const stopped = shown.filter((s) => s.status !== 'نشط' && s.status !== 'active').sort(byDueDateDesc)
  const actives = shown.filter((s) => s.status === 'نشط' || s.status === 'active').sort(byDueDateDesc)
  // مجموعتين: النشطين، واللي وقفوا/انسحبوا وعليهم مستحق (كانوا مختفيين خالص قبل كده)
  const activeTotal = actives.reduce((a, r) => a + r.outstanding, 0)
  const stoppedTotal = stopped.reduce((a, r) => a + r.outstanding, 0)
  // الإجمالي المحسوب = النشطين بس. الموقوفين ليهم سطرهم ومبلغهم، ومكتوب صراحة إنه مش محسوب.
  const groups = [
    { key: 'active', title: stopped.length ? 'نشطين' : '', note: '', rows: actives, total: activeTotal },
    {
      key: 'stopped',
      title: stopped.length ? 'موقوف / منسحب عليهم مستحق' : '',
      note: stopped.length ? 'مش داخل إجمالي المستحق' : '',
      rows: stopped,
      total: stoppedTotal,
    },
  ].filter((g) => g.rows.length > 0)

  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-24" style={{ background: '#eefdf6' }}>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href={backHref} className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
        </Link>
        <div className="flex-1">
          <h1 className="text-[16px] font-bold" style={{ color: '#00513c' }}>
            طلاب محتاجين تذكير بالدفع
          </h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            مستحق النشطين: {activeTotal.toLocaleString('ar-EG')} ج.م · {actives.length} طالب
            {stopped.length > 0 &&
              ` · ${stopped.length} موقوف/منسحب عليهم ${stoppedTotal.toLocaleString('ar-EG')} ج.م (مش محسوب)`}
          </p>
        </div>
      </header>

      <div className="px-3 mb-3">
        <div className="card p-3 text-[11px] leading-relaxed" style={{ color: '#3f4944', background: '#e8f7f0' }}>
          يظهر الطالب بعد خلص حصص باقته بعد آخر دفعة، حتى لو حالته «موقوف» أو «منسحب» وعليه فلوس.
          أول ما تتسجّل دفعة (من الإدارة أو الإشراف) بيتشال من القائمة عند الطرفين معًا.
          إجمالي «مستحق» في اللوحة بيحسب النشطين بس — مبلغ الموقوفين بيتعرض في سطره لوحده ومش داخل الإجمالي.
          الأحدث في تاريخ الاستحقاق فوق، وكل صف ليه زرار «تم» بيشيله هو بس.
        </div>
      </div>

      <div className="px-3 mb-3 flex items-center justify-between gap-2">
        <Link
          href={showHidden ? '/admin/finance' : '/admin/finance?hidden=1'}
          className="text-[12px] font-bold px-3 py-2 rounded-xl bg-white"
          style={{ color: showHidden ? '#176b52' : '#755b1b', border: '1px solid #e5efe8' }}
        >
          {showHidden ? '→ رجوع للقائمة' : `اللي اتشالوا (${hiddenCount})`}
        </Link>
        {showHidden && (
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            دول اللي اتعلّم عليهم «تم» — اضغط «إرجاع» يرجع للقائمة
          </p>
        )}
      </div>

      <main className="px-3 space-y-3">
        {groups.map((g) => (
          <div key={g.key} className="space-y-3">
            {g.title && (
              <div className="flex items-center justify-between pt-1">
                <div>
                  <p className="text-[12px] font-bold" style={{ color: g.key === 'stopped' ? '#8a5a12' : '#00513c' }}>
                    {g.title}
                  </p>
                  {g.note && (
                    <p className="text-[10px] font-bold" style={{ color: '#8a5a12' }}>
                      {g.note}
                    </p>
                  )}
                </div>
                <p className="text-[11px]" style={{ color: '#6f7974' }}>
                  {g.rows.length} طالب · {g.total.toLocaleString('ar-EG')} ج.م
                </p>
              </div>
            )}
            {g.rows.map((s) => (
          <ReminderRow
            key={s.id}
            cleared={showHidden}
            student={{
              id: s.id,
              code: s.code,
              name: s.name,
              phone: s.phone,
              amount_due: s.outstanding,
              sessions: s.sessions_taken,
              due_date: s.due_date,
              teacher: s.teacher_name,
              reminded_at: lastReminder[s.id] || '',
              wa: waLink(s.phone, DUE_MSG),
              reason: s.reason,
              status: s.status,
            }}
          />
            ))}
          </div>
        ))}
        {shown.length === 0 && (
          <p className="text-center text-[13px] py-10" style={{ color: '#6f7974' }}>
            {showHidden ? 'مفيش صفوف اتشالت' : 'مفيش طلاب محتاجين تذكير حالياً'}
          </p>
        )}
      </main>
    </div>
  )
}
