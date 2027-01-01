'use client'

import { useState, useTransition } from 'react'
import { copyScheduleMonth } from '@/app/actions/schedule'

const MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
]

/** الشهر بتوقيت القاهرة: 0 = الشهر الحالي، -1 = الشهر اللي فات */
function cairoMonthKey(offset = 0) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
  const [y, m] = today.slice(0, 7).split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + offset, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function monthLabel(key: string) {
  const [y, m] = key.split('-').map(Number)
  return `${MONTHS[m - 1] || m} ${y}`
}

export function CopyMonthButton() {
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState('')
  // الشهور بتتحسب من تاريخ النهاردة — مفيش شهور مثبتة في الكود
  const from = cairoMonthKey(-1)
  const to = cairoMonthKey(0)
  const fromLabel = monthLabel(from)
  const toLabel = monthLabel(to)

  return (
    <div className="card p-4 mb-4">
      <h2 className="text-[13px] font-bold mb-1">
        نسخ مواعيد {fromLabel} → {toLabel}
      </h2>
      <p className="text-[11px] mb-3" style={{ color: '#6f7974' }}>
        ينسخ المواعيد اللي ليها تاريخ محدد من {fromLabel} إلى {toLabel} بنفس الطلاب والمعلمين والوقت والمدة
        والملاحظات. المواعيد الأسبوعية الثابتة مش محتاجة نسخ — بتظهر كل شهر لوحدها.
      </p>
      <button
        type="button"
        disabled={pending}
        className="btn-primary w-full py-2.5 text-[13px]"
        onClick={() => {
          if (!confirm(`نسخ مواعيد ${fromLabel} إلى ${toLabel}؟`)) return
          setMsg('')
          start(async () => {
            const fd = new FormData()
            fd.set('from_month', from)
            fd.set('to_month', to)
            const r: any = await copyScheduleMonth(fd)
            if (r?.error) setMsg('فشل: ' + r.error)
            else if (!r?.inserted)
              setMsg(
                `مفيش مواعيد ليها تاريخ محدد في ${fromLabel} — مفيش حاجة اتنسخت. الجدول الأسبوعي الثابت بيغطي ${toLabel} لوحده.`
              )
            else setMsg(r?.message || `اتنسخ ${r.inserted} موعد ✓`)
          })
        }}
      >
        {pending ? 'جاري النسخ...' : `نسخ جدول ${fromLabel} إلى ${toLabel}`}
      </button>
      {msg && (
        <p
          className="text-[12px] mt-2 font-semibold"
          style={{ color: msg.startsWith('فشل') ? '#ba1a1a' : msg.includes('مفيش') ? '#8a5a12' : '#176b52' }}
        >
          {msg}
        </p>
      )}
    </div>
  )
}
