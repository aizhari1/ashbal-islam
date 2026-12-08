'use client'

import { useRef, useState } from 'react'
import { toBlob, toPng } from 'html-to-image'
import { CertificateCard, CERT_H, CERT_W } from './CertificateView'
import type { CertificateData } from '@/lib/certificates'
import { OFFICIAL_BG, SEAL_URL, fmtShortDate, whatsappMessage } from '@/lib/certificates'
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

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image load failed: ' + src))
    img.src = src
  })
}

const NAME_COLOR: Record<string, string> = {
  ashbal_green: '#8a6a1a',
  ashbal_blue: '#1a4a9a',
  ashbal_burgundy: '#7a1a2e',
  ashbal_turquoise: '#b07a20',
}

const LAYOUT: Record<
  string,
  {
    nameTop: number
    nameSize: number
    dateBottom: number
    dateLeft: number
    dateWidth: number
    sealBottom: number
    sealRight: number
    sealSize: number
  }
> = {
  ashbal_green: {
    nameTop: 0.4,
    nameSize: 44,
    dateBottom: 0.112,
    dateLeft: 0.08,
    dateWidth: 0.22,
    sealBottom: 0.08,
    sealRight: 0.18,
    sealSize: 110,
  },
  ashbal_blue: {
    nameTop: 0.41,
    nameSize: 44,
    dateBottom: 0.112,
    dateLeft: 0.08,
    dateWidth: 0.22,
    sealBottom: 0.08,
    sealRight: 0.18,
    sealSize: 110,
  },
  ashbal_burgundy: {
    nameTop: 0.42,
    nameSize: 44,
    dateBottom: 0.112,
    dateLeft: 0.08,
    dateWidth: 0.22,
    sealBottom: 0.08,
    sealRight: 0.18,
    sealSize: 110,
  },
  ashbal_turquoise: {
    nameTop: 0.39,
    nameSize: 44,
    dateBottom: 0.145,
    dateLeft: 0.34,
    dateWidth: 0.32,
    sealBottom: 0.07,
    sealRight: 0.12,
    sealSize: 100,
  },
}

/** رسم الشهادة الرسمية على Canvas — أضمن جوّه التطبيق */
async function renderOfficialCanvas(data: CertificateData): Promise<Blob | null> {
  const bgUrl = OFFICIAL_BG[data.template]
  if (!bgUrl) return null
  try {
    const [bg, seal] = await Promise.all([
      loadImage(bgUrl),
      loadImage(SEAL_URL).catch(() => null),
    ])
    const canvas = document.createElement('canvas')
    canvas.width = CERT_W
    canvas.height = CERT_H
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(bg, 0, 0, CERT_W, CERT_H)

    const lay = LAYOUT[data.template] || LAYOUT.ashbal_green
    const name = data.studentName?.trim() || ''
    const date = fmtShortDate(data.issueDate)
    const color = NAME_COLOR[data.template] || '#6b4208'

    if (name) {
      ctx.fillStyle = color
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `bold ${lay.nameSize}px "Aref Ruqaa", "Amiri", "Traditional Arabic", serif`
      ctx.fillText(name, CERT_W / 2, CERT_H * lay.nameTop)
    }

    if (date) {
      const boxW = CERT_W * lay.dateWidth
      const boxX = CERT_W * lay.dateLeft + boxW / 2
      const boxY = CERT_H * (1 - lay.dateBottom)
      ctx.fillStyle = '#2a2218'
      ctx.font = 'bold 22px Amiri, serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(date, boxX, boxY)
    }

    if (seal) {
      const s = lay.sealSize
      const sx = CERT_W * (1 - lay.sealRight) - s
      const sy = CERT_H * (1 - lay.sealBottom) - s
      ctx.drawImage(seal, sx, sy, s, s)
    }

    return await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png', 0.95))
  } catch {
    return null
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
          setTimeout(done, 5000)
        })
    )
  )
  try {
    await (document as any).fonts?.ready
  } catch {
    /* ignore */
  }
  await new Promise((r) => setTimeout(r, 300))
}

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
    // 1) Canvas للشهادات الرسمية (أضمن في WebView)
    if (OFFICIAL_BG[data.template]) {
      const blob = await renderOfficialCanvas(data)
      if (blob) {
        return new File([blob], `شهادة-${data.studentName || 'اشبال'}.png`, { type: 'image/png' })
      }
    }

    // 2) html-to-image كاحتياط
    const node = capRef.current?.firstElementChild as HTMLElement | null
    if (!node) return null
    await waitImages(node)
    const base = {
      pixelRatio: 2,
      width: CERT_W,
      height: CERT_H,
      cacheBust: true,
      includeQueryParams: true,
      useCORS: true,
      allowTaint: false,
      style: { transform: 'none', margin: '0', opacity: '1' },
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
      if (!file) throw new Error('تعذر تجهيز الصورة — جرّب تحميل صورة')
      const text = whatsappMessage({
        studentName: data.studentName,
        gender: data.gender,
        url: url(),
      })
      const nav: any = navigator
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], text, title: 'شهادة أشبال الإسلام' })
        sent()
        setMsg('تم فتح المشاركة ✓')
        return
      }
      // تحميل ثم واتساب بالنص
      const a = document.createElement('a')
      a.href = URL.createObjectURL(file)
      a.download = file.name
      a.click()
      URL.revokeObjectURL(a.href)
      const link = waLink(phone || '', text)
      setTimeout(() => openExternal(link), 400)
      sent()
      setMsg('تم تحميل الصورة — افتح واتساب وأرفقها')
    } catch (e: any) {
      setMsg(e?.message || 'فشل الإرسال')
    } finally {
      setBusy(false)
    }
  }

  async function download() {
    setBusy(true)
    setMsg('')
    try {
      const file = await makeFile()
      if (!file) throw new Error('تعذر تجهيز الصورة')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(file)
      a.download = file.name
      a.click()
      URL.revokeObjectURL(a.href)
      setMsg('تم التحميل ✓')
    } catch (e: any) {
      setMsg(e?.message || 'فشل التحميل')
    } finally {
      setBusy(false)
    }
  }

  function sendLink() {
    const text = whatsappMessage({
      studentName: data.studentName,
      gender: data.gender,
      url: url(),
    })
    openExternal(waLink(phone || '', text))
    sent()
  }

  function copy() {
    void navigator.clipboard?.writeText(url())
    setMsg('تم نسخ الرابط')
  }

  const btn = 'rounded-xl py-3 text-[13px] font-bold'

  return (
    <div>
      {/* حاوية التقاط: خارج الشاشة لكن مرئية للـ WebView عشان الصور تتحمّل */}
      <div
        ref={capRef}
        aria-hidden
        style={{
          position: 'fixed',
          left: -CERT_W - 40,
          top: 0,
          width: CERT_W,
          height: CERT_H,
          opacity: 1,
          pointerEvents: 'none',
          zIndex: -1,
          overflow: 'hidden',
        }}
      >
        <CertificateCard data={data} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={shareImage}
          className={`${btn} text-white col-span-2`}
          style={{ background: '#25D366' }}
        >
          {busy ? 'جاري تجهيز الصورة...' : 'إرسال الشهادة كصورة (واتساب)'}
        </button>
        <button type="button" onClick={sendLink} className={`${btn} text-white`} style={{ background: '#176b52' }}>
          فتح واتساب بالرابط
        </button>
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
        <p className="text-[12px] mt-2 text-center font-bold" style={{ color: '#176b52' }}>
          {msg}
        </p>
      )}
    </div>
  )
}
