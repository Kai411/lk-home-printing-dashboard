import type { InStatement } from '@libsql/client'

export interface LineMaterial { itemId: string; name: string; unit: string; qty: number; unitCost: number }
export interface OrderLine { id: string; serviceId: string | null; name: string; qty: number; unitPrice: number; inkCost: number; inkRaw?: number; materials: LineMaterial[] }
export interface Order { id: string; no: number; date: string; createdAt: number; customer: string; payment: string; note: string; discount: number; status: 'paid' | 'unpaid'; lines: OrderLine[] }
export interface Item { id: string; name: string; unit: string; packSize: number; packCost: number; stock: number; lowAt: number }

export const num = (v: unknown, d = 0) => { const x = typeof v === 'number' ? v : parseFloat(String(v)); return Number.isFinite(x) ? x : d }
export const round3 = (v: number) => Math.round(v * 1000) / 1000
export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

/** Sum material use per item across order lines */
export function usage(lines: OrderLine[] = []) {
  const u: Record<string, number> = {}
  for (const l of lines) for (const m of l.materials || []) u[m.itemId] = (u[m.itemId] || 0) + num(m.qty)
  return u
}

/** Statements that apply a stock delta (itemId -> change) and the changed items */
export async function stockChange(delta: Record<string, number>): Promise<{ stmts: InStatement[]; items: Item[] }> {
  const items: Item[] = []
  for (const [id, d] of Object.entries(delta)) {
    if (!d) continue
    const it = await one<Item>('items', id)
    if (!it) continue
    it.stock = round3(num(it.stock) + d)
    items.push(it)
  }
  return { stmts: items.map(it => put('items', it)), items }
}

export function cleanOrder(b: any): Omit<Order, 'id' | 'no' | 'createdAt'> {
  const lines: OrderLine[] = (Array.isArray(b?.lines) ? b.lines : [])
    .map((l: any) => ({
      id: String(l.id || newId()), serviceId: l.serviceId ? String(l.serviceId) : null,
      name: String(l.name || '').slice(0, 200), qty: Math.max(0, num(l.qty)), unitPrice: Math.max(0, num(l.unitPrice)), inkCost: Math.max(0, num(l.inkCost)), inkRaw: Math.max(0, num(l.inkRaw)),
      materials: (Array.isArray(l.materials) ? l.materials : []).map((m: any) => ({
        itemId: String(m.itemId), name: String(m.name || ''), unit: String(m.unit || 'unit'), qty: Math.max(0, num(m.qty)), unitCost: Math.max(0, num(m.unitCost)),
      })),
    }))
    .filter((l: OrderLine) => l.name.trim() && l.qty > 0)
  if (!lines.length) throw createError({ statusCode: 400, statusMessage: 'An order needs at least one item' })
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b?.date)) ? String(b.date) : new Date().toISOString().slice(0, 10)
  return {
    date, customer: String(b?.customer || '').slice(0, 120), payment: String(b?.payment || 'Cash').slice(0, 40),
    note: String(b?.note || '').slice(0, 1000), discount: Math.max(0, num(b?.discount)),
    status: (b?.status === 'unpaid' ? 'unpaid' : 'paid') as 'paid' | 'unpaid', lines,
  }
}
