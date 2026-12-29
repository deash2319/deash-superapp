'use client'

import { useRef } from 'react'
import { fallingEffect } from '@/lib/hub-prefs/hub-prefs.entity'
import { useHubLook, useIsGlass, useIsLaptop } from '@/lib/hub-prefs/use-hub-look.hook'
import { useGlassFalling } from './use-glass-falling.hook'
import { useHasGlassGround } from './use-glass-ground.hook'
import { useGlassLenses } from './use-glass-lenses.hook'

/**
 * What is behind the glass: the landscape, a veil that keeps text readable, and what falls. All
 * of it is decoration. The root layout holds the only one, above the hub and every app, so it
 * carries on from screen to screen (ADR-0026). Where there is no Glass it is not shown, and its
 * picture is not downloaded.
 */
export const GlassScene = () => {
  const look = useHubLook()
  const isLaptop = useIsLaptop()
  const hasGround = useHasGlassGround()
  const isShown = useIsGlass() && hasGround
  const effect = isShown ? fallingEffect(look) : 'none'
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const defsRef = useRef<SVGDefsElement>(null)
  useGlassFalling(canvasRef, effect)
  // A phone keeps the plain, cheaper glass, so scrolling stays smooth.
  useGlassLenses(defsRef, isShown && isLaptop)

  return (
    <div aria-hidden className="glass-scene">
      <div className="glass-scene-picture" />
      <canvas ref={canvasRef} data-effect={effect} className="glass-scene-falling" />
      <svg width="0" height="0" className="absolute">
        <defs ref={defsRef} />
      </svg>
    </div>
  )
}
