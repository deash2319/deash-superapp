import { renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WEDDING_ERRORS } from '../../domain/wedding.constants'
import { WEDDING_ERROR_COPY, useWeddingStore } from './use-wedding-store.hook'

it('needs the store around it', () => {
  expect(() => renderHook(() => useWeddingStore())).toThrow(
    'useWeddingStore needs <WeddingStore> around it',
  )
})

it('has words for every expected failure', () => {
  for (const error of WEDDING_ERRORS) expect(WEDDING_ERROR_COPY[error]).toMatch(/\.$/)
})
