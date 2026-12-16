/** Mark a tank as refilled to 100% and take one ink bottle out of stock if the tank is linked to one. */
export default defineEventHandler(async e => {
  const b = await readBody(e)
  const p = await one<any>('printers', String(b?.printerId))
  const tank = p?.tanks?.find((t: any) => t.id === b?.tankId)
  if (!p || !tank) throw createError({ statusCode: 404, statusMessage: 'Tank not found' })
  tank.level = 100
  p.checkedAt = new Date().toISOString()
  const stmts = [put('printers', p)]
  let item: Item | null = null
  if (tank.inkItemId) {
    item = await one<Item>('items', tank.inkItemId)
    if (item) { item.stock = round3(item.stock - 1); stmts.push(put('items', item)) }
  }
  const c = await db()
  await c.batch(stmts, 'write')
  return { printer: p, item }
})
