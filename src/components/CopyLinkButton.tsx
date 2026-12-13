'use client'

import { useState } from 'react'

/** بينسخ نفس الرابط اللي زرار «فتح الحلقة» بيفتحه */
export default function CopyLinkButton({ url, label = 'نسخ الرابط' }: { url: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        } catch {
          /* المتصفح رفض النسخ — الزرار بيفضل زي ما هو */
        }
      }}
      className="text-[11px] font-bold px-2.5 py-1 rounded-full"
      style={{ background: '#e8f7f0', color: '#176b52' }}
    >
      {copied ? 'تم النسخ ✓' : label}
    </button>
  )
}
