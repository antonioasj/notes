const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

/** "14:05" today, "Mon" this week, otherwise "12 Dec" or "12 Dec 2025". */
export function formatUpdated(ms: number): string {
  const d = new Date(ms)
  const now = new Date()
  if (sameDay(d, now)) return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  if (now.getTime() - ms < 6 * 86_400_000) return d.toLocaleDateString(undefined, { weekday: 'short' })
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric'
  })
}
