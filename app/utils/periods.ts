import type { Order } from '~/composables/useShop'
import { orderTotal, orderProfit } from '~/composables/useShop'
import type { TrendPoint } from '~/components/TrendChart.vue'

export type Range = 'days' | 'weeks' | 'months'
const parse = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y!, m! - 1, d!) }
const mondayOf = (d: Date) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }

/** Buckets for the trend chart, oldest first, plus the date the window starts. */
export function buckets(orders: Order[], range: Range): { points: TrendPoint[]; from: string } {
  const now = new Date(); now.setHours(0, 0, 0, 0)
  const pts: (TrendPoint & { start: string; end: string })[] = []
  if (range === 'days') {
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i); const k = isoDay(d)
      pts.push({ key: k, start: k, end: k, label: d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' }), long: d.toLocaleDateString('en-MY', { weekday: 'short', day: 'numeric', month: 'short' }), sales: 0, profit: 0, orders: 0 })
    }
  } else if (range === 'weeks') {
    const m0 = mondayOf(now)
    for (let i = 11; i >= 0; i--) {
      const s = new Date(m0); s.setDate(s.getDate() - 7 * i); const e = new Date(s); e.setDate(e.getDate() + 6)
      pts.push({ key: isoDay(s), start: isoDay(s), end: isoDay(e), label: s.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' }), long: `Week of ${s.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' })}`, sales: 0, profit: 0, orders: 0 })
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const s = new Date(now.getFullYear(), now.getMonth() - i, 1), e = new Date(s.getFullYear(), s.getMonth() + 1, 0)
      pts.push({ key: isoDay(s), start: isoDay(s), end: isoDay(e), label: s.toLocaleDateString('en-MY', { month: 'short' }), long: s.toLocaleDateString('en-MY', { month: 'long', year: 'numeric' }), sales: 0, profit: 0, orders: 0 })
    }
  }
  for (const o of orders) {
    const b = pts.find(p => o.date >= p.start && o.date <= p.end)
    if (!b) continue
    b.sales += orderTotal(o); b.profit += orderProfit(o); b.orders++
  }
  for (const p of pts) { p.sales = Math.round(p.sales * 100) / 100; p.profit = Math.round(p.profit * 100) / 100 }
  return { points: pts, from: pts[0]!.start }
}
export { parse as parseDay }
