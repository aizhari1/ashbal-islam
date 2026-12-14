import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { StudentActions } from './StudentActions'
import { tenureLabel } from '@/lib/student-tenure'
import { displaySessionInPackage } from '@/lib/dues'
import { fmtDate } from '@/lib/format'

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const isAdmin = profile?.role === 'admin'

  const { data: student } = await supabase.from('students').select('*, teachers(id, name)').eq('id', id).single()
  if (!student) notFound()

  const { data: teachers } = await supabase.from('teachers').select('id, name').eq('is_active', true).order('name')
  const { data: payments } = await supabase
    .from('payments')
    .select('*')
    .eq('student_id', id)
    .order('payment_date', { ascending: false })
    .limit(10)
  const { data: attendance } = await supabase
    .from('attendance')
    .select('*')
    .eq('student_id', id)
    .order('session_date', { ascending: false })
    .limit(10)

  const { joinAr, tenure } = tenureLabel(student)

  return (
    <div className="min-h-dvh bg-[#f5f0e8] max-w-lg mx-auto">
      <header className="sticky top-0 z-50 bg-[#f5f0e8]/95 backdrop-blur-md px-4 py-3 flex items-center gap-3">
        <Link href="/admin/students" className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-[16px] font-bold truncate">{student.name}</h1>
          <p className="text-[12px] text-[#6f7974]">
            {(student as any).teachers?.name || '—'} · {student.code}
          </p>
        </div>
        <Link href={`/admin/certificates/new?student=${id}`} className="text-[#c5a45d]">
          <span className="material-symbols-outlined">workspace_premium</span>
        </Link>
      </header>

      <main className="px-4 pb-28">
        <div className="bg-[#e8f7f0] rounded-2xl p-3.5 mb-3 border border-[#cde8dc]">
          <p className="text-[11px] font-bold mb-1" style={{ color: '#176b52' }}>
            مدة الاشتراك (تلقائي)
          </p>
          <div className="flex justify-between items-end gap-2">
            <div>
              <p className="text-[12px]" style={{ color: '#6f7974' }}>
                تاريخ الانضمام
              </p>
              <p className="text-[14px] font-bold" style={{ color: '#00513c' }}>
                {joinAr}
              </p>
            </div>
            <div className="text-left">
              <p className="text-[12px]" style={{ color: '#6f7974' }}>
                بقاله
              </p>
              <p className="text-[16px] font-bold" style={{ color: '#176b52' }}>
                {tenure}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-3.5 mb-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[15px] font-bold truncate">{student.name}</p>
            <p className="text-[12px] truncate" style={{ color: '#6f7974' }}>
              {student.code} · {student.status} · {(student as any).teachers?.name || '—'} · مستحق{' '}
              <span dir="ltr">{Number(student.amount_due || 0).toLocaleString('ar-EG')} ج</span>
            </p>
          </div>
          <Link
            href={`/supervisor/edit-student?id=${student.id}`}
            className="shrink-0 text-[12px] font-bold rounded-xl px-3 py-2"
            style={{ background: '#e8f7f0', color: '#176b52' }}
          >
            تغيير
          </Link>
        </div>

        <h2 className="text-[14px] font-bold mb-2">ماذا تريد أن تعمل مع {student.name}؟</h2>
        <div className="space-y-2 mb-4">
          {[
            {
              href: `/admin/session-desk?student=${student.id}`,
              icon: 'rate_review',
              title: 'تقييم حصة المعلم',
              sub: 'أداء · صوت · نت',
            },
            {
              href: `/admin/attended?student=${student.id}`,
              icon: 'fact_check',
              title: 'الحضور والتحضير',
              sub: 'أرشيف الحصص · تسجيل حضور/غياب',
            },
            {
              href: '#transfer',
              icon: 'swap_horiz',
              title: 'تغيير المعلم / النقل',
              sub: 'تحويل لمعلم آخر',
            },
            {
              href: `/admin/teacher-absences?teacher=${student.teacher_id || ''}`,
              icon: 'event_busy',
              title: 'تسجيل غياب معلم',
              sub: `غياب ${(student as any).teachers?.name || 'المعلم'}`,
            },
            { href: '#details', icon: 'badge', title: 'ملف الطالب', sub: 'بيانات · حالة · تفاصيل' },
            {
              href: `/admin/payments?student=${student.id}`,
              icon: 'payments',
              title: 'تسجيل دفعة',
              sub: 'مالية · طرق الدفع',
            },
          ].map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="bg-white rounded-2xl p-3 shadow-sm flex items-center gap-3"
            >
              <span className="material-symbols-outlined" style={{ color: '#176b52' }}>
                {item.icon}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[13px] font-bold">{item.title}</span>
                <span className="block text-[11px]" style={{ color: '#6f7974' }}>
                  {item.sub}
                </span>
              </span>
              <span className="material-symbols-outlined text-[18px]" style={{ color: '#9aa5a0' }}>
                chevron_left
              </span>
            </Link>
          ))}
        </div>

        <div id="transfer" className="scroll-mt-20 mb-3">
          <h2 className="text-[14px] font-bold mb-2">تغيير المعلم / الحالة</h2>
          <StudentActions
          studentId={student.id}
          studentName={student.name}
          currentStatus={student.status}
          currentTeacherId={student.teacher_id}
            teachers={teachers ?? []}
          />
        </div>

        <div id="details" className="scroll-mt-20">

        <h2 className="text-[14px] font-bold mt-5 mb-2">المدفوعات</h2>
        <div className="space-y-2 mb-4">
          {(payments ?? []).map((p) => (
            <div key={p.id} className="bg-white rounded-xl p-3 flex justify-between text-[13px]">
              <span>{fmtDate(p.payment_date, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
              <b>
                <span dir="ltr">{Number(p.amount).toLocaleString('ar-EG')} ج</span>
              </b>
            </div>
          ))}
          {(!payments || payments.length === 0) && (
            <p className="text-[12px] text-center" style={{ color: '#6f7974' }}>
              لا مدفوعات
            </p>
          )}
        </div>

        <h2 className="text-[14px] font-bold mb-2">آخر الحضور</h2>
        <div className="space-y-2">
          {(attendance ?? []).map((a) => (
            <div key={a.id} className="bg-white rounded-xl p-3 flex justify-between text-[13px]">
              <span>
                {fmtDate(a.session_date, { day: 'numeric', month: 'long', year: 'numeric' })}
                {a.session_num != null ? ` · حصة ${a.session_num}` : ''}
              </span>
              <span>{a.status}</span>
            </div>
          ))}
          {(!attendance || attendance.length === 0) && (
            <p className="text-[12px] text-center" style={{ color: '#6f7974' }}>
              لا حضور
            </p>
          )}
        </div>
        </div>
      </main>
    </div>
  )
}
