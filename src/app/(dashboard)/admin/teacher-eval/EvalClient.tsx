'use client'

import { useState, useTransition } from 'react'
import { saveAdminEval } from '@/app/actions/admin-eval'

type P = { id: string; name: string }
type H = { id: string; name: string; kind: string; score: number; notes?: string | null; date: string }

const CRIT = [
  { k: 'speed', label: 'السرعة' },
  { k: 'commitment', label: 'الالتزام' },
  { k: 'attendance', label: 'عدم الغياب' },
] as const

export default function EvalClient({ teachers, supervisors, history }: { teachers: P[]; supervisors: P[]; history: H[] }) {
  const [kind, setKind] = useState<'teacher' | 'supervisor'>('teacher')
  const [targetId, setTargetId] = useState('')
  const [c, setC] = useState({ speed: 5, commitment: 5, attendance: 5 })
  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()
  const list = kind === 'teacher' ? teachers : supervisors

  function submit() {
    start(async () => {
      const r = await saveAdminEval({ kind, targetId, notes, ...c })
      if (r?.error) setMsg(r.error)
      else { setMsg('تم حفظ التقييم'); setNotes(''); }
    })
  }

  return (
    <div className="px-4 space-y-3">
      <div className="flex gap-1 p-1 rounded-2xl bg-white shadow-sm">
        {(['teacher', 'supervisor'] as const).map((k) => (
          <button key={k} type="button" onClick={() => { setKind(k); setTargetId('') }}
            className="flex-1 py-2 rounded-xl text-[13px] font-bold"
            style={kind === k ? { background: '#176b52', color: '#fff' } : { color: '#3f4944' }}>
            {k === 'teacher' ? 'معلم' : 'مشرف'}
          </button>
        ))}
      </div>
      <div className="card p-4 space-y-3">
        <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="input w-full">
          <option value="">— اختر {kind === 'teacher' ? 'المعلم' : 'المشرف'} —</option>
          {list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        {CRIT.map(({ k, label }) => (
          <div key={k}>
            <label className="text-[12px] font-medium">{label} ({c[k]}/5)</label>
            <input type="range" min={1} max={5} value={c[k]} className="w-full"
              onChange={(e) => setC((x) => ({ ...x, [k]: Number(e.target.value) }))} />
          </div>
        ))}
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="ملاحظات" className="input w-full" />
        {msg && <p className="text-[12px] font-bold" style={{ color: '#176b52' }}>{msg}</p>}
        <button type="button" onClick={submit} disabled={pending} className="btn-primary w-full py-3">حفظ التقييم</button>
      </div>
      <h2 className="text-[14px] font-bold pt-2">آخر التقييمات</h2>
      <div className="space-y-2">
        {history.map((h) => (
          <div key={h.id} className="card p-3 text-[13px]">
            <p className="font-bold">{h.name} <span className="text-[11px] font-normal" style={{ color: '#6f7974' }}>({h.kind === 'admin_teacher_eval' ? 'معلم' : 'مشرف'} · {h.date})</span></p>
            <p style={{ color: '#176b52' }}>الدرجة: {h.score.toFixed(1)}/5</p>
            {h.notes && <p className="text-[12px]" style={{ color: '#6f7974' }}>{h.notes}</p>}
          </div>
        ))}
      </div>
    </div>
  )
}
