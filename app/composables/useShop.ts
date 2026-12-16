/**
 * Shop data from the local database (server/api). Pages read `data`, and call the
 * actions below to change it; each action saves to the database first.
 */
export interface Item { id: string; name: string; unit: string; packSize: number; packCost: number; stock: number; lowAt: number }
export interface Material { itemId: string; qty: number }
export type InkMode = 'none' | 'text' | 'colour' | 'photo' | 'manual'
export interface InkUse { mode: InkMode; size: number }   // size = A4-equivalent pages printed per item
export interface Service { id: string; name: string; category: string; price: number; inkCost: number; inkUse?: InkUse; materials: Material[] }
export interface LineMaterial { itemId: string; name: string; unit: string; qty: number; unitCost: number }
export interface OrderLine { id: string; serviceId: string | null; name: string; qty: number; unitPrice: number; inkCost: number; inkRaw?: number; materials: LineMaterial[] }
export interface Order { id: string; no: number; date: string; createdAt: number; customer: string; payment: string; note: string; discount: number; status: 'paid' | 'unpaid'; lines: OrderLine[] }
export interface Tank { id: string; colour: string; level: number; lowAt: number; inkItemId: string | null; auto?: boolean; bottleCost?: number; yield?: number; usedPct?: number }
export interface Printer {
  id: string; name: string; checkedAt: string; tanks: Tank[]
  ipp?: string; usedSince?: string; model?: string; online?: boolean | null; state?: string; reasons?: string[]; lastError?: string; lastPoll?: string; levelsReported?: boolean
}
export interface Restock { id: string; at: number; date: string; itemId: string; name: string; unit: string; qty: number; cost: number; note: string }

interface ShopData { items: Item[]; services: Service[]; orders: Order[]; printers: Printer[]; restocks: Restock[] }

export const costPerUnit = (it: Pick<Item, 'packSize' | 'packCost'>) => (it.packSize > 0 ? it.packCost / it.packSize : 0)
export const lineTotal = (l: OrderLine) => l.qty * l.unitPrice
export const lineCost = (l: OrderLine) => l.materials.reduce((s, m) => s + m.qty * m.unitCost, 0) + l.inkCost * l.qty
export const orderSubtotal = (o: Pick<Order, 'lines'>) => o.lines.reduce((s, l) => s + lineTotal(l), 0)
export const orderTotal = (o: Pick<Order, 'lines' | 'discount'>) => Math.max(0, orderSubtotal(o) - (o.discount || 0))
export const orderCost = (o: Pick<Order, 'lines'>) => o.lines.reduce((s, l) => s + lineCost(l), 0)
export const orderProfit = (o: Pick<Order, 'lines' | 'discount'>) => orderTotal(o) - orderCost(o)
export const stockState = (it: Item) => (it.stock <= 0 ? 'out' : it.stock <= it.lowAt ? 'low' : 'ok') as 'out' | 'low' | 'ok'
export const materialCost = (s: Service, items: Item[]) =>
  s.materials.reduce((a, m) => { const it = items.find(i => i.id === m.itemId); return a + (it ? costPerUnit(it) * m.qty : 0) }, 0)

/**
 * Ink estimate. Cost of one "ISO page" (5% coverage, the page count bottles are rated for) per colour,
 * times how much ink a kind of print uses, times the page size. Then corrected by what the printer
 * actually used (measured from tank levels) compared with what orders estimated.
 */
export const INK_KINDS: Record<Exclude<InkMode, 'none' | 'manual'>, { k: number; c: number; label: string }> = {
  text: { k: 1, c: 0, label: 'Black text' },
  colour: { k: 1, c: 1, label: 'Colour document' },
  photo: { k: 2, c: 8, label: 'Photo or full-colour (stickers)' },
}
export const isBlack = (t: Tank) => /black|\bbk\b/i.test(t.colour)
export function inkRates(printers: Printer[]) {
  const p = printers.find(p => p.tanks.some(t => (t.bottleCost || 0) > 0 && (t.yield || 0) > 0))
  if (!p) return null
  const per = (t: Tank) => ((t.bottleCost || 0) > 0 && (t.yield || 0) > 0 ? t.bottleCost! / t.yield! : 0)
  return { printer: p, k: p.tanks.filter(isBlack).reduce((a, t) => a + per(t), 0), c: p.tanks.filter(t => !isBlack(t)).reduce((a, t) => a + per(t), 0) }
}
export function rawInk(use: InkUse | undefined, rates: ReturnType<typeof inkRates>) {
  if (!use || !rates || use.mode === 'none' || use.mode === 'manual') return 0
  const f = INK_KINDS[use.mode]; return (use.size || 0) * (f.k * rates.k + f.c * rates.c)
}
export function inkCalibration(printers: Printer[], orders: Order[]) {
  const r = inkRates(printers)
  if (!r || !r.printer.usedSince) return { factor: 1, measured: 0, estimated: 0, since: '', ready: false }
  const since = r.printer.usedSince.slice(0, 10)
  const measured = r.printer.tanks.reduce((a, t) => a + ((t.usedPct || 0) / 100) * (t.bottleCost || 0), 0)
  const estimated = orders.filter(o => o.date >= since).reduce((a, o) => a + o.lines.reduce((b, l) => b + (l.inkRaw || 0) * l.qty, 0), 0)
  const ready = measured >= 3 && estimated > 0
  return { factor: ready ? Math.min(3, Math.max(0.3, measured / estimated)) : 1, measured, estimated, since, ready }
}
export function serviceInk(s: Service, printers: Printer[], orders: Order[]) {
  if (!s.inkUse || s.inkUse.mode === 'manual') return { raw: 0, cost: s.inkCost || 0 }
  const raw = rawInk(s.inkUse, inkRates(printers))
  return { raw, cost: raw * inkCalibration(printers, orders).factor }
}
export const serviceCost = (s: Service, items: Item[], printers: Printer[] = [], orders: Order[] = []) =>
  materialCost(s, items) + serviceInk(s, printers, orders).cost

export function useShop() {
  const data = useState<ShopData>('shop', () => ({ items: [], services: [], orders: [], printers: [], restocks: [] }))
  const loaded = useState('shop-loaded', () => false)
  const error = useState<string | null>('shop-error', () => null)

  async function load() {
    try { data.value = await $fetch<ShopData>('/api/state'); loaded.value = true; error.value = null }
    catch (e: any) { error.value = e?.statusCode === 401 ? 'Please sign in' : (e?.statusMessage || e?.message || 'Could not reach the database') }
  }

  const itemById = (id: string | null | undefined) => data.value.items.find(i => i.id === id)
  const replace = <T extends { id: string }>(list: T[], row: T, front = false) => {
    const i = list.findIndex(x => x.id === row.id)
    if (i >= 0) list.splice(i, 1, row); else front ? list.unshift(row) : list.push(row)
  }
  const mergeItems = (items: Item[]) => { for (const it of items) replace(data.value.items, it) }

  function materialsFor(per: Material[], qty: number): LineMaterial[] {
    return per.flatMap(m => {
      const it = itemById(m.itemId)
      return it ? [{ itemId: it.id, name: it.name, unit: it.unit, qty: m.qty * qty, unitCost: costPerUnit(it) }] : []
    })
  }
  function makeLine(serviceId: string | null, qty = 1, override?: Partial<OrderLine>): OrderLine {
    const s = data.value.services.find(x => x.id === serviceId)
    const ink = s ? serviceInk(s, data.value.printers, data.value.orders) : { raw: 0, cost: 0 }
    return {
      id: uid(), serviceId: s ? s.id : null, name: s ? s.name : '', qty,
      unitPrice: s ? s.price : 0, inkCost: Math.round(ink.cost * 1000) / 1000, inkRaw: Math.round(ink.raw * 1000) / 1000, materials: s ? materialsFor(s.materials, qty) : [],
      ...override,
    }
  }

  async function saveOrder(o: Partial<Order>) {
    const r = await $fetch<{ order: Order; items: Item[] }>('/api/orders', { method: 'POST', body: o })
    mergeItems(r.items)
    replace(data.value.orders, r.order, true)
    data.value.orders.sort((a, b) => b.date.localeCompare(a.date) || b.no - a.no)
    return r.order
  }
  async function deleteOrder(id: string) {
    const r = await $fetch<{ items: Item[] }>(`/api/orders/${id}`, { method: 'DELETE' })
    mergeItems(r.items)
    data.value.orders = data.value.orders.filter(o => o.id !== id)
  }
  async function saveItem(it: Partial<Item>) {
    const row = await $fetch<Item>(`/api/items/${it.id || uid()}`, { method: 'PUT', body: it })
    replace(data.value.items, row); return row
  }
  async function deleteItem(id: string) {
    await $fetch(`/api/items/${id}`, { method: 'DELETE' })
    data.value.items = data.value.items.filter(i => i.id !== id)
  }
  async function saveService(s: Partial<Service>) {
    const row = await $fetch<Service>(`/api/services/${s.id || uid()}`, { method: 'PUT', body: s })
    replace(data.value.services, row); return row
  }
  async function deleteService(id: string) {
    await $fetch(`/api/services/${id}`, { method: 'DELETE' })
    data.value.services = data.value.services.filter(s => s.id !== id)
  }
  async function savePrinter(p: Partial<Printer>) {
    const row = await $fetch<Printer>(`/api/printers/${p.id || uid()}`, { method: 'PUT', body: p })
    replace(data.value.printers, row); return row
  }
  async function deletePrinter(id: string) {
    await $fetch(`/api/printers/${id}`, { method: 'DELETE' })
    data.value.printers = data.value.printers.filter(p => p.id !== id)
  }
  async function checkPrinter(id: string) {
    const row = await $fetch<Printer>(`/api/printers/${id}/check`, { method: 'POST' })
    replace(data.value.printers, row); return row
  }
  async function refill(printerId: string, tankId: string) {
    const r = await $fetch<{ printer: Printer; item: Item | null }>('/api/printers/refill', { method: 'POST', body: { printerId, tankId } })
    replace(data.value.printers, r.printer); if (r.item) mergeItems([r.item])
    return r
  }
  async function restock(body: { itemId: string; packs: number; packCost: number; loose: number; date: string; note?: string }) {
    const r = await $fetch<{ item: Item; restock: Restock }>('/api/restock', { method: 'POST', body })
    mergeItems([r.item]); data.value.restocks.unshift(r.restock)
    return r
  }
  async function restore(json: unknown) {
    await $fetch('/api/backup', { method: 'POST', body: json as Record<string, unknown> })
    await load()
  }

  return { data, loaded, error, load, itemById, materialsFor, makeLine, saveOrder, deleteOrder, saveItem, deleteItem, saveService, deleteService, savePrinter, deletePrinter, checkPrinter, refill, restock, restore }
}
