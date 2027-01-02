/** Something sent by another server that is not the small JSON message it should be. */
export class NotSmallJson extends Error {}

/**
 * Reads JSON sent by a server we don't control, and stops as soon as it is too big, so nobody can
 * fill our memory. Throws `NotSmallJson` for anything but JSON of at most `maxBytes`.
 */
export const readSmallJson = async (
  { body, headers }: Pick<Request | Response, 'body' | 'headers'>,
  maxBytes = 32_000,
): Promise<unknown> => {
  if (!body || !/json/i.test(headers.get('content-type') ?? '')) throw new NotSmallJson('not json')
  const parts: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  const reader = body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > maxBytes) {
      await reader.cancel()
      throw new NotSmallJson('too big')
    }
    parts.push(value)
  }
  const text = await new Blob(parts).text()
  try {
    return JSON.parse(text)
  } catch {
    throw new NotSmallJson('not json')
  }
}
