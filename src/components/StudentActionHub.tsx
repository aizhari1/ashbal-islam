'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import StudentSearchSelect, { type SearchStudent } from '@/components/StudentSearchSelect'

type Props = {
  role: 'admin' | 'supervisor'
  backHref: string
  /** لو جاي من جدول اليوم: الطالب يتختار تلقائيًا */
  initialStudentId?: string
}

const ACTIONS = (role: 'admin' | 'supervisor', s: SearchStudent) => [
  {
    href: `/admin/session-eval?student=${s.id}`,
    icon: 'rate_review',
    title: 'تقييم حصة المعلم',
    desc: 'أداء · صوت · نت',
  },
  {
    href: `/admin/schedule?student=${s.id}`,
    icon: 'fact_check',
    title: 'الحضور والتحضير',
    desc: 'أرشيف الحصص · تسجيل حضور/غياب',
  },
  {
    href: `/admin/transfer?student=${s.id}`,
    icon: 'swap_horiz',
    title: 'تغيير المعلم / النقل',
    desc: 'تحويل لمعلم آخر',
  },
  {
    href: '/admin/teacher-absences',
    icon: 'event_busy',
    title: 'تسجيل غياب معلم',
    desc: `غياب ${s.teacher_name || 'المعلم'}`,
  },
  {
    href: `/admin/students/${s.id}`,
    icon: 'person',
    title: 'ملف الطالب',
    desc: 'بيانات · مستحق · عدّاد',
  },
  {
    href: `/admin/students/${s.id}/edit`,
    icon: 'edit',
    title: 'تعديل البيانات والعدّاد',
    desc: 'باقة · أسعار · مصاريف',
  },
]

export default function StudentActionHub({ role, backHref, initialStudentId }: Props) {
  const [student, setStudent] = useState<SearchStudent | null>(null)
  const [loading, setLoading] = useState(!!initialStudentId)

  useEffect(() => {
    if (!initialStudentId) return
    const sb = createClient()
    sb.from('students')
      .select('id, name, code, status, teacher_id, teachers(name)')
      .eq('id', initialStudentId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setStudent({
            id: data.id,
            name: data.name,
            code: data.code,
            status: data.status,
            teacher_id: data.teacher_id,
            teacher_name: (data as any).teachers?.name || null,
          })
        }
        setLoading(false)
      })
  }, [initialStudentId])

  const actions = student ? ACTIONS(role, student) : []

  return (
    <div className="min-h-dvh bg-[#eefdf6] max-w-lg mx-auto pb-12">
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href={backHref} className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined">arrow_forward</span>
        </Link>
        <div>
          <h1 className="text-[16px] font-bold">إجراءات على طالب</h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            اختَر طالبًا ثم نفّذ أي إجراء
          </p>
        </div>
      </header>

      <main className="px-4 space-y-3">
        <section className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
          <p className="text-[13px] font-bold" style={{ color: '#176b52' }}>
            الطالب
          </p>
          {loading ? (
            <p className="text-[12px]" style={{ color: '#6f7974' }}>
              جاري التحميل...
            </p>
          ) : (
            <StudentSearchSelect
              value={student}
              onChange={setStudent}
              placeholder="ابحث بالاسم أو الكود أو المعلم..."
            />
          )}
          {student && (
            <div className="rounded-xl px-3 py-2 text-[12px]" style={{ background: '#e8f7f0' }}>
              <b>{student.name}</b>
              {student.code ? ` · ${student.code}` : ''}
              {student.teacher_name ? ` · ${student.teacher_name}` : ''}
              {student.status ? ` · ${student.status}` : ''}
            </div>
          )}
        </section>

        {student && (
          <section className="space-y-2">
            {actions.map((a) => (
              <Link
                key={a.href + a.title}
                href={a.href}
                className="flex items-center gap-3 bg-white rounded-2xl p-3.5 shadow-sm"
              >
                <span
                  className="w-10 h-10 rounded-xl flex items-center justify-center material-symbols-outlined"
                  style={{ background: '#e8f7f0', color: '#176b52' }}
                >
                  {a.icon}
                </span>
                <div className="flex-1">
                  <p className="text-[13px] font-bold">{a.title}</p>
                  <p className="text-[11px]" style={{ color: '#6f7974' }}>
                    {a.desc}
                  </p>
                </div>
                <span className="material-symbols-outlined text-[#bec9c2]">chevron_left</span>
              </Link>
            ))}
          </section>
        )}

        {!student && !loading && (
          <p className="text-center text-[13px] py-8" style={{ color: '#6f7974' }}>
            ابحث عن طالب للبدء
          </p>
        )}
      </main>
    </div>
  )
}
