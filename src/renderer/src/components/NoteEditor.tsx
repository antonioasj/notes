import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Placeholder } from '@tiptap/extensions'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import type { Note, NoteSummary, NoteUpdate } from '@shared/types'

const SAVE_DELAY_MS = 400

interface Props {
  noteId: number
  onSaved(summary: NoteSummary): void
  /** Narrow layout without the title field, used for daily notes beside the calendar. */
  compact?: boolean
}

/** Loads one note. The parent remounts this per note (key={noteId}). */
export default function NoteEditor({ noteId, onSaved, compact = false }: Props) {
  const [note, setNote] = useState<Note | null>(null)

  useEffect(() => {
    window.api.notes.get(noteId).then(setNote)
  }, [noteId])

  if (!note) return null
  return <LoadedEditor note={note} onSaved={onSaved} compact={compact} />
}

function LoadedEditor({ note, onSaved, compact }: { note: Note; onSaved: Props['onSaved']; compact: boolean }) {
  const pending = useRef<NoteUpdate>({})
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [status, setStatus] = useState<'saved' | 'saving'>('saved')
  const onSavedRef = useRef(onSaved)
  onSavedRef.current = onSaved

  const flush = useRef(async () => {
    clearTimeout(timer.current)
    const changes = pending.current
    pending.current = {}
    if (Object.keys(changes).length === 0) return
    const summary = await window.api.notes.update(note.id, changes)
    onSavedRef.current(summary)
    setStatus('saved')
  }).current

  const queue = (changes: NoteUpdate) => {
    pending.current = { ...pending.current, ...changes }
    setStatus('saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, SAVE_DELAY_MS)
  }

  // Save anything left when switching notes or closing the window.
  useEffect(() => {
    window.addEventListener('beforeunload', flush)
    return () => {
      window.removeEventListener('beforeunload', flush)
      flush()
    }
  }, [flush])

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: true, autolink: true } }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: 'Start writing…' })
    ],
    content: note.content,
    onUpdate: ({ editor }) => queue({ content: editor.getHTML(), bodyText: editor.getText({ blockSeparator: '\n' }) })
  })

  const titleRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!note.title && !compact) titleRef.current?.focus()
  }, [note.title, compact])

  return (
    <div className="flex h-full flex-col">
      <Toolbar editor={editor} status={status} />
      <div className="flex-1 overflow-y-auto">
        <div className={compact ? 'px-4 pb-10 pt-3' : 'mx-auto max-w-3xl px-10 pb-24 pt-8'}>
          {!compact && (
            <input
              ref={titleRef}
              defaultValue={note.title}
              placeholder="Untitled"
              onChange={(e) => queue({ title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'ArrowDown') {
                  e.preventDefault()
                  editor?.commands.focus('start')
                }
              }}
              className="mb-4 w-full bg-transparent text-3xl font-semibold text-zinc-100 outline-none placeholder:text-zinc-600"
            />
          )}
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  )
}

function Toolbar({ editor, status }: { editor: Editor | null; status: 'saved' | 'saving' }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e && {
        bold: e.isActive('bold'),
        italic: e.isActive('italic'),
        strike: e.isActive('strike'),
        code: e.isActive('code'),
        h1: e.isActive('heading', { level: 1 }),
        h2: e.isActive('heading', { level: 2 }),
        bullet: e.isActive('bulletList'),
        ordered: e.isActive('orderedList'),
        task: e.isActive('taskList'),
        quote: e.isActive('blockquote'),
        codeBlock: e.isActive('codeBlock')
      }
  })
  if (!editor || !state) return null
  const chain = () => editor.chain().focus()

  const buttons: [string, string, boolean, () => void][] = [
    ['B', 'Bold (Ctrl+B)', state.bold, () => chain().toggleBold().run()],
    ['I', 'Italic (Ctrl+I)', state.italic, () => chain().toggleItalic().run()],
    ['S', 'Strikethrough', state.strike, () => chain().toggleStrike().run()],
    ['</>', 'Inline code', state.code, () => chain().toggleCode().run()],
    ['H1', 'Heading 1', state.h1, () => chain().toggleHeading({ level: 1 }).run()],
    ['H2', 'Heading 2', state.h2, () => chain().toggleHeading({ level: 2 }).run()],
    ['•', 'Bullet list', state.bullet, () => chain().toggleBulletList().run()],
    ['1.', 'Numbered list', state.ordered, () => chain().toggleOrderedList().run()],
    ['☐', 'Checklist', state.task, () => chain().toggleTaskList().run()],
    ['❝', 'Quote', state.quote, () => chain().toggleBlockquote().run()],
    ['{ }', 'Code block', state.codeBlock, () => chain().toggleCodeBlock().run()]
  ]

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-zinc-800 px-4 py-2">
      {buttons.map(([label, title, active, run]) => (
        <button
          key={title}
          title={title}
          onMouseDown={(e) => e.preventDefault()}
          onClick={run}
          className={`min-w-7 rounded px-1.5 py-0.5 text-xs font-medium ${
            active ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
          }`}
        >
          {label}
        </button>
      ))}
      <span className="ml-auto text-[11px] text-zinc-500">{status === 'saving' ? 'Saving…' : 'Saved'}</span>
    </div>
  )
}
