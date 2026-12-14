'use client'

import { Suspense, useEffect, useState, useTransition } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { saveSessionTeacherEval } from '@/app/(dashboard)/admin/session-eval/actions'
import { logTeacherAbsence } from '@/app/(dashboard)/admin/teacher-absences/actions'
import { todayKey } from '@/lib/dues'
import { CAMERA_STATES, cameraColor, type CameraState } from '@/lib/camera'

type Student = {
  id: string
  name: string
  code: string | null
  teacher_id: string | null
  teachers?: { id: string; name: string } | null
}

const PERF_LABELS = ['ضعيف', 'مقبول', 'جيد', 'ممتاز', 'متميز']

function Chip({
  active,
  onClick,
  children,
  tone = 'green',
  disabled,
}: {
  active?: boolean
  onClick: () => void
  children: React.ReactNode
  tone?: 'green' | 'red' | 'amber'
  disabled?: boolean
}) {
  const colors =
    tone === 'red'
      ? { onBg: '#ffdad6', onBorder: '#f5b8b2', onText: '#ba1a1a' }
      : tone === 'amber'
        ? { onBg: '#fff4d6', onBorder: '#e8c96a', onText: '#755b1b' }
        : { onBg: '#e8f7f0', onBorder: '#a8d5c4', onText: '#176b52' }
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-xl px-3 py-2.5 text-[13px] font-bold border transition-colors"
      style={{
        background: active ? colors.onBg : '#fff',
        borderColor: active ? colors.onBorder : '#e5efe8',
        color: active ? colors.onText : '#3f4944',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {children}
    </button>
  )
}

function SessionDeskInner({ backHref }: { backHref: string }) {
  const sp = useSearchParams()
  const studentId = sp.get('student') || ''
  const slot = sp.get('time') || ''
  const teacherId = sp.get('teacher') || ''
  const [student, setStudent] = useState<Student | null>(null)
  const [teacherNameOnly, setTeacherNameOnly] = useState<string>('')
  const [teacherStudents, setTeacherStudents] = useState<{ id: string; name: string; code: string | null }[]>([])
  const [todaySlots, setTodaySlots] = useState<
    { studentId: string; name: string; code: string | null; time: string; teacher: string }[]
  >([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [pending, start] = useTransition()

  const [teacherPresent, setTeacherPresent] = useState<'حضر' | 'متأخر' | 'غاب' | null>(null)
  const [studentState, setStudentState] = useState<'حضر' | 'أجّل' | 'متأخر' | null>(null)
  const [todayStatus, setTodayStatus] = useState<string | null>(null)
  const [camera, setCamera] = useState<CameraState>('مفتوحة')
  const [interaction, setInteraction] = useState(4)
  const [performance, setPerformance] = useState(4)
  const [quality, setQuality] = useState(4)
  const [notes, setNotes] = useState('')
  const [sessionDate, setSessionDate] = useState(todayKey())
  // عمل الطالب — أربع خانات 1–5. من غير اختيار = null (التقييم القديم من غيرها)
  const [work, setWork] = useState<{ memorization: number | null; tajweed: number | null; revision: number | null; homework: number | null }>({
    memorization: null,
    tajweed: null,
    revision: null,
    homework: null,
  })

  useEffect(() => {
    if (studentId || teacherId) return
    const supabase = createClient()
    ;(async () => {
      const dow = new Date().getDay()
      const { data } = await supabase
        .from('schedule_entries')
        .select('id, start_time, student_id, students(name, code), teachers(name)')
        .eq('day_of_week', dow)
        .order('start_time')
        .limit(200)
      setTodaySlots(
        ((data as any[]) || [])
          .filter((e) => e.student_id)
          .map((e) => ({
            studentId: e.student_id,
            name: e.students?.name || 'بدون اسم',
            code: e.students?.code || null,
            time: (e.start_time || '').slice(0, 5),
            teacher: e.teachers?.name || '',
          }))
      )
    })()
  }, [studentId, teacherId])

  useEffect(() => {
    if (studentId || !teacherId) return
    const supabase = createClient()
    ;(async () => {
      const { data: t } = await supabase.from('teachers').select('id, name').eq('id', teacherId).maybeSingle()
      setTeacherNameOnly((t as any)?.name || '')
      const { data: list } = await supabase
        .from('students')
        .select('id, name, code')
        .eq('teacher_id', teacherId)
        .eq('status', 'نشط')
        .order('name')
        .limit(80)
      setTeacherStudents((list as any) || [])
    })()
  }, [studentId, teacherId])

  useEffect(() => {
    if (!studentId) {
      setLoading(false)
      return
    }
    const sb = createClient()
    ;(async () => {
      setLoading(true)
      const [{ data: s }, { data: att }, { data: abs }] = await Promise.all([
        sb
          .from('students')
          .select('id, name, code, teacher_id, teachers(id, name)')
          .eq('id', studentId)
          .maybeSingle(),
        sb
          .from('attendance')
          .select('status')
          .eq('student_id', studentId)
          .eq('session_date', todayKey())
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        sb
          .from('activity_log')
          .select('id, details')
          .eq('action', 'teacher_absence')
          .gte('created_at', `${todayKey()}T00:00:00`)
          .limit(30),
      ])
      setStudent((s as any) || null)
      setTodayStatus(att?.status || null)
      const stateMap: Record<string, 'حضر' | 'أجّل' | 'متأخر'> = {
        حاضر: 'حضر',
        حضر: 'حضر',
        مؤجل: 'أجّل',
        'أجّل': 'أجّل',
        متأخر: 'متأخر',
      }
      const recorded = stateMap[att?.status || '']
      if (recorded) setStudentState(recorded)
      const tid = (s as any)?.teacher_id
      if (tid && abs) {
        const hit = abs.some((row: any) => {
          const d = row.details || {}
          return d.teacher_id === tid && (d.absence_date === todayKey() || !d.absence_date)
        })
        if (hit) setTeacherPresent('غاب')
      }
      setLoading(false)
    })()
  }, [studentId])

  function markTeacher(kind: 'حضر' | 'متأخر' | 'غاب') {
    if (!student?.teacher_id) {
      setMsg({ type: 'err', text: 'لا يوجد معلم مرتبط بالطالب' })
      return
    }
    setMsg(null)
    if (kind === 'حضر') {
      setTeacherPresent('حضر')
      setMsg({ type: 'ok', text: 'تم تسجيل حضور المعلم' })
      return
    }
    if (kind === 'متأخر') {
      setTeacherPresent('متأخر')
      setMsg({ type: 'ok', text: 'المعلم متأخر' })
      return
    }
    start(async () => {
      const fd = new FormData()
      fd.set('teacher_id', student.teacher_id!)
      fd.set('absence_date', sessionDate || todayKey())
      fd.set('reason', `غياب من تقييم حلقة ${student.name}${slot ? ` · ${slot}` : ''}`)
      const r = await logTeacherAbsence(fd)
      if ((r as any)?.error) {
        setMsg({ type: 'err', text: (r as any).error })
        return
      }
      setTeacherPresent('غاب')
      setMsg({ type: 'ok', text: (r as any)?.message || 'تم تسجيل غياب المعلم' })
    })
  }

  function saveAll(e: React.FormEvent) {
    e.preventDefault()
    if (!student?.teacher_id) {
      setMsg({ type: 'err', text: 'لا يوجد معلم مرتبط بالطالب' })
      return
    }
    setMsg(null)
    const fd = new FormData()
    fd.set('teacher_id', student.teacher_id)
    fd.set('student_id', student.id)
    fd.set('session_date', sessionDate)
    fd.set('camera', camera)
    fd.set('performance', String(performance))
    fd.set('quality', String(quality))
    fd.set('interaction', String(interaction))
    for (const [k, v] of Object.entries(work)) {
      if (v != null) fd.set(k, String(v))
    }
    // التقييم مش بيكتب حضور ومش بيسجّل حصة: الحصة بتتسجل من شاشة الحضور بس
    const extra = [
      notes.trim(),
      teacherPresent ? `المعلم: ${teacherPresent}` : '',
      studentState ? `الطالب: ${studentState}` : '',
    ].filter(Boolean).join(' · ')
    fd.set('notes', extra)
    start(async () => {
      const r = await saveSessionTeacherEval(fd)
      if ((r as any)?.error) {
        setMsg({ type: 'err', text: (r as any).error })
        return
      }
      setMsg({ type: 'ok', text: (r as any)?.message || 'تم حفظ تقييم الحلقة — هيظهر للإدارة والمعلم' })
    })
  }

  if (!studentId && teacherId) {
    return (
      <div className="p-4">
        <header className="flex items-center gap-3 mb-3">
          <Link href={backHref} className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
          </Link>
          <div>
            <h1 className="text-[16px] font-bold">تقييم الحلقة</h1>
            <p className="text-[12px]" style={{ color: '#6f7974' }}>
              {teacherNameOnly || 'المعلم'} · اختر الطالب
            </p>
          </div>
        </header>
        {teacherStudents.length === 0 ? (
          <p className="text-center text-[13px] py-8" style={{ color: '#6f7974' }}>
            مفيش طلاب نشطين على المعلم ده
          </p>
        ) : (
          <div className="space-y-2">
            {teacherStudents.map((st) => (
              <Link
                key={st.id}
                href={`/admin/session-desk?student=${st.id}${slot ? `&time=${slot}` : ''}`}
                className="card p-3 flex items-center justify-between text-[13px]"
              >
                <span className="font-bold">{st.name}</span>
                <span style={{ color: '#6f7974' }}>{st.code || ''}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (!studentId) {
    return (
      <div className="p-4">
        <header className="flex items-center gap-3 mb-3">
          <Link href={backHref} className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
          </Link>
          <div>
            <h1 className="text-[16px] font-bold">تقييم الحلقة</h1>
            <p className="text-[12px]" style={{ color: '#6f7974' }}>
              حصص النهاردة · اختر الطالب
            </p>
          </div>
        </header>
        {todaySlots.length === 0 ? (
          <p className="text-center text-[13px] py-8" style={{ color: '#6f7974' }}>
            مفيش حصص على الجدول النهاردة
          </p>
        ) : (
          <div className="space-y-2">
            {todaySlots.map((slot) => (
              <Link
                key={`${slot.studentId}-${slot.time}`}
                href={`/admin/session-desk?student=${slot.studentId}&time=${encodeURIComponent(slot.time)}`}
                className="card p-3 flex items-center justify-between gap-2 text-[13px]"
              >
                <span className="min-w-0">
                  <span className="font-bold block truncate">{slot.name}</span>
                  <span className="block text-[11px]" style={{ color: '#6f7974' }}>
                    {slot.code || ''} {slot.teacher ? `· ${slot.teacher}` : ''}
                  </span>
                </span>
                <span className="shrink-0 font-bold" style={{ color: '#176b52' }}>
                  {slot.time || '—'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (loading) {
    return (
      <p className="text-center py-10" style={{ color: '#6f7974' }}>
        جاري التحميل...
      </p>
    )
  }

  if (!student) {
    return (
      <div className="p-6">
        <p className="text-center text-[#ba1a1a]">الطالب غير موجود</p>
        <Link href={backHref} className="block text-center mt-3 font-bold" style={{ color: '#176b52' }}>
          رجوع
        </Link>
      </div>
    )
  }

  const teacherName = student.teachers?.name || '—'

  return (
    <>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href={backHref} className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined">arrow_forward</span>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-[16px] font-bold truncate" style={{ color: '#00513c' }}>
            {student.name}
          </h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            {slot ? `الساعة ${slot} · ` : ''}
            {student.code || '—'} · المعلم: {teacherName}
          </p>
        </div>
      </header>

      <main className="px-4 space-y-3 pb-8">
        <p className="text-[12px] text-center rounded-xl py-2 px-3" style={{ background: '#e8f7f0', color: '#176b52' }}>
          كل حاجة في مكان واحد: حضور المعلم · حضور الطالب · تقييم الحلقة
        </p>

        {msg && (
          <p
            className="text-center text-[13px] font-bold rounded-xl py-2"
            style={{
              background: msg.type === 'ok' ? '#e8f7f0' : '#ffdad6',
              color: msg.type === 'ok' ? '#176b52' : '#ba1a1a',
            }}
          >
            {msg.text}
          </p>
        )}

        <section className="card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined" style={{ color: '#176b52' }}>
              school
            </span>
            <h2 className="text-[14px] font-bold">1) حضور المعلم</h2>
          </div>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            {teacherName}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <Chip active={teacherPresent === 'حضر'} onClick={() => markTeacher('حضر')} disabled={pending}>
              حضر ✓
            </Chip>
            <Chip active={teacherPresent === 'متأخر'} onClick={() => markTeacher('متأخر')} tone="amber" disabled={pending}>
              متأخر
            </Chip>
            <Chip active={teacherPresent === 'غاب'} onClick={() => markTeacher('غاب')} tone="red" disabled={pending}>
              غاب ✕
            </Chip>
          </div>
        </section>

        <section className="card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined" style={{ color: '#176b52' }}>
              person
            </span>
            <h2 className="text-[14px] font-bold">2) حضور الطالب</h2>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['حضر', 'أجّل', 'متأخر'] as const).map((st) => (
              <Chip
                key={st}
                active={studentState === st}
                onClick={() => setStudentState(studentState === st ? null : st)}
                tone={st === 'متأخر' ? 'amber' : 'green'}
                disabled={pending}
              >
                {st}
              </Chip>
            ))}
          </div>
          {todayStatus ? (
            <p className="text-[12px]">
              مسجّل النهاردة:{' '}
              <b style={{ color: todayStatus === 'غائب' ? '#ba1a1a' : '#176b52' }}>{todayStatus}</b>
            </p>
          ) : (
            <p className="text-[12px]" style={{ color: '#6f7974' }}>
              مفيش حضور مسجّل النهاردة لسه.
            </p>
          )}
        </section>

        <form onSubmit={saveAll} className="card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined" style={{ color: '#176b52' }}>
              rate_review
            </span>
            <h2 className="text-[14px] font-bold">3) تقييم الحلقة</h2>
          </div>

          <div>
            <label className="text-[11px] font-bold block mb-1">تاريخ الحصة</label>
            <DatePicker value={sessionDate} onChange={setSessionDate} />
          </div>

          <div>
            <p className="text-[12px] font-bold mb-1.5">الكاميرا</p>
            <div className="grid grid-cols-2 gap-2">
              {CAMERA_STATES.map((c) => (
                <Chip key={c} active={camera === c} onClick={() => setCamera(c)} tone={c === 'مغلقة' ? 'red' : c === 'فتحت متأخر' || c === 'جزئي' ? 'amber' : 'green'}>
                  {c}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[12px] font-bold mb-1.5">التفاعل مع الطالب</p>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <Chip key={n} active={interaction === n} onClick={() => setInteraction(n)}>
                  {PERF_LABELS[n - 1]}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[12px] font-bold mb-1.5">أداء الحصة</p>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <Chip key={n} active={performance === n} onClick={() => setPerformance(n)}>
                  {n}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[12px] font-bold mb-1.5">جودة الصوت / الاتصال</p>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <Chip key={n} active={quality === n} onClick={() => setQuality(n)}>
                  {n}
                </Chip>
              ))}
            </div>
          </div>

          <div className="pt-3 mt-1" style={{ borderTop: '1px solid #e3efe8' }}>
            <div className="flex items-center gap-2 mb-1">
              <span className="material-symbols-outlined text-[18px]" style={{ color: '#176b52' }}>
                assignment_ind
              </span>
              <h3 className="text-[14px] font-bold">عمل الطالب</h3>
            </div>
            <p className="text-[11px] mb-2" style={{ color: '#6f7974' }}>
              الأربعة دول بيدخلوا في درجة الحصة مع الأداء والجودة
            </p>
            {(
              [
                { key: 'memorization' as const, label: 'الحفظ' },
                { key: 'tajweed' as const, label: 'التجويد' },
                { key: 'revision' as const, label: 'المراجعة' },
                { key: 'homework' as const, label: 'الواجب' },
              ]
            ).map((row) => (
              <div key={row.key} className="mb-2">
                <p className="text-[12px] font-bold mb-1.5">{row.label}</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Chip
                      key={n}
                      active={work[row.key] === n}
                      onClick={() => setWork((w) => ({ ...w, [row.key]: w[row.key] === n ? null : n }))}
                    >
                      {n}
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input w-full"
            rows={2}
            placeholder="ملاحظة سريعة (اختياري)"
          />

          <button type="submit" disabled={pending || !student.teacher_id} className="btn-primary w-full py-3.5 text-[14px]">
            {pending ? 'جاري الإرسال...' : 'إرسال التقييم'}
          </button>
          <p className="text-[10px] text-center" style={{ color: '#6f7974' }}>
            الإرسال بيسجّل حالة المعلم وحالة الطالب والتقييم مع بعض · مش بيسجّل حصة
          </p>
        </form>

        <Link
          href={`/admin/students/${student.id}`}
          className="block text-center text-[12px] font-bold py-2"
          style={{ color: '#176b52' }}
        >
          فتح ملف الطالب الكامل
        </Link>
      </main>
    </>
  )
}

const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
]

function DatePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [y, m, d] = (value || todayKey()).split('-')
  const year = Number(y) || new Date().getFullYear()
  const years = [year, year - 1, year - 2]
  const pad = (n: number) => String(n).padStart(2, '0')
  const set = (ny: string, nm: string, nd: string) => onChange(`${ny}-${nm}-${nd}`)
  return (
    <div className="grid grid-cols-3 gap-2">
      <select className="input" value={d} onChange={(e) => set(y, m, e.target.value)}>
        {Array.from({ length: 31 }, (_, i) => pad(i + 1)).map((v) => (
          <option key={v} value={v}>{Number(v)}</option>
        ))}
      </select>
      <select className="input" value={m} onChange={(e) => set(y, e.target.value, d)}>
        {AR_MONTHS.map((name, i) => (
          <option key={name} value={pad(i + 1)}>{name}</option>
        ))}
      </select>
      <select className="input" value={y} onChange={(e) => set(y, e.target.value, d)}>
        {years.map((n) => (
          <option key={n} value={String(n)}>{n}</option>
        ))}
      </select>
    </div>
  )
}

export default function SessionDesk({ backHref = '/admin/today' }: { backHref?: string }) {
  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-24" style={{ background: '#eefdf6' }}>
      <Suspense
        fallback={
          <p className="text-center py-10" style={{ color: '#6f7974' }}>
            جاري التحميل...
          </p>
        }
      >
        <SessionDeskInner backHref={backHref} />
      </Suspense>
    </div>
  )
}
