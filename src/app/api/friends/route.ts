import { answerFriend } from '@/apps/friend-card'

/**
 * The one address friends' apps talk to. It is public (`src/proxy.ts` lets it through) and checks
 * its own keys (ADR-0029). Friends' apps remember this address, so it must never move.
 */
export const GET = (request: Request) => answerFriend(request)

/** A friend's app uses an invite, or says it removed us. */
export const POST = (request: Request) => answerFriend(request)
