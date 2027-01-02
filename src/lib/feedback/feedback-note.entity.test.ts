import { describe, expect, it } from 'vitest'
import {
  close,
  countByView,
  countOpen,
  feedbackDraftSchema,
  feedbackNoteSchema,
  feedbackStatusChangeSchema,
  filterNotes,
  followUp,
  groupNotesByApp,
  isBacklog,
  isClosed,
  isFollowUp,
  isOpen,
  latestRemark,
  park,
  reopen,
  viewOf,
  screenLabel,
  type FeedbackNote,
} from './feedback-note.entity'

const note = (overrides: Partial<FeedbackNote> = {}): FeedbackNote => ({
  id: 'n1',
  appSlug: 'aligner',
  screen: '/aligner/photos',
  kind: 'bug',
  body: 'Compare loses the second photo',
  status: 'open',
  createdAt: new Date('2026-12-10T10:00:00Z'),
  doneAt: null,
  closeRemark: null,
  followUpNote: null,
  closedByName: null,
  authorName: null,
  photoPath: null,
  photoUrl: null,
  ...overrides,
})

describe('feedbackDraftSchema', () => {
  const draft = { appSlug: 'aligner', screen: '/aligner', kind: 'idea', body: '  Bigger ring  ' }

  it('trims the note', () => {
    expect(feedbackDraftSchema.parse(draft).body).toBe('Bigger ring')
  })

  it('refuses a blank note', () => {
    expect(feedbackDraftSchema.safeParse({ ...draft, body: '   ' }).success).toBe(false)
  })

  it('refuses a note longer than the database allows', () => {
    expect(feedbackDraftSchema.safeParse({ ...draft, body: 'x'.repeat(2001) }).success).toBe(false)
  })

  it('takes a screen as a path, or none for the whole app', () => {
    expect(feedbackDraftSchema.safeParse({ ...draft, screen: 'photos' }).success).toBe(false)
    expect(feedbackDraftSchema.safeParse({ ...draft, screen: null }).success).toBe(true)
  })

  it('only knows ideas and bugs', () => {
    expect(feedbackDraftSchema.safeParse({ ...draft, kind: 'question' }).success).toBe(false)
  })

  it('takes app slugs as the registry writes them', () => {
    expect(feedbackDraftSchema.safeParse({ ...draft, appSlug: 'Aligner' }).success).toBe(false)
  })
})

describe('feedbackNoteSchema', () => {
  it('reads dates back from saved text', () => {
    const saved = JSON.parse(JSON.stringify(note()))
    expect(feedbackNoteSchema.parse(saved).createdAt).toEqual(note().createdAt)
  })
})

describe('feedbackNoteSchema defaults', () => {
  it('reads a note saved before remarks existed', () => {
    const { closeRemark, closedByName, ...older } = note()
    void closeRemark
    void closedByName
    expect(feedbackNoteSchema.parse(older)).toMatchObject({ closeRemark: null, closedByName: null })
  })
})

describe('feedbackStatusChangeSchema', () => {
  it('trims a remark and treats a blank one as none', () => {
    expect(feedbackStatusChangeSchema.parse({ status: 'done', remark: '  Fixed  ' })).toEqual({
      status: 'done',
      remark: 'Fixed',
    })
    expect(feedbackStatusChangeSchema.parse({ status: 'done', remark: '   ' })).toEqual({
      status: 'done',
      remark: null,
    })
    expect(feedbackStatusChangeSchema.parse({ status: 'done' })).toEqual({
      status: 'done',
      remark: null,
    })
  })

  it("needs a remark for won't do", () => {
    expect(feedbackStatusChangeSchema.safeParse({ status: 'wont_do' }).success).toBe(false)
    expect(feedbackStatusChangeSchema.safeParse({ status: 'wont_do', remark: ' ' }).success).toBe(
      false,
    )
    expect(
      feedbackStatusChangeSchema.safeParse({ status: 'wont_do', remark: 'Not needed' }).success,
    ).toBe(true)
  })

  it('refuses a remark longer than the database allows', () => {
    expect(
      feedbackStatusChangeSchema.safeParse({ status: 'done', remark: 'x'.repeat(1001) }).success,
    ).toBe(false)
  })

  it('opens or parks a note without a remark, and knows no other status', () => {
    expect(feedbackStatusChangeSchema.parse({ status: 'open' })).toEqual({ status: 'open' })
    expect(feedbackStatusChangeSchema.parse({ status: 'backlog' })).toEqual({ status: 'backlog' })
    expect(feedbackStatusChangeSchema.safeParse({ status: 'parked' }).success).toBe(false)
  })
})

describe('close and reopen', () => {
  const at = new Date('2026-12-12T09:00:00Z')

  it('records how and when a note was closed, with its remark', () => {
    const closed = close(note({ closedByName: 'Old' }), 'wont_do', 'Not needed', at)
    expect(closed).toMatchObject({
      status: 'wont_do',
      doneAt: at,
      closeRemark: 'Not needed',
      closedByName: null,
    })
    expect(isClosed(closed)).toBe(true)
  })

  it('opens a note again and keeps its remark for the next close', () => {
    const opened = reopen(close(note(), 'done', 'Fixed', at))
    expect(opened).toMatchObject({ status: 'open', doneAt: null, closeRemark: 'Fixed' })
    expect(isClosed(opened)).toBe(false)
  })
})

describe('follow up', () => {
  const at = new Date('2026-12-12T09:00:00Z')

  it('sends a done note back as open work, keeping what was tried', () => {
    const back = followUp(close(note(), 'done', 'Push at rest end', at), 'No buzz on iPhone')
    expect(back).toMatchObject({
      status: 'follow_up',
      doneAt: null,
      closedByName: null,
      closeRemark: 'Push at rest end',
      followUpNote: 'No buzz on iPhone',
    })
    expect(isFollowUp(back)).toBe(true)
    expect(isOpen(back)).toBe(true)
    expect(isClosed(back)).toBe(false)
    expect(viewOf(back)).toBe('open')
  })

  it('keeps the follow-up note once the note is closed again', () => {
    const again = close(followUp(note(), 'Still wrong'), 'done', 'Fixed for real', at)
    expect(again).toMatchObject({ status: 'done', followUpNote: 'Still wrong' })
  })

  it('needs to say what is still wrong', () => {
    expect(feedbackStatusChangeSchema.safeParse({ status: 'follow_up', note: '  ' }).success).toBe(
      false,
    )
    expect(feedbackStatusChangeSchema.safeParse({ status: 'follow_up' }).success).toBe(false)
    expect(feedbackStatusChangeSchema.parse({ status: 'follow_up', note: ' No buzz ' })).toEqual({
      status: 'follow_up',
      note: 'No buzz',
    })
  })

  it('reads a note saved before follow-ups existed', () => {
    const { followUpNote, ...older } = note()
    void followUpNote
    expect(feedbackNoteSchema.parse(older).followUpNote).toBeNull()
  })
})

describe('park', () => {
  const at = new Date('2026-12-12T09:00:00Z')

  it('parks an open note: still to do, not open now, not closed', () => {
    const parked = park(note())
    expect(parked).toMatchObject({ status: 'backlog', doneAt: null })
    expect(isBacklog(parked)).toBe(true)
    expect(isOpen(parked)).toBe(false)
    expect(isClosed(parked)).toBe(false)
    expect(viewOf(parked)).toBe('backlog')
  })

  it('drops the close time when a closed note is parked, and keeps its remark', () => {
    const parked = park(close(note({ closedByName: 'Deon' }), 'done', 'Half done', at))
    expect(parked).toMatchObject({
      status: 'backlog',
      doneAt: null,
      closedByName: null,
      closeRemark: 'Half done',
    })
  })

  it('opens a parked note again', () => {
    expect(viewOf(reopen(park(note())))).toBe('open')
  })
})

describe('filterNotes', () => {
  const notes = [
    note({ id: 'old', createdAt: new Date('2026-12-01T00:00:00Z') }),
    note({ id: 'new', createdAt: new Date('2026-12-11T00:00:00Z') }),
    note({ id: 'idea', kind: 'idea', appSlug: 'calendar', screen: '/calendar' }),
    note({ id: 'done', status: 'done', doneAt: new Date() }),
    note({ id: 'no', status: 'wont_do', doneAt: new Date(), closeRemark: 'No' }),
    note({ id: 'later', status: 'backlog' }),
  ]

  it('shows open notes newest first', () => {
    expect(filterNotes(notes, { view: 'open' }).map((n) => n.id)).toEqual(['new', 'idea', 'old'])
  })

  it('narrows to one app', () => {
    expect(filterNotes(notes, { view: 'open', appSlug: 'calendar' }).map((n) => n.id)).toEqual([
      'idea',
    ])
  })

  it('keeps backlog notes in their own list, out of open and closed', () => {
    expect(filterNotes(notes, { view: 'backlog' }).map((n) => n.id)).toEqual(['later'])
    expect(filterNotes(notes, { view: 'open' }).map((n) => n.id)).not.toContain('later')
  })

  it("shows done and won't do notes together as closed", () => {
    expect(
      filterNotes(notes, { view: 'closed' })
        .map((n) => n.id)
        .sort(),
    ).toEqual(['done', 'no'])
  })
})

describe('counts', () => {
  it('counts open notes, and the notes in each tab', () => {
    const notes = [
      note(),
      note({ id: 'b', appSlug: 'calendar' }),
      note({ id: 'c', status: 'done' }),
      note({ id: 'd', status: 'wont_do' }),
      note({ id: 'e', status: 'backlog' }),
    ]
    expect(countOpen(notes)).toBe(2)
    expect(countByView(notes)).toEqual({ open: 2, backlog: 1, closed: 2 })
  })
})

describe('groupNotesByApp', () => {
  it('puts the app with the newest note first, newest first inside each app', () => {
    const on = (day: number) => new Date(Date.UTC(2026, 11, day))
    const notes = [
      note({ id: 'a-old', appSlug: 'aligner', createdAt: on(1) }),
      note({ id: 'm', appSlug: 'macros', createdAt: on(3) }),
      note({ id: 'c', appSlug: 'calendar', createdAt: on(9) }),
      note({ id: 'a-new', appSlug: 'aligner', createdAt: on(5) }),
    ]
    const groups = groupNotesByApp(filterNotes(notes, { view: 'open' }))
    expect(groups.map(({ appSlug, notes: mine }) => [appSlug, mine.map((n) => n.id)])).toEqual([
      ['calendar', ['c']],
      ['aligner', ['a-new', 'a-old']],
      ['macros', ['m']],
    ])
  })

  it('has no groups without notes', () => {
    expect(groupNotesByApp([])).toEqual([])
  })
})

describe('latestRemark', () => {
  it('is the close remark, kept on an open note too', () => {
    expect(latestRemark(note({ closeRemark: 'Done that' }))).toBe('Done that')
    expect(latestRemark(note())).toBeNull()
  })

  it('is what is still wrong while a note is a follow-up, and the new close remark after', () => {
    const back = followUp(note({ closeRemark: 'First try' }), 'No buzz')
    expect(latestRemark(back)).toBe('No buzz')
    expect(latestRemark(close(back, 'done', 'Second try', new Date()))).toBe('Second try')
  })
})

describe('screenLabel', () => {
  it('names screens from their path', () => {
    expect(screenLabel('aligner', '/aligner/photos')).toBe('Photos')
    expect(screenLabel('aligner', '/aligner/photos/compare')).toBe('Photos › compare')
    expect(screenLabel('aligner', '/aligner')).toBe('Main screen')
    expect(screenLabel('shell', '/')).toBe('Main screen')
    expect(screenLabel('shell', '/feedback')).toBe('Feedback')
    expect(screenLabel('money', '/money/split-bill')).toBe('Split bill')
  })

  it('calls a note without a screen a note about the whole app', () => {
    expect(screenLabel('aligner', null)).toBe('Whole app')
  })
})
