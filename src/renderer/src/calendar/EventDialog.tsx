import { useEffect, useRef, useState } from 'react'
import { EVENT_COLORS, type EventColor, type EventInput } from '@shared/types'
import { dateTimeKey, parseDateTime } from '@shared/dates'
import { eventColors } from './colors'

export type Draft = EventInput & { id?: number }

interface Props {
  draft: Draft
  onSave(draft: Draft): void
  /** Only given for events that already exist. */
  onDelete?(): void
  onClose(): void
}

const field =
  'rounded-md bg-zinc-800 px-2.5 py-1.5 text-sm text-zinc-100 outline-none focus:ring-1 focus:ring-zinc-500 [color-scheme:dark]'

export default function EventDialog({ draft, onSave, onDelete, onClose }: Props) {
  const [title, setTitle] = useState(draft.title)
  const [allDay, setAllDay] = useState(draft.allDay)
  const [startDay, setStartDay] = useState(draft.start.slice(0, 10))
  const [startTime, setStartTime] = useState(draft.start.slice(11, 16))
  const [endDay, setEndDay] = useState(draft.end.slice(0, 10))
  const [endTime, setEndTime] = useState(draft.end.slice(11, 16))
  const [color, setColor] = useState<EventColor>(draft.color)
  const [details, setDetails] = useState(draft.details)
  const [error, setError] = useState('')
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => titleRef.current?.focus(), [])

  const submit = () => {
    if (!startDay || !endDay || (!allDay && (!startTime || !endTime))) return setError('Fill in the dates and times.')
    const start = `${startDay}T${allDay ? '00:00' : startTime}`
    const end = `${endDay}T${allDay ? '23:59' : endTime}`
    if (end < start) return setError('The event ends before it starts.')
    onSave({ id: draft.id, title, start, end, allDay, color, details })
  }

  // Moving the start moves the end with it, so the event keeps its length.
  const moveStart = (day: string, time: string) => {
    if (day && time && startTime && endDay && endTime) {
      const length =
        parseDateTime(`${endDay}T${endTime}`).getTime() - parseDateTime(`${startDay}T${startTime}`).getTime()
      const newEnd = dateTimeKey(new Date(parseDateTime(`${day}T${time}`).getTime() + Math.max(0, length)))
      setEndDay(newEnd.slice(0, 10))
      setEndTime(newEnd.slice(11, 16))
    } else if (day && endDay < day) {
      setEndDay(day)
    }
    setStartDay(day)
    setStartTime(time)
  }

  return (
    <div
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit()
        }}
        className="w-[26rem] rounded-xl border border-zinc-700 bg-zinc-900 p-5 shadow-2xl"
      >
        <input
          ref={titleRef}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={draft.id === undefined ? 'New event' : 'Untitled event'}
          className="w-full bg-transparent text-lg font-semibold text-zinc-100 outline-none placeholder:text-zinc-600"
        />

        <label className="mt-4 flex w-fit items-center gap-2 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            className="accent-zinc-300"
          />
          All day
        </label>

        <div className="mt-3 grid grid-cols-[3.5rem_1fr_auto] items-center gap-2 text-sm">
          <span className="text-zinc-500">Starts</span>
          <input
            type="date"
            value={startDay}
            onChange={(e) => moveStart(e.target.value, startTime)}
            className={field}
          />
          {allDay ? (
            <span />
          ) : (
            <input
              type="time"
              value={startTime}
              onChange={(e) => moveStart(startDay, e.target.value)}
              className={field}
            />
          )}
          <span className="text-zinc-500">Ends</span>
          <input
            type="date"
            value={endDay}
            min={startDay}
            onChange={(e) => setEndDay(e.target.value)}
            className={field}
          />
          {allDay ? (
            <span />
          ) : (
            <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={field} />
          )}
        </div>

        <div className="mt-4 flex gap-2">
          {EVENT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              title={c}
              onClick={() => setColor(c)}
              className={`h-5 w-5 rounded-full ${eventColors[c].swatch} ${
                color === c ? 'ring-2 ring-zinc-100 ring-offset-2 ring-offset-zinc-900' : 'opacity-60 hover:opacity-100'
              }`}
            />
          ))}
        </div>

        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Details"
          rows={3}
          className={`${field} mt-4 w-full resize-none`}
        />

        {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}

        <div className="mt-4 flex items-center gap-2">
          {onDelete && (
            <button
              type="button"
              onClick={() => confirm('Delete this event?') && onDelete()}
              className="rounded-md px-3 py-1.5 text-sm text-rose-400 hover:bg-rose-500/10"
            >
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-md px-3 py-1.5 text-sm text-zinc-400 hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            title="Ctrl+Enter"
            className="rounded-md bg-zinc-100 px-3 py-1.5 text-sm font-medium text-zinc-900 hover:bg-white"
          >
            Save
          </button>
        </div>
      </form>
    </div>
  )
}
