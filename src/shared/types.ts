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
  }
}
