/** Add stock bought: packs at a pack price, plus loose units. Updates the item's cost price. */
export default defineEventHandler(async e => {
  const b = await readBody(e)
  const it = await one<Item>('items', String(b?.itemId))
  if (!it) throw createError({ statusCode: 404, statusMessage: 'Item not found' })
  const packs = Math.max(0, num(b.packs)), loose = num(b.loose), packCost = Math.max(0, num(b.packCost, it.packCost))
  const qty = packs * it.packSize + loose
  if (!qty) throw createError({ statusCode: 400, statusMessage: 'Nothing to add' })
  const unitCost = it.packSize > 0 ? packCost / it.packSize : 0
  if (packs > 0 && packCost > 0) it.packCost = packCost
  it.stock = round3(it.stock + qty)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date)) ? String(b.date) : new Date().toISOString().slice(0, 10)
  const r = { id: newId(), at: Date.now(), date, itemId: it.id, name: it.name, unit: it.unit, qty, cost: Math.round(qty * unitCost * 100) / 100, note: String(b.note || '').slice(0, 200) }
  const c = await db()
  await c.batch([put('items', it), put('restocks', r)], 'write')
  return { item: it, restock: r }
})
