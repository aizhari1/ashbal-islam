import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

export default async function SupervisorDashboard() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('full_name, role, code').eq('id', user.id).single()

  if (profile && !['supervisor', 'admin'].includes(profile.role || '')) redirect('/login')

  const [{ count: active }, { count: paused }, { count: trial }, { count: scheduleCount }] = await Promise.all([
    supabase.from('students').select('*', { count: 'exact', head: true }).eq('status', 'نشط'),
    supabase.from('students').select('*', { count: 'exact', head: true }).eq('status', 'موقوف'),
    supabase.from('students').select('*', { count: 'exact', head: true }).eq('status', 'تجريبي'),
    supabase.from('schedule_entries').select('*', { count: 'exact', head: true }),
  ])

  const menu = [
    { href: '/supervisor/student-hub', icon: 'manage_search', title: 'بحث طالب وإجراء', desc: 'تقييم · حضور · نقل · عدّاد' },
    { href: '/admin/today', icon: 'today', title: 'الحلقات والمواعيد', desc: 'جدول اليوم · تقييم · حضور' },
    { href: '/admin/session-settle', icon: 'tune', title: 'حصص المعلم عند طالب', desc: 'إضافة / حذف عدّاد الحصص' },
    { href: '/supervisor/payment', icon: 'credit_card', title: 'تسجيل اشتراك', desc: 'إنستا · فودافون · بنكي' },
    { href: '/admin/students', icon: 'groups', title: 'إدارة شؤون الطلاب', desc: 'كل الطلاب · الحالة · التعديل' },
    { href: '/admin/students/new', icon: 'person_add', title: 'إضافة طالب', desc: 'جديد أو تجريبي' },
    { href: '/admin/certificates', icon: 'workspace_premium', title: 'شهادات التقدير', desc: 'قوالب · واتساب' },
    { href: '/admin/finance', icon: 'notifications_active', title: 'تذكير بالمستحقات', desc: 'تقرير المالي والدفع' },
    { href: '/supervisor/ratings', icon: 'star', title: 'التقييمات', desc: 'إدارة · أولياء · معلمين' },
    { href: '/supervisor/chat', icon: 'forum', title: 'تواصل مع الإدارة', desc: 'إرسال واستقبال' },
    { href: '/admin/subscriptions-log', icon: 'receipt_long', title: 'سجل الاشتراكات', desc: 'كل الدفعات' },
    { href: '/supervisor/settings', icon: 'settings', title: 'الإعدادات', desc: 'وضع ليلي · خروج' },
  ]

  const name = profile?.full_name || 'مشرف'

  return (
    <div className="min-h-dvh max-w-lg mx-auto pb-24" style={{ background: '#eefdf6' }}>
      <header className="px-4 pt-4 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: '#176b52' }}>
            <span
              className="material-symbols-outlined text-white text-[20px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              verified_user
            </span>
          </div>
          <div>
            <p className="text-[11px]" style={{ color: '#6f7974' }}>
              الإشراف
            </p>
            <h1 className="text-[15px] font-bold" style={{ color: '#00513c' }}>
              أكاديمية أشبال الإسلام
            </h1>
          </div>
        </div>
        <Link
          href="/supervisor/settings"
          className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm"
          aria-label="الإعدادات"
        >
          <span className="material-symbols-outlined text-[20px]" style={{ color: '#176b52' }}>
            settings
          </span>
        </Link>
      </header>

      {/* ترحيب بسيط زي المعلم */}
      <div className="px-4 mb-4">
        <div className="rounded-2xl px-4 py-4 text-white" style={{ background: '#176b52' }}>
          <p className="text-[12px] opacity-90">مرحباً</p>
          <p className="text-[18px] font-bold">{name}</p>
          {profile?.code ? (
            <p className="text-[11px] opacity-80 mt-0.5">كود: {profile.code}</p>
          ) : null}
        </div>
      </div>

      {/* أرقام سريعة فقط */}
      <div className="px-4 grid grid-cols-4 gap-2 mb-4">
        {[
          { label: 'نشط', value: active ?? 0, color: '#176b52' },
          { label: 'متوقف', value: paused ?? 0, color: '#d49a35' },
          { label: 'تجريبي', value: trial ?? 0, color: '#3d665a' },
          { label: 'مواعيد', value: scheduleCount ?? 0, color: '#176b52' },
        ].map((s) => (
          <div key={s.label} className="card p-2.5 text-center">
            <p className="text-[18px] font-bold leading-none" style={{ color: s.color }}>
              {s.value}
            </p>
            <p className="text-[10px] mt-1" style={{ color: '#6f7974' }}>
              {s.label}
            </p>
          </div>
        ))}
      </div>

      <div className="px-4 mb-3">
        <Link
          href="/admin/today"
          className="block rounded-2xl px-4 py-3 text-center font-bold text-[14px] text-white"
          style={{ background: '#176b52' }}
        >
          مواعيد حلقات اليوم
        </Link>
      </div>

      <div className="px-4">
        <h3 className="text-[13px] font-bold mb-2.5 px-1" style={{ color: '#3f4944' }}>
          القائمة الرئيسية
        </h3>
        <div className="grid grid-cols-2 gap-2.5">
          {menu.map((m) => (
            <Link key={m.title} href={m.href} className="card p-3.5 flex flex-col gap-1.5 min-h-[100px]">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center material-symbols-outlined text-[20px]"
                style={{ background: '#e8f7f0', color: '#176b52' }}
              >
                {m.icon}
              </span>
              <span className="text-[13px] font-bold leading-snug">{m.title}</span>
              <span className="text-[11px] leading-snug" style={{ color: '#6f7974' }}>
                {m.desc}
              </span>
            </Link>
          ))}
        </div>
      </div>

      <nav className="bottom-nav">
        {[
          { href: '/supervisor', icon: 'home', label: 'الرئيسية', active: true },
          { href: '/admin/students/new', icon: 'person_add', label: 'إضافة' },
          { href: '/admin/students', icon: 'groups', label: 'الطلاب' },
          { href: '/supervisor/payment', icon: 'payments', label: 'دفعة' },
          { href: '/admin/fixed-schedule', icon: 'calendar_month', label: 'مواعيد' },
        ].map((n) => (
          <Link key={n.label} href={n.href} className={n.active ? 'active' : ''}>
            <span
              className="material-symbols-outlined text-[22px]"
              style={n.active ? { fontVariationSettings: "'FILL' 1" } : undefined}
            >
              {n.icon}
            </span>
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
