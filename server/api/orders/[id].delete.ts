/** Delete an order and put its materials back into stock. */
export default defineEventHandler(async e => {
  const id = getRouterParam(e, 'id')!
  const prev = await one<Order>('orders', id)
  if (!prev) return { items: [] }
  const { stmts, items } = await stockChange(usage(prev.lines))
  const c = await db()
  await c.batch([...stmts, del('orders', id)], 'write')
  return { items }
})
