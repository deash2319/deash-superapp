/** Makes the id for a new row, so a row has its id before it is saved anywhere. */
export type NewId = () => string

/** The time now; tests pass a fixed one. */
export type Clock = () => Date
