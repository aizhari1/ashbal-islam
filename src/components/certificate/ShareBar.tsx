'use client'

import { useRef, useState } from 'react'
import { toBlob, toPng } from 'html-to-image'
import { CertificateCard, CERT_H, CERT_W } from './CertificateView'
import type { CertificateData } from '@/lib/certificates'
import { whatsappMessage } from '@/lib/certificates'
import { waLink } from '@/lib/whatsapp'
import { markCertificateSent } from '@/app/actions/certificates'

function openExternal(href: string) {
  try {
    const a = document.createElement('a')
    a.href = href
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    a.remove()
  } catch {
    try {
      window.location.href = href
    } catch {
      /* ignore */
    }
  }
}

async function waitImages(root: HTMLElement) {
  const imgs = Array.from(root.querySelectorAll('img'))
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve()
            return
          }
          const done = () => resolve()
          img.addEventListener('load', done, { once: true })
          img.addEventListener('error', done, { once: true })
          setTimeout(done, 4000)
        })
    )
  )
  try {
    await (document as any).fonts?.ready
  } catch {
    /* ignore */
  }
  await new Promise((r) => setTimeout(r, 400))
}

/** أزرار الإرسال: صورة على واتساب · رابط · تحميل · طباعة */
export default function ShareBar({
  data,
  certId,
  phone,
  staff = false,
  showPrint = false,
}: {
  data: CertificateData
  certId: string
  phone?: string | null
  staff?: boolean
  showPrint?: boolean
}) {
  const capRef = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const url = () => `${window.location.origin}/certificate/${certId}`
  const sent = () => {
    if (staff) void markCertificateSent(certId)
  }

  async function makeFile(): Promise<File | null> {
    const node = capRef.current?.firstElementChild as HTMLElement | null
    if (!node) return null
    await waitImages(node)
    const base = {
      pixelRatio: 2,
      width: CERT_W,
      height: CERT_H,
      cacheBust: true,
      includeQueryParams: true,
      style: { transform: 'none', margin: '0' },
    }
    let blob: Blob | null = null
    try {
      blob = await toBlob(node, base)
    } catch {
      blob = null
    }
    if (!blob) {
      try {
        const dataUrl = await toPng(node, { ...base, skipFonts: true })
        const res = await fetch(dataUrl)
        blob = await res.blob()
      } catch {
        blob = null
      }
    }
    return blob ? new File([blob], `شهادة-${data.studentName || 'اشبال'}.png`, { type: 'image/png' }) : null
  }

  async function shareImage() {
    setBusy(true)
    setMsg('')
    try {
      const file = await makeFile()
      if (!file) throw new Error('تعذر تجهيز الصورة — جرّب تحميل صورة أو طباعة')
      const text = whatsappMessage({ studentName: data.studentName, gender: data.gender, url: url() })
      const nav: any = navigator
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], text, title: 'شهادة تقدير' })
        sent()
        setMsg('تم فتح المشاركة ✓')
        return
      }
      // متصفحات بدون مشاركة ملفات: نزّل الصورة وافتح واتساب
      const a = document.createElement('a')
      const href = URL.createObjectURL(file)
      a.href = href
      a.download = file.name
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(href), 15000)
      openExternal(waLink(phone, text))
      sent()
      setMsg('اتحمّلت الصورة — ارفقها في محادثة واتساب اللي اتفتحت')
    } catch (e: any) {
      if (e?.name !== 'AbortError') setMsg(e?.message || 'تعذر المشاركة')
    } finally {
      setBusy(false)
    }
  }

  async function download() {
    setBusy(true)
    setMsg('')
    try {
      const file = await makeFile()
      if (!file) throw new Error('تعذر تجهيز الصورة — جرّب طباعة / PDF')
      const a = document.createElement('a')
      const href = URL.createObjectURL(file)
      a.href = href
      a.download = file.name
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(href), 15000)
      setMsg('اتحمّلت الصورة ✓')
    } catch (e: any) {
      setMsg(e?.message || 'تعذر تجهيز الصورة — جرّب طباعة / PDF أو لقطة شاشة')
    } finally {
      setBusy(false)
    }
  }

  const sendLink = () => {
    openExternal(
      waLink(
        phone,
        whatsappMessage({ studentName: data.studentName, gender: data.gender, url: url() })
      )
    )
    sent()
    setMsg('اتفتح واتساب ✓')
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url())
      setMsg('تم نسخ الرابط ✓')
    } catch {
      setMsg(url())
    }
  }

  const btn = 'rounded-xl px-4 py-2.5 text-[13px] font-bold'
  // أزرار واتساب ظاهرة للإدارة/الإشراف وللصفحة العامة
  const showWa = true

  return (
    <div>
      {/* حاوية التقاط مرئية للمتصفح (شفافة) عشان الصور تتحمّل */}
      <div
        ref={capRef}
        aria-hidden
        style={{
          position: 'fixed',
          left: 0,
          top: 0,
          width: CERT_W,
          height: CERT_H,
          opacity: 0,
          pointerEvents: 'none',
          zIndex: -1,
          overflow: 'hidden',
        }}
      >
        <CertificateCard data={data} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {showWa && (
          <button
            type="button"
            disabled={busy}
            onClick={shareImage}
            className={`${btn} text-white col-span-2`}
            style={{ background: '#25D366' }}
          >
            {busy ? 'جاري تجهيز الصورة...' : 'إرسال الشهادة كصورة (واتساب)'}
          </button>
        )}
        {showWa && (
          <button type="button" onClick={sendLink} className={`${btn} text-white`} style={{ background: '#176b52' }}>
            فتح واتساب بالرابط
          </button>
        )}
        <button type="button" onClick={copy} className={btn} style={{ background: '#e8f7f0', color: '#176b52' }}>
          نسخ الرابط
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={download}
          className={btn}
          style={{ background: '#e8f7f0', color: '#176b52' }}
        >
          تحميل صورة
        </button>
        {showPrint && (
          <button
            type="button"
            onClick={() => window.print()}
            className={`${btn} col-span-2`}
            style={{ background: '#fff4d6', color: '#755b1b' }}
          >
            طباعة / PDF
          </button>
        )}
      </div>
      {msg && (
        <p className="text-[12px] mt-2 text-center" style={{ color: '#176b52' }}>
          {msg}
        </p>
      )}
    </div>
  )
}
