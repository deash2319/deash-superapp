'use client'

import type { CSSProperties } from 'react'
import { Toaster as Sonner } from 'sonner'

export { toast } from 'sonner'

/** Mounted once by the shell; apps only call `toast()`. */
export const Toaster = () => (
  <Sonner
    theme="system"
    position="top-center"
    mobileOffset={{ top: 'calc(1rem + env(safe-area-inset-top))' }}
    style={
      {
        '--normal-bg': 'var(--popover)',
        '--normal-text': 'var(--popover-foreground)',
        '--normal-border': 'var(--border)',
        '--border-radius': 'var(--radius)',
        // An open sheet turns the rest of the page off; a toast's Undo has to stay pressable.
        pointerEvents: 'auto',
      } as CSSProperties
    }
  />
)
