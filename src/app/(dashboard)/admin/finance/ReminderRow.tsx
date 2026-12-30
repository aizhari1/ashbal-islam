'use client'

import { useTransition, useState } from 'react'
import { markReminded, clearReminder, restoreReminder } from '@/app/actions/reminders'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

type Student = {
  id: string
  code: string
  name: string
  phone: string | null
  amount_due: number
  sessions: number
  due_date: string
  teacher: string
  reminded_at: string
  wa: string
  reason?: string
  status?: string
}

export function ReminderRow({ student: s, cleared = false }: { student: Student; cleared?: boolean }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState('')

  function onRemind() {
    startTransition(async () => {
      const fd = new FormData()
      fd.set('student_id', s.id)
      fd.set('student_name', s.name)
      fd.set('code', s.code)
      await markReminded(fd)
      setMsg('تم تسجيل التذكير')
      if (s.wa) window.open(s.wa, '_blank')
      router.refresh()
    })
  }

  function onClear() {
    startTransition(async () => {
      const fd = new FormData()
      fd.set('student_id', s.id)
      fd.set('student_name', s.name)
      fd.set('code', s.code)
      fd.set('due_date', s.due_date || '')
      const r: any = cleared ? await restoreReminder(fd) : await clearReminder(fd)
      if (r?.error) return setMsg(r.error)
      router.refresh()
    })
  }

  return (
    <div className="card p-3.5">
      <div className="flex justify-between items-start gap-2 mb-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <Link href={`/admin/students/${s.id}`} className="font-bold text-[14px] truncate" style={{ color: '#111e1a' }}>
              {s.name}
            </Link>
            {s.status && s.status !== 'نشط' && s.status !== 'active' && (
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0"
                style={{ background: '#fff4e5', color: '#8a5a12', border: '1px solid #e8b84a' }}
              >
                {s.status}
              </span>
            )}
          </div>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            {s.teacher} · {s.code}
          </p>
        </div>
        <div className="text-left shrink-0">
          <p className="text-[16px] font-bold" style={{ color: '#ba1a1a' }}>{s.amount_due.toLocaleString('ar-EG')}</p>
          <p className="text-[10px]" style={{ color: '#6f7974' }}>{s.sessions} حصة</p>
        </div>
      </div>

      {s.reason && (
        <p className="text-[11px] mb-2" style={{ color: '#176b52' }}>{s.reason}</p>
      )}

      {/* التاريخان بياخدوا المساحة كلها — تاريخ الاستحقاق وآخر تذكير هم أهم حاجة في الصف */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="rounded-xl px-3 py-2" style={{ background: '#f4fbf7', border: '1px solid #cde8dc' }}>
          <p className="text-[10px] font-bold" style={{ color: '#6f7974' }}>تاريخ الاستحقاق</p>
          <p className="text-[14px] font-bold" style={{ color: '#111e1a' }} dir="ltr">{s.due_date || '—'}</p>
        </div>
        <div className="rounded-xl px-3 py-2" style={{ background: '#f4fbf7', border: '1px solid #cde8dc' }}>
          <p className="text-[10px] font-bold" style={{ color: '#6f7974' }}>آخر تذكير</p>
          <p className="text-[14px] font-bold" style={{ color: '#111e1a' }} dir="ltr">{s.reminded_at || '—'}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        {s.wa ? (
          <a
            href={s.wa}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[12px] font-semibold px-3 py-1.5 rounded-full"
            style={{ background: '#e8f7f0', color: '#176b52' }}
          >
            <span className="material-symbols-outlined text-[16px]">chat</span>
            واتساب
          </a>
        ) : (
          <span className="text-[11px]" style={{ color: '#6f7974' }}>لا يوجد رقم</span>
        )}

        <button
          type="button"
          onClick={onRemind}
          disabled={isPending}
          className="px-4 py-1.5 rounded-full text-[13px] font-bold border-2"
          style={{ borderColor: '#c74747', color: '#c74747', background: '#fff' }}
        >
          ذكّر
        </button>

        {/* الحذف بقى للصف نفسه — مش للقائمة كلها */}
        <button
          type="button"
          onClick={onClear}
          disabled={isPending}
          className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full text-[13px] font-bold"
          style={
            cleared
              ? { background: '#fff', color: '#755b1b', border: '2px solid #e8b84a' }
              : { background: '#176b52', color: '#fff' }
          }
        >
          <span className="material-symbols-outlined text-[16px]">{cleared ? 'undo' : 'check'}</span>
          {cleared ? 'إرجاع' : 'تم'}
        </button>
      </div>
      {msg && <p className="text-[11px] mt-2" style={{ color: '#176b52' }}>{msg}</p>}
    </div>
  )
}
