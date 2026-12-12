import type { AppManifest } from '@/lib/app-manifest'
import { sampleManifest } from './sample/sample.manifest'

/** Every app in the superapp. The directory and install manifests are built from this list. */
export const appRegistry: readonly AppManifest[] = [sampleManifest]
