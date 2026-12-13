import type { AppManifest } from '@/lib/app-manifest'
import { sampleManifest } from './sample/sample.manifest'
import { alignerManifest } from './aligner/aligner.manifest'
import { calendarManifest } from './calendar/calendar.manifest'
import { fitnessManifest } from './fitness/fitness.manifest'
import { macrosManifest } from './macros/macros.manifest'
import { moneyManifest } from './money/money.manifest'

/** Every app in the superapp. The directory and install manifests are built from this list. */
export const appRegistry: readonly AppManifest[] = [
  sampleManifest,
  alignerManifest,
  calendarManifest,
  fitnessManifest,
  macrosManifest,
  moneyManifest,
]
