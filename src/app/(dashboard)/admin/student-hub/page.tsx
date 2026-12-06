import StudentActionHub from '@/components/StudentActionHub'

export default async function AdminStudentHubPage({
  searchParams,
}: {
  searchParams: Promise<{ student?: string }>
}) {
  const sp = await searchParams
  return <StudentActionHub role="admin" backHref="/admin" initialStudentId={sp.student} />
}
