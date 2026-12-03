import { createClient } from '@/lib/supabase/server'
import { PayOwnerForm } from '../supervisors/PayOwnerForm'

export async function OwnerPayrollSection({
  monthKey,
  monthLabel,
}: {
  monthKey: string
  monthLabel: string
}) {
  const supabase = await createClient()

  const { data: pays } = await supabase
    .from('activity_log')
    .select('id, details, created_at')
    .eq('action', 'owner_pay')
    .order('created_at', { ascending: false })
    .limit(100)

  const allPays = pays ?? []
  const monthPays = allPays.filter((p) => {
    const d = p.details as any
    return !d?.month || d.month === monthKey
  })
  const totalMonth = monthPays.reduce((s, p) => s + Number((p.details as any)?.amount || 0), 0)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl p-3 text-white" style={{ background: 'linear-gradient(135deg,#5b3a1a,#755b1b)' }}>
          <p className="text-[11px] opacity-80">صُرف للمدير ({monthLabel})</p>
          <p className="text-[22px] font-bold">{Math.round(totalMonth).toLocaleString('en-US')} ج</p>
          <p className="text-[10px] opacity-80">{monthPays.length} عملية</p>
        </div>
        <div className="rounded-2xl p-3 bg-white shadow-sm flex items-center">
          <p className="text-[12px]" style={{ color: '#6f7974' }}>
            قبض صاحب الأكاديمية / المدير العام — المبلغ يدوي، ويظهر في الصندوق كمصروف «راتب المدير العام».
          </p>
        </div>
      </div>

      <PayOwnerForm month={monthKey} monthLabel={monthLabel} />

      <div>
        <h3 className="font-bold text-[14px] mb-2">سجل القبض — {monthLabel}</h3>
        <div className="space-y-2">
          {monthPays.map((p) => {
            const d = (p.details || {}) as any
            return (
              <div key={p.id} className="bg-white rounded-xl p-3 shadow-sm">
                <div className="flex justify-between items-center">
                  <p className="font-bold">{d.name || 'المدير العام'}</p>
                  <p className="font-bold" style={{ color: '#755b1b' }}>
                    {Number(d.amount || 0).toLocaleString('en-US')} ج
                  </p>
                </div>
                <p className="text-[11px]" style={{ color: '#6f7974' }}>
                  {String(p.created_at || '').slice(0, 16).replace('T', ' ')}
                  {d.note ? ` · ${d.note}` : ''}
                </p>
              </div>
            )
          })}
          {monthPays.length === 0 && (
            <p className="text-[12px] text-[#6f7974] bg-white rounded-xl p-3">لا سجلات قبض للمدير في الشهر ده</p>
          )}
        </div>
      </div>
    </div>
  )
}
