// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { NotSmallJson, readSmallJson } from './small-json'

const message = (text: string, type = 'application/json') =>
  new Response(text, { headers: { 'content-type': type } })

it('reads a small JSON message', async () => {
  expect(await readSmallJson(message('{"fc":1}'))).toEqual({ fc: 1 })
})

it.each([
  ['a page', message('<html>', 'text/html')],
  ['broken JSON', message('{"fc"')],
  ['nothing', new Response(null, { headers: { 'content-type': 'application/json' } })],
  ['something too big', message(JSON.stringify({ x: 'y'.repeat(40_000) }))],
])('refuses %s', async (_, sent) => {
  await expect(readSmallJson(sent)).rejects.toThrow(NotSmallJson)
})

it('stops reading as soon as it is too big', async () => {
  const cancel = vi.fn()
  let sent = 0
  const endless = new ReadableStream({
    pull: (controller) => {
      sent += 1
      controller.enqueue(new Uint8Array(10_000))
    },
    cancel,
  })
  const headers = new Headers({ 'content-type': 'application/json' })
  await expect(readSmallJson({ body: endless, headers })).rejects.toThrow('too big')
  expect(cancel).toHaveBeenCalled()
  expect(sent).toBeLessThan(7)
})
