import { renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useFitnessStore } from './use-fitness-store.hook'

it('says what is missing when used outside the store', () => {
  expect(() => renderHook(() => useFitnessStore())).toThrow(
    'useFitnessStore needs <FitnessStore> around it',
  )
})
