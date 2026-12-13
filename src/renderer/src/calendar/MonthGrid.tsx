import type { CalendarEvent } from '@shared/types'
import { occursOn, parseDay } from '@shared/dates'
import { eventColors } from './colors'
import { timeOf, weekdayNames } from './format'

const MAX_CHIPS = 4

interface Props {
  days: string[]
  month: number
  selected: string
  today: string
  events: CalendarEvent[]
  dailyDays: Set<string>
  onSelect(day: string): void
  onCreate(day: string): void
  onEdit(event: CalendarEvent): void
}

export default function MonthGrid(p: Props) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid grid-cols-7 border-b border-zinc-800 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
        {weekdayNames().map((name) => (
          <div key={name} className="px-2 py-1.5">
            {name}
          </div>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6">
        {p.days.map((day) => {
          const date = parseDay(day)
          const dayEvents = p.events.filter((e) => occursOn(e, day))
          const hidden = dayEvents.length - MAX_CHIPS
          const isToday = day === p.today
          const isSelected = day === p.selected
          return (
            <div
              key={day}
              onClick={() => p.onSelect(day)}
              onDoubleClick={() => p.onCreate(day)}
              className={`flex min-h-0 flex-col gap-0.5 overflow-hidden border-b border-r border-zinc-800/80 p-1 ${
                isSelected ? 'bg-zinc-800/60' : 'hover:bg-zinc-800/30'
              } ${date.getMonth() === p.month ? '' : 'opacity-40'}`}
            >
              <div className="flex items-center gap-1 px-1">
                <span
                  className={`flex h-6 min-w-6 items-center justify-center rounded-full text-xs ${
                    isToday ? 'bg-rose-500 font-semibold text-white' : 'text-zinc-300'
                  }`}
                >
                  {date.getDate()}
                </span>
                {p.dailyDays.has(day) && (
                  <span title="Has a daily note" className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
                )}
              </div>

              {dayEvents.slice(0, hidden > 0 ? MAX_CHIPS - 1 : MAX_CHIPS).map((event) => (
                <button
                  key={event.id}
                  onClick={(e) => {
                    e.stopPropagation()
                    p.onEdit(event)
                  }}
                  onDoubleClick={(e) => e.stopPropagation()}
                  className={`flex min-w-0 items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-left text-[11px] ${
                    event.allDay ? eventColors[event.color].chip : 'text-zinc-300 hover:bg-zinc-700/60'
                  }`}
                >
                  {!event.allDay && (
                    <>
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${eventColors[event.color].dot}`} />
                      <span className="shrink-0 text-zinc-500">
                        {event.start.slice(0, 10) === day ? timeOf(event.start) : '…'}
                      </span>
                    </>
                  )}
                  <span className="truncate">{event.title}</span>
                </button>
              ))}
              {hidden > 0 && <span className="px-1.5 text-[11px] text-zinc-500">{hidden + 1} more</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
