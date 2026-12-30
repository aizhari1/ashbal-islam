'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireStaff } from '@/lib/auth-guards'

export async function markReminded(formData: FormData) {
  const auth = await requireStaff()
  if (!auth.ok) return { error: auth.error || 'للإدارة والإشراف فقط' }

  const studentId = String(formData.get('student_id') || '')
  const studentName = String(formData.get('student_name') || '')
  const code = String(formData.get('code') || '')
  if (!studentId) return { error: 'معرّف ناقص' }

  const supabase = await createClient()
  const user = { id: auth.userId! }
  await supabase.from('activity_log').insert({
    actor_id: user?.id,
    action: 'payment_reminder',
    entity_type: 'student',
    entity_id: studentId,
    details: {
      code,
      student_name: studentName,
      status: 'تم التذكير',
      at: new Date().toISOString(),
    },
  })
  revalidatePath('/admin/finance')
  return { success: true }
}

/**
 * شيل صف واحد من قائمة «محتاجين تذكير» — الصف المختار بس.
 * بنسجّل تاريخ الاستحقاق اللي اتشال عليه، فلو الطالب دفع تاني وبقى له استحقاق
 * جديد بتاريخ مختلف بيرجع يظهر لوحده.
 */
export async function clearReminder(formData: FormData) {
  const auth = await requireStaff()
  if (!auth.ok) return { error: auth.error || 'للإدارة والإشراف فقط' }

  const studentId = String(formData.get('student_id') || '')
  const dueDate = String(formData.get('due_date') || '')
  const studentName = String(formData.get('student_name') || '')
  const code = String(formData.get('code') || '')
  if (!studentId) return { error: 'معرّف ناقص' }

  const supabase = await createClient()
  await supabase.from('activity_log').insert({
    actor_id: auth.userId,
    action: 'reminder_cleared',
    entity_type: 'student',
    entity_id: studentId,
    details: { due_date: dueDate, student_name: studentName, code, at: new Date().toISOString() },
  })
  revalidatePath('/admin/finance')
  return { success: true }
}

/** رجّع الصف للقائمة (يمسح علامة الشيل بس، مش بيمسح أي تذكير أو دفعة) */
export async function restoreReminder(formData: FormData) {
  const auth = await requireStaff()
  if (!auth.ok) return { error: auth.error || 'للإدارة والإشراف فقط' }

  const studentId = String(formData.get('student_id') || '')
  if (!studentId) return { error: 'معرّف ناقص' }

  const { serviceClient } = await import('@/lib/supabase/service')
  const { error } = await serviceClient()
    .from('activity_log')
    .delete()
    .eq('action', 'reminder_cleared')
    .eq('entity_id', studentId)
  if (error) return { error: error.message }

  revalidatePath('/admin/finance')
  return { success: true }
}
