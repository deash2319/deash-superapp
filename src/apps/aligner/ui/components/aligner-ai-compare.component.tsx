'use client'

import { SparklesIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import type {
  ComparisonClarity,
  ComparisonOverall,
  PhotoComparison,
} from '../../domain/aligner-photo-comparison.entity'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { angleLabel } from './aligner-photo-strip.component'

const OVERALL_COPY: Record<ComparisonOverall, string> = {
  'more-aligned': 'Looks more aligned',
  'about-the-same': 'Looks about the same',
  'hard-to-tell': 'Hard to tell',
}

const CLARITY_COPY: Record<ComparisonClarity, string> = {
  clear: 'Clear change',
  slight: 'Slight change',
  'hard-to-tell': 'Hard to tell',
}

/** Shown under every reading: the AI only describes photos, her orthodontist judges them. */
export const ORTHODONTIST_NOTE =
  'This is the AI describing photos, not a check-up. Ask your orthodontist about anything that worries you.'

type AlignerAiCompareProps = { earlierId: string; laterId: string }

/**
 * What the AI said about two weeks: a summary, the alignment changes across all views, a note per
 * angle, and any photo caveats.
 */
const ComparisonReadingCard = ({ comparison }: { comparison: PhotoComparison }) => {
  const { reading } = comparison
  return (
    <div className="flex flex-col gap-4">
      <p className="type-heading">{OVERALL_COPY[reading.overall]}</p>
      <p>{reading.summary}</p>
      {reading.alignment.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="font-bold">How the alignment changed</p>
          <ul className="list-disc pl-5">
            {reading.alignment.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
      )}
      {reading.angles.map((entry) => (
        <div key={entry.angle} className="flex flex-col gap-1">
          <p className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-bold">{angleLabel(entry.angle)}</span>
            <span className="type-caption">{CLARITY_COPY[entry.clarity]}</span>
          </p>
          <ul className="list-disc pl-5">
            {entry.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </div>
      ))}
      {reading.photoNotes.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="font-bold">About the photos</p>
          <ul className="type-caption list-disc pl-5">
            {reading.photoNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/**
 * Has the AI compare the two weeks on screen. A comparison made before shows straight away;
 * "Run again" asks afresh. Anyone in the household can run it, the viewer too, since it changes
 * nothing about the treatment.
 */
export const AlignerAiCompare = ({ earlierId, laterId }: AlignerAiCompareProps) => {
  const { ask } = useAlignerStore()
  const isSameWeek = earlierId === laterId
  const pairKey = `${earlierId}:${laterId}`
  const [loaded, setLoaded] = useState<{ key: string; comparison: PhotoComparison | null }>()
  const [isComparing, setIsComparing] = useState(false)

  useEffect(() => {
    if (isSameWeek) return
    let isCurrent = true
    ask((app) => app.getComparison({ firstId: earlierId, secondId: laterId })).then(
      (comparison) => {
        if (isCurrent) setLoaded({ key: pairKey, comparison })
      },
    )
    return () => {
      isCurrent = false
    }
  }, [ask, earlierId, laterId, isSameWeek, pairKey])

  const comparison = loaded?.key === pairKey ? loaded.comparison : null

  const compare = async (fresh: boolean) => {
    setIsComparing(true)
    const result = await ask((app) =>
      app.compareCheckins({ firstId: earlierId, secondId: laterId, fresh }),
    )
    setIsComparing(false)
    if (result) setLoaded({ key: pairKey, comparison: result })
  }

  return (
    <Card as="section" aria-label="AI comparison" className="flex flex-col gap-4 border p-4">
      <h2 className="type-heading">AI comparison</h2>
      {isSameWeek ? (
        <p className="type-caption">Pick two different weeks to compare.</p>
      ) : (
        <>
          {comparison && <ComparisonReadingCard comparison={comparison} />}
          {isComparing && (
            <p role="status" className="type-caption">
              Comparing the photos. This can take up to a minute.
            </p>
          )}
          <Button
            variant={comparison ? 'secondary' : 'primary'}
            size="block"
            disabled={isComparing}
            onClick={() => compare(comparison !== null)}
          >
            <SparklesIcon aria-hidden />
            {comparison ? 'Run again' : 'Compare with AI'}
          </Button>
          <p className="type-caption">{ORTHODONTIST_NOTE}</p>
        </>
      )}
    </Card>
  )
}
