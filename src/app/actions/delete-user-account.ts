'use server'

import { requireAdmin } from '@/lib/courses'
import { revalidatePath } from 'next/cache'
import { createClient as createServiceClient } from '@supabase/supabase-js'

function service() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY غير مضبوط')
  return createServiceClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
}

/** حذف حساب (مشرف/غيره) نهائيًا — لا يحذف المعلمين (لهم deleteTeacher) ولا حسابك */
export async function deleteUserAccount(formData: FormData) {
  const auth = await requireAdmin()
  if (!auth.ok) return { error: auth.error || 'للإدارة فقط' }
  const id = String(formData.get('id') || '')
  if (!id) return { error: 'معرّف ناقص' }
  if (id === (auth as any).userId) return { error: 'مينفعش تحذف حسابك أنت' }
  const admin = service()
  const { data: prof } = await admin.from('profiles').select('id, role').eq('id', id).maybeSingle()
  if (!prof) return { error: 'الحساب غير موجود' }
  if (prof.role === 'teacher') return { error: 'المعلم يتحذف من كارت المعلم (حذف نهائي) عشان الطلاب' }
  await admin.from('teachers').update({ profile_id: null }).eq('profile_id', id)
  await admin.from('profiles').delete().eq('id', id)
  const { error } = await admin.auth.admin.deleteUser(id)
  if (error && !/not found/i.test(error.message)) return { error: error.message }
  revalidatePath('/admin/users')
  return { success: true }
}
