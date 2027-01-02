/** The longest emoji the database takes, in code points. */
const MAX_EMOJI_LENGTH = 16

const PICTURE = /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|\u20e3/u

/** Whether the text is one emoji and nothing else, however many parts it is made of. */
export const isEmoji = (text: string) =>
  PICTURE.test(text) &&
  [...text].length <= MAX_EMOJI_LENGTH &&
  [...new Intl.Segmenter('en').segment(text)].length === 1
