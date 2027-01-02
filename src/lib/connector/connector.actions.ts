'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { settleConsent } from './connector-consent'

const formSchema = z.object({
  id: z.string().min(1).max(200),
  answer: z.enum(['allow', 'refuse']),
})

/** The consent page's two buttons. Goes back to Claude, or to our own page when it cannot. */
export const answerConsentAction = async (formData: FormData) => {
  const form = formSchema.safeParse(Object.fromEntries(formData))
  const back = form.success ? await settleConsent(form.data.id, form.data.answer === 'allow') : null
  redirect(back ?? '/oauth/consent')
}
