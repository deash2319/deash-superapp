'use client'

import { useState } from 'react'
import { Input } from '@/lib/ui/input'
import { cn } from '@/lib/utils'
import { isEmoji } from '../../domain/money-emoji.entity'

/** A short list that covers friends and spending. Any other can be typed. */
export const EMOJI_CHOICES = [
  '💃',
  '🎓',
  '🏠',
  '💼',
  '⚽',
  '🏸',
  '🏋️',
  '🎮',
  '🎤',
  '🎬',
  '🎉',
  '🎂',
  '🍽️',
  '🍜',
  '🍲',
  '🍣',
  '🍕',
  '🥞',
  '☕',
  '🧋',
  '🍺',
  '🛒',
  '🥬',
  '🍞',
  '🚗',
  '🚌',
  '🚇',
  '✈️',
  '🏖️',
  '⛺',
  '🏨',
  '⛽',
  '💡',
  '💧',
  '📱',
  '📺',
  '🛋️',
  '🔧',
  '🧹',
  '👕',
  '👟',
  '💄',
  '💊',
  '🏥',
  '🦷',
  '🐶',
  '🐱',
  '👶',
  '🎁',
  '💍',
  '📚',
  '🎨',
  '🎵',
  '💳',
  '🏦',
  '📦',
  '❤️',
  '⭐',
  '🌳',
  '🙏',
] as const

type MoneyEmojiFieldProps = { value: string; onChange: (emoji: string) => void; label?: string }

/** One emoji, picked from a grid that opens under the button or typed with the phone's own. */
export const MoneyEmojiField = ({ value, onChange, label = 'Icon' }: MoneyEmojiFieldProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const pick = (emoji: string) => {
    onChange(emoji)
    setIsOpen(false)
  }
  return (
    <>
      <button
        type="button"
        aria-label={value ? `${label}: ${value}. Change` : `Choose an ${label.toLowerCase()}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="flex h-11 w-14 shrink-0 items-center justify-center rounded-md border border-input text-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {value || '＋'}
      </button>
      {isOpen && (
        <div className="order-last flex w-full basis-full flex-col gap-2 rounded-lg border p-2">
          <div
            role="group"
            aria-label={label}
            className="grid max-h-60 grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] overflow-y-auto"
          >
            {EMOJI_CHOICES.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-pressed={emoji === value}
                aria-label={emoji}
                onClick={() => pick(emoji)}
                className={cn(
                  'flex h-11 items-center justify-center rounded-md text-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  emoji === value && 'bg-secondary',
                )}
              >
                {emoji}
              </button>
            ))}
          </div>
          <Input
            aria-label="Another emoji"
            placeholder="Or type any other emoji"
            autoComplete="off"
            value=""
            onChange={({ target }) => {
              const typed = target.value.trim()
              if (isEmoji(typed)) pick(typed)
            }}
          />
        </div>
      )}
    </>
  )
}
