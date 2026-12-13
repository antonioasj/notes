import type { NoteSummary } from '@shared/types'
import { formatUpdated } from '../format'

interface Props {
  heading: string
  notes: NoteSummary[]
  selectedId: number | null
  canCreate: boolean
  onSelect(id: number): void
  onCreate(): void
  onDelete(id: number): void
}

export default function NoteList(p: Props) {
  return (
    <section className="flex w-72 shrink-0 flex-col border-r border-zinc-800">
      <header className="flex items-center justify-between gap-2 px-4 py-3">
        <h2 className="truncate text-sm font-semibold text-zinc-100">{p.heading}</h2>
        {p.canCreate && (
          <button
            onClick={p.onCreate}
            title="New note (Ctrl+N)"
            className="shrink-0 rounded-md bg-zinc-800 px-2 py-1 text-xs text-zinc-200 hover:bg-zinc-700"
          >
            New note
          </button>
        )}
      </header>

      <ul className="flex-1 overflow-y-auto px-2 pb-3">
        {p.notes.length === 0 && (
          <li className="px-2 py-6 text-center text-xs text-zinc-600">
            {p.canCreate ? 'No notes here yet.' : 'Nothing found.'}
          </li>
        )}
        {p.notes.map((note) => (
          <li
            key={note.id}
            onClick={() => p.onSelect(note.id)}
            className={`group mb-0.5 cursor-default rounded-md px-3 py-2 ${
              p.selectedId === note.id ? 'bg-zinc-800' : 'hover:bg-zinc-800/50'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className={`truncate text-sm font-medium ${note.title ? 'text-zinc-100' : 'text-zinc-500'}`}>
                {note.title || 'Untitled'}
              </span>
              <span className="shrink-0 text-[11px] text-zinc-500 group-hover:hidden">
                {formatUpdated(note.updatedAt)}
              </span>
              <button
                title="Delete note"
                onClick={(e) => {
                  e.stopPropagation()
                  if (confirm(`Delete “${note.title || 'Untitled'}”?`)) p.onDelete(note.id)
                }}
                className="hidden shrink-0 rounded px-1 text-xs leading-none text-zinc-500 hover:bg-zinc-700 hover:text-zinc-100 group-hover:block"
              >
                ×
              </button>
            </div>
            <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-zinc-500">{note.snippet || 'No content'}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
