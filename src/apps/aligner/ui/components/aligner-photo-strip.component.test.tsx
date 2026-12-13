import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AlignerPhotoStrip, angleLabel } from './aligner-photo-strip.component'

const PHOTO = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='

const checkin = {
  id: 'c1',
  treatmentId: 't1',
  takenOn: '2026-12-12',
  note: null,
  photos: { left: null, front: 'front.jpg', right: 'right.jpg' },
}

describe('angleLabel', () => {
  it('capitalises the angle', () => {
    expect(angleLabel('front')).toBe('Front')
  })
})

describe('AlignerPhotoStrip', () => {
  it('shows each angle, with a box for the one that is missing', () => {
    render(
      <AlignerPhotoStrip
        checkin={checkin}
        photoUrls={{ 'front.jpg': PHOTO, 'right.jpg': PHOTO }}
      />,
    )
    expect(screen.getByRole('img', { name: 'Front' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Right' })).toBeInTheDocument()
    expect(screen.getByText('Left')).toBeInTheDocument()
  })

  it('shows a box for a photo whose file is gone', () => {
    render(<AlignerPhotoStrip checkin={checkin} photoUrls={{}} />)
    expect(screen.queryAllByRole('img')).toHaveLength(0)
  })

  it('shows three empty boxes when there is no check-in', () => {
    render(<AlignerPhotoStrip checkin={undefined} photoUrls={{}} />)
    expect(['Left', 'Front', 'Right'].map((label) => screen.getByText(label))).toHaveLength(3)
  })
})
