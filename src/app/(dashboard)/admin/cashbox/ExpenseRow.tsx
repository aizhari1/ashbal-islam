'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { deleteExpense, updateExpense } from './expense-actions'

const CATEGORIES = ['رواتب', 'رواتب إشراف', 'إيجار', 'مصاريف تشغيل', 'أخرى']

type Props = {
  id: string
  amount: number
  category: string
  description: string
  month: string
  createdLabel: string
}

export function ExpenseRow({
  id,
  amount: initialAmount,
  category: initialCategory,
  description: initialDescription,
  month: initialMonth,
  createdLabel,
}: Props) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [amount, setAmount] = useState(String(initialAmount))
  const [category, setCategory] = useState(initialCategory || 'أخرى')
  const [description, setDescription] = useState(initialDescription || '')
  const [month, setMonth] = useState(initialMonth)
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()

  function save() {
    setMsg('')
    start(async () => {
      const r = await updateExpense({
        id,
        amount: Number(amount),
        category,
        description,
        month,
      })
      if (r?.error) {
        setMsg(r.error)
        return
      }
      setEditing(false)
      router.refresh()
    })
  }

  function remove() {
    if (!confirm('تأكيد حذف المصروف؟')) return
    setMsg('')
    start(async () => {
      const r = await deleteExpense(id)
      if (r?.error) {
        setMsg(r.error)
        return
      }
      router.refresh()
    })
  }

  if (editing) {
    return (
      <div className="bg-white rounded-xl p-3 shadow-sm space-y-2" style={{ border: '1px solid #cde8dc' }}>
        <p className="text-[12px] font-bold" style={{ color: '#176b52' }}>
          تعديل المصروف
        </p>
        <input
          type="number"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-full border rounded-xl px-3 py-2 text-[13px]"
          placeholder="المبلغ"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full border rounded-xl px-3 py-2 text-[13px]"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="w-full border rounded-xl px-3 py-2 text-[13px]"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full border rounded-xl px-3 py-2 text-[13px]"
          placeholder="الوصف"
        />
        {msg && (
          <p className="text-[11px]" style={{ color: '#ba1a1a' }}>
            {msg}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={save}
            className="flex-1 py-2 rounded-xl text-[13px] font-bold text-white"
            style={{ background: '#176b52' }}
          >
            {pending ? '...' : 'حفظ'}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setEditing(false)
              setAmount(String(initialAmount))
              setCategory(initialCategory || 'أخرى')
              setDescription(initialDescription || '')
              setMonth(initialMonth)
              setMsg('')
            }}
            className="flex-1 py-2 rounded-xl text-[13px] font-bold"
            style={{ background: '#f3f4f3', color: '#3f4944' }}
          >
            إلغاء
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl p-3 shadow-sm">
      <div className="flex justify-between gap-2 text-[13px]">
        <div className="min-w-0">
          <p className="font-semibold">{initialCategory || 'مصروف'}</p>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            {initialDescription || createdLabel} · {initialMonth}
          </p>
        </div>
        <span className="font-bold shrink-0" style={{ color: '#ba1a1a' }}>
          -{Number(initialAmount || 0).toLocaleString('en-US')}
        </span>
      </div>
      <div className="flex gap-2 mt-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => setEditing(true)}
          className="flex-1 py-1.5 rounded-lg text-[12px] font-bold"
          style={{ background: '#e8f7f0', color: '#176b52' }}
        >
          تعديل
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={remove}
          className="flex-1 py-1.5 rounded-lg text-[12px] font-bold"
          style={{ background: '#ffdad6', color: '#ba1a1a' }}
        >
          حذف
        </button>
      </div>
      {msg && (
        <p className="text-[11px] mt-1" style={{ color: '#ba1a1a' }}>
          {msg}
        </p>
      )}
    </div>
  )
}
