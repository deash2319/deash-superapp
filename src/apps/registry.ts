import type { AppManifest } from '@/lib/app-manifest'
import { alignerManifest } from './aligner/aligner.manifest'
import { calendarManifest } from './calendar/calendar.manifest'
import { fitnessManifest } from './fitness/fitness.manifest'
import { healthManifest } from './health/health.manifest'
import { macrosManifest } from './macros/macros.manifest'
import { moneyManifest } from './money/money.manifest'
import { nookManifest } from './nook/nook.manifest'
import { pinsManifest } from './pins/pins.manifest'
import { weddingManifest } from './wedding/wedding.manifest'

/** Every app in the superapp. The directory and install manifests are built from this list. */
export const appRegistry: readonly AppManifest[] = [
  alignerManifest,
  calendarManifest,
  fitnessManifest,
  healthManifest,
  macrosManifest,
  moneyManifest,
  nookManifest,
  pinsManifest,
  weddingManifest,
]
