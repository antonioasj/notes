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
    'notes:search': (query: string) => repo.search(query)
  }
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, (_event, ...args) => handler(...args))
  }
}
