import { beforeEach, describe, expect, it } from 'vitest'
import { createRepository, openDatabase, toFtsQuery, type Repository } from '../src/main/db'

let repo: Repository

beforeEach(() => {
  repo = createRepository(openDatabase(':memory:'))
})

describe('folders', () => {
  it('creates, renames and lists folders sorted by name', () => {
    const b = repo.createFolder('beta', null)
    repo.createFolder('Alpha', null)
    repo.renameFolder(b.id, 'Gamma')
    expect(repo.listFolders().map((f) => f.name)).toEqual(['Alpha', 'Gamma'])
  })

  it('ignores a blank rename', () => {
    const f = repo.createFolder('Work', null)
    repo.renameFolder(f.id, '   ')
    expect(repo.listFolders()[0].name).toBe('Work')
  })

  it('deletes subfolders and their notes with the folder', () => {
    const parent = repo.createFolder('Parent', null)
    const child = repo.createFolder('Child', parent.id)
    const note = repo.createNote(child.id)
    repo.updateNote(note.id, { title: 'gone soon', bodyText: 'gone soon' })

    repo.deleteFolder(parent.id)

    expect(repo.listFolders()).toEqual([])
    expect(repo.getNote(note.id)).toBeNull()
    expect(repo.search('gone')).toEqual([])
  })
})

describe('notes', () => {
  it('lists notes per folder, newest first', async () => {
    const work = repo.createFolder('Work', null)
    const a = repo.createNote(work.id)
    await new Promise((r) => setTimeout(r, 5))
    const b = repo.createNote(work.id)
    repo.createNote(null)

    expect(repo.listNotes(work.id).map((n) => n.id)).toEqual([b.id, a.id])
    expect(repo.listNotes(null)).toHaveLength(3)
  })

  it('updates only the given fields', () => {
    const note = repo.createNote(null)
    repo.updateNote(note.id, { title: 'Hello', content: '<p>World</p>', bodyText: 'World' })
    repo.updateNote(note.id, { title: 'Hi' })

    const saved = repo.getNote(note.id)!
    expect(saved.title).toBe('Hi')
    expect(saved.content).toBe('<p>World</p>')
  })
})

describe('search', () => {
  beforeEach(() => {
    const a = repo.createNote(null)
    repo.updateNote(a.id, { title: 'Groceries', bodyText: 'milk, eggs, café au lait' })
    const b = repo.createNote(null)
    repo.updateNote(b.id, { title: 'Brainstorm', bodyText: 'app ideas for the weekend' })
  })

  it('matches word prefixes in title and body', () => {
    expect(repo.search('groc').map((n) => n.title)).toEqual(['Groceries'])
    expect(repo.search('weeke').map((n) => n.title)).toEqual(['Brainstorm'])
  })

  it('ignores accents', () => {
    expect(repo.search('cafe').map((n) => n.title)).toEqual(['Groceries'])
  })

  it('requires every word to match', () => {
    expect(repo.search('milk weekend')).toEqual([])
  })

  it('finds edited text and forgets the old text', () => {
    const [note] = repo.search('milk')
    repo.updateNote(note.id, { bodyText: 'bread' })
    expect(repo.search('milk')).toEqual([])
    expect(repo.search('bread')).toHaveLength(1)
  })

  it('treats FTS syntax as plain text', () => {
    expect(toFtsQuery('a" OR b*')).toBe('"a"* "OR"* "b"*')
    expect(toFtsQuery('  !!  ')).toBeNull()
    expect(() => repo.search('"unclosed AND (')).not.toThrow()
  })
})
