import type { Targets } from '../domain/macros-target.entity'

/** Where each person's daily targets are kept: one live set per person. */
export type TargetRepository = {
  findForPerson: (personId: string) => Promise<Targets | null>
  /** Replaces the person's targets; the old set is kept as deleted (ADR-0003). */
  save: (targets: Targets) => Promise<void>
}
