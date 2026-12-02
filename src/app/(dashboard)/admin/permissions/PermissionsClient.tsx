'use client'

import { useState, useTransition } from 'react'
import { saveRoleCards } from './actions'
import type { CardMeta, CardRole } from '@/lib/role-cards'

const ROLES: { key: CardRole; label: string }[] = [
  { key: 'teacher', label: 'المعلم' },
  { key: 'supervisor', label: 'المشرف' },
  { key: 'admin', label: 'الإدارة' },
]

export default function PermissionsClient({ catalog, hidden }: { catalog: Record<CardRole, CardMeta[]>; hidden: Record<CardRole, string[]> }) {
  const [role, setRole] = useState<CardRole>('teacher')
  const [state, setState] = useState<Record<CardRole, Set<string>>>({
    admin: new Set(hidden.admin), supervisor: new Set(hidden.supervisor), teacher: new Set(hidden.teacher),
  })
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()

  const toggle = (href: string) => setState((s) => {
    const n = new Set(s[role]); n.has(href) ? n.delete(href) : n.add(href)
    return { ...s, [role]: n }
  })
  const save = () => {
    setMsg('')
    start(async () => {
      const r: any = await saveRoleCards(role, Array.from(state[role]))
      setMsg(r?.error ? r.error : 'تم الحفظ ✓')
    })
  }

  return (
    <div className="px-4 space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {ROLES.map((r) => (
          <button key={r.key} type="button" onClick={() => { setRole(r.key); setMsg('') }} className="rounded-xl py-2 text-[13px] font-bold"
            style={role === r.key ? { background: '#176b52', color: '#fff' } : { background: '#fff', color: '#3f4944', border: '1px solid #e5efe8' }}>{r.label}</button>
        ))}
      </div>
      <p className="text-[12px]" style={{ color: '#6f7974' }}>العلامة ✓ = الخانة ظاهرة. شيل العلامة لإخفائها عن {ROLES.find((r) => r.key === role)?.label}.</p>
      <div className="space-y-2">
        {catalog[role].map((c) => {
          const on = !state[role].has(c.href)
          return (
            <label key={c.href} className="card p-3 flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={on} onChange={() => toggle(c.href)} className="w-5 h-5" />
              <span className="text-[13px] font-bold flex-1">{c.title}</span>
              <span className="text-[10px]" style={{ color: '#6f7974' }} dir="ltr">{c.href}</span>
            </label>
          )
        })}
      </div>
      <button type="button" disabled={pending} onClick={save} className="w-full rounded-xl py-3 text-[14px] font-bold text-white" style={{ background: '#176b52' }}>
        {pending ? 'جاري الحفظ...' : 'حفظ'}
      </button>
      {msg && <p className="text-[12px] text-center" style={{ color: msg.includes('✓') ? '#176b52' : '#93000a' }}>{msg}</p>}
      <p className="text-[11px]" style={{ color: '#6f7974' }}>الإخفاء بيشيل الخانة من الرئيسية فقط، مش بيمنع فتح الرابط مباشرة.</p>
    </div>
  )
}
