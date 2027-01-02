import { describe, expect, it } from 'vitest'
import { genreFrom } from './nook-genre.entity'

describe('genreFrom', () => {
  it.each([
    [['Fiction', 'Fiction, romance, contemporary', 'Man-woman relationships'], 'Romance'],
    [['Fiction, mystery & detective, general', 'Fiction', 'England, fiction'], 'Mystery'],
    [['Science fiction', 'Fiction', 'Space and time'], 'Science fiction'],
    [['Fiction, historical', 'History, fiction', 'France'], 'Historical fiction'],
    [['Cooking, fiction', 'Fiction, general'], 'Fiction'],
    [['Cookbooks', 'Cooking, Italian'], 'Cooking'],
    [['World history', 'Roman Empire'], 'History'],
    [['Habit', 'Self-actualization (Psychology)'], 'Self-help'],
    [['Nonfiction'], 'Non-fiction'],
  ] as const)('reads %j as %s', (subjects, genre) => expect(genreFrom(subjects)).toBe(genre))

  it('says nothing when the subjects do not', () => {
    expect(genreFrom([])).toBeNull()
    expect(genreFrom(['Accessible book', 'Protected DAISY'])).toBeNull()
  })
})
