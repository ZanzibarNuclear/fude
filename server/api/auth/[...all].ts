import { getAuth } from '../../utils/auth'

export default defineEventHandler((event) => {
  return getAuth(event).handler(toWebRequest(event))
})
