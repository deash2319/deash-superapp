import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMockAlignerContainer, type AlignerOverview } from '../../server/aligner.container'
import {
  AlignerStoreContext,
  useAlignerPhotoUrls,
  useAlignerStore,
  useAlignerTreatment,
} from './use-aligner-store.hook'

const storeWith = (data: AlignerOverview) => ({
  data,
  run: vi.fn(),
  ask: vi.fn(),
  isReadOnly: false,
  hasOwnTreatment: true,
  shared: null,
  view: 'choose' as const,
  setView: vi.fn(),
  photoUrls: {},
  loadPhotoUrls: vi.fn(),
})

const wrapperFor = (store: ReturnType<typeof storeWith>) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <AlignerStoreContext.Provider value={store}>{children}</AlignerStoreContext.Provider>
  )
  return Wrapper
}

const empty: AlignerOverview = {
  treatment: null,
  breaks: [],
  trayChanges: [],
  checkins: [],
}

describe('aligner store hooks', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('needs the store around it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderHook(() => useAlignerStore())).toThrow(/needs <AlignerStore>/)
  })

  it('gives screens the data and the actions', () => {
    const store = storeWith(empty)
    const { result } = renderHook(() => useAlignerStore(), { wrapper: wrapperFor(store) })
    expect(result.current).toBe(store)
  })

  it('gives treatment screens the treatment next to the rest of the data', async () => {
    const sample = await createMockAlignerContainer('sample', new Date()).getOverview()
    const store = storeWith(sample)
    const { result } = renderHook(() => useAlignerTreatment(), { wrapper: wrapperFor(store) })
    expect(result.current.treatment).toBe(sample.treatment)
    expect(result.current.breaks).toBe(sample.breaks)
    expect(result.current.run).toBe(store.run)
  })

  it('refuses to show a treatment screen before setup', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() =>
      renderHook(() => useAlignerTreatment(), { wrapper: wrapperFor(storeWith(empty)) }),
    ).toThrow(/No treatment yet/)
  })

  it('asks for the photos on screen once, and again only when they change', () => {
    const store = { ...storeWith(empty), photoUrls: { 'a.jpg': 'https://signed/a' } }
    const { result, rerender } = renderHook(({ paths }) => useAlignerPhotoUrls(paths), {
      wrapper: wrapperFor(store),
      initialProps: { paths: ['a.jpg', 'b.jpg'] },
    })
    expect(result.current).toEqual({ 'a.jpg': 'https://signed/a' })
    rerender({ paths: ['a.jpg', 'b.jpg'] })
    expect(store.loadPhotoUrls).toHaveBeenCalledOnce()
    expect(store.loadPhotoUrls).toHaveBeenCalledWith(['a.jpg', 'b.jpg'])
    rerender({ paths: ['c.jpg'] })
    expect(store.loadPhotoUrls).toHaveBeenLastCalledWith(['c.jpg'])
  })

  it('asks for nothing when no photos are on screen', () => {
    const store = storeWith(empty)
    renderHook(() => useAlignerPhotoUrls([]), { wrapper: wrapperFor(store) })
    expect(store.loadPhotoUrls).not.toHaveBeenCalled()
  })
})
