import type { InputHTMLAttributes } from 'react'

/**
 * Native date input with an Egyptian locale so the day comes before the month
 * (14/12/2026 instead of 12/14/2026). Use this instead of a bare
 * `<input type="date" />` anywhere the date is shown to a user.
 */
export default function DateField({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input type="date" lang="ar-EG" dir="ltr" className={className} {...rest} />
}
