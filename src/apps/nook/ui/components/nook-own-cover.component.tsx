'use client'

import { useRef, useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { PhotoFileInput } from '@/lib/ui/photo-file-input'
import {
  PLAIN_CHOICE,
  useNookCoverReader,
  type ChosenCover,
} from '../hooks/use-nook-cover-reader.hook'
import { NookCover } from './nook-cover.component'
import { NookField } from './nook-field.component'
import { NookFormSheet } from './nook-form-sheet.component'
import { NookAction } from './nook-header.component'

type NookOwnCoverProps = {
  title: string
  author: string | null
  isOpen: boolean
  onClose: () => void
  onChoose: (cover: ChosenCover) => void
}

const LINK_FAILED =
  'That picture cannot be used from its site. Save it or take a screenshot, then choose it from your photos.'
const PHOTO_FAILED = 'That photo could not be read. Try another one.'

/** When no cover found is right: a photo, a link, or a plain cover with the title on it. */
export const NookOwnCover = ({ title, author, isOpen, onClose, onChoose }: NookOwnCoverProps) => {
  const reader = useNookCoverReader()
  const camera = useRef<HTMLInputElement>(null)
  const album = useRef<HTMLInputElement>(null)
  const [link, setLink] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const take = async (read: () => Promise<ChosenCover | null>, failed: string) => {
    setIsBusy(true)
    setError(null)
    const cover = await read()
    setIsBusy(false)
    if (!cover) {
      setError(failed)
      return
    }
    onChoose(cover)
    onClose()
  }
  const takeFile = (file: File | undefined) => {
    if (file) void take(() => reader.fromFile(file), PHOTO_FAILED)
  }
  const takeLink = (event: FormEvent) => {
    event.preventDefault()
    void take(() => reader.fromLink(link ?? ''), LINK_FAILED)
  }

  return (
    <NookFormSheet title="Add your own" isOpen={isOpen} onClose={onClose}>
      <div className="flex items-center gap-5">
        <NookCover
          book={{ title, author, cover: { path: null, url: null, colour: null, ink: null } }}
          className="w-28"
        />
        <p className="text-sm text-muted-foreground">
          Without a picture, the book gets a plain cover like this.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-col divide-y border-b">
        <NookAction disabled={isBusy} onClick={() => camera.current?.click()}>
          Take a photo of the book
        </NookAction>
        <NookAction disabled={isBusy} onClick={() => album.current?.click()}>
          Choose from your photos
        </NookAction>
        {link === null ? (
          <NookAction onClick={() => setLink('')}>Paste a link to a picture</NookAction>
        ) : (
          <form onSubmit={takeLink} className="flex items-end gap-4 py-3">
            <NookField
              label="Link to a picture"
              type="url"
              inputMode="url"
              autoFocus
              placeholder="https://"
              className="flex-1"
              value={link}
              onChange={(event) => setLink(event.target.value)}
            />
            <NookAction type="submit" disabled={isBusy || link.trim() === ''}>
              Use it
            </NookAction>
          </form>
        )}
      </div>
      <PhotoFileInput
        ref={camera}
        label="Photo of the book"
        capture="environment"
        onPick={takeFile}
      />
      <PhotoFileInput ref={album} label="Picture from your photos" onPick={takeFile} />
      <Button
        size="block"
        disabled={isBusy}
        onClick={() => {
          onChoose(PLAIN_CHOICE)
          onClose()
        }}
      >
        Use the plain cover
      </Button>
    </NookFormSheet>
  )
}
