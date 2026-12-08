export type Gender = 'male' | 'female'
export type TemplateKey =
  | 'ashbal_green'
  | 'ashbal_blue'
  | 'ashbal_burgundy'
  | 'ashbal_turquoise'
  | 'gold'
  | 'emerald'
  | 'royal'
  | 'rose'
  | 'medal'
  | 'kids'
  | 'boys'
  | 'girls'
  | 'men'
  | 'women'
  | 'navy'

export type CertificateData = {
  template: TemplateKey
  gender: Gender
  title: string
  studentName: string
  teacherName: string
  memorized: string
  progress: string
  message: string
  issueDate: string
  signer: string
}

export type CertCategory = 'official' | 'men' | 'women' | 'kids'

export const CATEGORIES: { key: CertCategory; name: string }[] = [
  { key: 'official', name: 'رسمية' },
  { key: 'men', name: 'رجال' },
  { key: 'women', name: 'نساء' },
  { key: 'kids', name: 'أطفال' },
]

export const BRAND = 'أكاديمية أشبال الإسلام'

/** خلفيات عبر بروكسي نفس الموقع (شغّال في التطبيق والمتصفح) */
export const OFFICIAL_BG: Record<string, string> = {
  ashbal_green: '/api/cert-asset?f=templates/green.jpg',
  ashbal_blue: '/api/cert-asset?f=templates/blue.jpg',
  ashbal_burgundy: '/api/cert-asset?f=templates/burgundy.jpg',
  ashbal_turquoise: '/api/cert-asset?f=templates/turquoise.jpg',
}

export const SEAL_URL = '/api/cert-asset?f=seal.png'

export const TEMPLATES: {
  key: TemplateKey
  name: string
  desc: string
  gender?: Gender
  category: CertCategory
}[] = [
  { key: 'ashbal_green', name: 'شكر وتقدير — أخضر', desc: 'القالب الرسمي الأخضر', category: 'official' },
  { key: 'ashbal_blue', name: 'تقدير — أزرق', desc: 'القالب الرسمي الأزرق', category: 'official' },
  { key: 'ashbal_burgundy', name: 'تقدير — عنابي', desc: 'القالب الرسمي العنابي', category: 'official' },
  { key: 'ashbal_turquoise', name: 'شكر — تركواز', desc: 'القالب الرسمي التركواز', category: 'official' },
  { key: 'navy', name: 'كحلي عصري', desc: 'كحلي وذهبي · تصميم عصري', gender: 'male', category: 'men' },
  { key: 'men', name: 'أخضر وقور', desc: 'أخضر وذهبي وقور', gender: 'male', category: 'men' },
  { key: 'gold', name: 'ذهبي كلاسيك', desc: 'إطار ذهبي على ورق عاجي', gender: 'male', category: 'men' },
  { key: 'women', name: 'ورود هادئة', desc: 'ورود ناعمة بالوردي', gender: 'female', category: 'women' },
  { key: 'rose', name: 'وردي مزخرف', desc: 'إطار وردي منقّط', gender: 'female', category: 'women' },
  { key: 'medal', name: 'ميدالية التفوّق', desc: 'وسام بأكاليل الغار', gender: 'female', category: 'women' },
  { key: 'boys', name: 'الأشبال (أولاد)', desc: 'أزرق مرح', gender: 'male', category: 'kids' },
  { key: 'girls', name: 'الزهرات (بنات)', desc: 'وردي مرح', gender: 'female', category: 'kids' },
  { key: 'kids', name: 'أطفال عام', desc: 'ملوّن خفيف', category: 'kids' },
  { key: 'emerald', name: 'زمردي', desc: 'أخضر زمردي', gender: 'male', category: 'men' },
  { key: 'royal', name: 'ملكي', desc: 'بنفسجي ملكي', gender: 'male', category: 'men' },
]

export function fmtArabicDate(d: string) {
  const s = String(d || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return ''
  try {
    return new Date(s + 'T12:00:00').toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return s
  }
}

export function fmtShortDate(d: string) {
  const s = String(d || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return ''
  const [y, m, day] = s.split('-')
  return `${day}/${m}/${y}`
}

export function subtitleFor(data: CertificateData) {
  if (data.memorized?.trim()) return data.memorized.trim()
  if (data.progress?.trim()) return data.progress.trim()
  return ''
}

export function whatsappMessage(o: { studentName: string; gender: Gender; url: string }) {
  const who = o.gender === 'female' ? 'الطالبة' : 'الطالب'
  const pron = o.gender === 'female' ? 'وزادها علمًا ونفع بها' : 'وزاده علمًا ونفع به'
  return [
    'السلام عليكم ورحمة الله وبركاته 🌹',
    '',
    `يسرّنا إهداء ${who} ${o.studentName} شهادة تقدير من ${BRAND} 🏅`,
    '',
    `رابط الشهادة: ${o.url}`,
    '',
    `بارك الله فيه${o.gender === 'female' ? 'ا' : ''} ${pron} 🤲`,
  ].join('\n')
}
