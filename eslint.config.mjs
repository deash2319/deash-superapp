import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import prettier from 'eslint-config-prettier/flat'
import boundaries from 'eslint-plugin-boundaries'

const APP = '{{ from.element.captured.app }}'

/** Layers of the same app that a file may import. */
const sameApp = (...types) => types.map((type) => ({ element: { type, captured: { app: APP } } }))
const shared = (...types) => types.map((type) => ({ element: { type } }))
const policy = (type, to) => ({ from: { element: { type } }, allow: { to } })

const layer = (type) => ({ type, pattern: `src/apps/*/${type}`, capture: ['app'] })

/** Packages a layer must not import (standards §1 and §3). */
const restrict = (files, group, message) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] },
})

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    rules: {
      // The `function` keyword is never used; write const arrow functions.
      'no-restricted-syntax': [
        'error',
        { selector: 'FunctionDeclaration', message: 'Use a const arrow function.' },
        {
          selector:
            'FunctionExpression:not(MethodDefinition > FunctionExpression):not(Property[method=true] > FunctionExpression):not(Property[kind=/^(get|set)$/] > FunctionExpression)',
          message: 'Use an arrow function.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { alwaysTryTypes: true } },
      'boundaries/legacy-templates': false,
      'boundaries/elements': [
        layer('domain'),
        layer('application'),
        layer('infrastructure'),
        layer('server'),
        layer('ui'),
        { type: 'app', pattern: 'src/apps/*', capture: ['app'] },
        { type: 'registry', pattern: 'src/apps' },
        { type: 'routes', pattern: 'src/app' },
        { type: 'integrations', pattern: 'src/integrations' },
        { type: 'lib', pattern: 'src/lib' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            policy('domain', sameApp('domain')),
            policy('application', [...sameApp('application', 'domain'), ...shared('lib')]),
            policy('infrastructure', [
              ...sameApp('infrastructure', 'application', 'domain'),
              ...shared('lib'),
            ]),
            policy('server', [
              ...sameApp('server', 'application', 'domain', 'infrastructure'),
              ...shared('lib', 'integrations'),
            ]),
            policy('ui', [...sameApp('ui', 'server', 'domain'), ...shared('lib')]),
            // The app's root files (index.ts, <slug>.manifest.ts) assemble its public surface.
            policy('app', [
              ...sameApp('app', 'domain', 'application', 'server', 'ui'),
              ...shared('lib'),
            ]),
            policy('registry', [
              { element: { type: 'app', fileInternalPath: ['index.ts', '*.manifest.ts'] } },
              ...shared('registry', 'lib'),
            ]),
            // Outsiders see only an app's public surface and its theme.
            policy('routes', [
              { element: { type: 'app', fileInternalPath: ['index.ts', '*.theme.css'] } },
              ...shared('routes', 'registry', 'lib', 'integrations'),
            ]),
            policy('integrations', shared('integrations', 'lib')),
            policy('lib', shared('lib')),
          ],
        },
      ],
    },
  },
  restrict(
    ['src/apps/*/domain/**', 'src/apps/*/application/**'],
    ['react', 'react-dom', 'next', 'next/*', '@supabase/*'],
    'Domain and application stay framework-free.',
  ),
  restrict(
    ['src/apps/*/ui/**', 'src/apps/*/server/**', 'src/app/**'],
    ['@supabase/*'],
    'Supabase calls belong in infrastructure/ or src/lib/supabase.',
  ),
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
])
