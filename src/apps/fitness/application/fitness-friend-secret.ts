/** A new key or invite code: 32 random bytes, which nobody can guess. */
export const newFriendSecret = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

/** What is kept of a secret that opens something here, so a copy of the database opens nothing. */
export const hashFriendSecret = async (secret: string) => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
