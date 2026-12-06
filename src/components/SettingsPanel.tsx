'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { LogoutButton } from '@/components/LogoutButton'
import { NotificationBell } from '@/components/NotificationBell'

const THEME_KEY = 'ashbal_theme'

function applyTheme(mode: 'light' | 'dark') {
  const root = document.documentElement
  root.classList.toggle('dark', mode === 'dark')
  root.setAttribute('data-theme', mode)
  root.style.colorScheme = mode
  try { localStorage.setItem(THEME_KEY, mode) } catch { /* ignore */ }
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', mode === 'dark' ? '#0d1a15' : '#176b52')
}

/** الإعدادات: وضع ليلي/نهاري + إشعارات + تسجيل خروج (مشترك بين الأدوار الثلاثة) */
export function SettingsPanel({ backHref, notificationsHref }: { backHref: string; notificationsHref?: string }) {
  const [mode, setMode] = useState<'light' | 'dark'>('light')
  useEffect(() => {
    try { if (localStorage.getItem(THEME_KEY) === 'dark') setMode('dark') } catch { /* ignore */ }
  }, [])
  const pick = (m: 'light' | 'dark') => { setMode(m); applyTheme(m) }

  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-24" style={{ background: '#eefdf6' }}>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href={backHref} className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
        </Link>
        <h1 className="text-[16px] font-bold" style={{ color: '#00513c' }}>الإعدادات</h1>
      </header>
      <div className="px-4 space-y-3">
        <section className="card p-4 space-y-3">
          <p className="text-[13px] font-bold">المظهر</p>
          <div className="grid grid-cols-2 gap-2">
            {([['light', 'نهاري', 'light_mode'], ['dark', 'ليلي', 'dark_mode']] as const).map(([k, l, ic]) => (
              <button key={k} type="button" onClick={() => pick(k)} className="rounded-xl py-3 text-[13px] font-bold flex items-center justify-center gap-2"
                style={mode === k ? { background: '#176b52', color: '#fff' } : { background: '#fff', color: '#3f4944', border: '1px solid #e5efe8' }}>
                <span className="material-symbols-outlined text-[18px]">{ic}</span>{l}
              </button>
            ))}
          </div>
        </section>
        <section className="card p-4 space-y-2">
          <p className="text-[13px] font-bold">الإشعارات</p>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>افتح الجرس وفعّل الإشعارات على الجهاز ده.</p>
          <div className="flex items-center gap-3">
            <NotificationBell hrefAll={notificationsHref || backHref} />
            {notificationsHref && <Link href={notificationsHref} className="text-[12px] font-bold" style={{ color: '#176b52' }}>كل الإشعارات ←</Link>}
          </div>
        </section>
        <section className="card p-4">
          <LogoutButton />
        </section>
      </div>
    </div>
  )
}
