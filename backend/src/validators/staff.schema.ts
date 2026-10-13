import { z } from 'zod'

export const newStaffSchema = z.object({
  email: z.string().email().max(254),
  displayName: z.string().trim().min(2).max(80),
  role: z.enum(['farmer', 'veterinarian']),
  assignedCowIds: z.array(z.string()).max(100),
})
export const staffUpdateSchema = z
  .object({
    assignedCowIds: z.array(z.string()).max(100).optional(),
    active: z.boolean().optional(),
  })
  .refine((value) => value.assignedCowIds !== undefined || value.active !== undefined)
