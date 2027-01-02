import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { MoneySplitSlider } from './money-split-slider.component'

const STOPS = [0, 35, 50, 65, 100]

const Slider = ({ start = 50, stops = STOPS, onChange = vi.fn(), ...sides }) => {
  const [mine, setMine] = useState(start)
  return (
    <MoneySplitSlider
      mine={mine}
      stops={stops}
      partnerName="Mei"
      left={{ name: 'Your share', text: '$60.00' }}
      right={{ name: 'Mei owes you', text: '$1.00' }}
      {...sides}
      onChange={(next) => {
        onChange(next)
        setMine(next)
      }}
    />
  )
}

const handle = () => screen.getByRole('slider', { name: 'Split' })

describe('MoneySplitSlider', () => {
  it('says where it is, and shows both sides with what each comes to', () => {
    render(<Slider start={65} />)
    expect(handle()).toHaveAttribute('aria-valuenow', '65')
    expect(handle()).toHaveAttribute('aria-valuetext', 'You 65%, Mei 35%')
    expect(screen.getByText('Your share').parentElement).toHaveTextContent('$60.00')
    expect(screen.getByText('Mei owes you').parentElement).toHaveTextContent('$1.00')
  })

  it('arrow keys move to the next stop', async () => {
    const user = userEvent.setup()
    render(<Slider />)
    handle().focus()
    await user.keyboard('{ArrowRight}')
    expect(handle()).toHaveAttribute('aria-valuenow', '65')
    await user.keyboard('{ArrowLeft}{ArrowDown}')
    expect(handle()).toHaveAttribute('aria-valuenow', '35')
    await user.keyboard('{ArrowUp}')
    expect(handle()).toHaveAttribute('aria-valuenow', '50')
  })

  it('Home and End go to the first and last, and it stops there', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Slider onChange={onChange} />)
    handle().focus()
    await user.keyboard('{End}{ArrowRight}')
    expect(handle()).toHaveAttribute('aria-valuenow', '100')
    await user.keyboard('{Home}')
    expect(handle()).toHaveAttribute('aria-valuenow', '0')
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('tapping 65/35 picks it', async () => {
    const user = userEvent.setup()
    render(<Slider />)
    expect(screen.getByRole('button', { name: '50/50' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: '65/35' }))
    expect(handle()).toHaveAttribute('aria-valuenow', '65')
    expect(screen.getByRole('button', { name: '65/35' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('dragging snaps to the nearest stop', () => {
    const onChange = vi.fn()
    render(<Slider onChange={onChange} />)
    vi.spyOn(screen.getByTestId('split-bar'), 'getBoundingClientRect').mockReturnValue({
      left: 100,
      width: 200,
    } as DOMRect)
    fireEvent.pointerMove(handle(), { clientX: 250, pointerId: 1 })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.pointerDown(handle(), { clientX: 200, pointerId: 1, button: 0 })
    fireEvent.pointerMove(handle(), { clientX: 224, pointerId: 1 })
    expect(onChange).toHaveBeenLastCalledWith(65)
    fireEvent.pointerMove(handle(), { clientX: 226, pointerId: 1 })
    expect(onChange).toHaveBeenCalledTimes(1)
    fireEvent.pointerMove(handle(), { clientX: 20, pointerId: 1 })
    expect(onChange).toHaveBeenLastCalledWith(0)
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientX: 300, pointerId: 1 })
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it.each([
    [80, 71],
    [20, 29],
  ])('touching the handle at %s on a phone changes nothing', (start, drawnAt) => {
    const onChange = vi.fn()
    render(<Slider start={start} stops={[0, 20, 35, 50, 65, 80, 100]} onChange={onChange} />)
    vi.spyOn(screen.getByTestId('split-bar'), 'getBoundingClientRect').mockReturnValue({
      left: 16,
      width: 358,
    } as DOMRect)
    const clientX = 16 + (drawnAt * 358) / 100
    fireEvent.pointerDown(handle(), { clientX, pointerId: 1, button: 0 })
    fireEvent.pointerMove(handle(), { clientX: clientX + 3, pointerId: 1 })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('shows only one side when one of you covers it all', () => {
    const { unmount } = render(<Slider start={0} />)
    expect(screen.queryByText('Your share')).not.toBeInTheDocument()
    expect(screen.getByText('Mei owes you')).toBeInTheDocument()
    unmount()
    render(<Slider start={100} />)
    expect(screen.queryByText('Mei owes you')).not.toBeInTheDocument()
  })

  it('leaves out a label with no room, never the picked one', () => {
    render(<Slider start={60} stops={[50, 60, 65, 100]} />)
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      '60/40',
      '100/0',
    ])
  })
})
