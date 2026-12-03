'use client'

import { useState, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

export function PayOwnerForm({
  month,
  monthLabel,
  defaultName = 'المدير العام',
}: {
  month: string
  monthLabel?: string
  defaultName?: string
}) {
  const router = useRouter()
  const [name, setName] = useState(defaultName)
  const [amountStr, setAmountStr] = useState('')
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState('')
  const [isPending, startTransition] = useTransition()

  const amount = Math.max(0, Number(amountStr) || 0)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setMsg('اكتب اسم المدير')
      return
    }
    if (amount <= 0) {
      setMsg('أدخل مبلغ القبض')
      return
    }
    startTransition(async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      const details = {
        name: name.trim(),
        amount,
        note,
        month,
        role: 'owner',
      }
      const { error } = await supabase.from('activity_log').insert({
        actor_id: user?.id,
        action: 'owner_pay',
        entity_type: 'owner',
        details,
      })
      await supabase.from('activity_log').insert({
        actor_id: user?.id,
        action: 'finance_expense',
        entity_type: 'finance',
        details: {
          amount,
          category: 'راتب المدير العام',
          description: `قبض المدير العام (${name.trim()}) · ${amount} ج · شهر ${month}${note ? ' — ' + note : ''}`,
          month,
          owner_name: name.trim(),
        },
      })
      if (error) setMsg(error.message)
      else {
        setMsg(`تم تسجيل قبض ${name.trim()}: ${amount.toLocaleString('en-US')} ج ✓`)
        setAmountStr('')
        setNote('')
        router.refresh()
      }
    })
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
      <h3 className="font-bold text-[14px]">تسجيل قبض للمدير العام</h3>
      <p className="text-[12px]" style={{ color: '#6f7974' }}>
        الأجر تكتبه يدوي، ويُسجَّل على شهر {monthLabel || month}.
      </p>
      <div>
        <label className="text-[11px] font-bold block mb-1">الاسم</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
          required
        />
      </div>
      <div>
        <label className="text-[11px] font-bold block mb-1">المبلغ (ج)</label>
        <input
          type="number"
          min={0}
          step="0.01"
          value={amountStr}
          onChange={(e) => setAmountStr(e.target.value)}
          placeholder="مثال: 5000"
          className="w-full border rounded-xl px-3 py-2.5 text-[14px]"
          dir="ltr"
          required
        />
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
        disabled={isPending || amount <= 0}
        className="w-full bg-[#0f5c4c] text-white py-2.5 rounded-xl font-bold disabled:opacity-50"
      >
        {isPending ? 'جاري التسجيل...' : 'تسجيل القبض'}
      </button>
    </form>
  )
}
