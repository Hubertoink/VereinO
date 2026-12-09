import { z } from 'zod'

// Each amount belongs to exactly one account and one purpose (null = unbound).
export const BookingBreakdownRow = z.object({
  accountId: z.number().nullable(),
  accountName: z.string(),
  accountColor: z.string().nullable(),
  earmarkId: z.number().nullable(),
  earmarkName: z.string().nullable(),
  type: z.string(),
  sphere: z.string(),
  classification: z.string(),
  cents: z.number().int()
})
export type BookingBreakdownRow = z.infer<typeof BookingBreakdownRow>
