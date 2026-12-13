/**
 * Creates a new app from `templates/app`:  pnpm new-app <slug> ["Display name"]
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RESERVED = [
  'api',
  'ask',
  'auth',
  'core',
  'extensions',
  'icons',
  'login',
  'manifests',
  'public',
  'realtime',
  'settings',
  'shell',
  'storage',
  'vault',
]
const LAYERS = ['domain', 'application', 'infrastructure', 'server']

const read = (path: string) => readFileSync(path, 'utf8')

const write = (path: string, content: string) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

const edit = (path: string, find: string | RegExp, replace: (match: string) => string) => {
  const before = read(path)
  const after = before.replace(find, replace)
  if (after === before) throw new Error(`Could not update ${path}`)
  writeFileSync(path, after)
}

const assertUsable = (root: string, slug: string) => {
  if (!/^[a-z][a-z0-9]*$/.test(slug)) {
    throw new Error('Use a slug of lower-case letters and digits, starting with a letter.')
  }
  if (RESERVED.includes(slug)) throw new Error(`"${slug}" is reserved.`)
  const apps = join(root, 'src/apps')
  const taken = readdirSync(apps, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
  // Install scope is a prefix match, so one slug must not start with another.
  const clash = taken.find((other) => other.startsWith(slug) || slug.startsWith(other))
  if (clash) throw new Error(`"${slug}" clashes with the app "${clash}".`)
}

export const createApp = (root: string, slug: string, name?: string, now = new Date()) => {
  assertUsable(root, slug)
  const Pascal = slug.charAt(0).toUpperCase() + slug.slice(1)
  const displayName = name ?? Pascal
  if (!/^[\p{L}\p{N} -]+$/u.test(displayName)) {
    throw new Error('Use only letters, digits, spaces and hyphens in the display name.')
  }
  const fill = (text: string) =>
    text
      .replaceAll('__slug__', slug)
      .replaceAll('__camel__', slug)
      .replaceAll('__Pascal__', Pascal)
      .replaceAll('__Name__', displayName)

  const templates = join(root, 'templates/app')
  const copy = (from: string, to: string) =>
    write(join(root, to), fill(read(join(templates, from))))
  const appDir = `src/apps/${slug}`

  for (const file of readdirSync(join(templates, 'app'), { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.tmpl')) continue
    copy(join('app', file), join(appDir, fill(file.replace(/\.tmpl$/, ''))))
  }
  for (const layer of LAYERS) write(join(root, appDir, layer, '.gitkeep'), '')
  copy('route/layout.tsx.tmpl', `src/app/(apps)/${slug}/layout.tsx`)
  copy('route/page.tsx.tmpl', `src/app/(apps)/${slug}/page.tsx`)

  const stamp = now.toISOString().replace(/\D/g, '').slice(0, 14)
  copy('db/migration.sql.tmpl', `supabase/migrations/${stamp}_${slug}_init.sql`)
  copy('db/rls.test.sql.tmpl', `supabase/tests/${slug}/001-${slug}-rls.test.sql`)

  const registry = join(root, 'src/apps/registry.ts')
  edit(registry, /\nimport .*(?=\n\n)/, (last) => {
    return `${last}\nimport { ${slug}Manifest } from './${slug}/${slug}.manifest'`
  })
  edit(registry, /appRegistry: readonly AppManifest\[\] = \[[^\]]*/, (list) => {
    return `${list.replace(/,?\s*$/, '')}, ${slug}Manifest`
  })
  const themes = join(root, 'src/apps/themes.css')
  write(themes, `${read(themes)}@import './${slug}/${slug}.theme.css';\n`)
  // Lets the API reach the new schema.
  const config = join(root, 'supabase/config.jsonc')
  if (existsSync(config)) {
    // The list may be wrapped by Prettier, with a trailing comma after the last schema.
    edit(config, /"schemas":\s*\[[^\]]*/, (list) => `${list.replace(/,?\s*$/, '')}, "${slug}"`)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [slug, name] = process.argv.slice(2)
  if (!slug) {
    console.error('Usage: pnpm new-app <slug> ["Display name"]')
    process.exit(1)
  }
  createApp(process.cwd(), slug, name)
  console.log(`Created "${slug}". Next: pnpm format && pnpm test, then expose the schema`)
  console.log('in the Supabase Data API settings after the migration has run.')
}
