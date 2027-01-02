import 'server-only'
import { NotSmallJson, readSmallJson } from '@/lib/small-json'
import {
  hearFriend,
  showCard,
  type DoorAnswer,
  type DoorDeps,
} from '../application/fitness-answer-friend.use-case'

/** What someone sees who taps an invite instead of pasting it. Opening it never uses it up. */
export const INVITE_PAGE =
  'This is a friend invite. Copy the whole link and paste it into the Friends page of your own app.'

const keyOf = (request: Request) =>
  request.headers.get('authorization')?.replace(/^Bearer /, '') ?? null

const answerWith = ({ status, body }: { status: number; body: object }) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

const isBrowser = (request: Request) => /text\/html/.test(request.headers.get('accept') ?? '')

/**
 * The public route friends' apps talk to, as plain web requests: GET for the card, POST to use an
 * invite or say goodbye (ADR-0029). It never says why something failed.
 */
export const createFriendDoor = (deps: DoorDeps) => {
  const show = showCard(deps)
  const hear = hearFriend(deps)

  const answer = async (request: Request): Promise<DoorAnswer> =>
    request.method === 'GET'
      ? show(keyOf(request))
      : hear(await readSmallJson(request), keyOf(request))

  return async (request: Request): Promise<Response> => {
    try {
      const answered = await answer(request)
      if (answered.status === 401 && isBrowser(request)) {
        return new Response(INVITE_PAGE, {
          status: 401,
          headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
        })
      }
      return answerWith(answered)
    } catch (error) {
      // What a stranger sent is not worth a log line; our own failure is, without whose it was.
      if (!(error instanceof NotSmallJson)) {
        console.error('friend card not answered', error instanceof Error ? error.message : error)
      }
      return answerWith({ status: 400, body: { error: 'could not do that' } })
    }
  }
}
