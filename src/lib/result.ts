/** Outcome of an operation with expected failures; unexpected ones throw instead. */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }
