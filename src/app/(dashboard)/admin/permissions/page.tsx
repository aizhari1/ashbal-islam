import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth-guards'
import { ROLE_CATALOG, getAllHidden } from '@/lib/role-cards'
import PermissionsClient from './PermissionsClient'

export const dynamic = 'force-dynamic'

export default async function PermissionsPage() {
  const auth = await requireStaff()
  if (!auth.ok || auth.role !== 'admin') redirect('/login')
  const hidden = await getAllHidden()
  return (
    <div className="min-h-dvh bg-[#eefdf6] max-w-lg mx-auto pb-16">
      <header className="px-4 py-3 flex items-center gap-3">
        <Link href="/admin" className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm"><span className="material-symbols-outlined">arrow_forward</span></Link>
        <div>
          <h1 className="text-[16px] font-bold">صلاحيات الخانات</h1>
          <p className="text-[11px]" style={{ color: '#6f7974' }}>اختار الخانات اللي تظهر لكل دور (للجميع على كل الأجهزة)</p>
        </div>
      </header>
      <PermissionsClient catalog={ROLE_CATALOG} hidden={hidden} />
    </div>
  )
}
