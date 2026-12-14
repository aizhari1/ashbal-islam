'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { serviceClient } from '@/lib/supabase/service'
import { currentMonthKey } from '@/lib/dues'
import { CAMERA_STATES } from '@/lib/camera'

async function actor() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { data: p } = await supabase.from('profiles').select('role, full_name').eq('id', user.id).maybeSingle()
  const role = String(p?.role || '')
  if (!['admin', 'supervisor'].includes(role)) return null
  return { user, role, name: p?.full_name || role }
}

export async function saveSessionTeacherEval(formData: FormData) {
  try {
    const a = await actor()
    if (!a) return { error: 'للإدارة والإشراف فقط' }

    const teacherId = String(formData.get('teacher_id') || '').trim()
    const studentId = String(formData.get('student_id') || '').trim() || null
    const sessionDate = String(formData.get('session_date') || '').trim()
    const attendanceId = String(formData.get('attendance_id') || '').trim() || null
    const camera = String(formData.get('camera') || '').trim()
    const performance = Math.min(5, Math.max(1, Math.round(Number(formData.get('performance') || 3))))
    const quality = Math.min(5, Math.max(1, Math.round(Number(formData.get('quality') || 3))))
    const interactionRaw = String(formData.get('interaction') || '').trim()
    const interaction = interactionRaw ? Math.min(5, Math.max(1, Math.round(Number(interactionRaw)))) : null
    // عمل الطالب: أربع خانات اختيارية 1–5
    const workScore = (key: string) => {
      const raw = String(formData.get(key) || '').trim()
      if (!raw) return null
      const n = Math.round(Number(raw))
      return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : null
    }
    const memorization = workScore('memorization')
    const tajweed = workScore('tajweed')
    const revision = workScore('revision')
    const homework = workScore('homework')
    const notes = String(formData.get('notes') || '').trim() || null

    if (!teacherId) return { error: 'اختَر المعلم' }
    if (!sessionDate) return { error: 'اختَر تاريخ الحصة' }
    if (!(CAMERA_STATES as readonly string[]).includes(camera)) {
      return { error: `حدّد حالة الكاميرا (${CAMERA_STATES.join(' / ')})` }
    }

    let sb: any
    try {
      sb = serviceClient()
    } catch {
      sb = await createClient()
    }

    const { data: teacher } = await sb.from('teachers').select('id, name').eq('id', teacherId).maybeSingle()
    if (!teacher) return { error: 'المعلم غير موجود' }

    let studentName: string | null = null
    if (studentId) {
      const { data: st } = await sb.from('students').select('name').eq('id', studentId).maybeSingle()
      studentName = st?.name || null
    }

    /**
     * الدرجة: الحصة = متوسط الأداء والجودة.
     * عمل الطالب (لو اتسجل) = متوسط الأربعة، والدرجة تبقى نصف حصة ونصف عمل — بنفس شكل
     * النسخة اللي الموقع شغال بيها (score_version 2 و score_parts).
     * من غير عمل طالب: الدرجة = الحصة زي الأول، و score_version 1.
     */
    const sessionPart = Math.round(((performance + quality) / 2) * 10) / 10
    const workParts = [memorization, tajweed, revision, homework].filter((n): n is number => n != null)
    const workPart = workParts.length
      ? Math.round((workParts.reduce((a, b) => a + b, 0) / workParts.length) * 10) / 10
      : null
    const avg = workPart == null ? sessionPart : Math.round(((sessionPart + workPart) / 2) * 10) / 10
    const scoreVersion = workPart == null ? 1 : 2
    const scoreParts = workPart == null ? null : { session: sessionPart, work: workPart }

    const { error } = await sb.from('activity_log').insert({
      actor_id: a.user.id,
      action: 'session_teacher_eval',
      entity_type: 'teacher',
      entity_id: teacherId,
      details: {
        teacher_name: teacher.name,
        teacher_id: teacherId,
        student_id: studentId,
        student_name: studentName,
        session_date: sessionDate,
        attendance_id: attendanceId,
        camera,
        performance,
        quality,
        // التفاعل بيتخزن رقم عشان يدخل في درجة الإشراف، مش نص في الملاحظات
        interaction,
        // الخانات الأربعة بتتخزن بس لو اتسجلت، عشان الصفوف القديمة تفضل زي ما هي
        ...(memorization == null ? {} : { memorization }),
        ...(tajweed == null ? {} : { tajweed }),
        ...(revision == null ? {} : { revision }),
        ...(homework == null ? {} : { homework }),
        score: avg,
        score_version: scoreVersion,
        ...(scoreParts ? { score_parts: scoreParts } : {}),
        notes,
        evaluator_role: a.role,
        evaluator_name: a.name,
        month: currentMonthKey(),
      },
    })
    if (error) return { error: error.message }

    revalidatePath('/admin/session-eval')
    revalidatePath('/admin/teacher-eval')
    revalidatePath('/admin/evaluations')
    revalidatePath('/supervisor')
    return {
      success: true,
      message: `تم تقييم حصة ${teacher.name} · كاميرا ${camera} · أداء ${performance} · جودة ${quality}${
        interaction ? ` · تفاعل ${interaction}` : ''
      }${workPart == null ? '' : ` · عمل الطالب ${workPart}`} · الدرجة ${avg}`,
    }
  } catch (e: any) {
    return { error: e?.message || 'خطأ غير متوقع' }
  }
}
