import type { CalendarEvent } from '@shared/types'
import { minutesOf } from '@shared/dates'

/** Short events still get this much height, so their title stays readable. */
export const MIN_EVENT_MINUTES = 25

export interface PlacedEvent {
  event: CalendarEvent
  /** Minutes since midnight, clipped to the day. */
  top: number
  bottom: number
  /** Which side-by-side column the event sits in, out of `columns`. */
  column: number
  columns: number
}

/**
 * Places one day's timed events in a time grid. Overlapping events share the
 * width side by side, and each group of overlaps gets as few columns as it needs.
 */
export function layoutDay(events: CalendarEvent[], day: string): PlacedEvent[] {
  const items = events
    .filter((e) => !e.allDay)
    .map((event) => {
      const top = event.start.slice(0, 10) < day ? 0 : minutesOf(event.start)
      const end = event.end.slice(0, 10) > day ? 1440 : minutesOf(event.end)
      return { event, top, bottom: Math.min(1440, Math.max(end, top + MIN_EVENT_MINUTES)), column: 0, columns: 1 }
    })
    .sort((a, b) => a.top - b.top || b.bottom - a.bottom)

  const placed: PlacedEvent[] = []
  let group: PlacedEvent[] = []
  let columnEnds: number[] = []
  let groupEnd = -1

  const closeGroup = () => {
    for (const item of group) item.columns = columnEnds.length
    placed.push(...group)
    group = []
    columnEnds = []
  }

  for (const item of items) {
    if (item.top >= groupEnd) closeGroup()
    let column = columnEnds.findIndex((end) => end <= item.top)
    if (column === -1) column = columnEnds.push(0) - 1
    columnEnds[column] = item.bottom
    item.column = column
    group.push(item)
    groupEnd = Math.max(groupEnd, item.bottom)
  }
  closeGroup()
  return placed
}
