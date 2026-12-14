/**
 * إعدادات التقرير التراكمي — كلها قيم، مش أرقام مدفونة في الكود.
 *
 * بتتقرأ من جدول settings بمفتاح `cumulative_config` (JSON)، وأي مفتاح مش موجود
 * بيرجع للقيمة الافتراضية. يعني تعديل الأوزان أو الحد الأدنى للتقييمات = تعديل قيمة
 * في الداتا، من غير rebuild ولا deploy.
 *
 * الشكل:
 * {
 *   "weights": { "parent": 0.35, "sup": 0.3, "admin": 0.25, "stability": 0.1 },
 *   "supWeights": { "performance": 0.4, "quality": 0.3, "interaction": 0.2, "camera": 0.1 },
 *   "minEvaluations": 0
 * }
 */
import type { SupabaseClient } from '@supabase/supabase-js'

export type CumulativeWeights = {
  /** تقييم أولياء الأمور */
  parent: number
  /** تقييم الإشراف (تقييم الحصص) */
  sup: number
  /** تقييم الإدارة */
  admin: number
  /** استقرار الطلاب (عكس الانسحاب/الإيقاف) */
  stability: number
}

export type SupervisionWeights = {
  /** أداء الحصة */
  performance: number
  /** جودة الصوت/الاتصال */
  quality: number
  /** التفاعل مع الطالب */
  interaction: number
  /** فتح الكاميرا (مفتوحة 100 · فتحت متأخر 75 · جزئي 50 · مغلقة 0) */
  camera: number
}

export type CumulativeConfig = {
  weights: CumulativeWeights
  /** أوزان درجة الإشراف نفسها — مش رقم واحد مخلوط */
  supWeights: SupervisionWeights
  /** أقل عدد تقييمات قبل ما المعلم يدخل الترتيب. 0 = مفيش حد أدنى */
  minEvaluations: number
}

export const DEFAULT_CUMULATIVE_CONFIG: CumulativeConfig = {
  weights: { parent: 0.35, sup: 0.3, admin: 0.25, stability: 0.1 },
  supWeights: { performance: 0.4, quality: 0.3, interaction: 0.2, camera: 0.1 },
  // تقييم واحد مش كفاية يدخل الترتيب — الحد الأدنى 2 وبيتغير من الإعداد
  minEvaluations: 2,
}

export const CUMULATIVE_CONFIG_KEY = 'cumulative_config'

function num(v: unknown, fallback: number): number {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

/** بيدمج أي شكل جاي من الداتا مع الافتراضي، وبيرفض أي رقم سالب أو مش رقم */
export function normalizeCumulativeConfig(raw: unknown): CumulativeConfig {
  const j = (raw && typeof raw === 'object' ? raw : {}) as any
  const w = (j.weights && typeof j.weights === 'object' ? j.weights : {}) as any
  const d = DEFAULT_CUMULATIVE_CONFIG
  const weights: CumulativeWeights = {
    parent: num(w.parent, d.weights.parent),
    sup: num(w.sup, d.weights.sup),
    admin: num(w.admin, d.weights.admin),
    stability: num(w.stability, d.weights.stability),
  }
  const sw = (j.supWeights && typeof j.supWeights === 'object' ? j.supWeights : {}) as any
  const supWeights: SupervisionWeights = {
    performance: num(sw.performance, d.supWeights.performance),
    quality: num(sw.quality, d.supWeights.quality),
    interaction: num(sw.interaction, d.supWeights.interaction),
    camera: num(sw.camera, d.supWeights.camera),
  }
  // لو كل الأوزان صفر يبقى الإعداد غلط — نرجع للافتراضي
  if (weights.parent + weights.sup + weights.admin + weights.stability <= 0) {
    return { ...d, weights: { ...d.weights }, supWeights: { ...d.supWeights } }
  }
  if (supWeights.performance + supWeights.quality + supWeights.interaction + supWeights.camera <= 0) {
    supWeights.performance = d.supWeights.performance
    supWeights.quality = d.supWeights.quality
    supWeights.interaction = d.supWeights.interaction
    supWeights.camera = d.supWeights.camera
  }
  return {
    weights,
    supWeights,
    minEvaluations: Math.max(0, Math.floor(num(j.minEvaluations, d.minEvaluations))),
  }
}

/** بيقرأ الإعداد من settings، وأي فشل = الافتراضي (الصفحة متقفش) */
export async function loadCumulativeConfig(sb: SupabaseClient): Promise<CumulativeConfig> {
  try {
    const { data } = await sb
      .from('settings')
      .select('value')
      .eq('key', CUMULATIVE_CONFIG_KEY)
      .maybeSingle()
    if (!data?.value) return emptyConfig()
    return normalizeCumulativeConfig(JSON.parse(String(data.value)))
  } catch {
    return emptyConfig()
  }
}

function emptyConfig(): CumulativeConfig {
  return {
    weights: { ...DEFAULT_CUMULATIVE_CONFIG.weights },
    supWeights: { ...DEFAULT_CUMULATIVE_CONFIG.supWeights },
    minEvaluations: DEFAULT_CUMULATIVE_CONFIG.minEvaluations,
  }
}
