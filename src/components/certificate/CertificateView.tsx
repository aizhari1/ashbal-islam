'use client'

import { useEffect, useRef, useState, forwardRef } from 'react'
import type { CertificateData, TemplateKey } from '@/lib/certificates'
import { fmtArabicDate, subtitleFor } from '@/lib/certificates'

export const CERT_W = 1100
export const CERT_H = 778

const THEMES: Record<string, any> = {
  gold: { bg: '#fffaf0', title: '#8a5a12', name: '#6b4208', text: '#3d2b0a', label: '#a97a21', boxBg: 'rgba(212,172,90,.12)', boxBorder: '#d4ac5a', line: '#b8893b', fontTitle: "'Reem Kufi', serif" },
  emerald: { bg: '#073d30', title: '#f1d58a', name: '#ffffff', text: '#e9f5ef', label: '#f1d58a', boxBg: 'rgba(255,255,255,.08)', boxBorder: '#d4b25c', line: '#d4b25c', fontTitle: "'Reem Kufi', serif" },
  royal: { bg: '#f6f9ff', title: '#ffffff', name: '#14357a', text: '#1b2a4a', label: '#1d4ed8', boxBg: 'rgba(29,78,216,.07)', boxBorder: '#93b0ee', line: '#1d4ed8', fontTitle: "'Reem Kufi', serif" },
  rose: { bg: '#fff3f6', title: '#a63d62', name: '#8a2c4d', text: '#4a2231', label: '#c2557b', boxBg: 'rgba(226,120,155,.10)', boxBorder: '#eaa3bb', line: '#d9748f', fontTitle: "'Aref Ruqaa', serif" },
  medal: { bg: '#fdfcf6', title: '#1f5c47', name: '#17493a', text: '#26332e', label: '#b4862c', boxBg: 'rgba(31,92,71,.06)', boxBorder: '#b4862c', line: '#1f5c47', fontTitle: "'Reem Kufi', serif" },
  boys: { bg: '#eef6ff', title: '#1d5fc4', name: '#0b3d91', text: '#27364f', label: '#1d6fd8', boxBg: 'rgba(255,255,255,.8)', boxBorder: '#8ecae6', line: '#1d6fd8', fontTitle: "'Aref Ruqaa', serif" },
  girls: { bg: '#fff0f6', title: '#d6457f', name: '#a3205a', text: '#4a2231', label: '#e0568a', boxBg: 'rgba(255,255,255,.8)', boxBorder: '#f4a3bd', line: '#e0568a', fontTitle: "'Aref Ruqaa', serif" },
  men: { bg: '#073d30', title: '#f1d58a', name: '#ffffff', text: '#e9f5ef', label: '#f1d58a', boxBg: 'rgba(255,255,255,.08)', boxBorder: '#d4b25c', line: '#d4b25c', fontTitle: "'Reem Kufi', serif" },
  women: { bg: '#fff3f6', title: '#a63d62', name: '#8a2c4d', text: '#4a2231', label: '#c2557b', boxBg: 'rgba(226,120,155,.10)', boxBorder: '#eaa3bb', line: '#d9748f', fontTitle: "'Aref Ruqaa', serif" },
  navy: { bg: '#0b1f3a', title: '#e6c36a', name: '#ffffff', text: '#e8eef7', label: '#e6c36a', boxBg: 'rgba(255,255,255,.06)', boxBorder: '#c9a24b', line: '#c9a24b', fontTitle: "'Reem Kufi', serif" },
  kids: { bg: '#fff8e1', title: '#e4572e', name: '#2b59c3', text: '#3b3b3b', label: '#e4572e', boxBg: 'rgba(255,255,255,.75)', boxBorder: '#ffb703', line: '#fb8500', fontTitle: "'Aref Ruqaa', serif" },
}

export const CertificateCard = forwardRef<HTMLDivElement, { data: CertificateData }>(function CertificateCard({ data }, ref) {
  const th = THEMES[data.template] || THEMES.gold
  const date = fmtArabicDate(data.issueDate)
  return (
    <div ref={ref} style={{ width: CERT_W, height: CERT_H, position: 'relative', background: th.bg, fontFamily: 'Amiri, serif', direction: 'rtl', overflow: 'hidden' }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Aref+Ruqaa:wght@400;700&family=Reem+Kufi:wght@500;700&display=swap" precedence="default" />
      {data.template === 'navy' && (
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg,#12335f,#071428)' }} />
      )}
      <div style={{ position: 'absolute', inset: 40, border: `3px solid ${th.line}`, borderRadius: 8 }} />
      <div style={{ position: 'absolute', top: 54, right: 64, width: 92, height: 92, borderRadius: '50%', overflow: 'hidden', background: '#fff', border: `3px solid ${th.line}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.jpg" alt="" style={{ width: 92, height: 92, objectFit: 'cover' }} />
      </div>
      <div style={{ position: 'absolute', top: 54, left: 64, width: 92, height: 92, borderRadius: '50%', border: `3px solid ${th.label}`, color: th.label, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: "'Reem Kufi', serif", fontWeight: 700, fontSize: 22, lineHeight: 1.1, background: '#fff' }}>
        قرآن<br />كريم
      </div>
      <div style={{ position: 'absolute', inset: 0, textAlign: 'center' }}>
        <div style={{ position: 'absolute', top: 100, width: '100%', fontFamily: th.fontTitle, fontWeight: 700, fontSize: 56, color: th.title }}>{data.title || 'شهادة تقدير'}</div>
        <div style={{ position: 'absolute', top: 180, width: '100%', fontSize: 24, color: th.label }}>{subtitleFor(data.gender)}</div>
        <div style={{ position: 'absolute', top: 230, width: '100%', fontSize: 48, fontWeight: 700, color: th.name, fontFamily: th.fontTitle }}>{data.studentName || '—'}</div>
        <div style={{ position: 'absolute', top: 310, left: 120, right: 120, fontSize: 22, color: th.text, lineHeight: 1.6 }}>{data.message}</div>
        <div style={{ position: 'absolute', top: 450, left: 110, right: 110, display: 'flex', gap: 22 }}>
          {data.memorized && (
            <div style={{ flex: 1, background: th.boxBg, border: `2px solid ${th.boxBorder}`, borderRadius: 18, padding: '10px 16px' }}>
              <div style={{ fontSize: 20, color: th.label, fontWeight: 700 }}>المحفوظ</div>
              <div style={{ fontSize: 24, color: th.text, fontWeight: 700 }}>{data.memorized}</div>
            </div>
          )}
          {data.progress && (
            <div style={{ flex: 1, background: th.boxBg, border: `2px solid ${th.boxBorder}`, borderRadius: 18, padding: '10px 16px' }}>
              <div style={{ fontSize: 20, color: th.label, fontWeight: 700 }}>التقدّم</div>
              <div style={{ fontSize: 24, color: th.text, fontWeight: 700 }}>{data.progress}</div>
            </div>
          )}
        </div>
        <div style={{ position: 'absolute', top: 580, left: 100, right: 100, display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ width: 280 }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: th.text }}>{data.teacherName}</div>
            <div style={{ height: 2, background: th.line, margin: '4px 18px' }} />
            <div style={{ fontSize: 18, color: th.label }}>المعلّم</div>
          </div>
          <div style={{ width: 100, height: 100, borderRadius: '50%', overflow: 'hidden', border: `3px solid ${th.line}`, background: '#fff' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.jpg" alt="" style={{ width: 100, height: 100, objectFit: 'cover' }} />
          </div>
          <div style={{ width: 280 }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: th.text }}>{data.signer}</div>
            <div style={{ height: 2, background: th.line, margin: '4px 18px' }} />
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
