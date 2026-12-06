'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/courses'
import { serviceClient } from '@/lib/supabase/service'

export async function updateExpense(input: {
  id: string
  amount: number
  category: string
  description: string
  month: string
}) {
  const auth = await requireAdmin()
  if (!auth.ok) return { error: auth.error || 'للإدارة فقط' }
  if (!input.id) return { error: 'معرّف المصروف ناقص' }
  const amt = Number(input.amount)
  if (!amt || amt <= 0) return { error: 'أدخل مبلغاً صحيحاً' }
  if (!/^\d{4}-\d{2}$/.test(input.month || '')) return { error: 'شهر غير صحيح' }

  const sb = serviceClient()
  const { data: row, error: fetchErr } = await sb
    .from('activity_log')
    .select('id, action, details')
    .eq('id', input.id)
    .maybeSingle()
  if (fetchErr) return { error: fetchErr.message }
  if (!row || row.action !== 'finance_expense') return { error: 'المصروف غير موجود' }

  const prev = (row.details || {}) as Record<string, unknown>
  const { error } = await sb
    .from('activity_log')
    .update({
      details: {
        ...prev,
        amount: amt,
        category: (input.category || 'أخرى').trim(),
        description: (input.description || '').trim(),
        entry_type: 'مصروف',
        month: input.month,
      },
    })
    .eq('id', input.id)
  if (error) return { error: error.message }

  revalidatePath('/admin/cashbox')
  return { success: true }
}

export async function deleteExpense(id: string) {
  const auth = await requireAdmin()
  if (!auth.ok) return { error: auth.error || 'للإدارة فقط' }
  if (!id) return { error: 'معرّف المصروف ناقص' }

  const sb = serviceClient()
  const { data: row, error: fetchErr } = await sb
    .from('activity_log')
    .select('id, action')
    .eq('id', id)
    .maybeSingle()
  if (fetchErr) return { error: fetchErr.message }
  if (!row || row.action !== 'finance_expense') return { error: 'المصروف غير موجود' }

  const { error } = await sb.from('activity_log').delete().eq('id', id)
  if (error) return { error: error.message }

  revalidatePath('/admin/cashbox')
  return { success: true }
}
