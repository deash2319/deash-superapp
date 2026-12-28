import type { FeedbackNote } from './feedback-note.entity'
import type { FeedbackNoteRepository } from './feedback-note.repository'

/** A note as stored, deleted ones included, so a deleted note can be brought back. */
export type FeedbackRow = { note: FeedbackNote; isDeleted: boolean }

type MemoryOptions = {
  seed?: readonly FeedbackRow[]
  /** Called with every row after each change; the browser store saves them with it. */
  onChange?: (rows: FeedbackRow[]) => void
}

/** Notes held in memory: the fake for use-case tests and the store behind the sample notes. */
export const createMemoryFeedbackNoteRepository = ({
  seed = [],
  onChange,
}: MemoryOptions = {}): FeedbackNoteRepository => {
  const rows = new Map<string, FeedbackRow>(seed.map((row) => [row.note.id, row]))
  const visible = () => [...rows.values()].filter((row) => !row.isDeleted).map((row) => row.note)
  const write = (id: string, row: FeedbackRow) => {
    rows.set(id, row)
    onChange?.([...rows.values()])
  }
  const setDeleted = (id: string, isDeleted: boolean) => {
    const row = rows.get(id)
    if (row) write(id, { ...row, isDeleted })
  }
  return {
    list: async ({ appSlug } = {}) =>
      visible().filter((note) => !appSlug || note.appSlug === appSlug),
    findById: async (id) => visible().find((note) => note.id === id) ?? null,
    save: async (note) => write(note.id, { note, isDeleted: false }),
    saveIfNew: async (note) => {
      if (rows.has(note.id)) return false
      write(note.id, { note, isDeleted: false })
      return true
    },
    softDelete: async (id) => setDeleted(id, true),
    restore: async (id) => setDeleted(id, false),
  }
}
