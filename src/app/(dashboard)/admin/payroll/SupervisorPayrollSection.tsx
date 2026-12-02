import { createClient } from '@/lib/supabase/server'
import { fetchAllRows } from '@/lib/fetch-all'
import { PaySupervisorForm } from '../supervisors/PaySupervisorForm'

export async function SupervisorPayrollSection({
  monthStart,
  monthEnd,
  monthKey,
  monthLabel,
}: {
  monthStart: string
  monthEnd: string
  monthKey: string
  monthLabel: string
}) {
  const supabase = await createClient()

  const payRows = await fetchAllRows<any>((f, to) =>
    supabase
      .from('payments')
      .select('student_id, payment_date, status')
      .eq('status', 'مدفوع')
      .gte('payment_date', monthStart)
      .lte('payment_date', monthEnd)
      .range(f, to)
  )
  const uniq = new Set<string>()
  for (const r of payRows) if (r.student_id) uniq.add(String(r.student_id))
  const paidStudentsCount = uniq.size

  const { data: sups } = await supabase
    .from('profiles')
    .select('id, full_name')
    .eq('role', 'supervisor')
    .order('full_name')
  const supervisorNames = (sups ?? []).map((s) => s.full_name).filter(Boolean)

  const { data: pays } = await supabase
    .from('activity_log')
    .select('id, details, created_at')
    .eq('action', 'supervisor_pay')
    .order('created_at', { ascending: false })
    .limit(100)
  const supervisorPays = pays ?? []
  const paidBySupervisor: Record<string, number> = {}
  for (const p of supervisorPays) {
    const d = p.details as any
    if (d?.month && d.month !== monthKey) continue
    if (d?.name) paidBySupervisor[d.name] = (paidBySupervisor[d.name] || 0) + Number(d.amount || 0)
  }
  const monthPays = supervisorPays.filter((p) => {
    const d = p.details as any
    return !d?.month || d.month === monthKey
  })

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl p-3 text-white" style={{ background: 'linear-gradient(135deg,#0f5c4c,#176b52)' }}>
          <p className="text-[11px] opacity-80">طلاب دفعوا ({monthLabel})</p>
          <p className="text-[22px] font-bold">{paidStudentsCount}</p>
          <p className="text-[10px] opacity-80">طالب فريد سجّل دفع في الشهر</p>
        </div>
        <div className="rounded-2xl p-3 bg-white shadow-sm">
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            صُرف للمشرفين
          </p>
          <p className="text-[20px] font-bold" style={{ color: '#176b52' }}>
            {Math.round(Object.values(paidBySupervisor).reduce((s, n) => s + n, 0)).toLocaleString('en-US')} ج
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl overflow-hidden shadow-sm">
        <div className="grid grid-cols-2 gap-1 px-3 py-2 text-[11px] font-bold text-[#6f7974] border-b">
          <span>المشرف</span>
          <span className="text-left">مقبوض الشهر</span>
        </div>
        {supervisorNames.map((n) => (
          <div key={n} className="grid grid-cols-2 gap-1 px-3 py-2.5 text-[13px] border-b last:border-0">
            <span className="font-medium truncate">{n}</span>
            <span className="text-left font-bold" style={{ color: '#0d9b8a' }}>
              {Number(paidBySupervisor[n] || 0).toLocaleString('en-US')} ج
            </span>
          </div>
        ))}
        {supervisorNames.length === 0 && (
          <p className="p-4 text-[12px] text-[#6f7974]">لا مشرفين مسجلين بدور مشرف</p>
        )}
      </div>

      <PaySupervisorForm
        supervisors={supervisorNames}
        paidStudentsCount={paidStudentsCount}
        month={monthKey}
        monthLabel={monthLabel}
      />

      <div>
        <h2 className="text-[14px] font-bold mb-2" style={{ color: '#0f5c4c' }}>
          سجل القبض
        </h2>
        <div className="space-y-2">
          {monthPays.slice(0, 30).map((p) => {
            const d = (p.details || {}) as any
            return (
              <div key={p.id} className="bg-white rounded-xl p-3 shadow-sm text-[13px]">
                <div className="flex justify-between gap-2">
                  <p className="font-bold">{d.name || 'مشرف'}</p>
                  <p className="font-bold" style={{ color: '#0d9b8a' }}>
                    {Number(d.amount || 0).toLocaleString('en-US')} ج
                  </p>
                </div>
                <p className="text-[11px]" style={{ color: '#6f7974' }}>
                  {d.students != null && d.price_per_student != null
                    ? `${d.students} طالب دافع × ${d.price_per_student} ج`
                    : '—'}
                  {d.note ? ` · ${d.note}` : ''}
                </p>
              </div>
            )
          })}
          {monthPays.length === 0 && (
            <p className="text-[12px] text-[#6f7974] bg-white rounded-xl p-3">لا سجلات قبض في الشهر ده</p>
          )}
        </div>
      </div>
    </div>
  )
}
