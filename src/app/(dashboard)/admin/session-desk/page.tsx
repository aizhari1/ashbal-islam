'use client'

import { useEffect, useState, useTransition } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { recordAttendance } from '@/app/actions/attendance'
import { saveSessionTeacherEval } from '@/app/(dashboard)/admin/session-eval/actions'
import { todayKey } from '@/lib/dues'

type Student = {
  id: string
  name: string
  code: string | null
  teacher_id: string | null
  teachers?: { id: string; name: string } | null
}

export default function SessionDeskPage() {
  const sp = useSearchParams()
  const studentId = sp.get('student') || ''
  const [student, setStudent] = useState<Student | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [pending, start] = useTransition()

  // تقييم
  const [camera, setCamera] = useState<'مفتوحة' | 'مغلقة' | 'جزئي'>('مفتوحة')
  const [performance, setPerformance] = useState(4)
  const [quality, setQuality] = useState(4)
  const [notes, setNotes] = useState('')
  const [sessionDate, setSessionDate] = useState(todayKey())

  // حضور اليوم
  const [todayStatus, setTodayStatus] = useState<string | null>(null)

  useEffect(() => {
    if (!studentId) {
      setLoading(false)
      return
    }
    const sb = createClient()
    ;(async () => {
      setLoading(true)
      const [{ data: s }, { data: att }] = await Promise.all([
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
      ])
      setStudent((s as any) || null)
      setTodayStatus(att?.status || null)
      setLoading(false)
    })()
  }, [studentId])

  function markAttendance(status: string) {
    if (!student) return
    setMsg(null)
    start(async () => {
      const r = await recordAttendance({
        student_id: student.id,
        teacher_id: student.teacher_id,
        status,
        notes: 'من مكتب الحصة (إشراف/إدارة)',
      })
      if ((r as any)?.error) {
        setMsg({ type: 'err', text: (r as any).error })
        return
      }
      setTodayStatus(status)
      setMsg({ type: 'ok', text: `تم تسجيل: ${status}` })
    })
  }

  function submitEval(e: React.FormEvent) {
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
    fd.set('notes', notes)
    start(async () => {
      const r = await saveSessionTeacherEval(fd)
      if ((r as any)?.error) {
        setMsg({ type: 'err', text: (r as any).error })
        return
      }
      setMsg({ type: 'ok', text: (r as any)?.message || 'تم حفظ تقييم الحصة' })
      setNotes('')
    })
  }

  if (!studentId) {
    return (
      <div className="min-h-dvh max-w-lg mx-auto p-6" style={{ background: '#eefdf6' }}>
        <p className="text-center text-[14px]" style={{ color: '#6f7974' }}>
          اختَر طالبًا من مواعيد اليوم
        </p>
        <Link href="/admin/today" className="btn-primary block text-center mt-4 py-3">
          مواعيد اليوم
        </Link>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-dvh max-w-lg mx-auto p-6" style={{ background: '#eefdf6' }}>
        <p className="text-center" style={{ color: '#6f7974' }}>
          جاري التحميل...
        </p>
      </div>
    )
  }

  if (!student) {
    return (
      <div className="min-h-dvh max-w-lg mx-auto p-6" style={{ background: '#eefdf6' }}>
        <p className="text-center text-[#ba1a1a]">الطالب غير موجود</p>
        <Link href="/admin/today" className="block text-center mt-3 font-bold" style={{ color: '#176b52' }}>
          رجوع
        </Link>
      </div>
    )
  }

  const teacherName = student.teachers?.name || '—'

  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-24" style={{ background: '#eefdf6' }}>
      <header className="px-4 py-3 flex items-center gap-3">
        <Link
          href="/admin/today"
          className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm"
        >
          <span className="material-symbols-outlined">arrow_forward</span>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-[16px] font-bold truncate" style={{ color: '#00513c' }}>
            {student.name}
          </h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>
            {student.code || '—'} · المعلم: {teacherName}
          </p>
        </div>
      </header>

      <main className="px-4 space-y-3">
        {msg && (
          <p
            className="text-center text-[13px] font-bold rounded-xl py-2"
            style={{
              background: msg.type === 'ok' ? '#e8f7f0' : '#ffdad6',
              color: msg.type === 'ok' ? '#176b52' : '#93000a',
            }}
          >
            {msg.text}
          </p>
        )}
        {err && (
          <p className="text-center text-[13px] text-[#ba1a1a]">{err}</p>
        )}

        {/* تحضير / تغييب الطالب */}
        <section className="card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-bold">تحضير / تغييب الطالب</h2>
            {todayStatus && (
              <span
                className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  background: todayStatus === 'غائب' ? '#ffdad6' : '#e8f7f0',
                  color: todayStatus === 'غائب' ? '#ba1a1a' : '#176b52',
                }}
              >
                اليوم: {todayStatus}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['حاضر', 'متأخر', 'غائب'] as const).map((st) => (
              <button
                key={st}
                type="button"
                disabled={pending}
                onClick={() => markAttendance(st)}
                className="py-2.5 rounded-xl text-[13px] font-bold border"
                style={{
                  background: todayStatus === st ? (st === 'غائب' ? '#ffdad6' : '#e8f7f0') : '#fff',
                  borderColor: st === 'غائب' ? '#f5b8b2' : '#cde8dc',
                  color: st === 'غائب' ? '#ba1a1a' : '#176b52',
                }}
              >
                {st}
              </button>
            ))}
          </div>
        </section>

        {/* تقييم الحصة */}
        <form onSubmit={submitEval} className="card p-4 space-y-3">
          <h2 className="text-[13px] font-bold">تقييم حصة المعلم</h2>
          <div>
            <label className="text-[11px] font-bold block mb-1">تاريخ الحصة</label>
            <input
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="input w-full"
              required
            />
          </div>
          <div>
            <label className="text-[11px] font-bold block mb-1">الكاميرا</label>
            <div className="grid grid-cols-3 gap-2">
              {(['مفتوحة', 'مغلقة', 'جزئي'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCamera(c)}
                  className="py-2 rounded-xl text-[12px] font-bold border"
                  style={{
                    background: camera === c ? '#e8f7f0' : '#fff',
                    borderColor: '#cde8dc',
                    color: '#176b52',
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-[11px] font-bold block mb-1">الأداء ({performance}/5)</label>
            <input
              type="range"
              min={1}
              max={5}
              value={performance}
              onChange={(e) => setPerformance(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold block mb-1">الجودة ({quality}/5)</label>
            <input
              type="range"
              min={1}
              max={5}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input w-full"
            rows={2}
            placeholder="ملاحظات على الحصة"
          />
          <button type="submit" disabled={pending || !student.teacher_id} className="btn-primary w-full py-3">
            {pending ? 'جاري الحفظ...' : 'حفظ تقييم الحصة'}
          </button>
        </form>

        {/* اختصارات */}
        <section className="space-y-2">
          <Link
            href={`/admin/transfer?student=${student.id}`}
            className="flex items-center gap-3 bg-white rounded-2xl p-3.5 shadow-sm"
          >
            <span className="material-symbols-outlined" style={{ color: '#176b52' }}>
              swap_horiz
            </span>
            <span className="flex-1 text-[13px] font-bold">تغيير المعلم / النقل</span>
            <span className="material-symbols-outlined text-[#bec9c2]">chevron_left</span>
          </Link>
          <Link
            href="/admin/teacher-absences"
            className="flex items-center gap-3 bg-white rounded-2xl p-3.5 shadow-sm"
          >
            <span className="material-symbols-outlined" style={{ color: '#b45309' }}>
              event_busy
            </span>
            <span className="flex-1 text-[13px] font-bold">تسجيل غياب المعلم ({teacherName})</span>
            <span className="material-symbols-outlined text-[#bec9c2]">chevron_left</span>
          </Link>
          <Link
            href={`/admin/students/${student.id}`}
            className="flex items-center gap-3 bg-white rounded-2xl p-3.5 shadow-sm"
          >
            <span className="material-symbols-outlined" style={{ color: '#176b52' }}>
              person
            </span>
            <span className="flex-1 text-[13px] font-bold">ملف الطالب الكامل</span>
            <span className="material-symbols-outlined text-[#bec9c2]">chevron_left</span>
          </Link>
        </section>
      </main>
    </div>
  )
}
