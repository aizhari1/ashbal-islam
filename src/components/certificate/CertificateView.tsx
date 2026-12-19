'use client'

import { useEffect, useRef, useState, forwardRef } from 'react'
import type { CertificateData } from '@/lib/certificates'
import { BRAND, OFFICIAL_BG, SEAL_URL, fmtArabicDate, fmtShortDate, subtitleFor } from '@/lib/certificates'

export const CERT_W = 1123
export const CERT_H = 794

export const NAME_COLOR: Record<string, string> = {
  ashbal_green: '#8a6a1a',
  ashbal_blue: '#1a4a9a',
  ashbal_burgundy: '#7a1a2e',
  ashbal_turquoise: '#b07a20',
  kids_toddlers: '#12503b',
  kids_boys: '#12503b',
  kids_boys2: '#12503b',
  men_teachers: '#12503b',
  ashbal_boys: '#12503b',
  ashbal_kids: '#12503b',
  ashbal_men: '#12503b',
  ashbal_girls: '#12503b',
}

export type CertLayout = {
  nameTop: string
  nameSize: number
  dateBottom: string
  dateLeft: string
  dateWidth: string
  sealBottom: string
  sealRight: string
  sealSize: number
  /** مركز الاسم عموديًا للرسم على canvas — يطابق موضع الاسم في الشاشة */
  nameCenter?: string
  /** تاريخ الشهادة في شريط أسفل التصميم (بدل dateBottom/dateLeft) */
  dateTop?: string
  dateSize?: number
  /** سطر المحفوظ / التقدّم داخل التصميم */
  detailsTop?: string
  detailsSize?: number
}

/**
 * التصاميم الجاهزة الأربعة: كل الإحداثيات هنا خطُّ أساس بالنسبة المئوية من ارتفاع
 * الشهادة، والشاشة والصورة المحمّلة تقرأ من نفس الأرقام — عشان الاسم يقف على
 * السطر المنقّط بالظبط في الاتنين، ومفيش خريطة تانية للمسار اللي بيحمّل الصورة.
 */
export type ReadyLayout = {
  /** خط أساس الاسم (على السطر المنقّط) */
  nameBase: number
  nameSize: number
  /** أقصى عرض للاسم كنسبة من عرض الشهادة */
  nameMaxW: number
  /** خط أساس سطر المحفوظ/التقدّم وأقصى عرضه */
  detailBase: number
  detailSize: number
  detailMaxW: number
  /** تاريخ الشهادة */
  dateBase: number
  dateSize: number
  /** اسم المعلّم فوق سطر التوقيع */
  teacherBase: number
  teacherX: number
  teacherSize: number
  teacherMaxW: number
}

export const NAME_FONT = "'Cairo', 'Amiri', 'Segoe UI', sans-serif"
export const DETAIL_FONT = "'Cairo', 'Amiri', sans-serif"

/** نسبة عرض الحرف من حجم الخط — تُستخدم لتصغير الخط لو النص أطول من المساحة */
export function fitSize(text: string, maxPx: number, base: number, min: number, emPerChar = 0.53) {
  const chars = Math.max(1, text.length)
  const need = chars * emPerChar * base
  if (need <= maxPx) return base
  return Math.max(min, Math.floor((maxPx / (chars * emPerChar)) * 10) / 10)
}

export const READY_LAYOUT: Record<string, ReadyLayout> = {
  // المحفوظ/التقدّم في الشريط الذهبي الفاضي بين اللوحة وسطري التوقيع والمدير العام،
  // والتاريخ داخل اللوحة تحت سطر التمنيات، والاسم على السطر المنقّط.
  ashbal_boys: {
    nameBase: 59.6,
    nameSize: 44,
    nameMaxW: 0.62,
    detailBase: 88.2,
    detailSize: 18,
    detailMaxW: 0.8,
    dateBase: 82.2,
    dateSize: 17,
    teacherBase: 95.8,
    teacherX: 0.29,
    teacherSize: 15,
    teacherMaxW: 0.26,
  },
  ashbal_girls: {
    nameBase: 59.6,
    nameSize: 44,
    nameMaxW: 0.62,
    detailBase: 88.2,
    detailSize: 18,
    detailMaxW: 0.8,
    dateBase: 82.2,
    dateSize: 17,
    teacherBase: 95.8,
    teacherX: 0.29,
    teacherSize: 15,
    teacherMaxW: 0.26,
  },
  ashbal_men: {
    nameBase: 59.6,
    nameSize: 44,
    nameMaxW: 0.62,
    detailBase: 88.2,
    detailSize: 18,
    detailMaxW: 0.8,
    dateBase: 82.2,
    dateSize: 17,
    teacherBase: 95.8,
    teacherX: 0.29,
    teacherSize: 15,
    teacherMaxW: 0.26,
  },
  ashbal_kids: {
    nameBase: 59.6,
    nameSize: 44,
    nameMaxW: 0.62,
    detailBase: 88.2,
    detailSize: 18,
    detailMaxW: 0.8,
    dateBase: 82.2,
    dateSize: 17,
    teacherBase: 95.8,
    teacherX: 0.29,
    teacherSize: 15,
    teacherMaxW: 0.26,
  },
}

/** سطر المحفوظ/التقدّم كما يُرسم — البنود الموجودة بس، بينها فاصل */
export function detailTextFor(data: CertificateData) {
  return [
    data.memorized?.trim() ? `المحفوظ: ${data.memorized.trim()}` : '',
    data.progress?.trim() ? `التقدّم: ${data.progress.trim()}` : '',
  ]
    .filter(Boolean)
    // فاصل بمسافة واحدة: الـSVG على الشاشة بيضغط المسافات المتكررة والـcanvas مش بيضغطها،
    // فالمسافة الواحدة هي اللي تطلع نفس العرض في المعاينة وفي الملف المحمّل
    .join(' · ')
}

export const LAYOUT: Record<string, CertLayout> = {
  ashbal_green: {
    nameTop: '40%',
    nameSize: 44,
    dateBottom: '11.2%',
    dateLeft: '8%',
    dateWidth: '22%',
    sealBottom: '8%',
    sealRight: '18%',
    sealSize: 110,
  },
  ashbal_blue: {
    nameTop: '41%',
    nameSize: 44,
    dateBottom: '11.2%',
    dateLeft: '8%',
    dateWidth: '22%',
    sealBottom: '8%',
    sealRight: '18%',
    sealSize: 110,
  },
  ashbal_burgundy: {
    nameTop: '42%',
    nameSize: 44,
    dateBottom: '11.2%',
    dateLeft: '8%',
    dateWidth: '22%',
    sealBottom: '8%',
    sealRight: '18%',
    sealSize: 110,
  },
  ashbal_turquoise: {
    nameTop: '39%',
    nameSize: 44,
    dateBottom: '14.5%',
    dateLeft: '34%',
    dateWidth: '32%',
    sealBottom: '7%',
    sealRight: '12%',
    sealSize: 100,
  },
  kids_toddlers: {
    nameTop: '52.3%',
    nameSize: 42,
    dateBottom: '1.5%',
    dateLeft: '35%',
    dateWidth: '0%',
    sealBottom: '0%',
    sealRight: '0%',
    sealSize: 0,
  },
  kids_boys: {
    nameTop: '52.3%',
    nameSize: 42,
    dateBottom: '1.5%',
    dateLeft: '35%',
    dateWidth: '0%',
    sealBottom: '0%',
    sealRight: '0%',
    sealSize: 0,
  },
  kids_boys2: {
    nameTop: '52.3%',
    nameSize: 42,
    dateBottom: '1.5%',
    dateLeft: '35%',
    dateWidth: '0%',
    sealBottom: '0%',
    sealRight: '0%',
    sealSize: 0,
  },
  men_teachers: {
    nameTop: '52.3%',
    nameSize: 42,
    dateBottom: '1.5%',
    dateLeft: '35%',
    dateWidth: '0%',
    sealBottom: '0%',
    sealRight: '0%',
    sealSize: 0,
  },
  // التصاميم الجاهزة الأربعة بتترسم من READY_LAYOUT (تحت) — نفس الإحداثيات للشاشة
  // وللصورة المحمّلة. الختم مش مرسوم لأن التصميم فيه ختمه.
  ashbal_boys: { nameTop: '52.3%', nameSize: 44, dateBottom: '0%', dateLeft: '0%', dateWidth: '0%', sealBottom: '0%', sealRight: '0%', sealSize: 0 },
  ashbal_kids: { nameTop: '52.3%', nameSize: 44, dateBottom: '0%', dateLeft: '0%', dateWidth: '0%', sealBottom: '0%', sealRight: '0%', sealSize: 0 },
  ashbal_men: { nameTop: '52.3%', nameSize: 44, dateBottom: '0%', dateLeft: '0%', dateWidth: '0%', sealBottom: '0%', sealRight: '0%', sealSize: 0 },
  ashbal_girls: { nameTop: '52.3%', nameSize: 44, dateBottom: '0%', dateLeft: '0%', dateWidth: '0%', sealBottom: '0%', sealRight: '0%', sealSize: 0 },
}

const FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Aref+Ruqaa:wght@400;700&family=Cairo:wght@600;700;900&family=Reem+Kufi:wght@500;700&display=swap'

/** الاسم والتاريخ والمحفوظ للتصاميم الجاهزة — نفس أرقام READY_LAYOUT اللي الصورة المحمّلة بتقراها */
function ReadyText({ data }: { data: CertificateData }) {
  const lay = READY_LAYOUT[data.template]
  const color = NAME_COLOR[data.template] || '#12503b'
  const name = data.studentName?.trim() || ''
  const date = fmtShortDate(data.issueDate)
  const detail = detailTextFor(data)
  const teacher = data.teacherName?.trim() || ''
  const nameSize = fitSize(name, CERT_W * lay.nameMaxW, lay.nameSize, 26, 0.52)
  const detailSize = fitSize(detail, CERT_W * lay.detailMaxW, lay.detailSize, 12, 0.5)
  const teacherSize = fitSize(teacher, CERT_W * lay.teacherMaxW, lay.teacherSize, 10, 0.52)

  return (
    <svg
      width={CERT_W}
      height={CERT_H}
      viewBox={`0 0 ${CERT_W} ${CERT_H}`}
      style={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none' }}
    >
      {name && (
        <text x={CERT_W / 2} y={(CERT_H * lay.nameBase) / 100} textAnchor="middle" fill={color} fontFamily={NAME_FONT} fontWeight={700} fontSize={nameSize}>
          {name}
        </text>
      )}
      {detail && (
        <text x={CERT_W / 2} y={(CERT_H * lay.detailBase) / 100} textAnchor="middle" fill="#1b3a17" fontFamily={DETAIL_FONT} fontWeight={700} fontSize={detailSize}>
          {detail}
        </text>
      )}
      {date && (
        <text x={CERT_W / 2} y={(CERT_H * lay.dateBase) / 100} textAnchor="middle" fill="#6b5a2a" fontFamily={DETAIL_FONT} fontWeight={700} fontSize={lay.dateSize}>
          {date}
        </text>
      )}
      {teacher && (
        <text
          x={CERT_W * lay.teacherX}
          y={(CERT_H * lay.teacherBase) / 100}
          textAnchor="middle"
          fill={color}
          fontFamily={NAME_FONT}
          fontWeight={700}
          fontSize={teacherSize}
        >
          {teacher}
        </text>
      )}
    </svg>
  )
}

function OfficialCard({ data }: { data: CertificateData }) {
  const bg = OFFICIAL_BG[data.template]
  const ready = !!READY_LAYOUT[data.template]
  const nameColor = NAME_COLOR[data.template] || '#6b4208'
  const lay = LAYOUT[data.template] || LAYOUT.ashbal_green
  const name = data.studentName?.trim() || ''
  const date = fmtShortDate(data.issueDate)
  const details = [
    data.memorized?.trim() ? `المحفوظ: ${data.memorized.trim()}` : '',
    data.progress?.trim() ? `التقدّم: ${data.progress.trim()}` : '',
  ].filter(Boolean)

  return (
    <div style={{ width: CERT_W, height: CERT_H, position: 'relative', overflow: 'hidden', direction: 'rtl' }}>
      <link rel="stylesheet" href={FONTS_HREF} precedence="default" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={bg}
        alt=""
        crossOrigin="anonymous"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill' }}
      />
      {ready && <ReadyText data={data} />}
      {!ready && name && (
        <div
          style={{
            position: 'absolute',
            top: lay.nameTop,
            left: '10%',
            right: '10%',
            textAlign: 'center',
            fontFamily: "'Aref Ruqaa', 'Amiri', 'Traditional Arabic', serif",
            fontWeight: 700,
            fontSize: lay.nameSize,
            color: nameColor,
            lineHeight: 1.25,
            whiteSpace: 'nowrap',
            zIndex: 2,
          }}
        >
          {name}
        </div>
      )}
      {!ready && details.length > 0 && lay.detailsTop && (
        <div
          style={{
            position: 'absolute',
            top: lay.detailsTop,
            left: '50%',
            transform: 'translateX(-50%)',
            width: '52%',
            textAlign: 'center',
            fontFamily: 'Amiri, serif',
            fontSize: lay.detailsSize || 18,
            fontWeight: 700,
            color: '#1b3a17',
            zIndex: 2,
          }}
        >
          {details.join('  ·  ')}
        </div>
      )}
      {!ready && date && lay.dateTop && (
        <div
          style={{
            position: 'absolute',
            top: lay.dateTop,
            left: '35%',
            width: '30%',
            textAlign: 'center',
            fontFamily: 'Amiri, serif',
            fontSize: lay.dateSize || 16,
            fontWeight: 700,
            color: '#2a2210',
            zIndex: 2,
            letterSpacing: 1,
          }}
        >
          {date}
        </div>
      )}
      {!ready && date && !lay.dateTop && lay.dateWidth !== '0%' && (
        <div
          style={{
            position: 'absolute',
            bottom: lay.dateBottom,
            left: lay.dateLeft,
            width: lay.dateWidth,
            textAlign: 'center',
            fontFamily: 'Amiri, serif',
            fontSize: 22,
            fontWeight: 700,
            color: '#2a2210',
            lineHeight: 1.5,
            zIndex: 2,
            letterSpacing: 1,
          }}
        >
          {date}
        </div>
      )}
      {lay.sealSize > 0 && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={SEAL_URL}
          alt=""
          crossOrigin="anonymous"
          style={{
            position: 'absolute',
            bottom: lay.sealBottom,
            right: lay.sealRight,
            width: lay.sealSize,
            height: lay.sealSize,
            objectFit: 'contain',
            zIndex: 3,
            opacity: 0.92,
          }}
        />
      )}
    </div>
  )
}

type Theme = {
  bg: string
  title: string
  name: string
  text: string
  label: string
  accent: string
  line: string
  boxBg: string
  boxBorder: string
  fontTitle: string
  dark: boolean
}

const THEMES: Record<string, Theme> = {
  navy: {
    bg: '#0b1f3a', title: '#e6c36a', name: '#ffffff', text: '#e8eef7', label: '#e6c36a',
    accent: '#c9a24b', line: '#c9a24b', boxBg: 'rgba(255,255,255,.07)', boxBorder: '#c9a24b',
    fontTitle: "'Reem Kufi', serif", dark: true,
  },
  men: {
    bg: '#073d30', title: '#f1d58a', name: '#ffffff', text: '#e9f5ef', label: '#f1d58a',
    accent: '#d4b25c', line: '#d4b25c', boxBg: 'rgba(255,255,255,.08)', boxBorder: '#d4b25c',
    fontTitle: "'Reem Kufi', serif", dark: true,
  },
  gold: {
    bg: '#fffaf0', title: '#8a5a12', name: '#6b4208', text: '#3d2b0a', label: '#a97a21',
    accent: '#d4ac5a', line: '#b8893b', boxBg: 'rgba(212,172,90,.12)', boxBorder: '#d4ac5a',
    fontTitle: "'Reem Kufi', serif", dark: false,
  },
  emerald: {
    bg: '#073d30', title: '#f1d58a', name: '#ffffff', text: '#e9f5ef', label: '#f1d58a',
    accent: '#d4b25c', line: '#d4b25c', boxBg: 'rgba(255,255,255,.08)', boxBorder: '#d4b25c',
    fontTitle: "'Reem Kufi', serif", dark: true,
  },
  royal: {
    bg: '#f6f9ff', title: '#14357a', name: '#14357a', text: '#1b2a4a', label: '#1d4ed8',
    accent: '#1d4ed8', line: '#93b0ee', boxBg: 'rgba(29,78,216,.07)', boxBorder: '#93b0ee',
    fontTitle: "'Reem Kufi', serif", dark: false,
  },
  rose: {
    bg: '#fff3f6', title: '#a63d62', name: '#8a2c4d', text: '#4a2231', label: '#c2557b',
    accent: '#d9748f', line: '#eaa3bb', boxBg: 'rgba(226,120,155,.10)', boxBorder: '#eaa3bb',
    fontTitle: "'Aref Ruqaa', serif", dark: false,
  },
  women: {
    bg: '#fff3f6', title: '#a63d62', name: '#8a2c4d', text: '#4a2231', label: '#c2557b',
    accent: '#d9748f', line: '#eaa3bb', boxBg: 'rgba(226,120,155,.10)', boxBorder: '#eaa3bb',
    fontTitle: "'Aref Ruqaa', serif", dark: false,
  },
  medal: {
    bg: '#fdfcf6', title: '#1f5c47', name: '#17493a', text: '#26332e', label: '#b4862c',
    accent: '#b4862c', line: '#1f5c47', boxBg: 'rgba(31,92,71,.06)', boxBorder: '#b4862c',
    fontTitle: "'Reem Kufi', serif", dark: false,
  },
  boys: {
    bg: '#eef6ff', title: '#1d5fc4', name: '#0b3d91', text: '#27364f', label: '#1d6fd8',
    accent: '#1d6fd8', line: '#8ecae6', boxBg: 'rgba(255,255,255,.8)', boxBorder: '#8ecae6',
    fontTitle: "'Aref Ruqaa', serif", dark: false,
  },
  girls: {
    bg: '#fff0f6', title: '#d6457f', name: '#a3205a', text: '#4a2231', label: '#e0568a',
    accent: '#e0568a', line: '#f4a3bd', boxBg: 'rgba(255,255,255,.8)', boxBorder: '#f4a3bd',
    fontTitle: "'Aref Ruqaa', serif", dark: false,
  },
  kids: {
    bg: '#fff8e1', title: '#e4572e', name: '#2b59c3', text: '#3b3b3b', label: '#e4572e',
    accent: '#fb8500', line: '#ffb703', boxBg: 'rgba(255,255,255,.75)', boxBorder: '#ffb703',
    fontTitle: "'Aref Ruqaa', serif", dark: false,
  },
}

function Seal({ color }: { color: string }) {
  const [ok, setOk] = useState(true)
  return ok ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={SEAL_URL}
      alt=""
      crossOrigin="anonymous"
      onError={() => setOk(false)}
      style={{ width: 88, height: 88, objectFit: 'contain' }}
    />
  ) : (
    <div
      style={{
        width: 88, height: 88, borderRadius: '50%', border: `3px solid ${color}`, color, background: '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
        fontFamily: "'Reem Kufi', serif", fontWeight: 700, fontSize: 13, lineHeight: 1.2, padding: 6,
      }}
    >
      أشبال<br />الإسلام
    </div>
  )
}

function CssCard({ data }: { data: CertificateData }) {
  const th = THEMES[data.template] || THEMES.gold
  const date = fmtArabicDate(data.issueDate)
  const isNavy = data.template === 'navy' || data.template === 'men' || data.template === 'emerald'

  return (
    <div
      style={{
        width: CERT_W, height: CERT_H, position: 'relative', overflow: 'hidden',
        background: th.bg, fontFamily: 'Amiri, serif', direction: 'rtl', color: th.text,
      }}
    >
      <link rel="stylesheet" href={FONTS_HREF} precedence="default" />
      {isNavy && (
        <div
          style={{
            position: 'absolute', top: 0, left: 0, width: 180, height: '100%',
            background: 'linear-gradient(180deg, #c9a24b, #8a6a20)',
            clipPath: 'polygon(0 0, 70% 0, 30% 100%, 0 100%)', opacity: 0.95,
          }}
        />
      )}
      <div style={{ position: 'absolute', inset: 28, border: `2.5px solid ${th.accent}`, borderRadius: 12, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', top: 56, right: 56, zIndex: 2 }}>
        <Seal color={th.accent} />
      </div>
      <div style={{ position: 'absolute', inset: 0, textAlign: 'center', zIndex: 1 }}>
        <div style={{ position: 'absolute', top: 52, width: '100%', fontFamily: th.fontTitle, fontSize: 22, color: th.label }}>
          بسم الله الرحمن الرحيم
        </div>
        <div style={{ position: 'absolute', top: 100, width: '100%', fontFamily: th.fontTitle, fontWeight: 700, fontSize: 48, color: th.title }}>
          {data.title || 'شهادة تقدير'}
        </div>
        <div style={{ position: 'absolute', top: 170, width: '100%', fontSize: 22, color: th.label }}>{subtitleFor(data.gender)}</div>
        <div style={{ position: 'absolute', top: 215, width: '100%', fontFamily: th.fontTitle, fontWeight: 700, fontSize: 44, color: th.name }}>
          {data.studentName || '—'}
        </div>
        <div style={{ position: 'absolute', top: 290, left: 160, right: 160, fontSize: 22, lineHeight: 1.7, color: th.text }}>
          {data.message}
        </div>
        <div style={{ position: 'absolute', top: 430, left: 140, right: 140, display: 'flex', gap: 20, justifyContent: 'center' }}>
          {([['المحفوظ', data.memorized], ['التقدّم', data.progress]] as const).map(([l, v]) =>
            v ? (
              <div key={l} style={{ flex: 1, background: th.boxBg, border: `2px solid ${th.boxBorder}`, borderRadius: 16, padding: '12px 18px' }}>
                <div style={{ fontSize: 20, color: th.label, fontWeight: 700 }}>{l}</div>
                <div style={{ fontSize: 24, color: th.text, fontWeight: 700 }}>{v}</div>
              </div>
            ) : null
          )}
        </div>
        <div style={{ position: 'absolute', top: 560, left: 100, right: 100, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ width: 260 }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: th.text }}>{data.teacherName}</div>
            <div style={{ height: 2, background: th.line, margin: '6px 20px' }} />
            <div style={{ fontSize: 18, color: th.label }}>المعلّم</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Seal color={th.line} />
            <div style={{ fontSize: 14, color: th.label, marginTop: 4 }}>{BRAND}</div>
          </div>
          <div style={{ width: 260 }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: th.text }}>{data.signer}</div>
            <div style={{ height: 2, background: th.line, margin: '6px 20px' }} />
            <div style={{ fontSize: 18, color: th.label }}>{date ? `التاريخ: ${date}` : 'الإدارة'}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export const CertificateCard = forwardRef<HTMLDivElement, { data: CertificateData }>(function CertificateCard({ data }, ref) {
  const official = !!OFFICIAL_BG[data.template]
  return (
    <div ref={ref}>
      {official ? <OfficialCard data={data} /> : <CssCard data={data} />}
    </div>
  )
})

export function ScaledCertificate({ data, maxWidth }: { data: CertificateData; maxWidth?: number }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.35)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const calc = () => setScale(Math.min(maxWidth ?? Infinity, el.clientWidth) / CERT_W)
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(el)
    return () => ro.disconnect()
  }, [maxWidth])
  return (
    <div ref={wrap} style={{ width: '100%', height: CERT_H * scale, position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', top: 0, right: 0, transform: `scale(${scale})`, transformOrigin: 'top right' }}>
        <CertificateCard data={data} />
      </div>
    </div>
  )
}
