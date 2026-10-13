import type { Context } from 'hono'
import type { Member } from './member'

export type AppEnv = {
  Variables: {
    member: Member
    validatedBody: unknown
    deviceCredentials: { id: string; credential: string }
  }
}
export type AppContext = Context<AppEnv>
