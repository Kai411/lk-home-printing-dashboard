export default defineEventHandler(async e => {
  const id = getRouterParam(e, 'id')!
  const c = await db()
  await c.execute(del('printers', id))
  return { ok: true }
})
