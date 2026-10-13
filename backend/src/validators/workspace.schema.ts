import { z } from 'zod'

export const profileSchema = z.object({ displayName: z.string().trim().min(2).max(80) })
export const cowSchema = z.object({ name: z.string().trim().min(1).max(80) })
export const noteSchema = z.object({ text: z.string().trim().min(1).max(2000) })
export const alertSchema = z.object({ status: z.enum(['acknowledged', 'resolved']) })
