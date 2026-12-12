/** Returns `value` only if it is a path on this site, so sign-in cannot redirect elsewhere. */
export const safeNextPath = (value: unknown) =>
  typeof value === 'string' && /^\/(?![/\\])[^\\\s]*$/.test(value) ? value : '/'
