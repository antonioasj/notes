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
    search: call('notes:search'),
    getDaily: call('notes:getDaily'),
    createDaily: call('notes:createDaily'),
    dailyDays: call('notes:dailyDays')
  },
  events: {
    list: call('events:list'),
    create: call('events:create'),
    update: call('events:update'),
    remove: call('events:remove')
  }
} as NotesApi

contextBridge.exposeInMainWorld('api', api)
