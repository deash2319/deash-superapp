import { fireEvent, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useNookLibrary } from '../hooks/use-nook-library.hook'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { NookLists } from './nook-lists.component'

const Mine = ({ isYours = true }) => (
  <NookLists lists={useNookLibrary().lists} isYours={isYours} title="My lists" />
)

it('links each list and can make a new one', async () => {
  await renderNook(<Mine />)
  expect(screen.getByRole('link', { name: /^Holiday reads\s*2 books/ })).toHaveAttribute(
    'href',
    `/nook/lists/${SAMPLE.list}`,
  )
  fireEvent.click(screen.getByRole('button', { name: 'New list' }))
  expect(screen.getByRole('dialog', { name: 'New list' })).toBeInTheDocument()
})

it('explains lists to someone with none, and hides them when they are another’s', async () => {
  await renderNook(<Mine />, { start: 'empty' })
  expect(screen.getByText(/Group books your own way/)).toBeInTheDocument()
})

it('is not there for another’s library without lists', async () => {
  await renderNook(<Mine isYours={false} />, { start: 'empty' })
  expect(screen.queryByText('My lists')).not.toBeInTheDocument()
})
