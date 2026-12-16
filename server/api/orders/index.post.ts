/** Create or update an order. Stock is adjusted by the difference in material use. */
export default defineEventHandler(async e => {
  const body = await readBody(e)
  const clean = cleanOrder(body)
  const c = await db()
  const prev = body?.id ? await one<Order>('orders', String(body.id)) : null
  const before = usage(prev?.lines), after = usage(clean.lines)
  const delta: Record<string, number> = {}
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) delta[k] = (before[k] || 0) - (after[k] || 0)
  const { stmts, items } = await stockChange(delta)
  let order: Order
  const extra = []
  if (prev) order = { ...prev, ...clean }
  else {
    const no = num(await meta('nextNo'), 1)
    order = { ...clean, id: newId(), no, createdAt: Date.now() }
    extra.push(setMeta('nextNo', String(no + 1)))
  }
  await c.batch([...stmts, put('orders', order), ...extra], 'write')
  return { order, items }
})
