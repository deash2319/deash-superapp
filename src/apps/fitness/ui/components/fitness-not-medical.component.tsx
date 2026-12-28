import { InfoIcon } from 'lucide-react'

/** Said wherever the app gives training or injury advice: it is a guide, not a doctor. */
export const NotMedicalAdvice = () => (
  <p className="flex items-start gap-2 type-caption">
    <InfoIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
    This is general training guidance, not medical advice. For pain or an injury that is not getting
    better, see a doctor or physio.
  </p>
)
