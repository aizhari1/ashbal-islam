'use client'

import { savePushSubscription, sendTestPush } from '@/app/actions/notifications'

export type PushEnableResult = { ok: boolean; message: string }

function vapidToUint8(vapid: string) {
  const padding = '='.repeat((4 - (vapid.length % 4)) % 4)
  const base64 = (vapid + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i)
  return out
}

/**
 * تفعيل إشعارات الجهاز.
 * القاعدة: مبنقولش «تم» غير لما (1) الإذن يتاخد، (2) الاشتراك يتخزن في السيرفر،
 * (3) السيرفر يبعت تنبيه تجريبي فعلًا لخدمة الإشعارات ويقبلها.
 */
export async function enableBrowserPush(): Promise<PushEnableResult> {
  if (typeof window === 'undefined') return { ok: false, message: '' }
  if (!('Notification' in window)) {
    return { ok: false, message: 'المتصفح ده مش بيدعم الإشعارات — افتح الموقع من Chrome أو أضفه للشاشة الرئيسية' }
  }
  let perm = Notification.permission
  if (perm !== 'granted') perm = await Notification.requestPermission()
  if (perm !== 'granted') {
    return { ok: false, message: 'الإذن مرفوض — اسمح بالإشعارات من إعدادات المتصفح/الهاتف وبعدها اضغط تاني' }
  }
  if (!('serviceWorker' in navigator)) {
    return { ok: false, message: 'المتصفح مش مسجّل خدمة الإشعارات — افتح الموقع من Chrome' }
  }
  const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  if (!vapid) {
    return {
      ok: false,
      message: 'الإشعارات الخارجية مش مضبوطة على السيرفر (مفتاح VAPID ناقص) — الإشعارات الداخلية من الجرس شغّالة',
    }
  }
  let reg: ServiceWorkerRegistration
  try {
    reg = await navigator.serviceWorker.ready
  } catch {
    return { ok: false, message: 'خدمة الإشعارات مش جاهزة — أعد تحميل الصفحة وجرّب' }
  }
  if (!reg.pushManager) return { ok: false, message: 'المتصفح مش بيدعم الإشعارات الخارجية' }

  let json: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
  try {
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidToUint8(vapid) })
    json = sub.toJSON()
  } catch (e: any) {
    return { ok: false, message: 'تعذر تسجيل الجهاز: ' + (e?.message || 'خطأ غير معروف') }
  }
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    return { ok: false, message: 'بيانات الاشتراك ناقصة — جرّب تاني' }
  }

  const saved: any = await savePushSubscription({
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
  })
  if (saved?.error) return { ok: false, message: 'تعذر حفظ الاشتراك: ' + saved.error }

  const test: any = await sendTestPush()
  if (test?.error) return { ok: false, message: 'الاشتراك محفوظ بس الاختبار فشل: ' + test.error }
  if (!test?.sent) {
    return { ok: false, message: 'الاشتراك محفوظ بس مفيش تنبيه اتقبل من خدمة الإشعارات — راجع إعدادات إشعارات المتصفح' }
  }
  return { ok: true, message: 'تم تفعيل إشعارات الجهاز ✓ — اتبعت تنبيه تجريبي' }
}
