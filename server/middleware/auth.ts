/** When a password is set, every /api call except login needs a signed-in session. */
export default defineEventHandler(async e => {
  const path = e.path || ''
  if (!path.startsWith('/api/') || path.startsWith('/api/auth/') || !authEnabled()) return
  const s = await lkSession(e)
  if (!s.data.ok) throw createError({ statusCode: 401, statusMessage: 'Please sign in' })
})
