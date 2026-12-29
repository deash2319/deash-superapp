import { parseThemeChoice, themeAttribute, themeStorageKey, type ThemeChoice } from './theme.entity'

/** The bits of the phone's storage the theme uses; tests pass a stand-in. */
export type ThemeStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** The page's root element (`<html>`), where `data-theme` goes. */
export type ThemeRoot = Pick<HTMLElement, 'setAttribute' | 'removeAttribute'>

/** This phone's copy of one app's choice. Storage can be off (private browsing): then follow the phone. */
export const readStoredTheme = (storage: ThemeStorage | undefined, slug: string): ThemeChoice => {
  try {
    return parseThemeChoice(storage?.getItem(themeStorageKey(slug)))
  } catch {
    return 'system'
  }
}

/** Keeps this phone's copy, so the next visit paints the right colours from the start. */
export const storeTheme = (
  storage: ThemeStorage | undefined,
  slug: string,
  choice: ThemeChoice,
) => {
  try {
    if (choice === 'system') storage?.removeItem(themeStorageKey(slug))
    else storage?.setItem(themeStorageKey(slug), choice)
  } catch {
    // Storage is off or full: the choice still applies now and is saved on the server.
  }
}

/** Switches the page's colours: each app's tokens follow `color-scheme`, set from this attribute. */
export const applyTheme = (root: ThemeRoot, choice: ThemeChoice) => {
  const value = themeAttribute(choice)
  if (value) root.setAttribute('data-theme', value)
  else root.removeAttribute('data-theme')
}

/**
 * A tiny script for the root layout's `<head>`. It runs before the first paint, works out which
 * app the address belongs to and applies this phone's saved choice for it, so a page never shows
 * the wrong colours first. In Glass every app shares the hub's choice (ADR-0026), so it runs after
 * the script that sets the look (`hubLookBootScript`). It mirrors `themeSlugForPath`, `readStoredTheme` and `applyTheme`,
 * written out because nothing is loaded yet when it runs.
 */
export const themeBootScript = (appSlugs: readonly string[]) =>
  `(() => { try {
  const apps = ${JSON.stringify(appSlugs)};
  const segment = location.pathname.split('/')[1] || '';
  const isGlass = document.documentElement.getAttribute('data-hub-style') === 'glass';
  const slug = !isGlass && apps.includes(segment) ? segment : 'shell';
  const choice = localStorage.getItem('theme:' + slug);
  if (choice === 'light' || choice === 'dark') document.documentElement.setAttribute('data-theme', choice);
} catch (error) {} })()`
