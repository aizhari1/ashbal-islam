import { serviceClient } from '@/lib/supabase/service'

export type CardRole = 'admin' | 'supervisor' | 'teacher'
export type CardMeta = { href: string; title: string }

/** كل الخانات الممكن التحكم فيها لكل دور (الرابط = المعرّف) */
export const ROLE_CATALOG: Record<CardRole, CardMeta[]> = {
  teacher: [
    { href: '/teacher/students', title: 'طلابي' },
    { href: '/teacher/session', title: 'غرفة التسميع' },
    { href: '/teacher/schedule', title: 'جدولي' },
    { href: '/teacher/dues', title: 'مستحقاتي' },
    { href: '/teacher/ratings', title: 'تقييماتي' },
    { href: '/teacher/trials', title: 'حصصي التجريبية' },
    { href: '/teacher/attendance', title: 'سجل حصصي' },
    { href: '/teacher/chat', title: 'محادثة الإدارة' },
    { href: '/teacher/notifications', title: 'الإشعارات' },
  ],
  supervisor: [
    { href: '/supervisor/student-hub', title: 'بحث طالب وإجراء' },
    { href: '/admin/certificates', title: 'شهادات التقدير' },
    { href: '/admin/today', title: 'الحلقات والمواعيد' },
    { href: '/admin/session-settle', title: 'حصص المعلم عند طالب' },
    { href: '/supervisor/payment', title: 'تسجيل اشتراك (دفعة)' },
    { href: '/admin/finance', title: 'تذكير بالمستحقات' },
    { href: '/supervisor/my-evals', title: 'تقييماتي ونقاطي' },
    { href: '/supervisor/chat', title: 'مراسلة الإدارة' },
    { href: '/admin/subscriptions-log', title: 'سجل الاشتراكات' },
    { href: '/admin/students', title: 'إدارة شؤون الطلاب' },
    { href: '/admin/students/new', title: 'إضافة طالب' },
    { href: '/admin/evaluations', title: 'تقييمات أولياء الأمور' },
    { href: '/admin/bulk-fees', title: 'تعميم الرسوم' },
  ],
  admin: [
    { href: '/admin/student-hub', title: 'بحث طالب وإجراء' },
    { href: '/admin/income', title: 'تحليل الدخل' },
    { href: '/admin/session-settle', title: 'حصص المعلم عند طالب' },
    { href: '/admin/payroll', title: 'مسير الرواتب' },
    { href: '/admin/certificates', title: 'شهادات التقدير' },
    { href: '/admin/today', title: 'الحلقات والمواعيد' },
    { href: '/admin/cumulative', title: 'التقرير التراكمي' },
    { href: '/admin/courses', title: 'الكورسات' },
    { href: '/admin/landing', title: 'اللاندنج بيدج' },
    { href: '/admin/bulk-fees', title: 'تعميم الرسوم والأرباح' },
    { href: '/admin/payments', title: 'المدفوعات' },
    { href: '/admin/activity', title: 'سجل النشاط' },
    { href: '/admin/analytics', title: 'تحليلات الباقات' },
    { href: '/admin/notes', title: 'الملاحظات' },
    { href: '/admin/chat', title: 'المحادثات' },
    { href: '/admin/students', title: 'إدارة شؤون الطلاب' },
    { href: '/admin/students/new', title: 'إضافة طالب' },
    { href: '/admin/reports', title: 'التقارير' },
    { href: '/admin/evaluations', title: 'التقييمات' },
    { href: '/admin/finance', title: 'التذكير المالي' },
    { href: '/admin/cashbox', title: 'الصندوق' },
    { href: '/admin/fixed-schedule', title: 'المواعيد الثابتة' },
    { href: '/admin/families', title: 'العائلات' },
    { href: '/admin/supervisors', title: 'المشرفون' },
    { href: '/admin/teacher-eval', title: 'تقييم المعلمين' },
    { href: '/admin/supervisor-eval', title: 'تقييم الإشراف' },
    { href: '/admin/subscriptions-log', title: 'سجل الاشتراكات' },
    { href: '/admin/users', title: 'إدارة المستخدمين' },
    { href: '/admin/packages', title: 'باقات الاشتراك' },
  ],
}

const KEY = 'role_hidden_cards'

export async function getAllHidden(): Promise<Record<CardRole, string[]>> {
  const empty = { admin: [], supervisor: [], teacher: [] } as Record<CardRole, string[]>
  try {
    const { data } = await serviceClient().from('settings').select('value').eq('key', KEY).maybeSingle()
    if (!data?.value) return empty
    const j = JSON.parse(data.value)
    return {
      admin: Array.isArray(j.admin) ? j.admin.map(String) : [],
      supervisor: Array.isArray(j.supervisor) ? j.supervisor.map(String) : [],
      teacher: Array.isArray(j.teacher) ? j.teacher.map(String) : [],
    }
  } catch {
    return empty
  }
}

/** يشيل الخانات اللي الإدارة أخفتها لدور معيّن (أي خطأ = كل الخانات ظاهرة) */
export async function filterCardsForRole<T extends { href: string }>(role: CardRole, items: T[]): Promise<T[]> {
  const hidden = new Set((await getAllHidden())[role])
  if (!hidden.size) return items
  return items.filter((i) => !hidden.has(i.href.split('?')[0]))
}
