export default defineEventHandler(async e => {
  const id = getRouterParam(e, 'id')!
  const body = await readBody(e)
  const row = cleanServices({ ...body, id })
  const c = await db()
  const existing = await one('services', id)
  const pos = existing ? undefined : Date.now() % 1e9
  await c.execute(put('services', row, pos ?? 0))
  return row
})
