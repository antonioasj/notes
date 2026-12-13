import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CalendarEvent, EventInput } from '@shared/types'
import { addDays, addMonths, dayKey, monthGrid, occursOn, parseDay, weekDays } from '@shared/dates'
import MonthGrid from './MonthGrid'
import WeekGrid from './WeekGrid'
import DayPanel from './DayPanel'
import EventDialog, { type Draft } from './EventDialog'

type Mode = 'month' | 'week'
const api = window.api

const pad = (n: number) => String(n).padStart(2, '0')

/** A new one-hour event on `day`, starting at `minutes` past midnight. */
function newDraft(day: string, minutes = 9 * 60): Draft {
  const end = Math.min(minutes + 60, 23 * 60 + 59)
  const at = (m: number) => `${day}T${pad(Math.floor(m / 60))}:${pad(m % 60)}`
  return { title: '', start: at(minutes), end: at(end), allDay: false, color: 'sky', details: '' }
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

export default function CalendarView() {
  const [mode, setMode] = useState<Mode>('month')
  const [selected, setSelected] = useState(() => dayKey(new Date()))
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [dailyDays, setDailyDays] = useState<Set<string>>(new Set())
  const [draft, setDraft] = useState<Draft | null>(null)

  const days = useMemo(() => {
    const d = parseDay(selected)
    return (mode === 'month' ? monthGrid(d) : weekDays(d)).map(dayKey)
  }, [mode, selected])
  const from = days[0]
  const to = days[days.length - 1]

  const refresh = useCallback(async () => {
    const [list, daily] = await Promise.all([api.events.list(from, to), api.notes.dailyDays(from, to)])
    setEvents(list)
    setDailyDays(new Set(daily))
  }, [from, to])

  useEffect(() => {
    refresh()
  }, [refresh])

  const step = useCallback(
    (n: number) => {
      const d = parseDay(selected)
      setSelected(dayKey(mode === 'month' ? addMonths(d, n) : addDays(d, 7 * n)))
    },
    [mode, selected]
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (draft || isTyping(e.target) || e.altKey) return
      const key = e.key.toLowerCase()
      if (e.ctrlKey || e.metaKey) {
        if (key === 'n') {
          e.preventDefault()
          setDraft(newDraft(selected))
        }
        return
      }
      if (e.key === 'ArrowLeft') step(-1)
      else if (e.key === 'ArrowRight') step(1)
      else if (key === 't') setSelected(dayKey(new Date()))
      else if (key === 'm') setMode('month')
      else if (key === 'w') setMode('week')
      else if (key === 'n') setDraft(newDraft(selected))
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [draft, selected, step])

  const save = async (d: Draft) => {
    const { id, ...input } = d
    const saved = id === undefined ? await api.events.create(input as EventInput) : await api.events.update(id, input)
    setDraft(null)
    setSelected(saved.start.slice(0, 10))
    refresh()
  }

  const remove = async (id: number) => {
    await api.events.remove(id)
    setDraft(null)
    refresh()
  }

  const today = dayKey(new Date())
  const selectedDate = parseDay(selected)
  const heading =
    mode === 'month'
      ? selectedDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      : weekHeading(parseDay(from), parseDay(to))

  return (
    <div className="flex h-full min-w-0 flex-1">
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-zinc-800 px-4 py-2.5">
          <h1 className="mr-2 min-w-0 truncate text-lg font-semibold capitalize text-zinc-100">{heading}</h1>
          <div className="flex items-center">
            <NavButton title="Previous (←)" onClick={() => step(-1)}>
              ‹
            </NavButton>
            <button
              onClick={() => setSelected(today)}
              title="Today (T)"
              className="rounded-md px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
            >
              Today
            </button>
            <NavButton title="Next (→)" onClick={() => step(1)}>
              ›
            </NavButton>
          </div>
          <div className="ml-auto flex rounded-md bg-zinc-800/70 p-0.5 text-xs">
            {(['month', 'week'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                title={m === 'month' ? 'Month (M)' : 'Week (W)'}
                className={`rounded px-2.5 py-1 capitalize ${
                  mode === m ? 'bg-zinc-600 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            onClick={() => setDraft(newDraft(selected))}
            title="New event (N)"
            className="rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-900 hover:bg-white"
          >
            New event
          </button>
        </header>

        {mode === 'month' ? (
          <MonthGrid
            days={days}
            month={selectedDate.getMonth()}
            selected={selected}
            today={today}
            events={events}
            dailyDays={dailyDays}
            onSelect={setSelected}
            onCreate={(day) => setDraft(newDraft(day))}
            onEdit={setDraft}
          />
        ) : (
          <WeekGrid
            days={days}
            selected={selected}
            today={today}
            events={events}
            dailyDays={dailyDays}
            onSelect={setSelected}
            onCreate={(day, minutes) => setDraft(newDraft(day, minutes))}
            onEdit={setDraft}
          />
        )}
      </section>

      <DayPanel
        day={selected}
        today={today}
        events={events.filter((e) => occursOn(e, selected))}
        onEdit={setDraft}
        onCreate={() => setDraft(newDraft(selected))}
        onDailyCreated={refresh}
      />

      {draft && (
        <EventDialog
          draft={draft}
          onSave={save}
          onDelete={draft.id === undefined ? undefined : () => remove(draft.id!)}
          onClose={() => setDraft(null)}
        />
      )}
    </div>
  )
}

/** "Dec 7 – 13, 2026" or "7–13 Dec 2026", as the system's language writes date ranges. */
function weekHeading(first: Date, last: Date): string {
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).formatRange(
    first,
    last
  )
}

function NavButton(props: { title: string; onClick(): void; children: string }) {
  return (
    <button
      title={props.title}
      onClick={props.onClick}
      className="rounded-md px-2 py-0.5 text-lg leading-none text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
    >
      {props.children}
    </button>
  )
}
