import Database from 'better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import { cleanEvent, createRepository, migrate, openDatabase, type Repository } from '../src/main/db'
import { addMonths, dateTimeKey, dayKey, monthGrid, occursOn, parseDateTime, startOfWeek } from '../src/shared/dates'
import { layoutDay } from '../src/renderer/src/calendar/layout'
import type { CalendarEvent, EventInput } from '../src/shared/types'

const input = (over: Partial<EventInput> = {}): EventInput => ({
  title: 'Meeting',
  start: '2026-12-14T10:00',
  end: '2026-12-14T11:00',
  allDay: false,
  color: 'sky',
  details: '',
  ...over
})

describe('dates', () => {
  it('starts weeks on Monday', () => {
    expect(dayKey(startOfWeek(new Date(2026, 11, 13)))).toBe('2026-12-07') // a Sunday
    expect(dayKey(startOfWeek(new Date(2026, 11, 14)))).toBe('2026-12-14') // a Monday
  })

  it('builds a 6-week month grid that includes the whole month', () => {
    const grid = monthGrid(new Date(2026, 1, 10)).map(dayKey) // February 2026
    expect(grid).toHaveLength(42)
    expect(grid[0]).toBe('2026-01-26')
    expect(grid).toContain('2026-02-28')
  })

  it('clamps month steps to the end of shorter months', () => {
    expect(dayKey(addMonths(new Date(2026, 0, 31), 1))).toBe('2026-02-28')
  })

  it('knows which days an event touches', () => {
    const e = { start: '2026-12-14T22:00', end: '2026-12-15T01:00' }
    expect(['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'].map((d) => occursOn(e, d))).toEqual([
      false,
      true,
      true,
      false
    ])
  })
})

describe('cleanEvent', () => {
  it('fills a blank title and moves an end before the start', () => {
    const e = cleanEvent(input({ title: '  ', end: '2026-12-14T09:00' }))
    expect(e.title).toBe('Untitled event')
    expect(e.end).toBe('2026-12-14T10:00')
  })

  it('stretches all-day events over whole days', () => {
    const e = cleanEvent(input({ allDay: true, end: '2026-12-16T08:00' }))
    expect([e.start, e.end]).toEqual(['2026-12-14T00:00', '2026-12-16T23:59'])
  })

  it('rejects an invalid start and an unknown color', () => {
    expect(() => cleanEvent(input({ start: 'tomorrow' }))).toThrow()
    expect(cleanEvent(input({ color: 'neon' as never })).color).toBe('sky')
  })
})

describe('events', () => {
  let repo: Repository
  beforeEach(() => {
    repo = createRepository(openDatabase(':memory:'))
  })

  it('creates, updates and deletes events', () => {
    const e = repo.createEvent(input())
    expect(e).toMatchObject({ title: 'Meeting', allDay: false })
    expect(repo.updateEvent(e.id, input({ title: 'Lunch', allDay: true })).allDay).toBe(true)
    repo.deleteEvent(e.id)
    expect(repo.listEvents('2026-12-01', '2026-12-31')).toEqual([])
  })

  it('lists events that touch the range, including ones that started before it', () => {
    repo.createEvent(input({ title: 'Before', start: '2026-12-10T10:00', end: '2026-12-10T11:00' }))
    repo.createEvent(input({ title: 'Spans', start: '2026-12-12T22:00', end: '2026-12-14T09:00' }))
    repo.createEvent(input({ title: 'Inside', start: '2026-12-15T09:00', end: '2026-12-15T10:00' }))
    repo.createEvent(input({ title: 'Last day', start: '2026-12-20T23:30', end: '2026-12-20T23:45' }))
    repo.createEvent(input({ title: 'After', start: '2026-12-21T00:00', end: '2026-12-21T01:00' }))

    const titles = repo.listEvents('2026-12-14', '2026-12-20').map((e) => e.title)
    expect(titles).toEqual(['Spans', 'Inside', 'Last day'])
  })

  it('lists all-day events first', () => {
    repo.createEvent(input({ title: 'Timed', start: '2026-12-14T08:00', end: '2026-12-14T09:00' }))
    repo.createEvent(input({ title: 'Holiday', allDay: true }))
    expect(repo.listEvents('2026-12-14', '2026-12-14').map((e) => e.title)).toEqual(['Holiday', 'Timed'])
  })
})

describe('daily notes', () => {
  let repo: Repository
  beforeEach(() => {
    repo = createRepository(openDatabase(':memory:'))
  })

  it('creates one note per day, even if asked twice', () => {
    expect(repo.getDailyNote('2026-12-14')).toBeNull()
    const a = repo.createDailyNote('2026-12-14', 'Monday, 14 December')
    const b = repo.createDailyNote('2026-12-14', 'Another title')
    expect(b.id).toBe(a.id)
    expect(b.title).toBe('Monday, 14 December')
    expect(repo.listNotes(null)).toHaveLength(1)
  })

  it('lists the days that have a daily note', () => {
    repo.createDailyNote('2026-12-01', 'a')
    repo.createDailyNote('2026-12-14', 'b')
    repo.createDailyNote('2027-01-02', 'c')
    expect(repo.dailyDays('2026-12-01', '2026-12-31')).toEqual(['2026-12-01', '2026-12-14'])
  })

  it('is found by search like any note', () => {
    const note = repo.createDailyNote('2026-12-14', 'Monday, 14 December')
    repo.updateNote(note.id, { bodyText: 'called the dentist' })
    expect(repo.search('dentist').map((n) => n.id)).toEqual([note.id])
  })
})

describe('migration', () => {
  it('upgrades a database from the first version without losing notes', () => {
    const db = new Database(':memory:')
    // Run only the first migration, as the phase-1 app did.
    const v1 = createRepositoryAtVersion1(db)
    v1.updateNote(v1.createNote(null).id, { title: 'Old note', bodyText: 'still here' })

    migrate(db)

    const repo = createRepository(db)
    expect(db.pragma('user_version', { simple: true })).toBe(2)
    expect(repo.search('still').map((n) => n.title)).toEqual(['Old note'])
    expect(repo.createEvent(input()).id).toBe(1)
  })
})

/** Migrates to version 1 only, then returns a repository that sticks to version-1 features. */
function createRepositoryAtVersion1(db: Database.Database) {
  migrate(db, 1)
  db.pragma('foreign_keys = ON')
  const now = Date.now()
  return {
    createNote: (folderId: number | null) => ({
      id: Number(
        db.prepare('INSERT INTO notes (folder_id, created_at, updated_at) VALUES (?, ?, ?)').run(folderId, now, now)
          .lastInsertRowid
      )
    }),
    updateNote: (id: number, c: { title: string; bodyText: string }) =>
      db.prepare('UPDATE notes SET title = ?, body_text = ? WHERE id = ?').run(c.title, c.bodyText, id)
  }
}

describe('week layout', () => {
  const ev = (id: number, start: string, end: string, allDay = false): CalendarEvent => ({
    id,
    title: `#${id}`,
    start: `2026-12-14T${start}`,
    end: `2026-12-14T${end}`,
    allDay,
    color: 'sky',
    details: ''
  })

  it('gives events that do not overlap the full width', () => {
    const placed = layoutDay([ev(1, '09:00', '10:00'), ev(2, '10:00', '11:00')], '2026-12-14')
    expect(placed.map((p) => [p.column, p.columns])).toEqual([
      [0, 1],
      [0, 1]
    ])
  })

  it('puts overlapping events side by side', () => {
    const placed = layoutDay(
      [ev(1, '09:00', '11:00'), ev(2, '09:30', '10:00'), ev(3, '10:00', '10:30'), ev(4, '13:00', '14:00')],
      '2026-12-14'
    )
    const byId = Object.fromEntries(placed.map((p) => [p.event.id, [p.column, p.columns]]))
    expect(byId).toEqual({ 1: [0, 2], 2: [1, 2], 3: [1, 2], 4: [0, 1] })
  })

  it('clips events that run past midnight and skips all-day events', () => {
    const late: CalendarEvent = { ...ev(1, '23:00', '23:00'), end: '2026-12-15T02:00' }
    const placed = layoutDay([late, ev(2, '00:00', '23:59', true)], '2026-12-14')
    expect(placed).toHaveLength(1)
    expect([placed[0].top, placed[0].bottom]).toEqual([23 * 60, 1440])
  })
})

describe('parseDateTime', () => {
  it('round-trips with dateTimeKey, across a month end', () => {
    const later = new Date(parseDateTime('2026-12-31T23:30').getTime() + 60 * 60_000)
    expect(dateTimeKey(later)).toBe('2027-01-01T00:30')
  })
})
