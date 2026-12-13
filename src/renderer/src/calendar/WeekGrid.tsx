import { useEffect, useRef, useState } from 'react'
import type { CalendarEvent } from '@shared/types'
import { minutesOf, dateTimeKey, occursOn, parseDay } from '@shared/dates'
import { eventColors } from './colors'
import { hourLabel, timeOf, weekdayNames } from './format'
import { layoutDay } from './layout'

/** Height of one hour, in pixels. */
const HOUR = 48
const COLUMNS = 'grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]'

interface Props {
  days: string[]
  selected: string
  today: string
  events: CalendarEvent[]
  dailyDays: Set<string>
  onSelect(day: string): void
  onCreate(day: string, minutes: number): void
  onEdit(event: CalendarEvent): void
}

/** The current local time, updated every minute. */
function useNow(): string {
  const [now, setNow] = useState(() => dateTimeKey(new Date()))
  useEffect(() => {
    const t = setInterval(() => setNow(dateTimeKey(new Date())), 30_000)
    return () => clearInterval(t)
  }, [])
  return now
}

export default function WeekGrid(p: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const now = useNow()
  const names = weekdayNames()

  // Open on the working day rather than at midnight.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 7 * HOUR })
  }, [])

  const allDay = (day: string) => p.events.filter((e) => e.allDay && occursOn(e, day))
  const hasAllDay = p.days.some((d) => allDay(d).length > 0)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={`grid ${COLUMNS} border-b border-zinc-800`}>
        <div />
        {p.days.map((day, i) => {
          const isToday = day === p.today
          return (
            <button
              key={day}
              onClick={() => p.onSelect(day)}
              className={`flex items-center justify-center gap-1.5 py-2 text-xs ${
                day === p.selected ? 'bg-zinc-800/60' : 'hover:bg-zinc-800/30'
              }`}
            >
              <span className="uppercase tracking-wide text-zinc-500">{names[i]}</span>
              <span
                className={`flex h-6 min-w-6 items-center justify-center rounded-full ${
                  isToday ? 'bg-rose-500 font-semibold text-white' : 'text-zinc-200'
                }`}
              >
                {parseDay(day).getDate()}
              </span>
              {p.dailyDays.has(day) && (
                <span title="Has a daily note" className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
              )}
            </button>
          )
        })}
      </div>

      {hasAllDay && (
        <div className={`grid ${COLUMNS} border-b border-zinc-800`}>
          <div className="px-2 py-1 text-right text-[10px] text-zinc-500">all day</div>
          {p.days.map((day) => (
            <div key={day} className="flex min-w-0 flex-col gap-0.5 border-l border-zinc-800/80 p-0.5">
              {allDay(day).map((event) => (
                <button
                  key={event.id}
                  onClick={() => p.onEdit(event)}
                  className={`truncate rounded px-1.5 py-0.5 text-left text-[11px] ${eventColors[event.color].chip}`}
                >
                  {event.title}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
        <div className={`grid ${COLUMNS}`} style={{ height: 24 * HOUR }}>
          <div className="relative">
            {Array.from({ length: 23 }, (_, h) => (
              <span
                key={h}
                className="absolute right-2 -translate-y-1/2 text-[10px] text-zinc-500"
                style={{ top: (h + 1) * HOUR }}
              >
                {hourLabel(h + 1)}
              </span>
            ))}
          </div>

          {p.days.map((day) => (
            <div
              key={day}
              onClick={(e) => {
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top
                const minutes = Math.min(23 * 60, Math.floor(((y / HOUR) * 60) / 30) * 30)
                p.onCreate(day, minutes)
              }}
              className="relative border-l border-zinc-800/80"
              style={{
                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR - 1}px, rgb(39 39 42 / 0.8) ${HOUR - 1}px ${HOUR}px)`
              }}
              title="Click to add an event"
            >
              {layoutDay(
                p.events.filter((e) => occursOn(e, day)),
                day
              ).map(({ event, top, bottom, column, columns }) => (
                <button
                  key={event.id}
                  onClick={(e) => {
                    e.stopPropagation()
                    p.onEdit(event)
                  }}
                  title={`${event.title}\n${timeOf(event.start)} – ${timeOf(event.end)}`}
                  className={`absolute overflow-hidden rounded border-l-2 px-1.5 py-0.5 text-left text-[11px] leading-tight ${
                    eventColors[event.color].block
                  }`}
                  style={{
                    top: (top / 60) * HOUR + 1,
                    height: ((bottom - top) / 60) * HOUR - 2,
                    left: `calc(${(column / columns) * 100}% + 2px)`,
                    width: `calc(${100 / columns}% - 4px)`
                  }}
                >
                  <span className="block truncate font-medium">{event.title}</span>
                  {bottom - top >= 45 && <span className="block truncate opacity-70">{timeOf(event.start)}</span>}
                </button>
              ))}

              {day === p.today && (
                <div
                  className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-rose-500"
                  style={{ top: (minutesOf(now) / 60) * HOUR }}
                >
                  <span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-rose-500" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
