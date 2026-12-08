import { createClient } from '@/lib/supabase/server'
import { serviceClient } from '@/lib/supabase/service'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ChatBox } from '@/app/(dashboard)/admin/chat/ChatBox'

export const dynamic = 'force-dynamic'

export default async function SupervisorChatPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role, full_name').eq('id', user.id).single()
  if (profile && profile.role !== 'supervisor' && profile.role !== 'admin') redirect('/login')

  let sb: any
  try {
    sb = serviceClient()
  } catch {
    sb = supabase
  }

  const { data: admins } = await sb
    .from('profiles')
    .select('id, full_name, code, role')
    .eq('role', 'admin')
    .order('full_name')
    .limit(10)

  const peerId = admins?.[0]?.id || ''

  let messages: any[] = []
  if (peerId) {
    const thread = [user.id, peerId].sort().join(':')
    const { data } = await sb
      .from('activity_log')
      .select('id, actor_id, details, created_at')
      .eq('action', 'chat_message')
      .eq('entity_id', thread)
      .order('created_at', { ascending: true })
      .limit(300)
    messages = data || []
  }

  return (
    <div className="min-h-dvh max-w-lg mx-auto flex flex-col" style={{ background: '#eefdf6', height: '100dvh' }}>
      <header className="px-4 py-3 flex items-center gap-3 shrink-0">
        <Link href="/supervisor" className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
        </Link>
        <div className="flex-1">
          <h1 className="text-[16px] font-bold" style={{ color: '#00513c' }}>
            التواصل
          </h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            إرسال واستقبال مع {admins?.[0]?.full_name || 'الإدارة'}
          </p>
        </div>
      </header>

      {!peerId && (
        <p className="text-center text-[13px] py-10 px-4" style={{ color: '#ba1a1a' }}>
          مفيش حساب إدارة مربوط — تأكد إن في بروفايل role = admin
        </p>
      )}

      <div className="flex-1 overflow-y-auto px-3 space-y-2 pb-2">
        {peerId && messages.length === 0 && (
          <p className="text-center text-[12px] py-8" style={{ color: '#6f7974' }}>
            لا رسائل بعد — اكتب رسالة للإدارة
          </p>
        )}
        {messages.map((m) => {
          const d = (m.details || {}) as any
          const mine = d.from_id === user.id
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
              <div
                className="max-w-[80%] rounded-2xl px-3.5 py-2.5"
                style={{
                  background: mine ? '#176b52' : '#fff',
                  color: mine ? '#fff' : '#111e1a',
                  border: mine ? 'none' : '1px solid rgba(18,61,50,0.08)',
                }}
              >
                <p className="text-[13px] whitespace-pre-wrap leading-relaxed">{d.body}</p>
                <p className="text-[9px] mt-1 opacity-70">{m.created_at?.slice(11, 16)}</p>
              </div>
            </div>
          )
        })}
      </div>

      {peerId && (
        <div className="px-3 py-3 shrink-0 border-t" style={{ borderColor: '#e5efe8', background: '#fff' }}>
          <ChatBox peerId={peerId} />
        </div>
      )}
    </div>
  )
}
