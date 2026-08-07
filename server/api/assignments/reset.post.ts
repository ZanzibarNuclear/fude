import { assignments } from '../../db/schema'

export default defineEventHandler(async () => {
  const db = getDb()
  await db.delete(assignments)
  return { ok: true }
})
