/**
 * Calendar dates are plain local strings: days are "YYYY-MM-DD" and times are
 * "YYYY-MM-DDTHH:mm". They sort correctly as text and never shift between time zones.
 */

const pad = (n: number) => String(n).padStart(2, '0')

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function dateTimeKey(d: Date): string {
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Local midnight of a "YYYY-MM-DD" day. */
export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
}

/** Same day of the month, n months away, clamped to the month's length (31 Jan + 1 → 28/29 Feb). */
export function addMonths(d: Date, n: number): Date {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate()
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last))
}

/** Weeks start on Monday. */
export function startOfWeek(d: Date): Date {
  return addDays(d, -((d.getDay() + 6) % 7))
}

export function weekDays(d: Date): Date[] {
  const first = startOfWeek(d)
  return Array.from({ length: 7 }, (_, i) => addDays(first, i))
}

/** The 6 × 7 days shown in a month view: from the Monday on or before the 1st. */
export function monthGrid(d: Date): Date[] {
  const first = startOfWeek(new Date(d.getFullYear(), d.getMonth(), 1))
  return Array.from({ length: 42 }, (_, i) => addDays(first, i))
}

/** Minutes since midnight of a "YYYY-MM-DDTHH:mm" value. */
export function minutesOf(dateTime: string): number {
  return Number(dateTime.slice(11, 13)) * 60 + Number(dateTime.slice(14, 16))
}

/** Whether an event (start/end as "YYYY-MM-DDTHH:mm") touches a "YYYY-MM-DD" day. */
export function occursOn(event: { start: string; end: string }, day: string): boolean {
  return event.start.slice(0, 10) <= day && event.end.slice(0, 10) >= day
}

export const DAY = /^\d{4}-\d{2}-\d{2}$/
export const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

/** Local time of a "YYYY-MM-DDTHH:mm" value. */
export function parseDateTime(key: string): Date {
  const d = parseDay(key.slice(0, 10))
  d.setHours(Number(key.slice(11, 13)), Number(key.slice(14, 16)))
  return d
}
