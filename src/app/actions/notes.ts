'use server'

import { createClient } from '@/lib/supabase/server'
import { serviceClient } from '@/lib/supabase/service'
import { revalidatePath } from 'next/cache'
import { createNotification } from '@/lib/notifications'

export async function addNote(formData: FormData) {
  const body = String(formData.get('body') || '').trim()
  if (!body) return { error: 'اكتب الملاحظة' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'غير مصرح' }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role, code')
    .eq('id', user.id)
    .single()

  const target = String(formData.get('target') || 'admin')
  const teacherId = String(formData.get('teacher_id') || '') || null

  const sb = serviceClient()
  await sb.from('activity_log').insert({
    actor_id: user.id,
    action: 'note',
    entity_type: teacherId ? 'teacher' : 'admin',
    entity_id: teacherId || user.id,
    details: {
      body,
      target,
      from_name: profile?.full_name || '',
      from_role: profile?.role || '',
      from_code: profile?.code || '',
      at: new Date().toISOString(),
    },
  })

  revalidatePath('/admin/notes')
  revalidatePath('/admin/chat')
  revalidatePath('/teacher')
  revalidatePath('/supervisor')
  return { success: true }
}

export async function sendChatMessage(formData: FormData) {
  try {
    const body = String(formData.get('body') || '').trim()
    const peerId = String(formData.get('peer_id') || '').trim()
    if (!body) return { error: 'اكتب رسالة' }
    if (!peerId) return { error: 'اختر الطرف' }

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { error: 'غير مصرح' }

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, role, code')
      .eq('id', user.id)
      .single()

    const role = String(profile?.role || '')
    if (!['admin', 'supervisor', 'teacher'].includes(role)) {
      return { error: 'غير مصرح بإرسال رسائل' }
    }

    const thread = [user.id, peerId].sort().join(':')
    const sb = serviceClient()

    const { error } = await sb.from('activity_log').insert({
      actor_id: user.id,
      action: 'chat_message',
      entity_type: 'chat',
      entity_id: thread,
      details: {
        body,
        from_id: user.id,
        to_id: peerId,
        from_name: profile?.full_name || '',
        from_role: role,
        from_code: profile?.code || '',
        thread,
        at: new Date().toISOString(),
      },
    })
    if (error) return { error: `فشل الإرسال: ${error.message}` }

    // إشعار داخلي + Push للمستلم
    const fromLabel =
      role === 'admin' ? 'الإدارة' : role === 'supervisor' ? 'الإشراف' : 'المعلم'
    const name = profile?.full_name || fromLabel
    const chatUrl =
      role === 'admin'
        ? `/admin/chat?with=${user.id}`
        : role === 'supervisor'
          ? '/supervisor/chat'
          : '/teacher/chat'
    // المستلم يفتح محادثته مع المرسل
    const { data: peer } = await sb.from('profiles').select('role').eq('id', peerId).maybeSingle()
    const peerRole = String(peer?.role || '')
    const urlForPeer =
      peerRole === 'admin'
        ? `/admin/chat?with=${user.id}`
        : peerRole === 'supervisor'
          ? '/supervisor/chat'
          : '/teacher/chat'

    try {
      await createNotification({
        userId: peerId,
        kind: 'chat',
        title: `رسالة من ${name}`,
        body: body.slice(0, 120),
        url: urlForPeer,
        dedupeKey: `chat:${thread}:${Date.now()}`,
      })
    } catch {
      /* لا نكسر الإرسال لو الإشعار فشل */
    }

    revalidatePath('/admin/chat')
    revalidatePath('/teacher/chat')
    revalidatePath('/supervisor/chat')
    revalidatePath('/admin')
    revalidatePath('/supervisor')
    revalidatePath('/teacher')
    return { success: true }
  } catch (e: any) {
    return { error: e?.message || 'خطأ غير متوقع' }
  }
}
