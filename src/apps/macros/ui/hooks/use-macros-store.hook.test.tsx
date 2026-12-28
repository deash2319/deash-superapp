import { renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MACROS_ERRORS } from '../../domain/macros.constants'
import { MACROS_ERROR_COPY, useMacrosStore } from './use-macros-store.hook'

it('needs the store around it', () => {
  expect(() => renderHook(() => useMacrosStore())).toThrow(
    'useMacrosStore needs <MacrosStore> around it',
  )
})

it('has words for every expected failure', () => {
  for (const error of MACROS_ERRORS) expect(MACROS_ERROR_COPY[error]).toMatch(/\.$/)
})
