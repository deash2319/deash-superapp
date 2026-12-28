/**
 * Creates the two accounts, their household and profiles. Safe to run again.
 *
 *   SEED_MEMBERS="Name:email,Name:email" NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SECRET_KEY=… \
 *     pnpm seed:household            # dry run
 *     pnpm seed:household --apply    # make the changes
 */
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'

const env = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    SUPABASE_SECRET_KEY: z.string().min(1),
    SEED_MEMBERS: z.string().min(1),
  })
  .parse(process.env)

const members = env.SEED_MEMBERS.split(',').map((entry) => {
  const [name, email] = entry.split(':')
  return z
    .object({
      name: z.string().trim().min(1),
      email: z.string().trim().toLowerCase().pipe(z.email()),
    })
    .parse({ name, email })
})
const isApply = process.argv.includes('--apply')

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
})
const core = supabase.schema('core')

const check = <R extends { data: unknown; error: { message: string } | null }>(
  response: R,
): R['data'] => {
  if (response.error) throw new Error(response.error.message)
  return response.data
}

const main = async () => {
  const { users } = check(await supabase.auth.admin.listUsers())
  const existing = check(
    await core.from('households').select('id').eq('is_deleted', false).limit(1),
  )
  let householdId: string | undefined = existing?.[0]?.id
  console.log(householdId ? 'Household exists.' : 'Will create the household.')
  if (!householdId && isApply) {
    householdId = check(
      await core.from('households').insert({ name: 'Home' }).select('id').single(),
    )?.id
  }

  for (const { name, email } of members) {
    let userId = users.find((user) => user.email === email)?.id
    console.log(`${name}: ${userId ? 'account exists' : 'will create the account'}`)
    if (!isApply) continue

    userId ??= check(await supabase.auth.admin.createUser({ email, email_confirm: true })).user?.id
    if (!userId || !householdId) throw new Error(`Could not set up ${name}`)

    const profile = check(await core.from('profiles').select('id').eq('id', userId).limit(1))
    if (!profile?.length) {
      check(await core.from('profiles').insert({ id: userId, display_name: name }))
    }
    const membership = check(
      await core
        .from('household_members')
        .select('id')
        .eq('household_id', householdId)
        .eq('user_id', userId)
        .eq('is_deleted', false),
    )
    if (!membership?.length) {
      check(
        await core.from('household_members').insert({ household_id: householdId, user_id: userId }),
      )
    }
  }
  console.log(isApply ? 'Done.' : 'Dry run only. Add --apply to make the changes.')
}

await main()
