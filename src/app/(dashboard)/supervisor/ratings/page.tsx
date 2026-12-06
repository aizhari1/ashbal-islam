import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth-guards'
import { serviceClient } from '@/lib/supabase/service'

export const dynamic = 'force-dynamic'

export default async function RatingsHub() {
  const auth = await requireStaff()
  if (!auth.ok) redirect('/login')
  const { data: teachers } = await serviceClient().from('teachers').select('id, name').order('name')
  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-24" style={{ background: '#eefdf6' }}>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href="/supervisor" className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
        </Link>
        <h1 className="text-[16px] font-bold" style={{ color: '#00513c' }}>التقييمات</h1>
      </header>
      <div className="px-4 space-y-4">
        <section className="space-y-2">
          <p className="text-[12px] font-bold px-1" style={{ color: '#3f4944' }}>تقييماتي</p>
          <Link href="/supervisor/my-evals" className="card p-3.5 flex items-center gap-3 text-[13px] font-bold">
            <span className="material-symbols-outlined" style={{ color: '#c5a45d' }}>star</span>
            تقييم الإدارة ونقاطي
          </Link>
          <Link href="/admin/evaluations" className="card p-3.5 flex items-center gap-3 text-[13px] font-bold">
            <span className="material-symbols-outlined" style={{ color: '#c5a45d' }}>rate_review</span>
            تقييم أولياء الأمور
          </Link>
        </section>
        <section className="space-y-2">
          <p className="text-[12px] font-bold px-1" style={{ color: '#3f4944' }}>المعلمون — إرسال تقييم</p>
          {(teachers || []).map((t: any) => (
            <div key={t.id} className="card p-3 flex items-center justify-between gap-2 text-[13px]">
              <span className="font-bold truncate">{t.name}</span>
              <Link href={`/admin/session-eval?teacher=${t.id}`} className="text-[12px] font-bold rounded-lg px-3 py-1.5" style={{ background: '#fff8e8', color: '#755b1b' }}>
                تقييم حصة
              </Link>
            </div>
          ))}
          {!(teachers || []).length && <p className="card p-4 text-center text-[12px]" style={{ color: '#6f7974' }}>لا يوجد معلمون</p>}
        </section>
      </div>
    </div>
  )
}
