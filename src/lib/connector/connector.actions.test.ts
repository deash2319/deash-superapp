// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest'
import { settleConsent } from './connector-consent'
import { answerConsentAction } from './connector.actions'

const redirect = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ redirect }))
vi.mock('./connector-consent', () => ({ settleConsent: vi.fn() }))

const form = (fields: Record<string, string>) => {
  const data = new FormData()
  Object.entries(fields).forEach(([key, value]) => data.set(key, value))
  return data
}
beforeEach(() => {
  redirect.mockReset()
  vi.mocked(settleConsent).mockReset().mockResolvedValue('https://claude.ai/back')
})

it('sends the answer and goes back to Claude', async () => {
  await answerConsentAction(form({ id: 'a1', answer: 'allow' }))
  expect(settleConsent).toHaveBeenCalledWith('a1', true)
  expect(redirect).toHaveBeenCalledWith('https://claude.ai/back')
})

it('allows nothing it did not understand', async () => {
  await answerConsentAction(form({ id: 'a1', answer: 'yes' }))
  expect(settleConsent).not.toHaveBeenCalled()
  expect(redirect).toHaveBeenCalledWith('/oauth/consent')
})
