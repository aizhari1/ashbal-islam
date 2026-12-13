import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { UsersClient } from './UsersClient'
import { teacherScores } from '@/lib/cumulative'
import { currentMonthKey } from '@/lib/dues'

export const dynamic = 'force-dynamic'

export default async function UsersPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profile?.role !== 'admin') redirect('/login')

  const [{ data: profiles }, { data: teachers }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, code, full_name, role, email, is_active')
      .order('full_name'),
    supabase.from('teachers').select('id, code, name, profile_id, is_active').order('name'),
  ])

  // تقييم كل معلم من نفس مصدر التقرير التراكمي (مفيش رقم بيتحسب هنا)
  let scores = new Map<string, { composite: number | null; evaluationCount: number }>()
  try {
    scores = await teacherScores(currentMonthKey())
  } catch {
    /* التقييم مش حرج للصفحة */
  }

  // عدد الطلاب لكل معلم
  const teacherIds = (teachers || []).map((t) => t.id)
  let counts: Record<string, number> = {}
  if (teacherIds.length) {
    const { data: studs } = await supabase
      .from('students')
      .select('teacher_id')
      .in('teacher_id', teacherIds)
      .neq('status', 'منسحب')
    for (const s of studs || []) {
      const id = (s as any).teacher_id
      if (id) counts[id] = (counts[id] || 0) + 1
    }
  }

  const teachersWithCount = (teachers || []).map((t) => ({
    ...t,
    student_count: counts[t.id] || 0,
    score: scores.get(t.id)?.composite ?? null,
    score_count: scores.get(t.id)?.evaluationCount ?? 0,
  }))

  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-24" style={{ background: '#eefdf6' }}>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href="/admin" className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
        </Link>
        <div>
          <h1 className="text-[16px] font-bold">المعلمون والمشرفون</h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            إدارة الحسابات · الأدوار · إيقاف أو حذف نهائي
          </p>
        </div>
      </header>
      <UsersClient profiles={profiles ?? []} teachers={teachersWithCount} />
    </div>
  )
}
