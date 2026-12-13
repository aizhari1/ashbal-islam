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

export type CumulativeConfig = {
  weights: CumulativeWeights
  /** أقل عدد تقييمات قبل ما المعلم يدخل الترتيب. 0 = مفيش حد أدنى */
  minEvaluations: number
}

export const DEFAULT_CUMULATIVE_CONFIG: CumulativeConfig = {
  weights: { parent: 0.35, sup: 0.3, admin: 0.25, stability: 0.1 },
  minEvaluations: 0,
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
  // لو كل الأوزان صفر يبقى الإعداد غلط — نرجع للافتراضي
  if (weights.parent + weights.sup + weights.admin + weights.stability <= 0) {
    return { weights: { ...d.weights }, minEvaluations: d.minEvaluations }
  }
  return { weights, minEvaluations: Math.max(0, Math.floor(num(j.minEvaluations, d.minEvaluations))) }
}

/** بيقرأ الإعداد من settings، وأي فشل = الافتراضي (الصفحة متقفش) */
export async function loadCumulativeConfig(sb: SupabaseClient): Promise<CumulativeConfig> {
  try {
    const { data } = await sb
      .from('settings')
      .select('value')
      .eq('key', CUMULATIVE_CONFIG_KEY)
      .maybeSingle()
    if (!data?.value) return { ...DEFAULT_CUMULATIVE_CONFIG, weights: { ...DEFAULT_CUMULATIVE_CONFIG.weights } }
    return normalizeCumulativeConfig(JSON.parse(String(data.value)))
  } catch {
    return { ...DEFAULT_CUMULATIVE_CONFIG, weights: { ...DEFAULT_CUMULATIVE_CONFIG.weights } }
  }
}
