import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import MeetingFrame from './MeetingFrame'

export const dynamic = 'force-dynamic'

export default async function MeetingPage({ params }: { params: Promise<{ room: string }> }) {
  const { room } = await params
  const safe = room.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 60)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await supabase.from('profiles').select('full_name, role').eq('id', user.id).maybeSingle()
  const back = profile?.role === 'teacher' ? '/teacher' : profile?.role === 'supervisor' ? '/supervisor' : '/admin'
  return <MeetingFrame room={safe} name={profile?.full_name || 'مشترك'} backHref={back} />
}
