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
  | 'kids_toddlers'
  | 'kids_boys'
  | 'kids_boys2'
  | 'men_teachers'
  | 'ashbal_boys'
  | 'ashbal_girls'
  | 'ashbal_men'
  | 'ashbal_kids'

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

/** روابط مباشرة من Supabase (CORS مفتوح) + بروكسي احتياطي */
const SB = 'https://bmemllsjduxlqmwnpfya.supabase.co/storage/v1/object/public/certificates'

export const OFFICIAL_BG: Record<string, string> = {
  ashbal_green: `${SB}/templates/green.jpg?v=3`,
  ashbal_blue: `${SB}/templates/blue.jpg?v=3`,
  ashbal_burgundy: `${SB}/templates/burgundy.jpg?v=3`,
  ashbal_turquoise: `${SB}/templates/turquoise.jpg?v=3`,
  kids_toddlers: '/api/cert-ready?f=kids-toddlers',
  kids_boys: '/api/cert-ready?f=kids-boys',
  kids_boys2: '/api/cert-ready?f=kids-boys2',
  men_teachers: '/api/cert-ready?f=men-teachers',
  ashbal_boys: '/certificates/templates/ashbal-boys.jpg',
  ashbal_girls: '/certificates/templates/ashbal-girls.jpg',
  ashbal_men: '/certificates/templates/ashbal-men.jpg',
  ashbal_kids: '/certificates/templates/ashbal-kids-mixed.jpg',
}

export const OFFICIAL_BG_PROXY: Record<string, string> = {
  ashbal_green: '/api/cert-asset?f=templates/green.jpg',
  ashbal_blue: '/api/cert-asset?f=templates/blue.jpg',
  ashbal_burgundy: '/api/cert-asset?f=templates/burgundy.jpg',
  ashbal_turquoise: '/api/cert-asset?f=templates/turquoise.jpg',
  kids_toddlers: '/api/cert-ready?f=kids-toddlers',
  kids_boys: '/api/cert-ready?f=kids-boys',
  kids_boys2: '/api/cert-ready?f=kids-boys2',
  men_teachers: '/api/cert-ready?f=men-teachers',
  ashbal_boys: '/certificates/templates/ashbal-boys.jpg',
  ashbal_girls: '/certificates/templates/ashbal-girls.jpg',
  ashbal_men: '/certificates/templates/ashbal-men.jpg',
  ashbal_kids: '/certificates/templates/ashbal-kids-mixed.jpg',
}

export const SEAL_URL = `${SB}/seal.png?v=2`
export const SEAL_URL_PROXY = '/api/cert-asset?f=seal.png'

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
  { key: 'men_teachers', name: 'المعلمون — تصميم جاهز', desc: 'تصميم جاهز · معلمان', gender: 'male', category: 'men' },
  { key: 'navy', name: 'كحلي عصري', desc: 'كحلي وذهبي · تصميم عصري', gender: 'male', category: 'men' },
  { key: 'men', name: 'أخضر وقور', desc: 'أخضر وذهبي وقور', gender: 'male', category: 'men' },
  { key: 'gold', name: 'ذهبي كلاسيك', desc: 'إطار ذهبي على ورق عاجي', gender: 'male', category: 'men' },
  { key: 'women', name: 'ورود هادئة', desc: 'ورود ناعمة بالوردي', gender: 'female', category: 'women' },
  { key: 'rose', name: 'وردي مزخرف', desc: 'إطار وردي منقّط', gender: 'female', category: 'women' },
  { key: 'medal', name: 'ميدالية التفوّق', desc: 'وسام بأكاليل الغار', gender: 'female', category: 'women' },
  { key: 'boys', name: 'الأشبال (أولاد)', desc: 'أزرق مرح', gender: 'male', category: 'kids' },
  { key: 'girls', name: 'الزهرات (بنات)', desc: 'وردي مرح', gender: 'female', category: 'kids' },
  { key: 'kids_toddlers', name: 'الأشبال الصغار', desc: 'تصميم جاهز · طفلان', category: 'kids' },
  { key: 'kids_boys', name: 'الأشبال — صبيان', desc: 'تصميم جاهز · صبيان', gender: 'male', category: 'kids' },
  { key: 'kids_boys2', name: 'الأشبال — صبيان 2', desc: 'تصميم جاهز · صبيان', gender: 'male', category: 'kids' },
  { key: 'kids', name: 'أشبال المرح', desc: 'ألوان وفرحة للصغار', category: 'kids' },
  { key: 'ashbal_boys', name: 'أشبال الإسلام — صبيان', desc: 'تصميم جاهز · صبيان', gender: 'male', category: 'kids' },
  { key: 'ashbal_kids', name: 'أشبال الإسلام — ولد وبنت', desc: 'تصميم جاهز · طفل وطفلة', category: 'kids' },
  { key: 'ashbal_men', name: 'أشبال الإسلام — رجال', desc: 'تصميم جاهز · رجلان', gender: 'male', category: 'men' },
  { key: 'ashbal_girls', name: 'أشبال الإسلام — نساء', desc: 'تصميم جاهز · فتاتان', gender: 'female', category: 'women' },
]

export const DEFAULT_TITLE = 'شهادة تقدير'
export const DEFAULT_SIGNER = 'مدير أشبال الإسلام'
export const BRAND = 'أكاديمية أشبال الإسلام'

export function subtitleFor(g: Gender) {
  return g === 'female' ? 'تُمنح هذه الشهادة إلى الطالبة' : 'تُمنح هذه الشهادة إلى الطالب'
}

export function defaultMessage(g: Gender) {
  return g === 'female'
    ? 'تقديرًا لجهدها المتميّز وحرصها على حفظ كتاب الله تعالى والتزامها وتفوّقها، نسأل الله أن يبارك فيها وينفع بها.'
    : 'تقديرًا لجهده المتميّز وحرصه على حفظ كتاب الله تعالى والتزامه وتفوّقه، نسأل الله أن يبارك فيه وينفع به.'
}

export function fmtArabicDate(d: string) {
  const s = String(d || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return ''
  const months = [
    'يناير',
    'فبراير',
    'مارس',
    'أبريل',
    'مايو',
    'يونيو',
    'يوليو',
    'أغسطس',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
  ]
  const [y, m, day] = s.split('-').map(Number)
  return `${day} ${months[m - 1]} ${y}`
}

export function fmtShortDate(d: string) {
  const s = String(d || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return ''
  const [y, m, day] = s.split('-')
  return `${day}/${m}/${y}`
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
    `بارك الله فيه${o.gender === 'female' ? 'ا' : ''} ${pron} 🤲`.replace('فيهه', 'فيه'),
  ].join('\n')
}
