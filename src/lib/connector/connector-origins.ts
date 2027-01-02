/** Where Claude takes a person back to after they allow it. Anything else is refused. */
const CALLBACKS = [
  'https://claude.ai/api/mcp/auth_callback',
  'https://claude.com/api/mcp/auth_callback',
]

/** True only for Claude's own address, whatever follows the `?`. */
export const isClaudeCallback = (address: string) => {
  if (!URL.canParse(address)) return false
  const url = new URL(address)
  return CALLBACKS.includes(`${url.origin}${url.pathname}`) && !url.username && !url.password
}
