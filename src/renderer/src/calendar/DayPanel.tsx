import { useEffect, useState } from 'react'
import type { CalendarEvent } from '@shared/types'
import NoteEditor from '../components/NoteEditor'
import { eventColors } from './colors'
import { eventTimeLabel, longDate } from './format'

interface Props {
  day: string
  today: string
  events: CalendarEvent[]
  onEdit(event: CalendarEvent): void
  onCreate(): void
  /** Called after a daily note is started, so the calendar can show its dot. */
  onDailyCreated(): void
}

export default function DayPanel(p: Props) {
  // undefined while loading, null when the day has no daily note yet.
  const [dailyId, setDailyId] = useState<number | null | undefined>(undefined)

  useEffect(() => {
    let current = true
    setDailyId(undefined)
    window.api.notes.getDaily(p.day).then((note) => current && setDailyId(note?.id ?? null))
    return () => {
      current = false
    }
  }, [p.day])

  const startDaily = async () => {
    const note = await window.api.notes.createDaily(p.day, longDate(p.day))
    setDailyId(note.id)
    p.onDailyCreated()
  }

  const [weekday, ...rest] = longDate(p.day).split(', ')

  return (
    <aside className="flex w-96 shrink-0 flex-col border-l border-zinc-800 bg-zinc-950/30">
      <header className="px-4 pb-3 pt-4">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
          {weekday}
          {p.day === p.today && <span className="ml-2 text-rose-400">Today</span>}
        </p>
        <h2 className="text-lg font-semibold text-zinc-100">{rest.join(', ') || weekday}</h2>
      </header>

      <section className="max-h-[40%] shrink-0 overflow-y-auto px-2">
        {p.events.length === 0 && <p className="px-2 pb-1 text-xs text-zinc-600">No events.</p>}
        {p.events.map((event) => (
          <button
            key={event.id}
            onClick={() => p.onEdit(event)}
            className="flex w-full items-start gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-zinc-800/60"
          >
            <span className={`mt-1 h-3.5 w-1 shrink-0 rounded-full ${eventColors[event.color].dot}`} />
            <span className="min-w-0">
              <span className="block truncate text-sm text-zinc-100">{event.title}</span>
              <span className="block text-xs text-zinc-500">{eventTimeLabel(event)}</span>
            </span>
          </button>
        ))}
        <button
          onClick={p.onCreate}
          className="mb-2 mt-1 w-full rounded-md px-2 py-1.5 text-left text-xs text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200"
        >
          + Add event
        </button>
      </section>

      <section className="flex min-h-0 flex-1 flex-col border-t border-zinc-800">
        <h3 className="px-4 pt-3 text-xs font-medium uppercase tracking-wide text-zinc-500">Daily note</h3>
        {dailyId === null && (
          <div className="m-auto px-6 text-center">
            <p className="text-sm text-zinc-500">Nothing written for this day yet.</p>
            <button
              onClick={startDaily}
              className="mt-3 rounded-md bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
            >
              Start a daily note
            </button>
          </div>
        )}
        {typeof dailyId === 'number' && (
          <div className="min-h-0 flex-1">
            <NoteEditor key={dailyId} noteId={dailyId} onSaved={() => {}} compact />
          </div>
        )}
      </section>
    </aside>
  )
}
