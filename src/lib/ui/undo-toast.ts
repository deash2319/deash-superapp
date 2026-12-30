import { toast } from './toast'

/**
 * The message after a delete, a move or an edit, with Undo, so it is the same in every app. The
 * change is already on the screen; `undo` puts it back.
 *
 * @example toastWithUndo(`Deleted ${meal.name}`, () => restore(meal.id))
 */
export const toastWithUndo = (message: string, undo: () => void) =>
  toast(message, { action: { label: 'Undo', onClick: () => undo() } })
