export default defineEventHandler(async e => {
  if (!authEnabled()) return { ok: true }
  const ip = getRequestIP(e, { xForwardedFor: true }) || 'local'
  if (tooManyTries(ip)) throw createError({ statusCode: 429, statusMessage: 'Too many wrong tries. Wait 15 minutes.' })
  const { password } = await readBody(e) || {}
  if (typeof password !== 'string' || !passwordMatches(password)) {
    failedTry(ip); await new Promise(r => setTimeout(r, 600))
    throw createError({ statusCode: 401, statusMessage: 'Wrong password' })
  }
  clearTries(ip)
  const s = await lkSession(e); await s.update({ ok: true })
  return { ok: true }
})
