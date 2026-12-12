'use client'

import { useTransition } from 'react'
import { deleteUserAccount } from '@/app/actions/delete-user-account'
import { useRouter } from 'next/navigation'

export default function AccountDeleteButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <button
      type="button"
      disabled={pending}
      className="text-[12px] font-semibold mr-4"
      style={{ color: '#93000a' }}
      onClick={() => {
        if (!confirm(`حذف حساب «${name}» نهائيًا؟ مفيش رجوع.`)) return
        start(async () => {
          const fd = new FormData()
          fd.set('id', id)
          const r = await deleteUserAccount(fd)
          if (r?.error) alert(r.error)
          else router.refresh()
        })
      }}
    >
      {pending ? 'جاري الحذف...' : 'حذف نهائي'}
    </button>
  )
}
