import { useMemo, useReducer, type ReactNode } from 'react'
import {
  alignerReducer,
  AlignerStoreContext,
  type AlignerData,
} from './hooks/use-aligner-store.hook'

/** Gives a screen under test the same store the shell gives it, without routing. */
type AlignerTestStoreProps = { data: AlignerData; children: ReactNode }

export const AlignerTestStore = ({ data, children }: AlignerTestStoreProps) => {
  const [state, dispatch] = useReducer(alignerReducer, data)
  const store = useMemo(() => ({ data: state, dispatch }), [state])
  return <AlignerStoreContext.Provider value={store}>{children}</AlignerStoreContext.Provider>
}
