/**
 * The three test groups for trying the guest page (plan of 20 Dec): a family on the Formal
 * template, close friends on Casual, and a regular friend at church only. The same data runs in
 * sample mode and is seeded into the live database marked `source = 'test'`, so it can be soft
 * deleted in one go. Every name is made up.
 */
import type { Section } from '../domain/wedding-guest-page.entity'
import type { CategoryKind, SectionKey, SectionStatus, Side } from '../domain/wedding.constants'

export type TestTemplateKey = 'formal' | 'casual'

export const TEST_TEMPLATES: Record<TestTemplateKey, { name: string; body: string }> = {
  formal: {
    name: 'Formal (test)',
    body: 'Dear {{name}},\n\n{{personal}}\n\nWe would be honoured to have you with us. Please reply at {{link}} with your code {{code}} by {{reply_by}}.\n\nWith love,\nDeon & Ash',
  },
  casual: {
    name: 'Casual (test)',
    body: "Hey {{name}}! {{personal}} We're getting married 🎉 Tell us if you can make it: {{link}} (code: {{code}}). Reply by {{reply_by}} 🙏",
  },
}

export type TestCategory = {
  key: string
  name: string
  kind: CategoryKind
  template: TestTemplateKey
}

export const TEST_CATEGORIES: TestCategory[] = [
  { key: 'family', name: 'Family (test)', kind: 'circle', template: 'formal' },
  { key: 'saico', name: 'SAICO (test)', kind: 'circle', template: 'casual' },
  { key: 'best-man', name: 'Best man (test)', kind: 'role', template: 'formal' },
  { key: 'uni', name: 'Uni (test)', kind: 'circle', template: 'casual' },
]

export type TestGuest = {
  code: string
  name: string
  side: Side
  church: boolean
  dinner: boolean
  template: TestTemplateKey
  categories: string[]
  placeholders: { personal: string; greeting: string; how_we_know: string }
}

export type TestGroup = { key: string; name: string; guests: TestGuest[] }

export const TEST_GROUPS: TestGroup[] = [
  {
    key: 'family',
    name: 'Test family',
    guests: [
      {
        code: 'TestFamily1',
        name: 'Uncle Ben Test',
        side: 'both',
        church: true,
        dinner: true,
        template: 'formal',
        categories: ['family'],
        placeholders: {
          personal: 'Thank you for watching over us since we were small. (test personal line)',
          greeting: 'Hi Uncle Ben! (test greeting)',
          how_we_know: 'You taught Deon to ride a bike. (test how-we-know)',
        },
      },
      {
        code: 'TestFamily2',
        name: 'Auntie May Test',
        side: 'both',
        church: true,
        dinner: true,
        template: 'formal',
        categories: ['family'],
        placeholders: {
          personal: 'Your cooking got us through every exam. (test personal line)',
          greeting: 'Hi Auntie May! (test greeting)',
          how_we_know: 'The best Sunday lunches in Singapore. (test how-we-know)',
        },
      },
      {
        code: 'TestFamily3',
        name: 'Leo Test',
        side: 'both',
        church: true,
        dinner: true,
        template: 'formal',
        categories: ['family'],
        placeholders: {
          personal: 'Ring bearer, if you want the job! (test personal line)',
          greeting: 'Hey Leo! (test greeting)',
          how_we_know: 'Our favourite little cousin. (test how-we-know)',
        },
      },
    ],
  },
  {
    key: 'close',
    name: 'Test close friends',
    guests: [
      {
        code: 'TestClose1',
        name: 'Sam Test',
        side: 'deon',
        church: true,
        dinner: true,
        template: 'casual',
        categories: ['saico', 'best-man'],
        placeholders: {
          personal: 'Best man duties start now. (test personal line)',
          greeting: 'Sam!! (test greeting)',
          how_we_know: 'Ten years of SAICO rehearsals. (test how-we-know)',
        },
      },
      {
        code: 'TestClose2',
        name: 'Jo Test',
        side: 'deon',
        church: true,
        dinner: true,
        template: 'casual',
        categories: [],
        placeholders: {
          personal: 'So glad Sam found you. (test personal line)',
          greeting: 'Hi Jo! (test greeting)',
          how_we_know: 'Sam’s better half. (test how-we-know)',
        },
      },
    ],
  },
  {
    key: 'friend',
    name: 'Test regular friend',
    guests: [
      {
        code: 'TestFriend1',
        name: 'Kit Test',
        side: 'ash',
        church: true,
        dinner: false,
        template: 'casual',
        categories: ['uni'],
        placeholders: {
          personal: 'Come celebrate with us at church! (test personal line)',
          greeting: 'Hi Kit! (test greeting)',
          how_we_know: 'Ash’s uni project partner. (test how-we-know)',
        },
      },
    ],
  },
]

const SECTION_STATES: [SectionKey, SectionStatus][] = [
  ['greeting', 'live'],
  ['countdown', 'live'],
  ['how_we_know', 'live'],
  ['story', 'live'],
  ['rsvp', 'live'],
  ['songs', 'live'],
  ['dietary', 'coming_soon'],
  ['location', 'coming_soon'],
  ['wishes', 'hidden'],
]

/** Every part of the page; live ones went live when the test data was made. */
export const testSections = (liveFrom: Date): Section[] =>
  SECTION_STATES.map(([key, status]) => ({
    key,
    status,
    title: null,
    body: null,
    liveFrom: status === 'live' ? liveFrom.toISOString() : null,
  }))

/** Story moments without photos, until the real ones are uploaded. */
export const TEST_STORY = [
  {
    title: 'How we met (test)',
    happenedOn: '2019-03-01',
    body: 'A placeholder for the story of how we met.',
    photoPath: null,
  },
  {
    title: 'The proposal (test)',
    happenedOn: '2026-06-01',
    body: 'A placeholder for the proposal story.',
    photoPath: null,
  },
]

export const TEST_REPLY_BY = '2027-03-31'
export const TEST_WEDDING_DATE = '2027-11-27'
