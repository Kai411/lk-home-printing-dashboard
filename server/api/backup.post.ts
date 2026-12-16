/** Restore from a backup file. Replaces everything. */
export default defineEventHandler(async e => {
  const b = await readBody(e)
  if (!b || b.app !== 'lk-home-printing' || !Array.isArray(b.items)) throw createError({ statusCode: 400, statusMessage: 'Not a LK Home Printing backup file' })
  const c = await db()
  const stmts = TABLES.flatMap(t => [
    { sql: `DELETE FROM ${t}`, args: [] },
    ...((Array.isArray(b[t]) ? b[t] : []) as { id: string }[]).filter(r => r && r.id).map((r, i) => put(t, r, i)),
  ])
  await c.batch([...stmts, setMeta('nextNo', String(num(b.nextNo, 1)))], 'write')
  return { ok: true }
})
