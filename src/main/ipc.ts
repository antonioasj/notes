import { ipcMain } from 'electron'
import type { Repository } from './db'

/** Every channel the renderer can call. The preload script mirrors these names. */
export function registerIpc(repo: Repository): void {
  const handlers: Record<string, (...args: any[]) => unknown> = {
    'folders:list': () => repo.listFolders(),
    'folders:create': (name: string, parentId: number | null) => repo.createFolder(name, parentId),
    'folders:rename': (id: number, name: string) => repo.renameFolder(id, name),
    'folders:remove': (id: number) => repo.deleteFolder(id),
    'notes:list': (folderId: number | null) => repo.listNotes(folderId),
    'notes:get': (id: number) => repo.getNote(id),
    'notes:create': (folderId: number | null) => repo.createNote(folderId),
    'notes:update': (id: number, changes) => repo.updateNote(id, changes),
    'notes:remove': (id: number) => repo.deleteNote(id),
    'notes:search': (query: string) => repo.search(query),
    'notes:getDaily': (day: string) => repo.getDailyNote(day),
    'notes:createDaily': (day: string, title: string) => repo.createDailyNote(day, title),
    'notes:dailyDays': (from: string, to: string) => repo.dailyDays(from, to),
    'events:list': (from: string, to: string) => repo.listEvents(from, to),
    'events:create': (input) => repo.createEvent(input),
    'events:update': (id: number, input) => repo.updateEvent(id, input),
    'events:remove': (id: number) => repo.deleteEvent(id)
  }
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, (_event, ...args) => handler(...args))
  }
}
