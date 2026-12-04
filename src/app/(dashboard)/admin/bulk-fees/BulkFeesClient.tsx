'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { applyBulkFees, type BulkFeeRow } from './actions'

const money = (n: number) => Math.round(n).toLocaleString('en-US')
const inp = 'w-full mt-1 rounded-xl border px-3 py-2 text-[13px]'

export default function BulkFeesClient({ rows }: { rows: BulkFeeRow[] }) {
  const router = useRouter()
  const [list] = useState(rows)
  const [sel, setSel] = useState<Set<string>>(() => new Set(rows.map((r) => r.id)))
  const [ads, setAds] = useState('')
  const [sup, setSup] = useState('')
  const [other, setOther] = useState('')
  const [tRate, setTRate] = useState('')
  const [tHalf, setTHalf] = useState(false)
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()

  function calc(r: BulkFeeRow) {
    const on = sel.has(r.id)
    const a = on && ads !== '' ? Number(ads) || 0 : r.ads
    const s = on && sup !== '' ? Number(sup) || 0 : r.sup
    const o = on && other !== '' ? Number(other) || 0 : r.other
    const tr = on && tHalf ? Math.round((r.parent / 2) * 100) / 100 : on && tRate !== '' ? Number(tRate) || 0 : r.teacherRate
    const income = r.parent * r.sessions
    const teacher = tr * r.sessions
    const extras = a + s + o
    return { income, teacher, extras, tr, profit: income - teacher - extras }
  }
  const totals = useMemo(() => list.reduce((t, r) => { const c = calc(r); return { income: t.income + c.income, teacher: t.teacher + c.teacher, extras: t.extras + c.extras, profit: t.profit + c.profit } }, { income: 0, teacher: 0, extras: 0, profit: 0 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list, sel, ads, sup, other, tRate, tHalf])

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const allOn = list.length > 0 && list.every((r) => sel.has(r.id))
  const toggleAll = () => setSel(allOn ? new Set() : new Set(list.map((r) => r.id)))

  function submit() {
    setMsg('')
    start(async () => {
      const r: any = await applyBulkFees({ ids: Array.from(sel), ads: ads === '' ? null : Number(ads), sup: sup === '' ? null : Number(sup), other: other === '' ? null : Number(other), teacherRate: tHalf || tRate === '' ? null : Number(tRate), teacherHalf: tHalf })
      if (r?.error) return setMsg(r.error)
      setMsg(`تم التعميم على ${r.count} طالب ✓`)
      setAds(''); setSup(''); setOther(''); setTRate(''); setTHalf(false)
      router.refresh()
    })
  }

  return (
    <div className="space-y-3">
      <div className="card p-4 space-y-3">
        <p className="text-[13px] font-bold">تعميم رسوم / سعر المعلم</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[12px] font-bold">إشراف (ج)<input type="number" min={0} inputMode="decimal" className={inp} style={{ borderColor: '#cde8dc' }} value={sup} onChange={(e) => setSup(e.target.value)} /></label>
          <label className="text-[12px] font-bold">إعلانات (ج)<input type="number" min={0} inputMode="decimal" className={inp} style={{ borderColor: '#cde8dc' }} value={ads} onChange={(e) => setAds(e.target.value)} /></label>
          <label className="text-[12px] font-bold">أخرى (ج)<input type="number" min={0} inputMode="decimal" className={inp} style={{ borderColor: '#cde8dc' }} value={other} onChange={(e) => setOther(e.target.value)} /></label>
        </div>
        <div className="rounded-xl p-3 space-y-2" style={{ background: '#f4faf7', border: '1px solid #cde8dc' }}>
          <p className="text-[12px] font-bold">سعر حصة المعلم</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[12px]">سعر ثابت (ج)<input type="number" min={0} inputMode="decimal" disabled={tHalf} className={inp} style={{ borderColor: '#cde8dc' }} value={tRate} onChange={(e) => setTRate(e.target.value)} /></label>
            <label className="text-[12px] flex items-end gap-2 pb-2"><input type="checkbox" checked={tHalf} onChange={(e) => setTHalf(e.target.checked)} className="w-5 h-5" />نص سعر ولي الأمر (50 ← 25)</label>
          </div>
        </div>
        <button type="button" disabled={pending || sel.size === 0} onClick={submit} className="w-full rounded-xl py-3 text-[14px] font-bold text-white disabled:opacity-50" style={{ background: '#176b52' }}>
          {pending ? 'جاري التعميم...' : `تعميم على ${sel.size} طالب`}
        </button>
        {msg && <p className="text-[12px] text-center font-bold">{msg}</p>}
      </div>

      <div className="card p-3 flex justify-between text-[12px]">
        <button type="button" onClick={toggleAll} className="font-bold" style={{ color: '#176b52' }}>{allOn ? 'إلغاء الكل' : 'تحديد الكل'}</button>
        <span style={{ color: '#6f7974' }}>{sel.size} / {list.length}</span>
      </div>

      <div className="card p-3 text-[12px] grid grid-cols-2 gap-1">
        <p>دخل أولياء: {money(totals.income)}</p>
        <p>تكلفة معلمين: {money(totals.teacher)}</p>
        <p>رسوم إضافية: {money(totals.extras)}</p>
        <p className="font-bold" style={{ color: totals.profit >= 0 ? '#176b52' : '#93000a' }}>صافي: {money(totals.profit)}</p>
      </div>

      <div className="space-y-2">
        {list.map((r) => {
          const c = calc(r)
          return (
            <label key={r.id} className="card p-3 flex gap-2 items-start cursor-pointer">
              <input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="mt-1 w-5 h-5" />
              <div className="flex-1 min-w-0 text-[12px]">
                <p className="font-bold text-[13px] truncate">{r.name} <span style={{ color: '#6f7974' }} className="font-normal">· {r.code}</span></p>
                <p style={{ color: '#6f7974' }}>{r.teacher || 'بدون معلم'} · {r.sessions} حصة × {money(r.parent)} (معلم {money(c.tr)})</p>
                <p>دخل {money(c.income)} − معلم {money(c.teacher)} − رسوم {money(c.extras)}</p>
                <p className="font-bold" style={{ color: c.profit >= 0 ? '#176b52' : '#93000a' }}>{c.profit >= 0 ? 'فائض/ربح' : 'عجز'}: {money(Math.abs(c.profit))} ج</p>
              </div>
            </label>
          )
        })}
      </div>
    </div>
  )
}
