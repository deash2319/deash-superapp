import { z } from 'zod'

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email())
export const codeSchema = z
  .string()
  .trim()
  .regex(/^\d{6,8}$/)
