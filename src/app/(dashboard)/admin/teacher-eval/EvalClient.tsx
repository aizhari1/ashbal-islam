'use client'

import { useMemo, useState, useTransition } from 'react'
import { saveAdminEval } from '@/app/actions/admin-eval'
import type { SessionRating } from '@/lib/teacher-ratings'

type Person = { id: string; name: string }
type Hist = {
  id: string
  name: string
  kind: string
  score: number
  notes?: string | null
  date: string
  criteria?: { speed?: number; commitment?: number; attendance?: number } | null
}
type ParentEv = {
  id: string
  date: string
  student_name: string
  parent_name: string
  teacher_hint?: string
  answers: Record<string, string>
}

const CRIT = [
  { k: 'speed' as const, label: 'السرعة' },
  { k: 'commitment' as const, label: 'الالتزام' },
  { k: 'attendance' as const, label: 'عدم الغياب' },
]

export default function EvalClient({
  teachers,
  supervisors,
  history,
  parentEvals,
  sessions,
}: {
  teachers: Person[]
  supervisors: Person[]
  history: Hist[]
  parentEvals: ParentEv[]
  sessions: SessionRating[]
}) {
  const [tab, setTab] = useState<'send' | 'inbox'>('send')
  const [kind, setKind] = useState<'teacher' | 'supervisor'>('teacher')
  const [targetId, setTargetId] = useState('')
  const [c, setC] = useState({ speed: 4, commitment: 4, attendance: 4 })
  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()
  const list = kind === 'teacher' ? teachers : supervisors
  const targetName = list.find((t) => t.id === targetId)?.name || ''

  const relatedParent = useMemo(() => {
    if (!targetName) return parentEvals.slice(0, 15)
    const n = targetName.trim()
    return parentEvals.filter((e) => {
      const blob = `${e.teacher_hint || ''} ${Object.values(e.answers || {}).join(' ')} ${e.student_name}`
      return blob.includes(n) || !n
    }).slice(0, 20)
  }, [parentEvals, targetName])

  function submit() {
    if (!targetId) {
      setMsg('اختَر الشخص أولاً')
      return
    }
    start(async () => {
      const r = await saveAdminEval({ kind, targetId, notes, ...c })
      if (r?.error) setMsg(r.error)
      else {
        setMsg('تم حفظ التقييم')
        setNotes('')
      }
    })
  }

  return (
    <div className="px-4 space-y-3">
      <div className="flex gap-1 p-1 rounded-2xl bg-white shadow-sm">
        {(
          [
            { id: 'send' as const, label: 'إرسال تقييم' },
            { id: 'inbox' as const, label: 'تقييمات واردة' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className="flex-1 py-2 rounded-xl text-[13px] font-bold"
            style={tab === t.id ? { background: '#176b52', color: '#fff' } : { color: '#3f4944' }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'send' && (
        <>
          <div className="flex gap-1 p-1 rounded-2xl bg-white shadow-sm">
            {(['teacher', 'supervisor'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setKind(k)
                  setTargetId('')
                  setMsg('')
                }}
                className="flex-1 py-2 rounded-xl text-[13px] font-bold"
                style={kind === k ? { background: '#00513c', color: '#fff' } : { color: '#3f4944' }}
              >
                {k === 'teacher' ? 'تقييم معلم' : 'تقييم مشرف'}
              </button>
            ))}
          </div>

          <div className="card p-4 space-y-3">
            <p className="text-[12px]" style={{ color: '#6f7974' }}>
              معايير من 1 إلى 5 + خانة ملاحظات. الدرجة النهائية متوسط المعايير.
            </p>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="input w-full"
            >
              <option value="">— اختر {kind === 'teacher' ? 'المعلم' : 'المشرف'} —</option>
              {list.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            {CRIT.map(({ k, label }) => (
              <div key={k}>
                <label className="text-[12px] font-medium">
                  {label} ({c[k]}/5)
                </label>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={c[k]}
                  className="range-ashbal"
                  style={{ ['--range-pct' as any]: `${((c[k] - 1) / 4) * 100}%` }}
                  aria-label={label}
                  onChange={(e) => setC((x) => ({ ...x, [k]: Number(e.target.value) }))}
                />
              </div>
            ))}

            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="ملاحظات (اختياري)"
              className="input w-full"
            />

            {msg && (
              <p className="text-[12px] font-bold" style={{ color: '#176b52' }}>
                {msg}
              </p>
            )}
            <button type="button" onClick={submit} disabled={pending} className="btn-primary w-full py-3">
              {pending ? 'جاري الحفظ...' : 'حفظ التقييم'}
            </button>
          </div>

          <h2 className="text-[14px] font-bold pt-1">آخر تقييمات الحصص</h2>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            اللي بيسجّله الإشراف من «تقييم حصة» — نفس التقييم اللي المعلم بيشوفه
          </p>
          <div className="space-y-2">
            {sessions.length === 0 && (
              <p className="text-[12px] text-center py-4" style={{ color: '#6f7974' }}>
                مفيش تقييمات حصص بعد
              </p>
            )}
            {sessions.map((r) => (
              <div key={r.id} className="card p-3 text-[13px]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{r.teacherName}</p>
                    <p className="text-[11px]" style={{ color: '#6f7974' }}>
                      {r.studentName ? `${r.studentName} · ` : ''}
                      {r.sessionDate || r.createdAt.slice(0, 10)}
                      {r.evaluatorName ? ` · ${r.evaluatorName}` : ''}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold shrink-0" style={{ color: '#755b1b' }}>
                    {r.camera || '—'}
                  </span>
                </div>
                <p className="text-[11px] mt-1" style={{ color: '#6f7974' }}>
                  أداء {r.performance ?? '—'} · جودة {r.quality ?? '—'} · تفاعل {r.interaction ?? '—'} · درجة{' '}
                  {r.score ?? '—'}
                </p>
                {r.noteText && (
                  <p className="text-[12px] mt-1" style={{ color: '#3f4944' }}>
                    {r.noteText}
                  </p>
                )}
              </div>
            ))}
          </div>

          <h2 className="text-[14px] font-bold pt-1">آخر تقييمات الإدارة</h2>
          <div className="space-y-2">
            {history.length === 0 && (
              <p className="text-[12px] text-center py-4" style={{ color: '#6f7974' }}>
                مفيش تقييمات محفوظة بعد
              </p>
            )}
            {history.map((h) => (
              <div key={h.id} className="card p-3 text-[13px]">
                <p className="font-bold">
                  {h.name}{' '}
                  <span className="text-[11px] font-normal" style={{ color: '#6f7974' }}>
                    ({h.kind === 'admin_teacher_eval' ? 'معلم' : 'مشرف'} · {h.date})
                  </span>
                </p>
                <p style={{ color: '#176b52' }}>الدرجة: {h.score.toFixed(1)}/5</p>
                {h.criteria && (
                  <p className="text-[11px]" style={{ color: '#6f7974' }}>
                    سرعة {h.criteria.speed ?? '—'} · التزام {h.criteria.commitment ?? '—'} · حضور{' '}
                    {h.criteria.attendance ?? '—'}
                  </p>
                )}
                {h.notes && (
                  <p className="text-[12px] mt-1" style={{ color: '#3f4944' }}>
                    {h.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'inbox' && (
        <>
          <p className="text-[12px]" style={{ color: '#6f7974' }}>
            تقييمات أولياء الأمور الواردة (تظهر للمعلم/الإشراف ضمن سجل التقييمات).
          </p>
          <div className="space-y-2">
            {relatedParent.length === 0 && (
              <p className="text-[12px] text-center py-6" style={{ color: '#6f7974' }}>
                مفيش تقييمات واردة حالياً
              </p>
            )}
            {relatedParent.map((e) => (
              <div key={e.id} className="card p-3.5 text-[13px]">
                <p className="font-bold">{e.student_name || 'طالب'}</p>
                <p className="text-[11px]" style={{ color: '#6f7974' }}>
                  {e.parent_name || 'ولي أمر'} · {e.date}
                </p>
                <div className="mt-2 space-y-1">
                  {Object.entries(e.answers || {}).map(([k, v]) => (
                    <p key={k} className="text-[11px]">
                      <span style={{ color: '#6f7974' }}>{k}:</span> {String(v)}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
