'use client'

import { useEffect, useState, useTransition } from 'react'
import { sendChatMessage } from '@/app/actions/notes'
import { useRouter } from 'next/navigation'

export function ChatBox({ peerId }: { peerId: string }) {
  const [body, setBody] = useState('')
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()
  const router = useRouter()

  // تحديث تلقائي لاستقبال الرسائل
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 8000)
    return () => clearInterval(t)
  }, [router])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!body.trim()) return
    setMsg('')
    const text = body
    start(async () => {
      const fd = new FormData()
      fd.set('body', text)
      fd.set('peer_id', peerId)
      const r: any = await sendChatMessage(fd)
      if (r?.error) {
        setMsg(r.error)
        return
      }
      setBody('')
      setMsg('تم الإرسال ✓')
      router.refresh()
    })
  }

  return (
    <div className="space-y-1">
      <form onSubmit={submit} className="flex gap-2 items-end">
        <textarea
          className="input flex-1 text-[14px] min-h-[44px] max-h-[100px] py-2"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="اكتب رسالة..."
          rows={1}
        />
        <button type="submit" disabled={pending || !peerId} className="btn-primary px-4 py-2.5 text-[13px] shrink-0">
          {pending ? '...' : 'إرسال'}
        </button>
      </form>
      {msg && (
        <p className="text-[11px] text-center" style={{ color: msg.includes('✓') ? '#176b52' : '#ba1a1a' }}>
          {msg}
        </p>
      )}
    </div>
  )
}
