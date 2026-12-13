# Notes

A small, fast desktop app for everyday notes: folders, a rich-text editor and instant full-text search. Built for my own daily use.

> Status: early. Phase 1 (folders, notes, search) works. The calendar is next.

## Features

- **Nested folders.** Create, rename (double-click) and delete folders and subfolders.
- **Rich-text editor.** Headings, lists, checklists, quotes, code blocks and links, with Markdown-style shortcuts (`# `, `- `, `[] `, `> `).
- **Autosave.** Every change is saved after 400 ms of quiet. There's no save button.
- **Instant search** across titles and content, accent-insensitive, matching as you type.
- **Keyboard first.** Ctrl+N makes a new note, and Enter in the title jumps to the body.

## Tech stack

| Layer    | Choice                                                    |
| -------- | --------------------------------------------------------- |
| Shell    | Electron, with electron-vite for build and dev            |
| UI       | React 19, TypeScript, Tailwind CSS 4                      |
| Editor   | TipTap 3 (ProseMirror)                                    |
| Storage  | SQLite through better-sqlite3, with FTS5 for search       |
| Tests    | Vitest                                                    |

## Architecture

```
src/
  main/       Electron main process: window, SQLite database, IPC handlers
  preload/    Exposes a small typed API (window.api) to the UI
  renderer/   React app: sidebar, note list, editor
  shared/     Types shared by every layer
tests/        Tests for the data layer, run against an in-memory database
```

The UI never touches the database directly. It calls `window.api.*`, which the preload script forwards to IPC handlers in the main process. The renderer runs sandboxed with context isolation, and links open in your browser, not in the app.

Data is stored in one SQLite file in the user data folder (`%APPDATA%\notes\notes.db` on Windows). Schema changes are numbered migrations tracked with `PRAGMA user_version`.

## Why these choices

- **SQLite instead of loose files.** Folders, notes and (soon) calendar events fit naturally in one database, and FTS5 gives fast ranked search for free. Triggers keep the search index in step with the notes table, so the app code never has to.
- **Main-process data layer.** better-sqlite3 is synchronous and fast, and keeping it in the main process means the UI holds no file system access.
- **Search queries are built, never passed through.** User input becomes a quoted prefix query, so typing FTS syntax such as `"` or `OR` can't break a search.

## Development

Requires Node 22 or newer.

```bash
npm install
npm run dev        # start with hot reload
npm test           # data-layer tests
npm run typecheck
npm run dist       # build a Windows installer into dist/
```

## Roadmap

- [x] Folders, notes, autosave, full-text search
- [ ] Calendar: month and week views, events, a daily note per day
- [ ] Command palette (Ctrl+K), tags, light theme, Markdown export
- [ ] Wiki-links with backlinks, and a canvas for brainstorming
