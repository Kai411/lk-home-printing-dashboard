export default defineEventHandler(async e => { if (authEnabled()) { const s = await lkSession(e); await s.clear() } return { ok: true } })
