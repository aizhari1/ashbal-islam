import { serviceClient } from '@/lib/supabase/service'
import { createClient } from '@/lib/supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { monthBounds } from '@/lib/dues'
import { CAMERA_STATES, cameraScore, emptyCameraCounts } from '@/lib/camera'
import { loadCumulativeConfig } from '@/lib/cumulative-config'
import { fmtDate } from '@/lib/format'

const r1 = (n: number) => Math.round(n * 10) / 10

async function fetchAll<T>(fn: (from: number, to: number) => PromiseLike<{ data: T[] | null }>) {
  const out: T[] = []
  let from = 0
  while (true) {
    const { data } = await fn(from, from + 999)
    if (!data?.length) break
    out.push(...data)
    if (data.length < 1000) break
    from += 1000
  }
  return out
}

/** يحوّل إجابات ولي الأمر لدرجة تقريبية 1–5 */
function scoreParentAnswers(answers: Record<string, string> | null | undefined): number | null {
  if (!answers || typeof answers !== 'object') return null
  const vals = Object.values(answers).map(String)
  if (!vals.length) return null
  let sum = 0
  let n = 0
  for (const v of vals) {
    const s = v.trim()
    if (!s) continue
    // أوضح الإيجابيات أولاً
    if (/تام|كبير|جداً|ممتاز|ملتزم تماماً|رضا تام|مناسب جداً/.test(s)) {
      sum += 5
      n++
    } else if (/مقبول|غالباً|بطيء|طويل|قصير/.test(s)) {
      sum += 3
      n++
    } else if (/ضعيف|عدم|لم يتقدم|غير ملتزم/.test(s)) {
      sum += 1
      n++
    } else if (/جيد/.test(s)) {
      sum += 4
      n++
    } else {
      sum += 3
      n++
    }
  }
  return n ? r1(sum / n) : null
}

export type CumRow = {
  id: string
  name: string
  parent: number | null
  parentN: number
  sup: number | null
  supN: number
  admin: number | null
  adminN: number
  crit: { speed: number | null; commitment: number | null; attendance: number | null }
  sessionCrit: { performance: number | null; quality: number | null; interaction: number | null }
  /** تفصيل درجة الإشراف: كل معيار بقيمته ووزنه */
  supBreakdown: { label: string; value: number; weight: number }[]
  interaction: number | null
  cameraOpen: number
  cameraTotal: number
  cameraRate: number | null
  /** عدد كل حالة كاميرا على حدة — عشان تبان التفاصيل مش رقم مخلوط */
  cameraCounts: Record<string, number>
  sessions: number
  students: number
  withdrawn: number
  paused: number
  lossRate: number
  composite: number | null
  /** المعايير اللي دخلت في الدرجة فعلاً (لو مفيش ولا تقييم يبقى فاضي) */
  usedCriteria: string[]
  /** عدد التقييمات الحقيقية (أولياء + إشراف + إدارة) */
  evaluationCount: number
  /** ليه المعلم مش في الترتيب (لو مش فيه) */
  rankBlocked: 'no_data' | 'below_min' | null
  /** الحد الأدنى المطلوب للتقييمات وقت الحساب */
  minEvaluations: number
  rank: number | null
  notes: string[]
  recentSessionNotes: string[]
}

/** تقرير تراكمي بمعايير متعددة (ولي أمر · إشراف · إدارة · انسحاب/إيقاف · كاميرا) */
export async function computeCumulative(month: string): Promise<CumRow[]> {
  const { start, end } = monthBounds(month)
  const from = `${start}T00:00:00+02:00`
  const to = `${end}T23:59:59+02:00`
  // في الإنتاج بنقرأ بمفتاح السيرفس. لو مش مضبوط (تشغيل محلي) بنستخدم جلسة الأدمن نفسها.
  let sb: SupabaseClient
  try {
    sb = serviceClient()
  } catch {
    sb = await createClient()
  }
  const config = await loadCumulativeConfig(sb)
  const [{ data: teachers }, students, logs, sessions] = await Promise.all([
    sb.from('teachers').select('id, name').eq('is_active', true),
    fetchAll<any>((f, t) => sb.from('students').select('id, teacher_id, status').order('id').range(f, t)),
    fetchAll<any>((f, t) =>
      sb
        .from('activity_log')
        .select('id, action, entity_id, details, created_at')
        .in('action', ['parent_evaluation', 'supervisor_eval', 'session_teacher_eval', 'admin_teacher_eval'])
        .gte('created_at', from)
        .lte('created_at', to)
        .order('id')
        .range(f, t)
    ),
    fetchAll<any>((f, t) =>
      sb
        .from('attendance')
        .select('id, teacher_id')
        .in('status', ['حاضر', 'متأخر'])
        .gte('session_date', start)
        .lte('session_date', end)
        .order('id')
        .range(f, t)
    ),
  ])

  const teacherOfStudent = new Map(students.map((s: any) => [s.id, s.teacher_id]))
  const T = new Map<string, any>(
    (teachers || []).map((t: any) => [
      t.id,
      {
        id: t.id,
        name: t.name,
        pSum: 0,
        pN: 0,
        sPts: 0,
        sN: 0,
        eSum: 0,
        eN: 0,
        aSum: 0,
        aN: 0,
        cs: { speed: [0, 0], commitment: [0, 0], attendance: [0, 0] },
        perf: [0, 0],
        qual: [0, 0],
        inter: [0, 0],
        camOpen: 0,
        camTotal: 0,
        camScore: 0,
        camScored: 0,
        camCounts: emptyCameraCounts(),
        sessions: 0,
        students: 0,
        withdrawn: 0,
        paused: 0,
        notes: [] as string[],
        sessionNotes: [] as string[],
      },
    ])
  )

  for (const a of sessions) if (a.teacher_id && T.has(a.teacher_id)) T.get(a.teacher_id).sessions++
  for (const s of students) {
    const t = s.teacher_id && T.get(s.teacher_id)
    if (!t) continue
    t.students++
    if (s.status === 'منسحب') t.withdrawn++
    else if (s.status === 'موقوف') t.paused++
  }

  for (const l of logs) {
    const d = (l.details || {}) as any
    if (l.action === 'parent_evaluation') {
      const tid = teacherOfStudent.get(l.entity_id) || d.teacher_id
      const t = tid && T.get(tid)
      if (!t) continue
      const scored =
        Number(d.score) > 0 ? Number(d.score) : scoreParentAnswers(d.answers)
      if (scored != null) {
        t.pSum += scored
        t.pN++
      }
    } else if (l.action === 'supervisor_eval') {
      const t = T.get(l.entity_id)
      if (t) {
        t.sPts += Number(d.points || d.score || 0)
        t.sN++
      }
    } else if (l.action === 'session_teacher_eval') {
      const tid = l.entity_id || d.teacher_id
      const t = tid && T.get(tid)
      if (!t) continue
      if (Number(d.score)) {
        t.eSum += Number(d.score)
        t.eN++
      }
      if (Number(d.performance)) {
        t.perf[0] += Number(d.performance)
        t.perf[1]++
      }
      if (Number(d.quality)) {
        t.qual[0] += Number(d.quality)
        t.qual[1]++
      }
      // التفاعل بيتسجل كرقم 1–5 في التقييم. التقييمات القديمة اللي مفيهاش الرقم بتفضل «—».
      if (Number(d.interaction)) {
        t.inter[0] += Number(d.interaction)
        t.inter[1]++
      }
      if (d.camera) {
        t.camTotal++
        if (d.camera === 'مفتوحة') t.camOpen++
        if (t.camCounts[d.camera] == null) t.camCounts[d.camera] = 0
        t.camCounts[d.camera]++
        const sc = cameraScore(d.camera)
        if (sc != null) {
          t.camScore += sc
          t.camScored++
        }
      }
      if (d.notes)
        t.sessionNotes.push(
          `${d.session_date ? 'حصة ' + fmtDate(d.session_date, { day: 'numeric', month: 'long', year: 'numeric' }) + ' — ' : ''}` +
            String(d.notes).replace(/ · /g, '، ').replace(/: /g, ' ')
        )
    } else if (l.action === 'admin_teacher_eval') {
      const t = T.get(l.entity_id)
      if (t && Number(d.score)) {
        t.aSum += Number(d.score)
        t.aN++
        for (const k of ['speed', 'commitment', 'attendance'] as const) {
          const v = Number(d.criteria?.[k])
          if (v) {
            t.cs[k][0] += v
            t.cs[k][1]++
          }
        }
        if (d.notes) t.notes.push(String(d.notes))
      }
    }
  }

  const avg = (p: number[]) => (p[1] ? r1(p[0] / p[1]) : null)

  const rows = [...T.values()]
    .map((t) => {
      const parent = t.pN ? r1(t.pSum / t.pN) : null
      const supN = t.sN + t.eN
      /**
       * درجة الإشراف مش رقم واحد مخلوط: بتتحسب من أربع معايير بأوزانها من الإعداد،
       * وأي معيار مالوش بيانات بيتشال من الحساب (الأوزان بتتعاد على الموجود بس)،
       * عشان المعلم ما ياخدش درجة من حاجة ما اتقيمتش فيها.
       */
      const perf = avg(t.perf)
      const qual = avg(t.qual)
      const inter = avg(t.inter)
      const camAvg = t.camScored ? t.camScore / t.camScored : null // 0–100
      const camOutOf5 = camAvg != null ? r1(camAvg / 20) : null
      const SW = config.supWeights
      const supParts: { label: string; value: number; weight: number }[] = []
      if (perf != null) supParts.push({ label: 'أداء الحصة', value: perf, weight: SW.performance })
      if (qual != null) supParts.push({ label: 'جودة الصوت/الاتصال', value: qual, weight: SW.quality })
      if (inter != null) supParts.push({ label: 'التفاعل مع الطالب', value: inter, weight: SW.interaction })
      if (camOutOf5 != null) supParts.push({ label: 'فتح الكاميرا', value: camOutOf5, weight: SW.camera })
      let supAcc = 0
      let supWsum = 0
      for (const p of supParts) {
        if (p.weight > 0) {
          supAcc += p.value * p.weight
          supWsum += p.weight
        }
      }
      let supNorm: number | null = supWsum > 0 ? r1(supAcc / supWsum) : null
      // نقاط الإشراف القديمة (رقم واحد) بتتحسب بس لو مفيش أي معيار من الأربعة
      if (supNorm == null && t.sN) supNorm = r1(t.sPts / t.sN)
      if (supNorm != null) supNorm = Math.min(5, Math.max(0, supNorm))

      const admin = t.aN ? r1(t.aSum / t.aN) : null
      const lossRate = t.students ? Math.round(((t.withdrawn + t.paused) / t.students) * 100) : 0
      // درجة الكاميرا = متوسط أوزان الحالات (مفتوحة 100 · فتحت متأخر 75 · جزئي 50 · مغلقة 0)
      const cameraRate = t.camScored ? Math.round(t.camScore / t.camScored) : null
      const cameraCounts: Record<string, number> = CAMERA_STATES.reduce(
        (m, k) => ((m[k] = Number(t.camCounts[k] || 0)), m),
        {} as Record<string, number>
      )

      /**
       * درجة مركبة: أولياء 35% · إشراف 30% · إدارة 25% · استقرار (عكس الانسحاب) 10%
       *
       * قاعدة مهمة: لو مفيش ولا تقييم حقيقي (أولياء/إشراف/إدارة) تبقى الدرجة «—».
       * قبل كده الاستقرار لوحده كان بيدي 5/5 لأي معلم من غير تقييمات، وكان يتصدّر الترتيب.
       */
      const stability = r1(5 * (1 - Math.min(100, lossRate) / 100))
      const W = config.weights
      const parts: { key: string; w: number; v: number }[] = []
      if (parent != null) parts.push({ key: 'أولياء الأمور', w: W.parent, v: parent })
      if (supNorm != null) parts.push({ key: 'الإشراف', w: W.sup, v: Math.min(5, supNorm) })
      if (admin != null) parts.push({ key: 'الإدارة', w: W.admin, v: admin })
      const evaluationCount = t.pN + supN + t.aN
      const hasRatings = parts.length > 0
      const belowMin = hasRatings && evaluationCount < config.minEvaluations
      const eligible = hasRatings && !belowMin
      let c = 0
      let w = 0
      for (const p of parts) {
        c += p.v * p.w
        w += p.w
      }
      if (eligible) {
        c += stability * W.stability
        w += W.stability
        parts.push({ key: 'استقرار الطلاب', w: W.stability, v: stability })
      }

      return {
        id: t.id,
        name: t.name,
        parent,
        parentN: t.pN,
        sup: supNorm != null ? Math.min(5, supNorm) : null,
        supN,
        admin,
        adminN: t.aN,
        crit: {
          speed: avg(t.cs.speed),
          commitment: avg(t.cs.commitment),
          attendance: avg(t.cs.attendance),
        },
        sessionCrit: { performance: perf, quality: qual, interaction: inter },
        supBreakdown: supParts,
        interaction: inter,
        cameraOpen: t.camOpen,
        cameraTotal: t.camTotal,
        cameraRate,
        cameraCounts,
        sessions: t.sessions,
        students: t.students,
        withdrawn: t.withdrawn,
        paused: t.paused,
        lossRate,
        composite: eligible && w ? r1(c / w) : null,
        usedCriteria: eligible ? parts.map((p) => p.key) : [],
        evaluationCount,
        rankBlocked: eligible ? null : belowMin ? 'below_min' : 'no_data',
        minEvaluations: config.minEvaluations,
        rank: null,
        notes: t.notes.slice(0, 8),
        recentSessionNotes: t.sessionNotes.slice(-8).reverse(),
      } as CumRow
    })
    .sort((a, b) => {
      // اللي عنده درجة الأول، وبعدين اللي من غير تقييم (من غير ترتيب)
      if (a.composite == null && b.composite == null) return b.sessions - a.sessions
      if (a.composite == null) return 1
      if (b.composite == null) return -1
      return b.composite - a.composite
    })

  // الترتيب بين اللي عندهم تقييم بس — الباقي rank = null ويظهر «—»
  let n = 0
  for (const r of rows) if (r.composite != null) r.rank = ++n
  return rows
}


/**
 * درجات المعلمين لمصدر واحد: أي شاشة تانية عايزة تعرض تقييم معلم بتستدعي دي،
 * فمفيش شاشة بتخترع رقمها. نفس الإعدادات ونفس المعايير بتاعة التقرير التراكمي.
 */
export async function teacherScores(month: string): Promise<Map<string, CumRow>> {
  const rows = await computeCumulative(month)
  return new Map(rows.map((r) => [r.id, r]))
}
