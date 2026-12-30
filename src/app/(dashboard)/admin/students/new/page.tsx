'use client'

import { useEffect, useState, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { addStudent } from '@/app/actions/students'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

type Teacher = { id: string; name: string }
type Pkg = {
  id: string
  name: string
  sessions_count: number
  duration_minutes: number | null
  price: number
  currency: string | null
}

const perSession = (p: Pkg) =>
  Math.round((Number(p.price) / Math.max(1, p.sessions_count)) * 100) / 100
const money = (n: number) =>
  Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })

export default function NewStudentPage() {
  const router = useRouter()
  const [kind, setKind] = useState<'new' | 'trial' | null>(null)
  const [step, setStep] = useState(1)
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [packages, setPackages] = useState<Pkg[]>([])
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    name: '',
    phone: '',
    age: '',
    country: '',
    teacher_id: '',
    subscription_type: 'شهري',
    session_duration: '30',
    monthly_sessions: '4',
    price_per_session: '60',
    teacher_session_rate: '25',
    currency: 'EGP',
    status: 'نشط',
    package_id: '',
    // مواعيد الطالب — التجريبي موعد واحد بتاريخ، والمشترك أيام أسبوعية
    appt_date: new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }),
    appt_time: '',
    appt_days: '',
  })

  const isTrial = kind === 'trial'

  useEffect(() => {
    const sb = createClient()
    sb.from('teachers')
      .select('id, name')
      .eq('is_active', true)
      .order('name')
      .then(({ data }) => setTeachers(data ?? []))
    sb.from('packages')
      .select('id, name, sessions_count, duration_minutes, price, currency')
      .eq('is_active', true)
      .order('sessions_count')
      .then(({ data }) => setPackages((data as Pkg[]) ?? []))
  }, [])

  useEffect(() => {
    if (kind === 'trial') {
      setForm((f) => ({
        ...f,
        status: 'تجريبي',
        subscription_type: 'تجريبي',
        package_id: '',
        monthly_sessions: f.monthly_sessions || '1',
        price_per_session: f.price_per_session || '0',
        teacher_session_rate: f.teacher_session_rate || '0',
      }))
      setStep(1)
    } else if (kind === 'new') {
      setForm((f) => ({
        ...f,
        status: f.status === 'تجريبي' ? 'نشط' : f.status,
        subscription_type: f.subscription_type === 'تجريبي' ? 'شهري' : f.subscription_type,
      }))
      setStep(1)
    }
  }, [kind])

  const pkg = packages.find((p) => p.id === form.package_id) || null

  function choosePackage(id: string) {
    if (!id) {
      setForm((f) => ({ ...f, package_id: '', subscription_type: isTrial ? 'تجريبي' : 'شهري' }))
      return
    }
    const p = packages.find((x) => x.id === id)
    if (!p) return
    const ps = String(perSession(p))
    setForm((f) => ({
      ...f,
      package_id: p.id,
      subscription_type: 'باقة',
      monthly_sessions: String(p.sessions_count),
      price_per_session: ps,
      teacher_session_rate: f.teacher_session_rate || ps,
      session_duration: String(p.duration_minutes || 30),
      currency: p.currency || f.currency || 'EGP',
    }))
  }

  function set(k: string, v: string) {
    setForm((f) => ({ ...f, [k]: v }))
  }

  const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
  const pickedDays = form.appt_days ? form.appt_days.split(',').filter(Boolean) : []
  function toggleDay(d: string) {
    const has = pickedDays.includes(d)
    const next = has ? pickedDays.filter((x) => x !== d) : [...pickedDays, d]
    set('appt_days', next.sort().join(','))
  }

  function next() {
    if (step === 1 && !form.name.trim()) {
      setError('الاسم مطلوب')
      return
    }
    if (step === 2 && !form.teacher_id) {
      setError('اختَر المعلم')
      return
    }
    setError('')
    setStep((s) => Math.min(3, s + 1))
  }

  function submit() {
    setError('')
    if (!isTrial && !(Number(form.teacher_session_rate) > 0)) {
      setError('اكتب سعر الحصة للمعلم (أكبر من صفر)')
      return
    }
    if (!isTrial && !pkg && !(Number(form.price_per_session) > 0)) {
      setError('اكتب سعر الحصة على ولي الأمر أو اختَر باقة')
      return
    }
    if (isTrial && (!form.appt_date || !form.appt_time)) {
      setError('حدّد موعد الحصة التجريبية: التاريخ والساعة — عشان تظهر للمعلم')
      return
    }
    if (!isTrial && form.appt_time && !pickedDays.length) {
      setError('اختَر يوم واحد على الأقل للحصة، أو سيب الساعة فاضية')
      return
    }
    const fd = new FormData()
    const payload = {
      ...form,
      status: isTrial ? 'تجريبي' : form.status,
      subscription_type: isTrial ? 'تجريبي' : form.subscription_type,
    }
    Object.entries(payload).forEach(([k, v]) => fd.set(k, v))
    startTransition(async () => {
      const res = await addStudent(fd)
      if (res.error) setError(res.error)
      else if ((res as any).data?.id) router.push(`/admin/students/${(res as any).data.id}`)
      else router.push('/admin/students')
    })
  }

  if (kind === null) {
    return (
      <div className="min-h-dvh bg-[#eefdf6] max-w-lg mx-auto">
        <header className="px-4 py-3 flex items-center gap-3">
          <Link
            href="/admin/students"
            className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm"
          >
            <span className="material-symbols-outlined">arrow_forward</span>
          </Link>
          <h1 className="text-[16px] font-bold">إضافة طالب</h1>
        </header>
        <main className="px-4 pt-6 space-y-3">
          <p className="text-[13px] text-center font-bold" style={{ color: '#00513c' }}>
            أول خطوة: اختَر نوع الطالب
          </p>
          <p className="text-[12px] text-center" style={{ color: '#6f7974' }}>
            كل نوع له بياناته الخاصة — المشترك غير التجريبي
          </p>

          <button
            type="button"
            onClick={() => setKind('new')}
            className="w-full bg-white rounded-2xl p-5 text-right shadow-sm"
            style={{ border: '2px solid #cde8dc' }}
          >
            <div className="flex items-center gap-3">
              <span
                className="w-12 h-12 rounded-xl flex items-center justify-center material-symbols-outlined text-[28px]"
                style={{ background: '#e8f7f0', color: '#176b52' }}
              >
                person_add
              </span>
              <div>
                <p className="text-[15px] font-bold">طالب مشترك (جديد)</p>
                <p className="text-[12px]" style={{ color: '#6f7974' }}>
                  اشتراك فعلي · باقة · أسعار · يظهر عند المعلم كمشترك
                </p>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setKind('trial')}
            className="w-full bg-white rounded-2xl p-5 text-right shadow-sm"
            style={{ border: '2px solid #f0e0a8' }}
          >
            <div className="flex items-center gap-3">
              <span
                className="w-12 h-12 rounded-xl flex items-center justify-center material-symbols-outlined text-[28px]"
                style={{ background: '#fff4d6', color: '#755b1b' }}
              >
                science
              </span>
              <div>
                <p className="text-[15px] font-bold">طالب تجريبي</p>
                <p className="text-[12px]" style={{ color: '#6f7974' }}>
                  حصة تجربة فقط · بدون باقة · الحالة «تجريبي» تلقائيًا
                </p>
              </div>
            </div>
          </button>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[#eefdf6] max-w-lg mx-auto">
      <header className="px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (step > 1) setStep((s) => s - 1)
            else setKind(null)
          }}
          className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm"
        >
          <span className="material-symbols-outlined">arrow_forward</span>
        </button>
        <h1 className="text-[16px] font-bold">{isTrial ? 'إضافة طالب تجريبي' : 'إضافة طالب مشترك'}</h1>
      </header>

      <div className="px-4 flex gap-2 mb-4">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className={`flex-1 h-1.5 rounded-full ${step >= n ? 'bg-[#176b52]' : 'bg-[#bec9c2]'}`}
          />
        ))}
      </div>

      <main className="px-4 pb-28">
        {step === 1 && (
          <div className="space-y-3">
            <p className="text-[13px] font-bold text-[#176b52]">البيانات الأساسية</p>
            <input
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="اسم الطالب *"
              className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
            />
            <input
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              placeholder="هاتف ولي الأمر"
              dir="ltr"
              className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={form.age}
                onChange={(e) => set('age', e.target.value)}
                placeholder="العمر"
                type="number"
                className="bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
              />
              <input
                value={form.country}
                onChange={(e) => set('country', e.target.value)}
                placeholder="البلد"
                className="bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <p className="text-[13px] font-bold text-[#176b52]">المعلم{isTrial ? '' : ' والباقة'}</p>
            <div>
              <label className="text-[12px] text-[#6f7974] block mb-1">المعلم *</label>
              <select
                value={form.teacher_id}
                onChange={(e) => set('teacher_id', e.target.value)}
                className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
              >
                <option value="">— اختر المعلم —</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            {!isTrial && (
              <>
                <div>
                  <label className="text-[12px] text-[#6f7974] block mb-1">الباقة</label>
                  <select
                    value={form.package_id}
                    onChange={(e) => choosePackage(e.target.value)}
                    className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
                  >
                    <option value="">— بدون باقة / تخصيص يدوي —</option>
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.sessions_count} حصة · {money(Number(p.price))} {p.currency || 'EGP'}
                      </option>
                    ))}
                  </select>
                  {pkg && (
                    <div
                      className="mt-2 rounded-xl px-3 py-2.5 text-[12px] space-y-0.5"
                      style={{ background: '#e8f7f0', border: '1px solid #cde8dc' }}
                    >
                      <p>
                        <b>سعر الباقة كامل:</b> {money(Number(pkg.price))} {pkg.currency || 'EGP'}
                      </p>
                      <p>
                        <b>عدد الحصص:</b> {pkg.sessions_count}
                      </p>
                      <p>
                        <b>سعر الحصة على ولي الأمر:</b> {money(perSession(pkg))} (الباقة ÷ الحصص)
                      </p>
                    </div>
                  )}
                </div>

                {!pkg && (
                  <select
                    value={form.subscription_type}
                    onChange={(e) => set('subscription_type', e.target.value)}
                    className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
                  >
                    <option value="شهري">شهري</option>
                    <option value="باقة">باقة</option>
                    <option value="حر">حر</option>
                  </select>
                )}
              </>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[12px] text-[#6f7974]">مدة الحلقة (د)</label>
                <input
                  value={form.session_duration}
                  onChange={(e) => set('session_duration', e.target.value)}
                  type="number"
                  className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
                />
              </div>
              <div>
                <label className="text-[12px] text-[#6f7974]">{isTrial ? 'عدد حصص التجربة' : 'عدد الحصص'}</label>
                <input
                  value={form.monthly_sessions}
                  onChange={(e) => set('monthly_sessions', e.target.value)}
                  type="number"
                  disabled={!!pkg && !isTrial}
                  className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px] disabled:opacity-60"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <p className="text-[13px] font-bold text-[#176b52]">{isTrial ? 'مراجعة (تجريبي)' : 'التسعير والحالة'}</p>

            {isTrial && (
              <div
                className="rounded-xl px-3 py-2.5 text-[12px]"
                style={{ background: '#fff4d6', border: '1px solid #f0e0a8' }}
              >
                طالب تجريبي — الحالة تُحفظ «تجريبي» تلقائيًا. التسعير اختياري.
              </div>
            )}

            {pkg && !isTrial && (
              <div
                className="rounded-xl px-3 py-2.5 text-[12px]"
                style={{ background: '#e8f7f0', border: '1px solid #cde8dc' }}
              >
                <p className="font-bold" style={{ color: '#176b52' }}>
                  {pkg.name}
                </p>
                <p>
                  سعر الباقة: <b>{money(Number(pkg.price))}</b> · {pkg.sessions_count} حصة · للحصة على
                  الولي: <b>{money(perSession(pkg))}</b>
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[12px] font-bold block mb-1" style={{ color: '#176b52' }}>
                  سعر الحصة على ولي الأمر (ج)
                </label>
                <input
                  value={form.price_per_session}
                  onChange={(e) => set('price_per_session', e.target.value)}
                  type="number"
                  min={0}
                  step="0.5"
                  disabled={!!pkg && !isTrial}
                  className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px] disabled:opacity-60"
                />
              </div>
              <div>
                <label className="text-[12px] font-bold block mb-1" style={{ color: '#176b52' }}>
                  سعر الحصة للمعلم (ج){isTrial ? '' : ' *'}
                </label>
                <input
                  value={form.teacher_session_rate}
                  onChange={(e) => set('teacher_session_rate', e.target.value)}
                  type="number"
                  min={0}
                  step="0.5"
                  placeholder="مثال: 25"
                  className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
                />
              </div>
            </div>

            {!isTrial && (
              <div>
                <label className="text-[12px] text-[#6f7974] block mb-1">العملة</label>
                <select
                  value={form.currency}
                  onChange={(e) => set('currency', e.target.value)}
                  disabled={!!pkg}
                  className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
                >
                  <option value="EGP">ج.م</option>
                  <option value="SAR">ر.س</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            )}

            {!isTrial && (
              <select
                value={form.status}
                onChange={(e) => set('status', e.target.value)}
                className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
              >
                <option value="نشط">نشط</option>
                <option value="موقوف">موقوف</option>
              </select>
            )}

            <div className="bg-white rounded-2xl p-4 space-y-2">
              <p className="text-[13px] font-bold" style={{ color: '#176b52' }}>
                {isTrial ? 'موعد الحصة التجريبية *' : 'مواعيد الحصص'}
              </p>
              {isTrial ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[12px] text-[#6f7974] block mb-1">التاريخ</label>
                    <input
                      type="date"
                      value={form.appt_date}
                      onChange={(e) => set('appt_date', e.target.value)}
                      className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] text-[#6f7974] block mb-1">الساعة</label>
                    <input
                      type="time"
                      value={form.appt_time}
                      onChange={(e) => set('appt_time', e.target.value)}
                      className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-[11px]" style={{ color: '#6f7974' }}>
                    اختَر أيام الحصة الأسبوعية (تقدر تختار أكتر من يوم) والساعة — بتظهر في الجدول وعند المعلم.
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {DAY_NAMES.map((d, i) => {
                      const on = pickedDays.includes(String(i))
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDay(String(i))}
                          className="rounded-xl py-2 text-[12px] font-bold"
                          style={{ background: on ? '#176b52' : '#f4fbf7', color: on ? '#fff' : '#3f4944' }}
                        >
                          {d}
                        </button>
                      )
                    })}
                  </div>
                  <div>
                    <label className="text-[12px] text-[#6f7974] block mb-1">الساعة</label>
                    <input
                      type="time"
                      value={form.appt_time}
                      onChange={(e) => set('appt_time', e.target.value)}
                      className="w-full bg-white border border-[#e5efe8] rounded-xl px-4 py-3 text-[14px]"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="bg-white rounded-2xl p-4 text-[13px] space-y-1">
              <p>
                <b>الاسم:</b> {form.name}
              </p>
              <p>
                <b>المعلم:</b> {teachers.find((t) => t.id === form.teacher_id)?.name || '—'}
              </p>
              <p>
                <b>النوع:</b> {isTrial ? 'تجريبي' : pkg ? pkg.name : form.subscription_type}
              </p>
              <p>
                <b>سعر ولي الأمر:</b> {money(Number(form.price_per_session) || 0)} {form.currency}
              </p>
              <p>
                <b>سعر المعلم:</b> {form.teacher_session_rate || '—'} {form.currency}
              </p>
              <p>
                <b>{isTrial ? 'موعد التجربة:' : 'المواعيد:'}</b>{' '}
                {isTrial
                  ? form.appt_date && form.appt_time
                    ? `${form.appt_date} · ${form.appt_time}`
                    : '— لم يُحدَّد —'
                  : pickedDays.length && form.appt_time
                    ? pickedDays.map((d) => DAY_NAMES[Number(d)]).join(' · ') + ` · ${form.appt_time}`
                    : '— لم تُحدَّد (تقدر تضيفها من المواعيد الثابتة) —'}
              </p>
            </div>
          </div>
        )}

        {error && <p className="text-[13px] text-[#ba1a1a] mt-3 font-bold">{error}</p>}

        <div className="flex gap-2 mt-6">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="flex-1 bg-white border border-[#e5efe8] py-3 rounded-xl font-bold text-[14px]"
            >
              السابق
            </button>
          )}
          {step < 3 ? (
            <button
              type="button"
              onClick={next}
              className="flex-1 bg-[#176b52] text-white py-3 rounded-xl font-bold text-[14px]"
            >
              التالي
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={isPending}
              className="flex-1 bg-[#176b52] text-white py-3 rounded-xl font-bold text-[14px] disabled:opacity-50"
            >
              {isPending ? 'جاري الحفظ...' : isTrial ? 'حفظ الطالب التجريبي' : 'حفظ الطالب المشترك'}
            </button>
          )}
        </div>
      </main>
    </div>
  )
}
