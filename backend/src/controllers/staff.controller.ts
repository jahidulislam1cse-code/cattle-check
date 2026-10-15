import type { AppContext } from '../types/http.ts'
import * as Staff from '../models/staff.model.ts'
import { body } from '../middleware/validation.middleware.ts'
import { newStaffSchema, staffUpdateSchema } from '../validators/staff.schema.ts'

export const list = async (context: AppContext) =>
  context.json({ staff: await Staff.listStaff(context.get('member')) })
export const create = async (context: AppContext) =>
  context.json(await Staff.createStaff(context.get('member'), body(context, newStaffSchema)), 201)
export const update = async (context: AppContext) =>
  context.json(
    await Staff.updateStaff(
      context.get('member'),
      context.req.param('uid')!,
      body(context, staffUpdateSchema),
    ),
  )
