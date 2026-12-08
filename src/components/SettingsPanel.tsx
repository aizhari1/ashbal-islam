'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { LogoutButton } from '@/components/LogoutButton'
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  savePushSubscription,
} from '@/app/actions/notifications'

const THEME_KEY = 'ashbal_theme'

function applyTheme(mode: 'light' | 'dark') {
  const root = document.documentElement
  root.classList.toggle('dark', mode === 'dark')
  root.setAttribute('data-theme', mode)
  root.style.colorScheme = mode
  try {
    localStorage.setItem(THEME_KEY, mode)
  } catch {
    /* ignore */
  }
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', mode === 'dark' ? '#0d1a15' : '#176b52')
}

type Notif = {
  id: string
  kind: string
  title: string
  body: string
  url: string | null
  read_at: string | null
  created_at: string
}

function timeAgo(iso: string) {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime())
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'الآن'
  if (m < 60) return `منذ ${m} د`
  const h = Math.floor(m / 60)
  if (h < 24) return `منذ ${h} س`
  return `منذ ${Math.floor(h / 24)} ي`
}

function vapidToUint8(vapid: string) {
  const padding = '='.repeat((4 - (vapid.length % 4)) % 4)
  const base64 = (vapid + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i)
  return out
}

function isAndroidWebView() {
  return /; wv\)|WebView/i.test(typeof navigator !== 'undefined' ? navigator.userAgent : '')
}

/** إعدادات موحّدة: مظهر · إشعارات · خروج */
export function SettingsPanel({ backHref }: { backHref: string }) {
  const [mode, setMode] = useState<'light' | 'dark'>('light')
  const [items, setItems] = useState<Notif[]>([])
  const [unread, setUnread] = useState(0)
  const [pending, start] = useTransition()
  const [pushMsg, setPushMsg] = useState('')
  const [pushOk, setPushOk] = useState(false)

  useEffect(() => {
    try {
      if (localStorage.getItem(THEME_KEY) === 'dark') setMode('dark')
    } catch {
      /* ignore */
    }
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        setPushOk(true)
      }
    } catch {
      /* ignore */
    }
  }, [])

  const loadNotifs = useCallback(() => {
    start(async () => {
      const r = await getMyNotifications()
      if (!r.error) {
        setItems((r.items as Notif[]) || [])
        setUnread(r.unread || 0)
      }
    })
  }, [])

  useEffect(() => {
    loadNotifs()
  }, [loadNotifs])

  function pick(m: 'light' | 'dark') {
    setMode(m)
    applyTheme(m)
  }

  async function enablePush() {
    setPushMsg('')
    try {
      const webView = isAndroidWebView()
      if (!('Notification' in window)) {
        setPushMsg(
          webView
            ? 'في تطبيق الأندرويد: الإشعارات الداخلية من الجرس شغّالة. للإشعارات الخارجية افتح الموقع من Chrome واضغط «إضافة إلى الشاشة الرئيسية»، أو اسمح بالإشعارات من إعدادات الهاتف → أشبال.'
            : 'المتصفح لا يدعم الإشعارات — جرّب Chrome'
        )
        return
      }
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        setPushMsg(
          webView
            ? 'الأندرويد رفض الإذن — من إعدادات الهاتف → تطبيقات → أشبال → إشعارات → السماح'
            : 'تم رفض الإذن — فعّله من إعدادات المتصفح'
        )
        return
      }
      setPushOk(true)
      setPushMsg('تم تفعيل تنبيهات المتصفح')
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready
        const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
        if (vapid && reg.pushManager) {
          const sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: vapidToUint8(vapid),
          })
          const json = sub.toJSON()
          if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
            const r = await savePushSubscription({
              endpoint: json.endpoint,
              keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
            })
            if (r?.error) setPushMsg(r.error)
            else setPushMsg('تم تفعيل إشعارات الجهاز ✓')
          }
        } else if (webView) {
          setPushMsg('الإذن اتمنح — الإشعارات الداخلية من الجرس شغّالة')
        }
      }
    } catch (e: any) {
      setPushMsg(e?.message || 'تعذر تفعيل الإشعارات')
    }
  }

  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-28" style={{ background: 'var(--background, #eefdf6)' }}>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link
          href={backHref}
          className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm"
          aria-label="رجوع"
        >
          <span className="material-symbols-outlined text-[22px]">arrow_forward</span>
        </Link>
        <div className="flex-1">
          <h1 className="text-[17px] font-bold" style={{ color: '#00513c' }}>
            الإعدادات
          </h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            المظهر · الإشعارات · تسجيل الخروج
          </p>
        </div>
      </header>

      <div className="px-4 space-y-3">
        <section className="card p-4">
          <div className="flex items-center gap-2 mb-3">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center material-symbols-outlined"
              style={{ background: '#e8f7f0', color: '#176b52' }}
            >
              palette
            </span>
            <div>
              <p className="text-[14px] font-bold">المظهر</p>
              <p className="text-[11px]" style={{ color: '#6f7974' }}>
                الوضع الليلي والنهاري من هنا فقط
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                ['light', 'نهاري', 'light_mode'],
                ['dark', 'ليلي', 'dark_mode'],
              ] as const
            ).map(([k, label, icon]) => (
              <button
                key={k}
                type="button"
                onClick={() => pick(k)}
                className="rounded-2xl py-3.5 text-[14px] font-bold flex flex-col items-center gap-1.5"
                style={
                  mode === k
                    ? { background: '#176b52', color: '#fff', boxShadow: '0 4px 14px rgba(23,107,82,0.35)' }
                    : { background: '#fff', color: '#3f4944', border: '1px solid #e5efe8' }
                }
              >
                <span className="material-symbols-outlined text-[26px]">{icon}</span>
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="card p-4">
          <div className="flex items-center gap-2 mb-3">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center material-symbols-outlined relative"
              style={{ background: '#e8f7f0', color: '#176b52' }}
            >
              notifications
              {unread > 0 && (
                <span
                  className="absolute -top-1 -left-1 min-w-[18px] h-[18px] rounded-full text-[10px] font-bold flex items-center justify-center text-white px-1"
                  style={{ background: '#ba1a1a' }}
                >
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </span>
            <div className="flex-1">
              <p className="text-[14px] font-bold">الإشعارات</p>
              <p className="text-[11px]" style={{ color: '#6f7974' }}>
                {unread > 0 ? `${unread} غير مقروء` : 'لا إشعارات جديدة'}
              </p>
            </div>
            {unread > 0 && (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await markAllNotificationsRead()
                    loadNotifs()
                  })
                }
                className="text-[11px] font-bold px-2.5 py-1.5 rounded-full"
                style={{ background: '#e8f7f0', color: '#176b52' }}
              >
                قراءة الكل
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={enablePush}
            className="w-full rounded-xl py-3 text-[13px] font-bold mb-2 flex items-center justify-center gap-2"
            style={{
              background: pushOk ? '#e8f7f0' : '#176b52',
              color: pushOk ? '#176b52' : '#fff',
            }}
          >
            <span className="material-symbols-outlined text-[18px]">
              {pushOk ? 'check_circle' : 'notifications_active'}
            </span>
            {pushOk ? 'الإشعارات مفعّلة ✓' : 'اضغط هنا لتفعيل الإشعارات'}
          </button>
          <p className="text-[11px] mb-3 leading-relaxed" style={{ color: '#6f7974' }}>
            التفعيل = إذن من النظام + إشعارات داخل التطبيق (الجرس) وإشعارات خارجية عند توفرها.
            رسائل الشات بتظهر هنا كمان.
          </p>
          {pushMsg && (
            <p className="text-[11px] mb-3 text-center font-bold leading-relaxed" style={{ color: pushOk ? '#176b52' : '#ba1a1a' }}>
              {pushMsg}
            </p>
          )}

          <div className="space-y-2 max-h-[40vh] overflow-y-auto">
            {items.length === 0 && (
              <p className="text-[12px] text-center py-4" style={{ color: '#6f7974' }}>
                مفيش إشعارات حالياً
              </p>
            )}
            {items.slice(0, 20).map((n) => (
              <button
                key={n.id}
                type="button"
                className="w-full text-right rounded-xl p-3"
                style={{
                  background: n.read_at ? '#f7faf8' : '#e8f7f0',
                  border: '1px solid #e5efe8',
                }}
                onClick={() =>
                  start(async () => {
                    if (!n.read_at) await markNotificationRead(n.id)
                    if (n.url) window.location.href = n.url
                    else loadNotifs()
                  })
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-bold leading-snug">{n.title}</p>
                  <span className="text-[10px] shrink-0" style={{ color: '#6f7974' }}>
                    {timeAgo(n.created_at)}
                  </span>
                </div>
                {n.body && (
                  <p className="text-[11px] mt-1 leading-snug" style={{ color: '#6f7974' }}>
                    {n.body}
                  </p>
                )}
              </button>
            ))}
          </div>
        </section>

        <section className="card p-4">
          <div className="flex items-center gap-2 mb-3">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center material-symbols-outlined"
              style={{ background: '#ffdad6', color: '#ba1a1a' }}
            >
              logout
            </span>
            <div>
              <p className="text-[14px] font-bold">الحساب</p>
              <p className="text-[11px]" style={{ color: '#6f7974' }}>
                إنهاء الجلسة على الجهاز ده
              </p>
            </div>
          </div>
          <LogoutButton />
        </section>
      </div>
    </div>
  )
}
