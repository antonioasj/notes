import Database from 'better-sqlite3'
import {
  EVENT_COLORS,
  type CalendarEvent,
  type EventInput,
  type Folder,
  type Note,
  type NoteSummary,
  type NoteUpdate
} from '@shared/types'
import { DATE_TIME, DAY } from '@shared/dates'

type DB = Database.Database

/** Each entry upgrades the schema by one version. Never edit an old entry: add a new one. */
const migrations: string[] = [
  `
  CREATE TABLE folders (
    id         INTEGER PRIMARY KEY,
    parent_id  INTEGER REFERENCES folders(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE notes (
    id         INTEGER PRIMARY KEY,
    folder_id  INTEGER REFERENCES folders(id) ON DELETE CASCADE,
    title      TEXT NOT NULL DEFAULT '',
    content    TEXT NOT NULL DEFAULT '',
    body_text  TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX notes_by_folder ON notes(folder_id, updated_at DESC);

  CREATE VIRTUAL TABLE notes_fts USING fts5(
    title, body_text,
    content='notes', content_rowid='id',
    tokenize='unicode61 remove_diacritics 2'
  );
  CREATE TRIGGER notes_ai AFTER INSERT ON notes BEGIN
    INSERT INTO notes_fts(rowid, title, body_text) VALUES (new.id, new.title, new.body_text);
  END;
  CREATE TRIGGER notes_ad AFTER DELETE ON notes BEGIN
    INSERT INTO notes_fts(notes_fts, rowid, title, body_text) VALUES ('delete', old.id, old.title, old.body_text);
  END;
  CREATE TRIGGER notes_au AFTER UPDATE OF title, body_text ON notes BEGIN
    INSERT INTO notes_fts(notes_fts, rowid, title, body_text) VALUES ('delete', old.id, old.title, old.body_text);
    INSERT INTO notes_fts(rowid, title, body_text) VALUES (new.id, new.title, new.body_text);
  END;
  `,
  `
  ALTER TABLE notes ADD COLUMN daily_date TEXT;
  CREATE UNIQUE INDEX notes_by_daily_date ON notes(daily_date) WHERE daily_date IS NOT NULL;

  CREATE TABLE events (
    id         INTEGER PRIMARY KEY,
    title      TEXT NOT NULL,
    start_at   TEXT NOT NULL,
    end_at     TEXT NOT NULL,
    all_day    INTEGER NOT NULL DEFAULT 0,
    color      TEXT NOT NULL DEFAULT 'sky',
    details    TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX events_by_start ON events(start_at);
  `
]

export function openDatabase(file: string): DB {
  const db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate(db)
  return db
}

/** Upgrades the schema to `upTo` (by default the latest version). */
export function migrate(db: DB, upTo = migrations.length): void {
  const current = db.pragma('user_version', { simple: true }) as number
  for (let v = current; v < upTo; v++) {
    db.transaction(() => {
      db.exec(migrations[v])
      db.pragma(`user_version = ${v + 1}`)
    })()
  }
}

/** Turns what the user typed into a safe FTS5 prefix query: every word must match. */
export function toFtsQuery(input: string): string | null {
  const words = input.match(/[\p{L}\p{N}_]+/gu)
  if (!words) return null
  return words.map((w) => `"${w}"*`).join(' ')
}

/** Checks and tidies an event before it is saved. */
export function cleanEvent(input: EventInput): EventInput {
  if (!DATE_TIME.test(input.start)) throw new Error(`Invalid event start: ${input.start}`)
  let start = input.start
  let end = DATE_TIME.test(input.end) && input.end >= start ? input.end : start
  if (input.allDay) {
    start = `${start.slice(0, 10)}T00:00`
    end = `${end.slice(0, 10)}T23:59`
  }
  return {
    title: input.title.trim() || 'Untitled event',
    start,
    end,
    allDay: !!input.allDay,
    color: EVENT_COLORS.includes(input.color) ? input.color : 'sky',
    details: input.details ?? ''
  }
}

const summaryColumns = `
  n.id, n.folder_id AS folderId, n.title, substr(n.body_text, 1, 160) AS snippet, n.updated_at AS updatedAt`

export function createRepository(db: DB) {
  const now = () => Date.now()

  const q = {
    folders: db.prepare(
      'SELECT id, parent_id AS parentId, name, created_at AS createdAt FROM folders ORDER BY name COLLATE NOCASE'
    ),
    insertFolder: db.prepare('INSERT INTO folders (parent_id, name, created_at) VALUES (?, ?, ?)'),
    renameFolder: db.prepare('UPDATE folders SET name = ? WHERE id = ?'),
    deleteFolder: db.prepare('DELETE FROM folders WHERE id = ?'),
    allNotes: db.prepare(`SELECT ${summaryColumns} FROM notes n ORDER BY n.updated_at DESC`),
    notesInFolder: db.prepare(`SELECT ${summaryColumns} FROM notes n WHERE n.folder_id = ? ORDER BY n.updated_at DESC`),
    summary: db.prepare(`SELECT ${summaryColumns} FROM notes n WHERE n.id = ?`),
    note: db.prepare(
      `SELECT id, folder_id AS folderId, title, content, created_at AS createdAt, updated_at AS updatedAt
       FROM notes WHERE id = ?`
    ),
    insertNote: db.prepare('INSERT INTO notes (folder_id, created_at, updated_at) VALUES (?, ?, ?)'),
    deleteNote: db.prepare('DELETE FROM notes WHERE id = ?'),
    daily: db.prepare(
      `SELECT id, folder_id AS folderId, title, content, created_at AS createdAt, updated_at AS updatedAt
       FROM notes WHERE daily_date = ?`
    ),
    insertDaily: db.prepare(
      'INSERT OR IGNORE INTO notes (title, daily_date, created_at, updated_at) VALUES (?, ?, ?, ?)'
    ),
    dailyDays: db.prepare('SELECT daily_date AS day FROM notes WHERE daily_date BETWEEN ? AND ? ORDER BY daily_date'),
    events: db.prepare(
      `SELECT id, title, start_at AS start, end_at AS "end", all_day AS allDay, color, details
       FROM events WHERE start_at < ? AND end_at >= ? ORDER BY all_day DESC, start_at, id`
    ),
    event: db.prepare(
      `SELECT id, title, start_at AS start, end_at AS "end", all_day AS allDay, color, details
       FROM events WHERE id = ?`
    ),
    insertEvent: db.prepare(
      `INSERT INTO events (title, start_at, end_at, all_day, color, details, created_at, updated_at)
       VALUES (@title, @start, @end, @allDay, @color, @details, @now, @now)`
    ),
    updateEvent: db.prepare(
      `UPDATE events SET title = @title, start_at = @start, end_at = @end, all_day = @allDay,
         color = @color, details = @details, updated_at = @now WHERE id = @id`
    ),
    deleteEvent: db.prepare('DELETE FROM events WHERE id = ?'),
    search: db.prepare(
      `SELECT n.id, n.folder_id AS folderId, n.title,
              snippet(notes_fts, 1, '', '', '…', 16) AS snippet, n.updated_at AS updatedAt
       FROM notes_fts JOIN notes n ON n.id = notes_fts.rowid
       WHERE notes_fts MATCH ? ORDER BY rank LIMIT 50`
    )
  }

  const getNote = (id: number) => (q.note.get(id) as Note | undefined) ?? null

  type EventRow = Omit<CalendarEvent, 'allDay'> & { allDay: number }
  const toEvent = (row: EventRow): CalendarEvent => ({ ...row, allDay: row.allDay === 1 })
  const getEvent = (id: number) => toEvent(q.event.get(id) as EventRow)
  const eventParams = (input: EventInput) => {
    const e = cleanEvent(input)
    return { ...e, allDay: e.allDay ? 1 : 0, now: now() }
  }
  const checkDay = (day: string) => {
    if (!DAY.test(day)) throw new Error(`Invalid day: ${day}`)
  }

  return {
    listFolders: () => q.folders.all() as Folder[],

    createFolder(name: string, parentId: number | null): Folder {
      const createdAt = now()
      const { lastInsertRowid } = q.insertFolder.run(parentId, name.trim() || 'Untitled', createdAt)
      return { id: Number(lastInsertRowid), parentId, name: name.trim() || 'Untitled', createdAt }
    },

    renameFolder(id: number, name: string): void {
      if (name.trim()) q.renameFolder.run(name.trim(), id)
    },

    /** Deletes the folder, its subfolders and every note in them. */
    deleteFolder(id: number): void {
      q.deleteFolder.run(id)
    },

    listNotes(folderId: number | null): NoteSummary[] {
      return (folderId === null ? q.allNotes.all() : q.notesInFolder.all(folderId)) as NoteSummary[]
    },

    getNote,

    createNote(folderId: number | null): Note {
      const t = now()
      const { lastInsertRowid } = q.insertNote.run(folderId, t, t)
      return getNote(Number(lastInsertRowid))!
    },

    updateNote(id: number, changes: NoteUpdate): NoteSummary {
      const columns: Record<string, unknown> = {
        title: changes.title,
        content: changes.content,
        body_text: changes.bodyText,
        folder_id: changes.folderId
      }
      const set = Object.entries(columns).filter(([, v]) => v !== undefined)
      if (set.length > 0) {
        const sql = `UPDATE notes SET ${set.map(([k]) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`
        db.prepare(sql).run(...set.map(([, v]) => v), now(), id)
      }
      return q.summary.get(id) as NoteSummary
    },

    deleteNote(id: number): void {
      q.deleteNote.run(id)
    },

    getDailyNote(day: string): Note | null {
      checkDay(day)
      return (q.daily.get(day) as Note | undefined) ?? null
    },

    /** Safe to call twice for the same day: the second call returns the existing note. */
    createDailyNote(day: string, title: string): Note {
      checkDay(day)
      const t = now()
      q.insertDaily.run(title, day, t, t)
      return q.daily.get(day) as Note
    },

    dailyDays(from: string, to: string): string[] {
      return (q.dailyDays.all(from, to) as { day: string }[]).map((r) => r.day)
    },

    /** Events that touch any day from `from` to `to`, both inclusive. */
    listEvents(from: string, to: string): CalendarEvent[] {
      checkDay(from)
      checkDay(to)
      // Ends on or after the first day's start, and starts before the day after `to`.
      return (q.events.all(`${to}T99:99`, `${from}T00:00`) as EventRow[]).map(toEvent)
    },

    createEvent(input: EventInput): CalendarEvent {
      const { lastInsertRowid } = q.insertEvent.run(eventParams(input))
      return getEvent(Number(lastInsertRowid))
    },

    updateEvent(id: number, input: EventInput): CalendarEvent {
      q.updateEvent.run({ ...eventParams(input), id })
      return getEvent(id)
    },

    deleteEvent(id: number): void {
      q.deleteEvent.run(id)
    },

    search(input: string): NoteSummary[] {
      const query = toFtsQuery(input)
      return query ? (q.search.all(query) as NoteSummary[]) : []
    }
  }
}

export type Repository = ReturnType<typeof createRepository>
