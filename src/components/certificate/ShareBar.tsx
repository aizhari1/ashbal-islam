'use client'

import { useRef, useState } from 'react'
import { toBlob, toPng } from 'html-to-image'
import { CertificateCard, CERT_H, CERT_W, DETAIL_FONT, LAYOUT, NAME_COLOR, NAME_FONT, READY_LAYOUT, detailTextFor, fitSize } from './CertificateView'
import type { CertificateData } from '@/lib/certificates'
import {
  OFFICIAL_BG,
  OFFICIAL_BG_PROXY,
  SEAL_URL,
  SEAL_URL_PROXY,
  fmtShortDate,
  whatsappMessage,
} from '@/lib/certificates'
import { waLink } from '@/lib/whatsapp'
import { markCertificateSent } from '@/app/actions/certificates'

declare global {
  interface Window {
    AshbalNative?: {
      saveBase64Image?: (base64: string, filename: string) => void
      shareBase64Image?: (base64: string, filename: string, text: string) => void
    }
  }
}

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

/** تحميل صورة كـ data URL — يمنع تلوّث الـ canvas في WebView */
async function fetchDataURL(src: string): Promise<string> {
  const urls = [src]
  // لو المصدر بروكسي نسبي، جرّب المطلق
  if (src.startsWith('/')) {
    urls.unshift(`${window.location.origin}${src}`)
  }
  let lastErr: any
  for (const u of urls) {
    try {
      const r = await fetch(u, { mode: 'cors', cache: 'no-store' })
      if (!r.ok) throw new Error(String(r.status))
      const blob = await r.blob()
      if (!blob.type.startsWith('image/') && blob.size < 1000) throw new Error('not image')
      return await new Promise<string>((resolve, reject) => {
        const fr = new FileReader()
        fr.onload = () => resolve(String(fr.result))
        fr.onerror = () => reject(new Error('read'))
        fr.readAsDataURL(blob)
      })
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr || new Error('fetch image failed')
}

function loadFromDataURL(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('img'))
    img.src = dataUrl
  })
}

const pct = (v?: string) => (v ? parseFloat(v) / 100 : 0)

async function renderOfficialCanvas(data: CertificateData): Promise<Blob | null> {
  const direct = OFFICIAL_BG[data.template]
  const proxy = OFFICIAL_BG_PROXY[data.template]
  if (!direct) return null
  try {
    let bgData: string
    try {
      bgData = await fetchDataURL(direct)
    } catch {
      bgData = await fetchDataURL(proxy)
    }
    let sealData: string | null = null
    try {
      sealData = await fetchDataURL(SEAL_URL)
    } catch {
      try {
        sealData = await fetchDataURL(SEAL_URL_PROXY)
      } catch {
        sealData = null
      }
    }

    const bg = await loadFromDataURL(bgData)
    const seal = sealData ? await loadFromDataURL(sealData).catch(() => null) : null

    const canvas = document.createElement('canvas')
    canvas.width = CERT_W
    canvas.height = CERT_H
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(bg, 0, 0, CERT_W, CERT_H)

    const lay = LAYOUT[data.template] || LAYOUT.ashbal_green
    const ready = READY_LAYOUT[data.template]
    const name = data.studentName?.trim() || ''
    const date = fmtShortDate(data.issueDate)
    const color = NAME_COLOR[data.template] || '#6b4208'

    // نحمّل الخطوط المطلوبة قبل الرسم، وإلا الاسم بيتطلع بخط تاني في الصورة المحمّلة
    try {
      await Promise.all([
        (document as any).fonts?.load('700 44px Cairo'),
        (document as any).fonts?.load('700 46px Cairo'),
        (document as any).fonts?.load('700 42px "Aref Ruqaa"'),
        (document as any).fonts?.load('700 44px "Aref Ruqaa"'),
        (document as any).fonts?.load('700 17px Amiri'),
        (document as any).fonts?.load('700 20px Amiri'),
        (document as any).fonts?.load('700 16px Amiri'),
        (document as any).fonts?.load('700 22px Amiri'),
      ])
      await (document as any).fonts?.ready
    } catch {
      /* ignore */
    }

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // التصاميم الجاهزة: نفس إحداثيات READY_LAYOUT اللي الشاشة بترسمها (خط الأساس)
    if (ready) {
      const detail = detailTextFor(data)
      const teacher = data.teacherName?.trim() || ''
      const nameSize = fitSize(name, CERT_W * ready.nameMaxW, ready.nameSize, 26, 0.52)
      const detailSize = fitSize(detail, CERT_W * ready.detailMaxW, ready.detailSize, 12, 0.5)
      const teacherSize = fitSize(teacher, CERT_W * ready.teacherMaxW, ready.teacherSize, 10, 0.52)

      ctx.textBaseline = 'alphabetic'
      if (name) {
        ctx.fillStyle = color
        ctx.font = `700 ${nameSize}px ${NAME_FONT}`
        ctx.fillText(name, CERT_W / 2, (CERT_H * ready.nameBase) / 100)
      }
      if (detail) {
        ctx.fillStyle = '#1b3a17'
        ctx.font = `700 ${detailSize}px ${DETAIL_FONT}`
        ctx.fillText(detail, CERT_W / 2, (CERT_H * ready.detailBase) / 100)
      }
      if (date) {
        ctx.fillStyle = '#6b5a2a'
        ctx.font = `700 ${ready.dateSize}px ${DETAIL_FONT}`
        ctx.fillText(date, CERT_W / 2, (CERT_H * ready.dateBase) / 100)
      }
      if (teacher) {
        ctx.fillStyle = color
        ctx.font = `700 ${teacherSize}px ${NAME_FONT}`
        ctx.fillText(teacher, CERT_W * ready.teacherX, (CERT_H * ready.teacherBase) / 100)
      }
      if (seal && lay.sealSize > 0) {
        const s = lay.sealSize
        const sx = CERT_W * (1 - pct(lay.sealRight)) - s
        const sy = CERT_H * (1 - pct(lay.sealBottom)) - s
        ctx.drawImage(seal, sx, sy, s, s)
      }
      return await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png', 0.95))
    }

    // التصاميم المصوّرة: الشاشة بتحط الاسم بـtop والتاريخ بـbottom، والـcanvas بيرسم بخط
    // الأساس، فبنحوّل نفس الأرقام لخط أساس بنفس مقاسات السطر — عشان المعاينة والملف يتطابقوا.
    if (name) {
      const F = lay.nameSize
      ctx.fillStyle = color
      ctx.font = `bold ${F}px "Aref Ruqaa", "Amiri", "Traditional Arabic", serif`
      const m = ctx.measureText(name)
      const asc = m.fontBoundingBoxAscent ?? F * 0.9
      const desc = m.fontBoundingBoxDescent ?? F * 0.25
      const lineBox = F * 1.25
      const top = CERT_H * pct(lay.nameTop)
      ctx.fillText(name, CERT_W / 2, top + (lineBox - (asc + desc)) / 2 + asc)
    }
    const detailLine = detailTextFor(data)
    if (detailLine && lay.detailsTop) {
      const size = lay.detailsSize || 18
      ctx.fillStyle = '#1b3a17'
      ctx.font = `bold ${size}px Amiri, "Traditional Arabic", serif`
      ctx.fillText(detailLine, CERT_W / 2, CERT_H * pct(lay.detailsTop) + size * 0.7)
    }
    if (date && lay.dateTop) {
      const size = lay.dateSize || 16
      ctx.fillStyle = '#2a2210'
      ctx.font = `bold ${size}px Amiri, serif`
      ctx.fillText(date, CERT_W / 2, CERT_H * pct(lay.dateTop) + size * 0.7)
    } else if (date && pct(lay.dateWidth) > 0) {
      const F = 22
      const boxW = CERT_W * pct(lay.dateWidth)
      const boxX = CERT_W * pct(lay.dateLeft) + boxW / 2
      ctx.fillStyle = '#2a2210'
      ctx.font = `bold ${F}px Amiri, serif`
      try {
        ctx.letterSpacing = '1px'
      } catch {}
      const m = ctx.measureText(date)
      const asc = m.fontBoundingBoxAscent ?? F * 0.8
      const desc = m.fontBoundingBoxDescent ?? F * 0.2
      const lineBox = F * 1.5
      const boxBottom = CERT_H * (1 - pct(lay.dateBottom))
      ctx.fillText(date, boxX, boxBottom - (lineBox - (asc + desc)) / 2 - desc)
      try {
        ctx.letterSpacing = '0px'
      } catch {}
    }
    if (seal && lay.sealSize > 0) {
      const s = lay.sealSize
      const sx = CERT_W * (1 - pct(lay.sealRight)) - s
      const sy = CERT_H * (1 - pct(lay.sealBottom)) - s
      ctx.globalAlpha = 0.92
      ctx.drawImage(seal, sx, sy, s, s)
      ctx.globalAlpha = 1
    }

    return await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png', 0.95))
  } catch (e) {
    console.error('renderOfficialCanvas', e)
    return null
  }
}

async function waitImages(root: HTMLElement) {
  const imgs = Array.from(root.querySelectorAll('img'))
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) return resolve()
          const done = () => resolve()
          img.addEventListener('load', done, { once: true })
          img.addEventListener('error', done, { once: true })
          setTimeout(done, 6000)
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

async function blobToBase64(blob: Blob): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(String(fr.result))
    fr.onerror = () => reject(new Error('read'))
    fr.readAsDataURL(blob)
  })
  const i = dataUrl.indexOf(',')
  return i >= 0 ? dataUrl.slice(i + 1) : dataUrl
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
    if (OFFICIAL_BG[data.template]) {
      const blob = await renderOfficialCanvas(data)
      if (blob) {
        return new File([blob], `شهادة-${data.studentName || 'اشبال'}.png`, { type: 'image/png' })
      }
    }
    const node = capRef.current?.firstElementChild as HTMLElement | null
    if (!node) return null
    await waitImages(node)
    const base: any = {
      pixelRatio: 2,
      width: CERT_W,
      height: CERT_H,
      cacheBust: true,
      includeQueryParams: true,
      useCORS: true,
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
        blob = await (await fetch(dataUrl)).blob()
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
      if (!file) throw new Error('تعذر تجهيز الصورة — تأكد من الإنترنت')
      const text = whatsappMessage({
        studentName: data.studentName,
        gender: data.gender,
        url: url(),
      })

      // 1) واجهة أندرويد الأصلية إن وُجدت
      if (window.AshbalNative?.shareBase64Image) {
        const b64 = await blobToBase64(file)
        window.AshbalNative.shareBase64Image(b64, file.name, text)
        sent()
        setMsg('تم فتح المشاركة ✓')
        return
      }

      const nav: any = navigator
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], text, title: 'شهادة أشبال الإسلام' })
        sent()
        setMsg('تم فتح المشاركة ✓')
        return
      }

      // 3) تحميل ثم واتساب
      await saveFile(file)
      setTimeout(() => openExternal(waLink(phone || '', text)), 500)
      sent()
      setMsg('تم حفظ الصورة — أرفقها من واتساب')
    } catch (e: any) {
      setMsg(e?.message || 'فشل الإرسال')
    } finally {
      setBusy(false)
    }
  }

  async function saveFile(file: File) {
    if (window.AshbalNative?.saveBase64Image) {
      const b64 = await blobToBase64(file)
      window.AshbalNative.saveBase64Image(b64, file.name)
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }

  async function download() {
    setBusy(true)
    setMsg('')
    try {
      const file = await makeFile()
      if (!file) throw new Error('تعذر تجهيز الصورة — تأكد من الإنترنت')
      await saveFile(file)
      setMsg('تم حفظ الصورة ✓')
    } catch (e: any) {
      setMsg(e?.message || 'فشل التحميل')
    } finally {
      setBusy(false)
    }
  }

  function sendLink() {
    openExternal(
      waLink(
        phone || '',
        whatsappMessage({ studentName: data.studentName, gender: data.gender, url: url() })
      )
    )
    sent()
  }

  function copy() {
    void navigator.clipboard?.writeText(url())
    setMsg('تم نسخ الرابط')
  }

  const btn = 'rounded-xl py-3 text-[13px] font-bold'

  return (
    <div>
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
          تحميل / حفظ الصورة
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
