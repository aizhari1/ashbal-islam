import { redirect } from 'next/navigation'

/**
 * The session evaluation is one page: the desk. Everything that used to open this
 * form (the student hub card, /admin/today, the evaluations tab, supervisor ratings)
 * is forwarded there with its parameters so there is one screen, not two.
 */
export default async function SessionEvalForward({
  searchParams,
}: {
  searchParams: Promise<{ teacher?: string; student?: string; time?: string; date?: string }>
}) {
  const sp = await searchParams
  const q = new URLSearchParams()
  if (sp.student) q.set('student', sp.student)
  if (sp.teacher) q.set('teacher', sp.teacher)
  if (sp.time) q.set('time', sp.time)
  const qs = q.toString()
  redirect(`/admin/session-desk${qs ? `?${qs}` : ''}`)
}
