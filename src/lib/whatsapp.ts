/** تطبيع رقم مصري/دولي لرابط واتساب (بدون + أو مسافات) */
export function normalizePhone(phone: string | null | undefined): string {
  if (!phone) return ''
  let p = String(phone).replace(/[^\d+]/g, '')
  if (p.startsWith('+')) p = p.slice(1)
  if (p.startsWith('00')) p = p.slice(2)
  // مصر: 01xxxxxxxxx → 201xxxxxxxxx
  if (p.startsWith('0') && p.length === 11) p = '20' + p.slice(1)
  // بدون كود: 1xxxxxxxxx (موبايل مصري)
  if (p.length === 10 && p.startsWith('1')) p = '20' + p
  // أرقام قصيرة غلط
  if (p.length < 10 || p.length > 15) return p.length <= 15 ? p : ''
  return p
}

/**
 * رابط واتساب برقم مُطبَّع.
 * بنستخدم wa.me عشان Chrome على الموبايل ما يحوّلش لـ whatsapp:// ويفشل.
 */
export function waLink(phone: string | null | undefined, text: string) {
  const p = normalizePhone(phone)
  const q = encodeURIComponent(text || '')
  return p ? `https://wa.me/${p}?text=${q}` : `https://wa.me/?text=${q}`
}
