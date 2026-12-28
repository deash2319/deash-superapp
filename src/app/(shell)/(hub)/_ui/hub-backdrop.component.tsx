'use client'

import { useRef } from 'react'
import { fallingEffect, styleOn } from '@/lib/hub-prefs/hub-prefs.entity'
import { useHubLook, useIsLaptop } from '@/lib/hub-prefs/use-hub-look.hook'
import { useHubFalling } from './use-hub-falling.hook'
import { useHubLenses } from './use-hub-lenses.hook'

/**
 * What is behind the glass: the landscape, a veil that keeps text readable, and what falls. All
 * of it is decoration. In Classic it is not shown, and its picture is not downloaded.
 */
export const HubBackdrop = () => {
  const look = useHubLook()
  const isGlass = styleOn(look, useIsLaptop() ? 'laptop' : 'phone') === 'glass'
  const effect = isGlass ? fallingEffect(look) : 'none'
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const defsRef = useRef<SVGDefsElement>(null)
  useHubFalling(canvasRef, effect)
  useHubLenses(defsRef, isGlass)

  return (
    <div aria-hidden className="hub-scene">
      <div className="hub-scene-picture" />
      <canvas ref={canvasRef} data-effect={effect} className="hub-scene-falling" />
      <svg width="0" height="0" className="absolute">
        <defs ref={defsRef} />
      </svg>
    </div>
  )
}
