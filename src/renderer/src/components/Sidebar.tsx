import { useMemo, useState } from 'react'
import type { Folder } from '@shared/types'

interface Props {
  view: 'notes' | 'calendar'
  onOpenCalendar(): void
  folders: Folder[]
  selectedId: number | null
  query: string
  onQueryChange(query: string): void
  onSelect(id: number | null): void
  /** Creates a folder and resolves to its id, so it can be renamed straight away. */
  onCreate(parentId: number | null): Promise<number>
  onRename(id: number, name: string): void
  onDelete(id: number): void
}

export default function Sidebar(props: Props) {
  const { folders, query, onQueryChange, onSelect, onCreate } = props
  // Nothing in the folder list is highlighted while the calendar is open.
  const selectedId = props.view === 'notes' ? props.selectedId : undefined
  const [editingId, setEditingId] = useState<number | null>(null)
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set())

  const children = useMemo(() => {
    const map = new Map<number | null, Folder[]>()
    for (const f of folders) map.set(f.parentId, [...(map.get(f.parentId) ?? []), f])
    return map
  }, [folders])

  const create = async (parentId: number | null) => {
    const id = await onCreate(parentId)
    if (parentId !== null) setCollapsed((s) => (s.delete(parentId), new Set(s)))
    setEditingId(id)
    onSelect(id)
  }

  const toggle = (id: number) =>
    setCollapsed((s) => {
      const next = new Set(s)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  const renderTree = (parentId: number | null, depth: number) =>
    (children.get(parentId) ?? []).map((folder) => {
      const kids = children.get(folder.id)
      const open = !collapsed.has(folder.id)
      return (
        <div key={folder.id}>
          <FolderRow
            folder={folder}
            depth={depth}
            selected={selectedId === folder.id && !query}
            hasChildren={!!kids}
            open={open}
            editing={editingId === folder.id}
            onToggle={() => toggle(folder.id)}
            onSelect={() => onSelect(folder.id)}
            onStartEdit={() => setEditingId(folder.id)}
            onRename={(name) => {
              setEditingId(null)
              props.onRename(folder.id, name)
            }}
            onAddChild={() => create(folder.id)}
            onDelete={() => {
              if (confirm(`Delete “${folder.name}”, its subfolders and every note in them?`)) {
                props.onDelete(folder.id)
              }
            }}
          />
          {kids && open && renderTree(folder.id, depth + 1)}
        </div>
      )
    })

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-zinc-800 bg-zinc-950/60">
      <div className="p-3">
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && onQueryChange('')}
          placeholder="Search notes"
          className="w-full rounded-md bg-zinc-800/80 px-3 py-1.5 text-sm placeholder:text-zinc-500 outline-none focus:ring-1 focus:ring-zinc-600"
        />
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-3 text-sm">
        <button
          onClick={props.onOpenCalendar}
          className={`mb-0.5 w-full rounded-md px-2 py-1.5 text-left ${
            props.view === 'calendar' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:bg-zinc-800/50'
          }`}
        >
          Calendar
        </button>
        <button
          onClick={() => onSelect(null)}
          className={`mb-3 w-full rounded-md px-2 py-1.5 text-left ${
            selectedId === null && !query ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:bg-zinc-800/50'
          }`}
        >
          All notes
        </button>

        <div className="group mb-1 flex items-center justify-between px-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
          Folders
          <button
            onClick={() => create(null)}
            title="New folder"
            className="rounded px-1 text-base leading-none hover:bg-zinc-800 hover:text-zinc-200"
          >
            +
          </button>
        </div>
        {folders.length === 0 && <p className="px-2 py-1 text-xs text-zinc-600">No folders yet.</p>}
        {renderTree(null, 0)}
      </nav>
    </aside>
  )
}

interface RowProps {
  folder: Folder
  depth: number
  selected: boolean
  hasChildren: boolean
  open: boolean
  editing: boolean
  onToggle(): void
  onSelect(): void
  onStartEdit(): void
  onRename(name: string): void
  onAddChild(): void
  onDelete(): void
}

function FolderRow(p: RowProps) {
  return (
    <div
      onClick={p.onSelect}
      onDoubleClick={p.onStartEdit}
      style={{ paddingLeft: 4 + p.depth * 14 }}
      className={`group flex cursor-default items-center gap-1 rounded-md py-1 pr-1 ${
        p.selected ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:bg-zinc-800/50'
      }`}
    >
      <button
        onClick={(e) => {
          e.stopPropagation()
          p.onToggle()
        }}
        className={`w-4 text-[10px] text-zinc-500 ${p.hasChildren ? '' : 'invisible'}`}
      >
        {p.open ? '▾' : '▸'}
      </button>

      {p.editing ? (
        <input
          autoFocus
          defaultValue={p.folder.name}
          onFocus={(e) => e.target.select()}
          onClick={(e) => e.stopPropagation()}
          onBlur={(e) => p.onRename(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') p.onRename(p.folder.name)
          }}
          className="min-w-0 flex-1 rounded bg-zinc-900 px-1 text-zinc-100 outline-none ring-1 ring-zinc-600"
        />
      ) : (
        <span className="min-w-0 flex-1 truncate">{p.folder.name}</span>
      )}

      {!p.editing && (
        <span className="hidden gap-0.5 group-hover:flex">
          <IconButton title="New subfolder" onClick={p.onAddChild}>
            +
          </IconButton>
          <IconButton title="Delete folder" onClick={p.onDelete}>
            ×
          </IconButton>
        </span>
      )}
    </div>
  )
}

function IconButton(props: { title: string; onClick(): void; children: string }) {
  return (
    <button
      title={props.title}
      onClick={(e) => {
        e.stopPropagation()
        props.onClick()
      }}
      className="rounded px-1 leading-none text-zinc-500 hover:bg-zinc-700 hover:text-zinc-100"
    >
      {props.children}
    </button>
  )
}
