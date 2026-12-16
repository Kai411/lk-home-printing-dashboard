export default defineEventHandler(async e => {
  const out: Record<string, unknown> = { app: 'lk-home-printing', v: 1, exportedAt: new Date().toISOString(), nextNo: num(await meta('nextNo'), 1) }
  for (const t of TABLES) out[t] = await all(t)
  setHeader(e, 'Content-Disposition', `attachment; filename="lk-home-printing-backup-${new Date().toISOString().slice(0, 10)}.json"`)
  return out
})
