/**
 * Optional password login. Turned on by setting LK_PASSWORD (in .env next to package.json).
 * Needed once the dashboard is reachable from the internet.
 */
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import type { H3Event } from 'h3'

export const authEnabled = () => !!process.env.LK_PASSWORD

let secret: string | null = null
function sessionSecret() {
  if (secret) return secret
  if (process.env.LK_SESSION_SECRET && process.env.LK_SESSION_SECRET.length >= 32) return (secret = process.env.LK_SESSION_SECRET)
  const f = resolve(process.cwd(), 'data/.session-secret')
  if (existsSync(f)) secret = readFileSync(f, 'utf8').trim()
  if (!secret || secret.length < 32) { mkdirSync(dirname(f), { recursive: true }); secret = randomBytes(32).toString('hex'); writeFileSync(f, secret) }
  return secret
}

export const lkSession = (e: H3Event) => useSession<{ ok?: boolean }>(e, {
  name: 'lk_session', password: sessionSecret(), maxAge: 60 * 60 * 24 * 30,
  cookie: { httpOnly: true, sameSite: 'lax', secure: getRequestProtocol(e, { xForwardedProto: true }) === 'https' },
})

export function passwordMatches(given: string) {
  const h = (s: string) => createHash('sha256').update(s).digest()
  return timingSafeEqual(h(given), h(process.env.LK_PASSWORD || ''))
}

// Slow down guessing: at most 10 wrong tries per address every 15 minutes
const tries = new Map<string, { n: number; until: number }>()
export function tooManyTries(ip: string) { const t = tries.get(ip); return !!t && t.n >= 10 && t.until > Date.now() }
export function failedTry(ip: string) {
  const t = tries.get(ip); const now = Date.now()
  if (!t || t.until < now) tries.set(ip, { n: 1, until: now + 15 * 60_000 }); else t.n++
}
export function clearTries(ip: string) { tries.delete(ip) }
