import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { MoneyPersonChip } from './money-person-chip.component'

it('says whether someone is picked, and tells when it is tapped', async () => {
  const onPress = vi.fn()
  render(<MoneyPersonChip name="Mei" avatar={<i />} isOn onPress={onPress} />)
  const chip = screen.getByRole('button', { name: 'Mei', pressed: true })
  await userEvent.click(chip)
  expect(onPress).toHaveBeenCalledOnce()
})
