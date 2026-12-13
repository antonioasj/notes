import { contextBridge, ipcRenderer } from 'electron'
import type { NotesApi } from '@shared/types'

const call =
  (channel: string) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(channel, ...args)

const api: NotesApi = {
  folders: {
    list: call('folders:list'),
    create: call('folders:create'),
    rename: call('folders:rename'),
    remove: call('folders:remove')
  },
  notes: {
    list: call('notes:list'),
    get: call('notes:get'),
    create: call('notes:create'),
    update: call('notes:update'),
    remove: call('notes:remove'),
    search: call('notes:search')
  }
} as NotesApi

contextBridge.exposeInMainWorld('api', api)
