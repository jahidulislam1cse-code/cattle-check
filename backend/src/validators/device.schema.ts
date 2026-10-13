import { z } from 'zod'

export const deviceSchema = z.object({
  cowId: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
  label: z.string().trim().min(2).max(80),
})
export const revokeDeviceSchema = z.object({ status: z.literal('revoked') })
