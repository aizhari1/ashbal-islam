import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { PaySupervisorForm } from './PaySupervisorForm'

export const dynamic = 'force-dynamic'

export default async function SupervisorsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: supervisors } = await supabase
    .from('profiles')
    .select('id, code, full_name')
    .eq('role', 'supervisor')
    .order('full_name')

  const { data: pays } = await supabase
    .from('activity_log')
    .select('*')
    .eq('action', 'supervisor_pay')
    .order('created_at', { ascending: false })
    .limit(100)

  const paidByName: Record<string, number> = {}
  for (const p of pays ?? []) {
    const d = p.details as { name?: string; amount?: number }
    if (d?.name) paidByName[d.name] = (paidByName[d.name] || 0) + Number(d.amount || 0)
  }

  const rows = (supervisors ?? []).map((s) => {
    const paid = paidByName[s.full_name] || 0
    return { ...s, paid }
  })

  return (
    <div className="min-h-dvh bg-[#f5f0e8] max-w-lg mx-auto">
      <header className="bg-[#0f5c4c] text-white px-4 py-3 text-center font-bold">رواتب الإشراف</header>
      <main className="px-4 py-4 pb-28">
        <Link href="/admin" className="text-[#0d9b8a] text-[13px]">
          ← الرئيسية
        </Link>

        <h2 className="text-[14px] font-bold mb-2 text-[#0f5c4c] mt-2">المشرفون</h2>
        <div className="bg-white rounded-2xl overflow-hidden shadow-sm mb-4">
          <div className="grid grid-cols-2 gap-1 px-3 py-2 text-[11px] font-bold text-[#6f7974] border-b">
            <span>المشرف</span>
            <span className="text-left">إجمالي المقبوض</span>
          </div>
          {rows.map((r) => (
            <div key={r.id} className="grid grid-cols-2 gap-1 px-3 py-2.5 text-[13px] border-b last:border-0">
              <span className="font-medium truncate">{r.full_name}</span>
              <span className="text-left font-bold text-[#0d9b8a]">{Number(r.paid).toLocaleString('en-US')} ج</span>
            </div>
          ))}
          {rows.length === 0 && <p className="p-4 text-[12px] text-[#6f7974]">لا مشرفين مسجلين بدور مشرف</p>}
        </div>

        <PaySupervisorForm supervisors={(supervisors ?? []).map((s) => s.full_name).filter(Boolean)} />

        <h2 className="text-[14px] font-bold mb-2 text-[#0f5c4c] mt-4">سجل القبض</h2>
        <div className="space-y-2">
          {(pays ?? []).slice(0, 30).map((p) => {
            const d = (p.details || {}) as {
              name?: string
              amount?: number
              students?: number
              price_per_student?: number
              month?: string
              note?: string
            }
            return (
              <div key={p.id} className="bg-white rounded-xl p-3 shadow-sm text-[13px]">
                <div className="flex justify-between gap-2">
                  <p className="font-bold">{d.name || 'مشرف'}</p>
                  <p className="font-bold text-[#0d9b8a]">{Number(d.amount || 0).toLocaleString('en-US')} ج</p>
                </div>
                <p className="text-[11px] text-[#6f7974]">
                  {d.students != null && d.price_per_student != null
                    ? `${d.students} طالب × ${d.price_per_student} ج`
                    : '—'}
                  {d.month ? ` · شهر ${d.month}` : ''}
                  {d.note ? ` · ${d.note}` : ''}
                </p>
              </div>
            )
          })}
          {(pays ?? []).length === 0 && (
            <p className="text-[12px] text-[#6f7974] bg-white rounded-xl p-3">لا سجلات قبض بعد</p>
          )}
        </div>
      </main>
    </div>
  )
}
