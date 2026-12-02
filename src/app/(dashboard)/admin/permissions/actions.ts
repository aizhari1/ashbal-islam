'use server'

import { revalidatePath } from 'next/cache'
import { requireStaff } from '@/lib/auth-guards'
import { serviceClient } from '@/lib/supabase/service'
import { ROLE_CATALOG, getAllHidden, type CardRole } from '@/lib/role-cards'

export async function saveRoleCards(role: CardRole, hidden: string[]) {
  const staff = await requireStaff()
  if (!staff.ok) return { error: staff.error || 'غير مصرح' }
  if (staff.role !== 'admin') return { error: 'للإدارة فقط' }
  if (!['admin', 'supervisor', 'teacher'].includes(role)) return { error: 'دور غير صالح' }
  const valid = new Set(ROLE_CATALOG[role].map((c) => c.href))
  const clean = Array.from(new Set(hidden.filter((h) => valid.has(h))))
  const all = await getAllHidden()
  all[role] = clean
  const { error } = await serviceClient()
    .from('settings')
    .upsert({ key: 'role_hidden_cards', value: JSON.stringify(all), updated_at: new Date().toISOString() })
  if (error) return { error: error.message }
  for (const p of ['/admin', '/supervisor', '/teacher', '/admin/permissions']) revalidatePath(p)
  return { ok: true as const }
}
