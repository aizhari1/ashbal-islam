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
  const [students, setStudents] = useState('')
  const [price, setPrice] = useState('')
  const [note, setNote] = useState('')
  const [month, setMonth] = useState(defaultExpenseMonth)
  const [msg, setMsg] = useState('')
  const [isPending, startTransition] = useTransition()

  const nStudents = Math.max(0, Number(students) || 0)
  const priceNum = Math.max(0, Number(price) || 0)
  const amount = Math.round(nStudents * priceNum * 100) / 100

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name) {
      setMsg('اختار اسم المشرف')
      return
    }
    if (nStudents <= 0) {
      setMsg('أدخل عدد الطلاب')
      return
    }
    if (priceNum <= 0) {
      setMsg('أدخل السعر لكل طالب')
      return
    }
    if (amount <= 0) {
      setMsg('المبلغ غير صحيح')
      return
    }
    startTransition(async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      const details = {
        name,
        amount,
        note,
        month,
        students: nStudents,
        price_per_student: priceNum,
      }
      const { error } = await supabase.from('activity_log').insert({
        actor_id: user?.id,
        action: 'supervisor_pay',
        entity_type: 'supervisor',
        details,
      })
      await supabase.from('activity_log').insert({
        actor_id: user?.id,
        action: 'finance_expense',
        entity_type: 'finance',
        details: {
          amount,
          category: 'رواتب إشراف',
          description: `راتب إشراف ${name} · ${nStudents} طالب × ${priceNum} ج · شهر ${month}${note ? ' — ' + note : ''}`,
          month,
          supervisor_name: name,
          students: nStudents,
          price_per_student: priceNum,
        },
      })
      if (error) setMsg(error.message)
      else {
        setMsg(`تم تسجيل قبض ${name}: ${amount.toLocaleString('en-US')} ج ✓`)
        setStudents('')
        setPrice('')
        setNote('')
        router.refresh()
      }
    })
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
      <h3 className="font-bold text-[14px]">تسجيل قبض لمشرف</h3>
      <div>
        <label className="text-[11px] font-bold block mb-1">اسم المشرف</label>
        <select
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
          required
        >
          {supervisors.length === 0 && <option value="">لا مشرفين</option>}
          {supervisors.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[11px] font-bold block mb-1">عدد الطلاب</label>
          <input
            type="number"
            min={1}
            step={1}
            value={students}
            onChange={(e) => setStudents(e.target.value)}
            placeholder="مثال: 40"
            className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
            required
          />
        </div>
        <div>
          <label className="text-[11px] font-bold block mb-1">السعر لكل طالب (ج)</label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="مثال: 5"
            className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
            required
          />
        </div>
      </div>
      <div className="rounded-xl px-3 py-2 text-[13px] font-bold" style={{ background: '#e8f7f0', color: '#176b52' }}>
        القبض = {nStudents || 0} × {priceNum || 0} = {amount.toLocaleString('en-US')} ج
      </div>
      <div>
        <label className="text-[11px] font-bold block mb-1">شهر الاستحقاق</label>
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
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="ملاحظة (اختياري)"
        className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
      />
      {msg && (
        <p className="text-[12px] font-bold" style={{ color: msg.includes('✓') ? '#0d9b8a' : '#93000a' }}>
          {msg}
        </p>
      )}
      <button
        type="submit"
        disabled={isPending || !name || amount <= 0}
        className="w-full bg-[#0f5c4c] text-white py-2.5 rounded-xl font-bold disabled:opacity-50"
      >
        {isPending ? 'جاري التسجيل...' : `تسجيل قبض ${name || 'المشرف'}`}
      </button>
    </form>
  )
}
