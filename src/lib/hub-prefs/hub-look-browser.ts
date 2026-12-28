import {
  DEFAULT_LOOK,
  HUB_BACKDROPS,
  hubLookSchema,
  LAPTOP_QUERY,
  styleOn,
  type HubLook,
} from './hub-prefs.entity'

/** Where this browser keeps its copy of the look, so the first paint is right (ADR-0025). */
export const HUB_LOOK_KEY = 'hub-look'

type LookStorage = Pick<Storage, 'getItem' | 'setItem'>
type LookRoot = Pick<HTMLElement, 'setAttribute'>

/** This browser's copy; the default look when there is none, or storage is off. */
export const readStoredLook = (storage: LookStorage | undefined): HubLook => {
  try {
    const parsed = hubLookSchema.safeParse(JSON.parse(storage?.getItem(HUB_LOOK_KEY) ?? 'null'))
    return parsed.success ? parsed.data : DEFAULT_LOOK
  } catch {
    return DEFAULT_LOOK
  }
}

export const storeLook = (storage: LookStorage | undefined, look: HubLook) => {
  try {
    storage?.setItem(HUB_LOOK_KEY, JSON.stringify(look))
  } catch {
    // Storage is off or full: the look still applies now and is saved on the server.
  }
}

/** Puts the look on `<html>`, where `hub-glass.css` reads it. */
export const applyLook = (root: LookRoot, look: HubLook, isLaptop: boolean) => {
  root.setAttribute('data-hub-style', styleOn(look, isLaptop ? 'laptop' : 'phone'))
  root.setAttribute('data-hub-backdrop', look.backdrop)
}

/**
 * A tiny script for the root layout's `<head>`: applies this browser's copy of the look before the
 * first paint, so Glass never shows Classic first. It mirrors `readStoredLook` and `applyLook`,
 * written out because nothing is loaded yet when it runs. Only the hub's own pages read what it
 * sets, so the mini-apps are not touched.
 */
export const hubLookBootScript = () =>
  `(() => { try {
  const look = JSON.parse(localStorage.getItem('${HUB_LOOK_KEY}') || '{}');
  const style = matchMedia('${LAPTOP_QUERY}').matches ? look.laptopStyle : look.phoneStyle;
  const root = document.documentElement;
  root.setAttribute('data-hub-style', style === 'glass' ? 'glass' : 'classic');
  root.setAttribute('data-hub-backdrop', ${JSON.stringify(HUB_BACKDROPS)}.includes(look.backdrop) ? look.backdrop : '${DEFAULT_LOOK.backdrop}');
} catch (error) {} })()`
