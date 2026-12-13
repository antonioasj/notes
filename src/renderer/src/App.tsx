import { useCallback, useEffect, useState } from 'react'
import type { Folder, NoteSummary } from '@shared/types'
import Sidebar from './components/Sidebar'
import NoteList from './components/NoteList'
import NoteEditor from './components/NoteEditor'
import CalendarView from './calendar/CalendarView'

const api = window.api

export default function App() {
  const [folders, setFolders] = useState<Folder[]>([])
  const [folderId, setFolderId] = useState<number | null>(null) // null = all notes
  const [notes, setNotes] = useState<NoteSummary[]>([])
  const [noteId, setNoteId] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'notes' | 'calendar'>('notes')

  const searching = query.trim().length > 0

  const refreshFolders = useCallback(async () => setFolders(await api.folders.list()), [])

  const refreshNotes = useCallback(async () => {
    setNotes(searching ? await api.notes.search(query) : await api.notes.list(folderId))
  }, [folderId, query, searching])

  useEffect(() => {
    refreshFolders()
  }, [refreshFolders])

  // Also reloads when coming back from the calendar, where daily notes may have changed.
  useEffect(() => {
    if (view !== 'notes') return
    const t = setTimeout(refreshNotes, searching ? 150 : 0)
    return () => clearTimeout(t)
  }, [refreshNotes, searching, view])

  const newNote = useCallback(async () => {
    setQuery('')
    const note = await api.notes.create(folderId)
    setNotes((list) => [{ ...note, snippet: '' }, ...list])
    setNoteId(note.id)
  }, [folderId])

  // Ctrl+N creates a note. In the calendar it creates an event instead.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (view === 'notes' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        newNote()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [newNote, view])

  const onSaved = useCallback(
    (summary: NoteSummary) => {
      if (searching) return
      setNotes((list) => [summary, ...list.filter((n) => n.id !== summary.id)])
    },
    [searching]
  )

  const deleteNote = async (id: number) => {
    await api.notes.remove(id)
    setNotes((list) => list.filter((n) => n.id !== id))
    if (noteId === id) setNoteId(null)
  }

  const deleteFolder = async (id: number) => {
    await api.folders.remove(id)
    await refreshFolders()
    if (folderId === id) setFolderId(null)
    else refreshNotes()
    setNoteId(null)
  }

  const folderName = searching
    ? `Results for “${query.trim()}”`
    : folderId === null
      ? 'All notes'
      : (folders.find((f) => f.id === folderId)?.name ?? '')

  return (
    <div className="flex h-full">
      <Sidebar
        view={view}
        onOpenCalendar={() => {
          setQuery('')
          setView('calendar')
        }}
        folders={folders}
        selectedId={folderId}
        query={query}
        onQueryChange={(q) => {
          setQuery(q)
          if (q) setView('notes')
        }}
        onSelect={(id) => {
          setQuery('')
          setFolderId(id)
          setView('notes')
        }}
        onCreate={async (parentId) => {
          const folder = await api.folders.create('New folder', parentId)
          await refreshFolders()
          return folder.id
        }}
        onRename={async (id, name) => {
          await api.folders.rename(id, name)
          refreshFolders()
        }}
        onDelete={deleteFolder}
      />
      {view === 'calendar' ? (
        <CalendarView />
      ) : (
        <>
          <NoteList
            heading={folderName}
            notes={notes}
            selectedId={noteId}
            onSelect={setNoteId}
            onCreate={newNote}
            onDelete={deleteNote}
            canCreate={!searching}
          />
          <main className="flex min-w-0 flex-1 flex-col">
            {noteId !== null ? (
              <NoteEditor key={noteId} noteId={noteId} onSaved={onSaved} />
            ) : (
              <div className="m-auto text-center text-sm text-zinc-500">
                <p>Select a note or create a new one.</p>
                <p className="mt-1 text-zinc-600">Ctrl+N</p>
              </div>
            )}
          </main>
        </>
      )}
    </div>
  )
}
