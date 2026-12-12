'use client'

import { useState } from 'react'
import Link from 'next/link'

/** غرفة اجتماع داخل التطبيق (Jitsi) — بدون الخروج لجوجل ميت/زوم */
export default function MeetingFrame({ room, name, backHref }: { room: string; name: string; backHref: string }) {
  const [copied, setCopied] = useState(false)
  const publicUrl = `https://meet.jit.si/${room}`
  const cfg = [
    `userInfo.displayName=${encodeURIComponent(JSON.stringify(name))}`,
    'config.prejoinPageEnabled=false',
    'config.disableDeepLinking=true',
    'config.startWithAudioMuted=false',
    'interfaceConfig.MOBILE_APP_PROMO=false',
  ].join('&')
  return (
    <div className="fixed inset-0 flex flex-col" style={{ background: '#0b1f1a' }}>
      <div className="flex items-center justify-between px-3 py-2 gap-2" style={{ background: '#176b52' }}>
        <Link href={backHref} className="text-white text-[13px] font-bold">‹ خروج</Link>
        <button
          type="button"
          className="text-white text-[12px] font-semibold"
          onClick={async () => {
            try { await navigator.clipboard.writeText(publicUrl); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* ignore */ }
          }}
        >
          {copied ? 'تم نسخ الرابط ✓' : 'نسخ رابط الغرفة للطالب'}
        </button>
      </div>
      <iframe
        title="meeting"
        src={`${publicUrl}#${cfg}`}
        allow="camera; microphone; display-capture; autoplay; fullscreen; clipboard-write"
        className="flex-1 w-full border-0"
      />
    </div>
  )
}
