'use client'

import { useState } from 'react'
import { sameMarks, withMark, type BodyFeeling, type BodyMark, type BodyPart } from './body-marks'
import type { MarkSide } from './body-marks'

/** A saved check-in: how the body felt on one day. No marks means everything felt normal. */
export type SavedBodyCheck = { day: string; marks: readonly BodyMark[] }

/** What to do about something that hurts: leave training alone, go easy on it, or avoid it. */
export type HurtChoice = 'today' | 'careful' | 'avoid'

export type HurtAnswer = { part: BodyPart; side: MarkSide; choice: HurtChoice }

type Draft = { marks: readonly BodyMark[]; hurts: readonly HurtAnswer[] }

type BodyCheckOptions = {
  saved: readonly SavedBodyCheck[]
  /** YYYY-MM-DD */
  today: string
  /** Saves one day; false when it could not, and the marks then stay as they were. */
  save: (day: string, marks: readonly BodyMark[], hurts: readonly HurtAnswer[]) => Promise<boolean>
}

/**
 * One check-in at a time. Today opens blank and nothing is saved until asked. The arrows go from
 * entry to entry, skipping days without one, and stop at today. Marks not saved yet are kept
 * while looking at other days.
 */
export const useBodyCheck = ({ saved, today, save }: BodyCheckOptions) => {
  const [day, setDay] = useState(today)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [isSaving, setIsSaving] = useState(false)

  const days = [...new Set([...saved.map((entry) => entry.day), today])]
    .filter((one) => one <= today)
    .sort()
  // A day that is gone (saved elsewhere, or midnight passed) falls back to today.
  const shown = days.includes(day) || drafts[day] ? day : today
  const entry = saved.find((one) => one.day === shown) ?? null
  const draft = drafts[shown]
  const marks = draft?.marks ?? entry?.marks ?? []
  const index = days.indexOf(shown)
  const before = days.filter((one) => one < shown).at(-1) ?? null
  const after = index >= 0 ? (days[index + 1] ?? null) : today
  const isNew = entry === null
  const isChanged = draft !== undefined && (isNew || !sameMarks(draft.marks, entry.marks))
  const previous = saved.find((one) => one.day === before) ?? null

  const keep = (next: Draft | null) =>
    setDrafts((current) => {
      const others = Object.fromEntries(Object.entries(current).filter(([one]) => one !== shown))
      return next ? { ...others, [shown]: next } : others
    })
  const change = (next: readonly BodyMark[]) => {
    const hurts = (draft?.hurts ?? []).filter(({ part, side }) =>
      next.some((mark) => mark.part === part && mark.side === side && mark.feeling === 'hurts'),
    )
    keep(next.length === 0 && isNew ? null : { marks: next, hurts })
  }

  return {
    day: shown,
    isToday: shown === today,
    isNew,
    isChanged,
    isSaving,
    marks,
    /** Sets how a part feels; null for normal. */
    mark: (part: BodyPart, side: MarkSide, feeling: BodyFeeling | null) =>
      change(withMark(marks, part, side, feeling)),
    /** What to do about a part marked as hurting. Nothing said means only today. */
    choiceFor: (part: BodyPart, side: MarkSide): HurtChoice =>
      draft?.hurts.find((one) => one.part === part && one.side === side)?.choice ?? 'today',
    choose: (part: BodyPart, side: MarkSide, choice: HurtChoice) =>
      keep({
        marks,
        hurts: [
          ...(draft?.hurts ?? []).filter((one) => one.part !== part || one.side !== side),
          { part, side, choice },
        ],
      }),
    goBack: before ? () => setDay(before) : null,
    goForward: after ? () => setDay(after) : null,
    goToToday: () => setDay(today),
    /** The last entry's marks into a blank new one; null when there is nothing to copy. */
    copy:
      isNew && marks.length === 0 && previous && previous.marks.length > 0
        ? { from: previous.day, run: () => change(previous.marks.map((mark) => ({ ...mark }))) }
        : null,
    undo: draft ? () => keep(null) : null,
    save: async () => {
      setIsSaving(true)
      const isSaved = await save(shown, marks, draft?.hurts ?? [])
      setIsSaving(false)
      if (isSaved) keep(null)
      return isSaved
    },
  }
}

export type BodyCheck = ReturnType<typeof useBodyCheck>
