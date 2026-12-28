import { beforeEach, describe, expect, it, vi } from 'vitest'
import { generateObject } from '@/integrations/ai/ai'
import type { CompareSide } from '../application/aligner.ports'
import { COMPARE_SYSTEM, geminiPhotoComparer, toCompareMessages } from './aligner.ai'

vi.mock('@/integrations/ai/ai', () => ({ generateObject: vi.fn() }))

const side = (takenOn: string, prefix: string): CompareSide => ({
  takenOn,
  photos: [
    { angle: 'left', mimeType: 'image/jpeg', base64: `${prefix}l` },
    { angle: 'right', mimeType: 'image/png', base64: `${prefix}r` },
  ],
})

const pair = { earlier: side('2026-12-08', 'e'), later: side('2026-12-14', 'l') }

describe('toCompareMessages', () => {
  it('sends every photo, earlier week first, each named by week and view', () => {
    const [message] = toCompareMessages(pair)
    expect(message?.images).toEqual([
      { mimeType: 'image/jpeg', base64: 'el' },
      { mimeType: 'image/png', base64: 'er' },
      { mimeType: 'image/jpeg', base64: 'll' },
      { mimeType: 'image/png', base64: 'lr' },
    ])
    expect(message?.text).toContain('Photo 1: Earlier week (2026-12-08), left side.')
    expect(message?.text).toContain('Photo 4: Later week (2026-12-14), right side.')
  })
})

describe('geminiPhotoComparer', () => {
  beforeEach(() => {
    vi.mocked(generateObject).mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  it('asks for observations only and tidies the answer to the compared angles', async () => {
    vi.mocked(generateObject).mockResolvedValue({
      ok: true,
      value: {
        summary: ' Straighter. ',
        overall: 'more-aligned',
        alignment: [' Upper front gap closing ', ''],
        angles: [
          { angle: 'front', clarity: 'clear', changes: ['Not sent'] },
          { angle: 'right', clarity: 'slight', changes: ['Gap smaller'] },
        ],
        photoNotes: [],
      },
    } as never)
    expect(await geminiPhotoComparer(pair)).toEqual({
      ok: true,
      value: {
        summary: 'Straighter.',
        overall: 'more-aligned',
        alignment: ['Upper front gap closing'],
        angles: [{ angle: 'right', clarity: 'slight', changes: ['Gap smaller'] }],
        photoNotes: [],
      },
    })
    const request = vi.mocked(generateObject).mock.calls[0]?.[0]
    expect(request?.task).toBe('aligner-compare')
    expect(request?.system).toBe(COMPARE_SYSTEM)
    expect(COMPARE_SYSTEM).toContain('Do not give medical or dental advice')
    expect(COMPARE_SYSTEM).toContain('upper and lower teeth')
  })

  it.each([
    ['rate-limited', 'ai-busy'],
    ['not-configured', 'ai-unavailable'],
    ['failed', 'ai-unavailable'],
    ['invalid-output', 'ai-unavailable'],
    ['blocked', 'ai-blocked'],
  ] as const)('turns %s into %s', async (kind, error) => {
    vi.mocked(generateObject).mockResolvedValue({ ok: false, error: { kind } } as never)
    expect(await geminiPhotoComparer(pair)).toEqual({ ok: false, error })
  })

  it('counts an answer with no summary as unavailable', async () => {
    vi.mocked(generateObject).mockResolvedValue({
      ok: true,
      value: { summary: ' ', overall: 'hard-to-tell', angles: [], photoNotes: [] },
    } as never)
    expect(await geminiPhotoComparer(pair)).toEqual({ ok: false, error: 'ai-unavailable' })
  })
})
