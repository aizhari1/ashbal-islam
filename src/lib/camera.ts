/**
 * حالات الكاميرا في تقييم حصة المعلم.
 * «فتحت متأخر» اتضافت كحالة مستقلة (مش جزء من «جزئي»):
 * الكاميرا اتأخرت في الأول وبعدين فضلت شغالة، وده أخف من إنها تكون شغالة جزء من الحصة بس.
 */
export const CAMERA_STATES = ['مفتوحة', 'فتحت متأخر', 'جزئي', 'مغلقة'] as const
export type CameraState = (typeof CAMERA_STATES)[number]

/** وزن كل حالة في درجة الكاميرا (من 100) */
export const CAMERA_SCORE: Record<string, number> = {
  'مفتوحة': 100,
  'فتحت متأخر': 75,
  'جزئي': 50,
  'مغلقة': 0,
}

export function cameraScore(value: string | null | undefined): number | null {
  if (!value) return null
  const v = CAMERA_SCORE[value]
  return v == null ? null : v
}

/** لون الحالة في الفورم */
export function cameraColor(value: string): string {
  if (value === 'مغلقة') return '#ba1a1a'
  if (value === 'جزئي') return '#d49a35'
  if (value === 'فتحت متأخر') return '#b4762a'
  return '#176b52'
}

export function emptyCameraCounts(): Record<string, number> {
  return CAMERA_STATES.reduce((m, s) => ((m[s] = 0), m), {} as Record<string, number>)
}
