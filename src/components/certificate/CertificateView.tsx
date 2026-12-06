'use client'

import { useEffect, useRef, useState, forwardRef } from 'react'
import type { CertificateData, TemplateKey } from '@/lib/certificates'
import { BRAND, fmtArabicDate, subtitleFor } from '@/lib/certificates'

export const CERT_W = 1100
export const CERT_H = 778

type Theme = {
  bg: string
  panel: string
  title: string
  name: string
  text: string
  label: string
  accent: string
  line: string
  boxBg: string
  boxBorder: string
  ribbon: string
  ribbonInner: string
  fontTitle: string
  dark: boolean
}

const THEMES: Record<string, Theme> = {
  navy: {
    bg: '#0b1f3a', panel: 'transparent', title: '#e6c36a', name: '#ffffff', text: '#e8eef7', label: '#e6c36a',
    accent: '#c9a24b', line: '#c9a24b', boxBg: 'rgba(255,255,255,.07)', boxBorder: '#c9a24b',
    ribbon: '#0a1628', ribbonInner: '#e6c36a', fontTitle: "'Reem Kufi', serif", dark: true,
  },
  men: {
    bg: '#073d30', panel: 'transparent', title: '#f1d58a', name: '#ffffff', text: '#e9f5ef', label: '#f1d58a',
    accent: '#d4b25c', line: '#d4b25c', boxBg: 'rgba(255,255,255,.08)', boxBorder: '#d4b25c',
    ribbon: '#052a22', ribbonInner: '#f1d58a', fontTitle: "'Reem Kufi', serif", dark: true,
  },
  gold: {
    bg: '#fffaf0', panel: '#fffdf8', title: '#8a5a12', name: '#6b4208', text: '#3d2b0a', label: '#a97a21',
    accent: '#d4ac5a', line: '#b8893b', boxBg: 'rgba(212,172,90,.12)', boxBorder: '#d4ac5a',
    ribbon: '#8a5a12', ribbonInner: '#fff4d6', fontTitle: "'Reem Kufi', serif", dark: false,
  },
  emerald: {
    bg: '#073d30', panel: 'transparent', title: '#f1d58a', name: '#ffffff', text: '#e9f5ef', label: '#f1d58a',
    accent: '#d4b25c', line: '#d4b25c', boxBg: 'rgba(255,255,255,.08)', boxBorder: '#d4b25c',
    ribbon: '#052a22', ribbonInner: '#f1d58a', fontTitle: "'Reem Kufi', serif", dark: true,
  },
  royal: {
    bg: '#f6f9ff', panel: '#ffffff', title: '#14357a', name: '#14357a', text: '#1b2a4a', label: '#1d4ed8',
    accent: '#1d4ed8', line: '#93b0ee', boxBg: 'rgba(29,78,216,.07)', boxBorder: '#93b0ee',
    ribbon: '#14357a', ribbonInner: '#dbe7ff', fontTitle: "'Reem Kufi', serif", dark: false,
  },
  rose: {
    bg: '#fff3f6', panel: '#fffafb', title: '#a63d62', name: '#8a2c4d', text: '#4a2231', label: '#c2557b',
    accent: '#d9748f', line: '#eaa3bb', boxBg: 'rgba(226,120,155,.10)', boxBorder: '#eaa3bb',
    ribbon: '#a63d62', ribbonInner: '#ffe4ec', fontTitle: "'Aref Ruqaa', serif", dark: false,
  },
  women: {
    bg: '#fff3f6', panel: '#fffafb', title: '#a63d62', name: '#8a2c4d', text: '#4a2231', label: '#c2557b',
    accent: '#d9748f', line: '#eaa3bb', boxBg: 'rgba(226,120,155,.10)', boxBorder: '#eaa3bb',
    ribbon: '#a63d62', ribbonInner: '#ffe4ec', fontTitle: "'Aref Ruqaa', serif", dark: false,
  },
  medal: {
    bg: '#fdfcf6', panel: '#ffffff', title: '#1f5c47', name: '#17493a', text: '#26332e', label: '#b4862c',
    accent: '#b4862c', line: '#1f5c47', boxBg: 'rgba(31,92,71,.06)', boxBorder: '#b4862c',
    ribbon: '#1f5c47', ribbonInner: '#e8f5ef', fontTitle: "'Reem Kufi', serif", dark: false,
  },
  boys: {
    bg: '#eef6ff', panel: '#ffffff', title: '#1d5fc4', name: '#0b3d91', text: '#27364f', label: '#1d6fd8',
    accent: '#1d6fd8', line: '#8ecae6', boxBg: 'rgba(255,255,255,.8)', boxBorder: '#8ecae6',
    ribbon: '#1d5fc4', ribbonInner: '#dcebff', fontTitle: "'Aref Ruqaa', serif", dark: false,
  },
  girls: {
    bg: '#fff0f6', panel: '#ffffff', title: '#d6457f', name: '#a3205a', text: '#4a2231', label: '#e0568a',
    accent: '#e0568a', line: '#f4a3bd', boxBg: 'rgba(255,255,255,.8)', boxBorder: '#f4a3bd',
    ribbon: '#d6457f', ribbonInner: '#ffe0ec', fontTitle: "'Aref Ruqaa', serif", dark: false,
  },
  kids: {
    bg: '#fff8e1', panel: '#ffffff', title: '#e4572e', name: '#2b59c3', text: '#3b3b3b', label: '#e4572e',
    accent: '#fb8500', line: '#ffb703', boxBg: 'rgba(255,255,255,.75)', boxBorder: '#ffb703',
    ribbon: '#e4572e', ribbonInner: '#fff3cd', fontTitle: "'Aref Ruqaa', serif", dark: false,
  },
}

function Medal({ color, inner }: { color: string; inner: string }) {
  return (
    <svg width="140" height="160" viewBox="0 0 140 160" style={{ display: 'block' }}>
      <defs>
        <linearGradient id="mg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0d27c" />
          <stop offset="1" stopColor="#b88a2e" />
        </linearGradient>
      </defs>
      <path d="M40 88 L28 155 L50 140 L70 158 L90 140 L112 155 L100 88 Z" fill={color} opacity=".9" />
      <circle cx="70" cy="70" r="58" fill="url(#mg)" />
      <circle cx="70" cy="70" r="48" fill={inner} />
      <circle cx="70" cy="70" r="42" fill="none" stroke="url(#mg)" strokeWidth="3" />
      <text x="70" y="64" textAnchor="middle" fill={color} fontSize="15" fontWeight="700" fontFamily="Reem Kufi, serif">شهادة</text>
      <text x="70" y="86" textAnchor="middle" fill={color} fontSize="15" fontWeight="700" fontFamily="Reem Kufi, serif">تقدير</text>
    </svg>
  )
}

function Seal({ color }: { color: string }) {
  const [ok, setOk] = useState(true)
  return ok ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/logo.jpg" alt="" crossOrigin="anonymous" onError={() => setOk(false)}
      style={{ width: 88, height: 88, objectFit: 'cover', borderRadius: '50%', border: `3px solid ${color}`, background: '#fff' }} />
  ) : (
    <div style={{
      width: 88, height: 88, borderRadius: '50%', border: `3px solid ${color}`, color, background: '#fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
      fontFamily: "'Reem Kufi', serif", fontWeight: 700, fontSize: 13, lineHeight: 1.2, padding: 6,
    }}>
      أشبال<br />الإسلام
    </div>
  )
}

export const CertificateCard = forwardRef<HTMLDivElement, { data: CertificateData }>(function CertificateCard({ data }, ref) {
  const th = THEMES[data.template] || THEMES.gold
  const date = fmtArabicDate(data.issueDate)
  const isNavy = data.template === 'navy' || data.template === 'men' || data.template === 'emerald'

  return (
    <div
      ref={ref}
      style={{
        width: CERT_W, height: CERT_H, position: 'relative', overflow: 'hidden',
        background: th.bg, fontFamily: 'Amiri, serif', direction: 'rtl', color: th.text,
      }}
    >
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Aref+Ruqaa:wght@400;700&family=Reem+Kufi:wght@500;700&display=swap"
        precedence="default"
      />

      {isNavy && (
        <>
          <div style={{
            position: 'absolute', top: 0, left: 0, width: 220, height: '100%',
            background: 'linear-gradient(180deg, rgba(230,195,106,.18), rgba(230,195,106,.04))',
            clipPath: 'polygon(0 0, 100% 0, 55% 100%, 0 100%)',
          }} />
          <div style={{
            position: 'absolute', top: 0, left: 0, width: 180, height: '100%',
            background: 'linear-gradient(180deg, #c9a24b, #8a6a20)',
            clipPath: 'polygon(0 0, 70% 0, 30% 100%, 0 100%)', opacity: 0.95,
          }} />
        </>
      )}

      <div style={{
        position: 'absolute', inset: 28,
        border: `2.5px solid ${th.accent}`, borderRadius: 12, pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute', inset: 36,
        border: `1px solid ${th.line}`, borderRadius: 8, opacity: 0.55, pointerEvents: 'none',
      }} />

      <div style={{ position: 'absolute', top: 48, left: 48, zIndex: 2 }}>
        <Medal color={th.accent} inner={th.dark ? '#0b1f3a' : '#fffdf8'} />
      </div>

      <div style={{ position: 'absolute', top: 56, right: 56, zIndex: 2 }}>
        <Seal color={th.accent} />
      </div>

      <div style={{ position: 'absolute', inset: 0, textAlign: 'center', zIndex: 1 }}>
        <div style={{
          position: 'absolute', top: 52, width: '100%',
          fontFamily: th.fontTitle, fontSize: 22, color: th.label, letterSpacing: 1,
        }}>
          بسم الله الرحمن الرحيم
        </div>

        <div style={{
          position: 'absolute', top: 100, width: '100%',
          fontFamily: th.fontTitle, fontWeight: 700, fontSize: 52, color: th.title,
        }}>
          {data.title || 'شهادة تقدير'}
        </div>

        <div style={{ position: 'absolute', top: 175, width: '100%', fontSize: 22, color: th.label }}>
          {subtitleFor(data.gender)}
        </div>

        <div style={{
          position: 'absolute', top: 220, width: '100%',
          fontFamily: th.fontTitle, fontWeight: 700, fontSize: 48, color: th.name,
        }}>
          {data.studentName || '—'}
        </div>

        <div style={{
          position: 'absolute', top: 295, left: 160, right: 160,
          fontSize: 23, lineHeight: 1.75, color: th.text,
        }}>
          {data.message}
        </div>

        <div style={{
          position: 'absolute', top: 430, left: 140, right: 140,
          display: 'flex', gap: 20, justifyContent: 'center',
        }}>
          {([['المحفوظ', data.memorized], ['التقدّم', data.progress]] as const).map(([l, v]) =>
            v ? (
              <div key={l} style={{
                flex: 1, background: th.boxBg, border: `2px solid ${th.boxBorder}`,
                borderRadius: 16, padding: '12px 18px', minHeight: 88,
              }}>
                <div style={{ fontSize: 20, color: th.label, fontWeight: 700 }}>{l}</div>
                <div style={{ fontSize: 24, lineHeight: 1.35, color: th.text, fontWeight: 700 }}>{v}</div>
              </div>
            ) : null
          )}
        </div>

        <div style={{
          position: 'absolute', top: 560, left: 100, right: 100,
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
        }}>
          <div style={{ width: 260 }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: th.text, minHeight: 34 }}>{data.teacherName}</div>
            <div style={{ height: 2, background: th.line, margin: '6px 20px' }} />
            <div style={{ fontSize: 18, color: th.label }}>المعلّم</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: -4 }}>
            <Seal color={th.line} />
            <div style={{ fontSize: 14, color: th.label, marginTop: 4 }}>{BRAND}</div>
          </div>

          <div style={{ width: 260 }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: th.text, minHeight: 34 }}>{data.signer}</div>
            <div style={{ height: 2, background: th.line, margin: '6px 20px' }} />
            <div style={{ fontSize: 18, color: th.label }}>{date ? `التاريخ: ${date}` : 'الإدارة'}</div>
          </div>
        </div>
      </div>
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
