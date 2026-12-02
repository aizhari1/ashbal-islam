'use client'

import { useMemo, useState, useTransition } from 'react'
import { recordCashboxEntry } from '@/app/actions/cashbox'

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

export default function CashboxForm() {
  const months = useMemo(() => monthOptions(), [])
  const [type, setType] = useState<'income' | 'expense'>('expense')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [month, setMonth] = useState(months[0]?.value || '')
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()

  const submit = () => {
    setMsg('')
    start(async () => {
      const fd = new FormData()
      fd.set('type', type)
      fd.set('amount', amount)
      fd.set('note', note)
      fd.set('month', month)
      const r: any = await recordCashboxEntry(fd)
      if (r?.error) setMsg(r.error)
      else {
        setMsg('تم ✓')
        setAmount('')
        setNote('')
      }
    })
  }

  return (
    <div className="card p-4 space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setType('expense')} className="rounded-xl py-2 text-[13px] font-bold"
          style={type === 'expense' ? { background: '#ba1a1a', color: '#fff' } : { background: '#fff', border: '1px solid #e5efe8' }}>مصروف</button>
        <button type="button" onClick={() => setType('income')} className="rounded-xl py-2 text-[13px] font-bold"
          style={type === 'income' ? { background: '#176b52', color: '#fff' } : { background: '#fff', border: '1px solid #e5efe8' }}>دخل</button>
      </div>
      <div>
        <label className="text-[12px]" style={{ color: '#6f7974' }}>الشهر</label>
        <select value={month} onChange={(e) => setMonth(e.target.value)} className="w-full mt-1 rounded-xl border px-3 py-2 text-[13px]">
          {months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
      </div>
      <div>
        <label className="text-[12px]" style={{ color: '#6f7974' }}>المبلغ</label>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} type="number" className="w-full mt-1 rounded-xl border px-3 py-2 text-[13px]" dir="ltr" />
      </div>
      <div>
        <label className="text-[12px]" style={{ color: '#6f7974' }}>ملاحظة</label>
        <input value={note} onChange={(e) => setNote(e.target.value)} className="w-full mt-1 rounded-xl border px-3 py-2 text-[13px]" />
      </div>
      <button type="button" disabled={pending} onClick={submit} className="w-full rounded-xl py-3 text-[14px] font-bold text-white" style={{ background: '#176b52' }}>
        {pending ? '...' : 'حفظ'}
      </button>
      {msg && <p className="text-[12px] text-center">{msg}</p>}
    </div>
  )
}
