'use client'

import { useMemo, useState, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

function defaultExpenseMonth() {
  const now = new Date()
  // أول يومين من الشهر → المصروف الافتراضي للشهر السابق (قبض متأخر)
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
    const label = d.toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' })
    out.push({ value, label })
  }
  return out
}

export function CashboxForm() {
  const router = useRouter()
  const options = useMemo(() => monthOptions(), [])
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('رواتب')
  const [description, setDescription] = useState('')
  const [month, setMonth] = useState(defaultExpenseMonth)
  const [msg, setMsg] = useState('')
  const [isPending, startTransition] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const amt = Number(amount)
    if (!amt || amt <= 0) {
      setMsg('أدخل مبلغاً صحيحاً')
      return
    }
    if (!/^\d{4}-\d{2}$/.test(month)) {
      setMsg('اختار شهر صحيح')
      return
    }
    startTransition(async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      const { error } = await supabase.from('activity_log').insert({
        actor_id: user?.id,
        action: 'finance_expense',
        entity_type: 'finance',
        details: {
          amount: amt,
          category,
          description,
          entry_type: 'مصروف',
          month,
        },
      })
      if (error) setMsg(error.message)
      else {
        setMsg(`تم تسجيل المصروف على شهر ${month}`)
        setAmount('')
        setDescription('')
        router.refresh()
      }
    })
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <input
        type="number"
        step="0.01"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="المبلغ"
        className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
        required
      />
      <select
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
      >
        <option>رواتب</option>
        <option>رواتب إشراف</option>
        <option>إيجار</option>
        <option>مصاريف تشغيل</option>
        <option>أخرى</option>
      </select>
      <div>
        <label className="text-[11px] font-bold block mb-1">شهر الاستحقاق (مش شهر الدفع)</label>
        <select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="الوصف"
        className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
      />
      {msg && <p className="text-[12px] text-[#0d9b8a]">{msg}</p>}
      <button
        type="submit"
        disabled={isPending}
        className="w-full bg-[#0d9b8a] text-white py-2.5 rounded-xl font-bold disabled:opacity-50"
      >
        تسجيل المصروف
      </button>
    </form>
  )
}
