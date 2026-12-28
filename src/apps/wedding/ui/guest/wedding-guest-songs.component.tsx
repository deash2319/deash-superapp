'use client'

import { XIcon } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import type { GuestPage } from '../../domain/wedding-guest-page.entity'
import { requestSong, withdrawSong } from '../../server/wedding-guest.actions'

type Song = GuestPage['songs'][number]

/** "Dancing Queen — ABBA", or the link when that's all they gave. */
const songText = (song: Song) =>
  song.title ? [song.title, song.artist].filter(Boolean).join(' — ') : (song.url ?? '')

/**
 * Songs for the dance floor: a link is best, a title and artist is fine. The group sees each
 * other's requests; nobody else does.
 */
export const WeddingGuestSongs = ({ songs }: { songs: Song[] }) => {
  const id = useId()
  const [list, setList] = useState(songs)
  const [values, setValues] = useState({ url: '', title: '', artist: '' })
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const url = values.url.trim() || null
    const title = values.title.trim() || null
    if (!url && !title) return setError('Add a link, or the song’s title.')
    if (url && !url.startsWith('https://'))
      return setError('Paste the whole link, starting https://')
    const song = { url, title, artist: values.artist.trim() || null }
    const result = await requestSong(song)
    if (!result.ok) return setError('That didn’t save. Try again in a moment.')
    setError(null)
    setList([...list, { ...song, id: result.value, byName: 'You', mine: true }])
    setValues({ url: '', title: '', artist: '' })
  }

  const remove = async (songId: string) => {
    const before = list
    setList(list.filter((song) => song.id !== songId))
    const result = await withdrawSong(songId)
    if (!result.ok) setList(before)
  }

  return (
    <div className="flex flex-col gap-3">
      {list.length > 0 && (
        <ul aria-label="Songs asked for" className="flex flex-col gap-2">
          {list.map((song) => (
            <li
              key={song.id}
              className="flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-sm"
            >
              <span className="min-w-0 flex-1">
                {song.url ? (
                  <a href={song.url} target="_blank" rel="noreferrer" className="underline">
                    {songText(song)}
                  </a>
                ) : (
                  songText(song)
                )}
                <span className="block text-xs text-muted-foreground">{`Asked for by ${song.mine ? 'you' : song.byName}`}</span>
              </span>
              {song.mine && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Take back ${songText(song)}`}
                  onClick={() => void remove(song.id)}
                >
                  <XIcon aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate className="flex flex-col gap-2">
        <label htmlFor={`${id}-url`} className="text-sm font-semibold">
          Link (Spotify, YouTube or SoundCloud)
        </label>
        <Input
          id={`${id}-url`}
          inputMode="url"
          value={values.url}
          maxLength={500}
          placeholder="https://"
          onChange={(event) => setValues({ ...values, url: event.target.value })}
        />
        <p className="text-xs text-muted-foreground">No link? A title and artist works too.</p>
        <div className="flex gap-2">
          <Input
            aria-label="Song title"
            value={values.title}
            maxLength={120}
            placeholder="Song"
            onChange={(event) => setValues({ ...values, title: event.target.value })}
          />
          <Input
            aria-label="Artist"
            value={values.artist}
            maxLength={120}
            placeholder="Artist"
            onChange={(event) => setValues({ ...values, artist: event.target.value })}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="h-11">
          Add song
        </Button>
        <p className="text-xs text-muted-foreground">
          A link helps us play the right one. Sorry in advance if we get it wrong!
        </p>
      </form>
    </div>
  )
}
