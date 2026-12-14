import { redirect } from 'next/navigation'
import Link from 'next/link'
import { requireAdmin } from '@/lib/courses'
import { createClient } from '@/lib/supabase/server'
import { loadSessionRatings } from '@/lib/teacher-ratings'
import EvalClient from './EvalClient'

export const dynamic = 'force-dynamic'

export default async function AdminEvalPage() {
  const auth = await requireAdmin()
  if (!auth.ok) redirect('/login')
  const sb = await createClient()
  const [{ data: teachers }, { data: sups }, { data: logs }, { data: parentLogs }, sessions] = await Promise.all([
    sb.from('teachers').select('id, name').eq('is_active', true).order('name'),
    sb.from('profiles').select('id, full_name').eq('role', 'supervisor').order('full_name'),
    sb
      .from('activity_log')
      .select('id, action, details, created_at')
      .in('action', ['admin_teacher_eval', 'admin_supervisor_eval'])
      .order('created_at', { ascending: false })
      .limit(40),
    sb
      .from('activity_log')
      .select('id, details, created_at')
      .eq('action', 'parent_evaluation')
      .order('created_at', { ascending: false })
      .limit(50),
    // تقييمات الحصص بتظهر هنا كمان — نفس اللي في شاشة التقييمات ونفس اللي المعلم يشوفه
    loadSessionRatings(sb, { limit: 20 }),
  ])

  const history = (logs || []).map((l: any) => ({
    id: l.id,
    kind: l.action,
    name: l.details?.teacher_name || l.details?.supervisor_name || '—',
    score: Number(l.details?.score || 0),
    notes: l.details?.notes ?? null,
    date: String(l.created_at).slice(0, 10),
    criteria: l.details?.criteria || null,
  }))

  const parentEvals = (parentLogs || []).map((e: any) => {
    const d = e.details || {}
    return {
      id: e.id,
      date: String(e.created_at).slice(0, 10),
      student_name: d.student_name || 'طالب',
      parent_name: d.parent_name || 'ولي أمر',
      teacher_hint: d.teacher_name || '',
      answers: (d.answers || {}) as Record<string, string>,
    }
  })

  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-24" style={{ background: '#eefdf6' }}>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href="/admin" className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined">arrow_forward</span>
        </Link>
        <div>
          <h1 className="text-[16px] font-bold">تقييم المعلمين والإشراف</h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            خانة واحدة · معايير + ملاحظات · تقييمات أولياء الأمور
          </p>
        </div>
      </header>
      <EvalClient
        teachers={(teachers || []).map((t: any) => ({ id: t.id, name: t.name }))}
        supervisors={(sups || []).map((p: any) => ({ id: p.id, name: p.full_name }))}
        history={history}
        parentEvals={parentEvals}
        sessions={sessions}
      />
    </div>
  )
}
