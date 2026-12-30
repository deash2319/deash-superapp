import { fireEvent } from '@testing-library/react'

type Box = { left: number; top: number; width: number; height: number }

/** jsdom lays nothing out, so a test says where an element is. */
export const placeAt = (element: Element, { left, top, width, height }: Box) => {
  element.getBoundingClientRect = () => new DOMRect(left, top, width, height)
}

const MOUSE = { button: 0, pointerId: 1, pointerType: 'mouse' }

/** Picks something up with the mouse and carries it to a point, without letting go. */
export const pickUp = (element: Element, from: [number, number], to: [number, number]) => {
  fireEvent.pointerDown(element, { ...MOUSE, clientX: from[0], clientY: from[1] })
  fireEvent.pointerMove(window, { ...MOUSE, clientX: to[0], clientY: to[1] })
}

export const letGo = () => fireEvent.pointerUp(window, MOUSE)
