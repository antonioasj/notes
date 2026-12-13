import type { CalendarEvent } from '@shared/types'
import { parseDateTime, parseDay } from '@shared/dates'

/** "14:30" or "2:30 PM", following the system's clock format. */
export const timeOf = (dateTime: string) =>
  parseDateTime(dateTime).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

/** "14" or "2 PM", for the hour labels of the week view. */
export const hourLabel = (hour: number) => new Date(2000, 0, 1, hour).toLocaleTimeString(undefined, { hour: 'numeric' })

/** "09:00 – 10:30", "All day", or with dates when the event spans several days. */
export function eventTimeLabel(e: CalendarEvent): string {
  const startDay = e.start.slice(0, 10)
  const endDay = e.end.slice(0, 10)
  const short = (day: string) => parseDay(day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  if (e.allDay) return startDay === endDay ? 'All day' : `${short(startDay)} – ${short(endDay)}`
  if (startDay === endDay) return `${timeOf(e.start)} – ${timeOf(e.end)}`
  return `${short(startDay)} ${timeOf(e.start)} – ${short(endDay)} ${timeOf(e.end)}`
}

export const longDate = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** Mon, Tue, … in the user's language, starting on Monday. */
export const weekdayNames = (style: 'short' | 'narrow' = 'short') =>
  Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(undefined, { weekday: style }))
