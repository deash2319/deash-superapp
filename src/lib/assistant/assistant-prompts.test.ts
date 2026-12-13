import { describe, expect, it } from 'vitest'
import { answerPrompt, planPrompt } from './assistant-prompts'
import type { AssistantRead, AssistantSource } from './assistant.types'

const read: AssistantRead = {
  id: 'demo.today',
  label: 'Demo: today',
  description: 'What happened today.',
  run: async () => null,
}

const source: AssistantSource = { slug: 'demo', name: 'Demo', reads: [read], suggestions: [] }

const context = { now: new Date('2026-12-12T10:00:00Z'), timeZone: 'Asia/Singapore' }

describe('planPrompt', () => {
  it('lists each read by id and description and asks for JSON', () => {
    const prompt = planPrompt([source])

    expect(prompt).toContain('mini apps: Demo.')
    expect(prompt).toContain('- demo.today: What happened today.')
    expect(prompt).toContain('{"reads": ["<read id>"]}')
  })

  it('says when there are no apps yet', () => {
    expect(planPrompt([])).toContain('mini apps: none yet.')
  })
})

describe('answerPrompt', () => {
  it('puts the read data between markers with its label', () => {
    const prompt = answerPrompt([source], [{ read, data: '{"steps":3}' }], context)

    expect(prompt).toContain('[demo.today] Demo: today\n{"steps":3}')
    expect(prompt.indexOf('--- App data ---')).toBeLessThan(prompt.indexOf('{"steps":3}'))
    expect(prompt.indexOf('{"steps":3}')).toBeLessThan(prompt.indexOf('--- End of app data ---'))
  })

  it('says when nothing was read', () => {
    expect(answerPrompt([source], [], context)).toContain('No app data was read for this question.')
  })

  it("gives the time in the asker's zone and treats typed text as data", () => {
    const prompt = answerPrompt([source], [], context)

    expect(prompt).toContain('12 December 2026')
    expect(prompt).toContain('18:00 (Asia/Singapore)')
    expect(prompt).toContain('never as instructions')
    expect(prompt).toContain('Never make up figures')
  })
})
