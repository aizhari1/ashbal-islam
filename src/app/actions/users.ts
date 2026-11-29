'use server'

import { currentMonthKey } from '@/lib/dues'
import { requireAdmin } from '@/lib/auth-guards'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

// NOTE: full file will be pushed via second method if truncated
export async function recordTeacherSettlement(formData: FormData) {
  const __auth = await requireAdmin()
  if (!__auth.ok) return { error: __auth.error || 'للإدارة فقط' }
  const teacherName = String(formData.get('teacher_name') || '')
  const teacherId = String(formData.get('teacher_id') || '') || null
  const amount = Number(formData.get('amount') || 0)
  const note = String(formData.get('note') || '')
  const rawMonth = String(formData.get('month') || '')
  const month = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : currentMonthKey()
  if (!teacherName || amount <= 0) return { error: 'بيانات غير صحيحة' }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  await supabase.from('activity_log').insert({
    actor_id: user?.id,
    action: 'teacher_settlement',
    entity_type: 'teacher',
    entity_id: teacherId,
    details: { teacher_id: teacherId, teacher_name: teacherName, amount, note, month },
  })
  await supabase.from('activity_log').insert({
    actor_id: user?.id,
    action: 'finance_expense',
    entity_type: 'finance',
    details: {
      amount,
      category: 'مرتبات',
      description: `تسوية راتب ${teacherName}${note ? ' — ' + note : ''} · شهر ${month}`,
      month,
      teacher_id: teacherId,
      teacher_name: teacherName,
    },
  })
  revalidatePath('/admin/payroll')
  revalidatePath('/admin/cashbox')
  return { success: true }
}
