import { describe, expect, it } from 'vitest'
import { fillTemplate, templateFor, whatsAppLink } from './wedding-message-template.entity'

describe('fillTemplate', () => {
  it('fills {{name}} and {{code}} and lists {{personal}} as missing', () => {
    expect(
      fillTemplate('Hi {{name}}, {{personal}} Code: {{ code }}', { name: 'Ben', code: 'Tan1' }),
    ).toEqual({
      text: 'Hi Ben, {{personal}} Code: Tan1',
      missing: ['personal'],
    })
  })
  it('treats an empty value as missing and never throws on odd braces', () => {
    expect(fillTemplate('{{a}} {{b', { a: '' })).toEqual({ text: '{{a}} {{b', missing: ['a'] })
  })
})

describe('whatsAppLink', () => {
  it('adds 65 to a Singapore number and encodes the text', () => {
    expect(whatsAppLink('9123 4567', 'Hi & bye')).toBe(
      'https://wa.me/6591234567?text=Hi%20%26%20bye',
    )
  })
  it('keeps a number that already has a country code', () => {
    expect(whatsAppLink('+60 12-345 6789', 'x')).toBe('https://wa.me/60123456789?text=x')
  })
})

describe('templateFor', () => {
  const casual = { templateId: 'casual' }
  const formal = { templateId: 'formal' }
  it("uses the guest's own choice first", () => {
    expect(templateFor('formal', [casual])).toEqual({ templateId: 'formal', conflict: false })
  })
  it('flags conflict when SAICO is Casual and best man is Formal', () => {
    expect(templateFor(null, [casual, formal])).toEqual({ templateId: null, conflict: true })
  })
  it("uses the categories' one template when they agree", () => {
    expect(templateFor(null, [casual, { templateId: null }, casual])).toEqual({
      templateId: 'casual',
      conflict: false,
    })
  })
})
