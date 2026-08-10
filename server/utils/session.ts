import type { H3Event } from 'h3'
import { getAuth } from './auth'
import { claimLegacyProgress } from './claim-legacy'

export async function requireUserId(event: H3Event): Promise<string> {
  const session = await getAuth(event).api.getSession({
    headers: event.headers,
  })
  if (!session?.user?.id) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  // One-time attach of pre-auth progress to the designated owner account.
  await claimLegacyProgress(session.user.id, session.user.email)

  return session.user.id
}

export async function getOptionalSession(event: H3Event) {
  return getAuth(event).api.getSession({ headers: event.headers })
}
