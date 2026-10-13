import type { AppContext } from '../types/http'
import * as Workspace from '../models/workspace.model'
import { updateProfile } from '../models/staff.model'
import { body } from '../middleware/validation.middleware'
import { profileSchema, cowSchema, noteSchema, alertSchema } from '../validators/workspace.schema'

export const me = (context: AppContext) => context.json(context.get('member'))
export const updateMe = async (context: AppContext) =>
  context.json(await updateProfile(context.get('member'), body(context, profileSchema).displayName))
export const workspace = async (context: AppContext) =>
  context.json(await Workspace.readWorkspace(context.get('member')))
export const createCow = async (context: AppContext) =>
  context.json(await Workspace.createCow(context.get('member'), body(context, cowSchema).name), 201)
export const createNote = async (context: AppContext) =>
  context.json(
    await Workspace.createNote(
      context.get('member'),
      context.req.param('cowId')!,
      body(context, noteSchema).text,
    ),
    201,
  )
export const updateAlert = async (context: AppContext) => {
  await Workspace.updateAlert(
    context.get('member'),
    context.req.param('cowId')!,
    context.req.param('alertId')!,
    body(context, alertSchema).status,
  )
  return context.json({ status: 'ok' })
}
