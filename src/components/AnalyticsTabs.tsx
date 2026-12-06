import Link from 'next/link'

const TABS = [
  { key: 'income', href: '/admin/income', label: 'الدخل' },
  { key: 'monthly', href: '/admin/monthly', label: 'الشهري' },
  { key: 'analytics', href: '/admin/analytics', label: 'الباقات' },
]

/** تبويبات موحّدة داخل خانة «التحليلات المالية» */
export default function AnalyticsTabs({ active }: { active: 'income' | 'monthly' | 'analytics' }) {
  return (
    <div className="px-4 mb-3">
      <div className="flex gap-1 rounded-2xl p-1 bg-white shadow-sm">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            className="flex-1 text-center text-[12px] font-bold py-2.5 rounded-xl"
            style={t.key === active ? { background: '#176b52', color: '#fff' } : { color: '#3f4944' }}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </div>
  )
}
