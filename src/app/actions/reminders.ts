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

export async function saveContactStatus(formData: FormData) {
  const auth = await requireStaff()
  if (!auth.ok) return { error: auth.error || 'للإدارة والإشراف فقط' }

  const studentId = String(formData.get('student_id') || '')
  const code = String(formData.get('code') || '')
  const studentName = String(formData.get('student_name') || '')
  const status = String(formData.get('status') || '')
  if (!studentId || !status) return { error: 'بيانات ناقصة' }

  const supabase = await createClient()
  const user = { id: auth.userId! }
  const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()

  await supabase.from('activity_log').insert({
    actor_id: user?.id,
    action: 'contact_status',
    entity_type: 'student',
    entity_id: studentId,
    details: {
      code,
      student_name: studentName,
      status,
      actor: profile?.full_name || '',
      at: new Date().toISOString(),
    },
  })
  revalidatePath('/admin/finance')
  return { success: true }
}

/** تصفير قائمة «محتاجين تذكير بالدفع»: يخفي اللي استحقاقهم قبل اليوم، ويظهر فقط اللي يكمّل باقته بعد كده */
export async function resetDueList() {
  const auth = await requireStaff()
  if (!auth.ok) return { error: auth.error || 'للإدارة والإشراف فقط' }
  const { serviceClient } = await import('@/lib/supabase/service')
  const { cairoToday } = await import('@/lib/student-tenure')
  const today = cairoToday()
  const { error } = await serviceClient()
    .from('settings')
    .upsert({ key: 'due_list_reset_at', value: today, updated_at: new Date().toISOString() }, { onConflict: 'key' })
  if (error) return { error: error.message }
  revalidatePath('/admin/finance')
  return { success: true }
}
