'use client'

import { useMemo, useState, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

function defaultExpenseMonth() {
  const now = new Date()
  if (now.getDate() <= 2) {
    const d = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  }
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function monthOptions() {
  const out: { value: string; label: string }[] = []
  const now = new Date()
  for (let i = 0; i < 8; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const label = d.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })
    out.push({ value, label })
  }
  return out
}

export function PaySupervisorForm({ supervisors }: { supervisors: string[] }) {
  const router = useRouter()
  const options = useMemo(() => monthOptions(), [])
  const [name, setName] = useState(supervisors[0] || '')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [month, setMonth] = useState(defaultExpenseMonth)
  const [msg, setMsg] = useState('')
  const [isPending, startTransition] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const amt = Number(amount)
    if (!name || !amt) return
    startTransition(async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      const { error } = await supabase.from('activity_log').insert({
        actor_id: user?.id,
        action: 'supervisor_pay',
        entity_type: 'supervisor',
        details: { name, amount: amt, note, month },
      })
      await supabase.from('activity_log').insert({
        actor_id: user?.id,
        action: 'finance_expense',
        entity_type: 'finance',
        details: {
          amount: amt,
          category: 'رواتب إشراف',
          description: `راتب ${name}${note ? ' — ' + note : ''} · شهر ${month}`,
          month,
        },
      })
      if (error) setMsg(error.message)
      else {
        setMsg(`تم تسجيل الدفع على شهر ${month}`)
        setAmount('')
        router.refresh()
      }
    })
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
      <h3 className="font-bold text-[14px]">تسجيل دفع لمشرف</h3>
      <select value={name} onChange={(e) => setName(e.target.value)} className="w-full border rounded-xl px-3 py-2.5 text-[14px]">
        {supervisors.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <input
        type="number"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="المبلغ"
        className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
        required
      />
      <div>
        <label className="text-[11px] font-bold block mb-1">شهر الاستحقاق</label>
        <select value={month} onChange={(e) => setMonth(e.target.value)} className="w-full border rounded-xl px-3 py-2.5 text-[14px]">
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="ملاحظة"
        className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
      />
      {msg && <p className="text-[12px] text-[#0d9b8a]">{msg}</p>}
      <button type="submit" disabled={isPending} className="w-full bg-[#0f5c4c] text-white py-2.5 rounded-xl font-bold">
        تسجيل الدفع
      </button>
    </form>
  )
}
