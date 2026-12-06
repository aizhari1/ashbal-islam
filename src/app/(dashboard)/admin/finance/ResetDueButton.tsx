'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { resetDueList } from '@/app/actions/reminders'

export default function ResetDueButton() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState('')
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        className="w-full rounded-xl py-2.5 text-[13px] font-bold text-white"
        style={{ background: '#ba1a1a' }}
        onClick={() => {
          if (!confirm('تصفير القائمة الحالية؟ هتختفي كل الحالات القديمة، وهيظهر بس اللي يخلّص باقته من النهارده. (مفيش بيانات بتتحذف)')) return
          start(async () => {
            const r: any = await resetDueList()
            if (r?.error) setMsg(r.error)
            else router.refresh()
          })
        }}
      >
        {pending ? 'جاري...' : 'تصفير القائمة الحالية'}
      </button>
      {msg && <p className="text-[12px] mt-1" style={{ color: '#ba1a1a' }}>{msg}</p>}
    </div>
  )
}
