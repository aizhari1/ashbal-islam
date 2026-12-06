'use server'

import { requireAdmin } from '@/lib/courses'
import { serviceClient } from '@/lib/supabase/service'
import { revalidatePath } from 'next/cache'
import { currentMonthKey } from '@/lib/dues'

/** تقييم الإدارة لمعلم أو مشرف — معايير: السرعة · الالتزام · عدم الغياب + ملاحظات */
export async function saveAdminEval(input: {
  kind: 'teacher' | 'supervisor'
  targetId: string
  speed: number
  commitment: number
  attendance: number
  notes: string
}) {
  const auth = await requireAdmin()
  if (!auth.ok) return { error: auth.error || 'للإدارة فقط' }
  if (!input.targetId) return { error: 'اختر الشخص' }
  const clamp = (n: number) => Math.min(5, Math.max(1, Number(n) || 0))
  const criteria = { speed: clamp(input.speed), commitment: clamp(input.commitment), attendance: clamp(input.attendance) }
  const score = Math.round(((criteria.speed + criteria.commitment + criteria.attendance) / 3) * 10) / 10
  const sb = serviceClient()
  let name = ''
  if (input.kind === 'teacher') {
    const { data } = await sb.from('teachers').select('name').eq('id', input.targetId).maybeSingle()
    name = data?.name || ''
  } else {
    const { data } = await sb.from('profiles').select('full_name').eq('id', input.targetId).maybeSingle()
    name = data?.full_name || ''
  }
  const { error } = await sb.from('activity_log').insert({
    actor_id: auth.userId,
    action: input.kind === 'teacher' ? 'admin_teacher_eval' : 'admin_supervisor_eval',
    entity_type: input.kind,
    entity_id: input.targetId,
    details: {
      [input.kind === 'teacher' ? 'teacher_name' : 'supervisor_name']: name,
      score,
      points: score,
      criteria,
      notes: input.notes?.trim() || null,
      month: currentMonthKey(),
    },
  })
  if (error) return { error: error.message }
  revalidatePath('/admin/teacher-eval')
  revalidatePath('/admin/cumulative')
  return { success: true }
}
