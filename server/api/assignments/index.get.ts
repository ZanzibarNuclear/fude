import { eq } from 'drizzle-orm'
import { assignments } from '../../db/schema'
import { mapAssignment } from '../../utils/assignment-map'
import { requireUserId } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const db = getDb()
  const rows = await db
    .select()
    .from(assignments)
    .where(eq(assignments.userId, userId))
  return rows.map(mapAssignment)
})
