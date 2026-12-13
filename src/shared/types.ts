export interface Folder {
  id: number
  parentId: number | null
  name: string
  createdAt: number
}

export interface NoteSummary {
  id: number
  folderId: number | null
  title: string
  snippet: string
  updatedAt: number
}

export interface Note {
  id: number
  folderId: number | null
  title: string
  /** Editor content as HTML. */
  content: string
  createdAt: number
  updatedAt: number
}

export interface NoteUpdate {
  title?: string
  content?: string
  /** Plain-text version of the content, used for search and previews. */
  bodyText?: string
  folderId?: number | null
}

/** The API the preload script exposes to the renderer as `window.api`. */
export interface NotesApi {
  folders: {
    list(): Promise<Folder[]>
    create(name: string, parentId: number | null): Promise<Folder>
    rename(id: number, name: string): Promise<void>
    remove(id: number): Promise<void>
  }
  notes: {
    /** `null` lists every note. */
    list(folderId: number | null): Promise<NoteSummary[]>
    get(id: number): Promise<Note | null>
    create(folderId: number | null): Promise<Note>
    update(id: number, changes: NoteUpdate): Promise<NoteSummary>
    remove(id: number): Promise<void>
    search(query: string): Promise<NoteSummary[]>
    /** The daily note for a day ("YYYY-MM-DD"), or null if none was started. */
    getDaily(day: string): Promise<Note | null>
    /** Returns the day's daily note, creating it with this title if needed. */
    createDaily(day: string, title: string): Promise<Note>
    /** Days between `from` and `to` (inclusive) that have a daily note. */
    dailyDays(from: string, to: string): Promise<string[]>
  }
  events: {
    /** Events touching any day from `from` to `to` (inclusive, "YYYY-MM-DD"). */
    list(from: string, to: string): Promise<CalendarEvent[]>
    create(input: EventInput): Promise<CalendarEvent>
    update(id: number, input: EventInput): Promise<CalendarEvent>
    remove(id: number): Promise<void>
  }
}

export const EVENT_COLORS = ['sky', 'emerald', 'amber', 'rose', 'violet'] as const
export type EventColor = (typeof EVENT_COLORS)[number]

export interface CalendarEvent {
  id: number
  title: string
  /** Local date and time, "YYYY-MM-DDTHH:mm". All-day events run from T00:00 to T23:59. */
  start: string
  end: string
  allDay: boolean
  color: EventColor
  details: string
}

export type EventInput = Omit<CalendarEvent, 'id'>
