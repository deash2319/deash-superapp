'use client'

import { Sheet } from '@/lib/ui/sheet'
import { LoadingState } from '@/lib/ui/states'
import type { FormTips } from '../../domain/fitness-coach.entity'
import { CoachPrivacy } from './fitness-coach-privacy.component'
import { NotMedicalAdvice } from './fitness-not-medical.component'

/** Where asking the coach has got to: closed, waiting, failed, or its tips. */
export type TipsState = null | 'loading' | 'failed' | FormTips

type FormTipsSheetProps = { exerciseName: string; tips: TipsState; onClose: () => void }

const TipList = ({ title, items }: { title: string; items: readonly string[] }) =>
  items.length > 0 && (
    <section aria-label={title} className="flex flex-col gap-1">
      <h2 className="type-heading">{title}</h2>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  )

/** The coach's advice on doing one lift well, and on working it around the person's injuries. */
export const FormTipsSheet = ({ exerciseName, tips, onClose }: FormTipsSheetProps) => (
  <Sheet
    open={tips !== null}
    onOpenChange={(isOpen) => !isOpen && onClose()}
    title={`${exerciseName}: form tips`}
    description="From the coach"
  >
    {tips === 'loading' && <LoadingState />}
    {tips === 'failed' && (
      <p className="type-caption">No tips this time. Close this and try again.</p>
    )}
    {typeof tips === 'object' && tips !== null && (
      <>
        <TipList title="How to do it" items={tips.cues} />
        <TipList title="Watch out for" items={tips.mistakes} />
        <TipList title="With your injuries" items={tips.injuryNotes} />
      </>
    )}
    <NotMedicalAdvice />
    <CoachPrivacy />
  </Sheet>
)
