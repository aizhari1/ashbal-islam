import { redirect } from 'next/navigation'
import { currentMonthKey } from '@/lib/dues'

export default function SupervisorsPage() {
  redirect(`/admin/payroll?tab=supervisors&month=${currentMonthKey()}`)
}
