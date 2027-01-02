import { QUICK_PAGES } from '../../domain/nook.constants'
import { fitPage, readTo, type Book } from '../../domain/nook-book.entity'
import { useNookToday } from './use-nook-library.hook'
import { useNookStore } from './use-nook-store.hook'

/** Moving on in a book: each tap shows at once and saves the page itself, so repeats do no harm. */
export const useNookProgress = (book: Book) => {
  const { run } = useNookStore()
  const today = useNookToday()
  const goTo = (to: { page: number; chapter: number }) => {
    const place = { page: fitPage(book, to.page), chapter: to.chapter, today }
    return run((app) => app.setProgress({ bookId: book.id, ...place }), {
      show: (data) => ({
        ...data,
        books: data.books.map((each) => (each.id === book.id ? readTo(each, place) : each)),
      }),
    })
  }
  return {
    goTo,
    addPages: () => goTo({ page: book.page + QUICK_PAGES, chapter: book.chapter }),
    addChapter: () => goTo({ page: book.page, chapter: book.chapter + 1 }),
  }
}
