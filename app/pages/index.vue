<script setup lang="ts">
import { orderTotal, orderProfit, orderCost, stockState } from '~/composables/useShop'
import { buckets, type Range } from '~/utils/periods'

const { data } = useShop()
const { openNew, openEdit } = useOrderModal()
const range = ref<Range>('days')
const RANGES: { k: Range; label: string; window: string }[] = [
  { k: 'days', label: '30 days', window: 'last 30 days' },
  { k: 'weeks', label: '12 weeks', window: 'last 12 weeks' },
  { k: 'months', label: '12 months', window: 'last 12 months' },
]
const trend = computed(() => buckets(data.value.orders, range.value))
const inWindow = computed(() => data.value.orders.filter(o => o.date >= trend.value.from && o.date <= isoDay()))
const sum = (os: typeof data.value.orders, f: (o: any) => number) => os.reduce((s, o) => s + f(o), 0)

const allProfit = computed(() => sum(data.value.orders, orderProfit))
const allSales = computed(() => sum(data.value.orders, orderTotal))
const winSales = computed(() => sum(inWindow.value, orderTotal))
const winProfit = computed(() => sum(inWindow.value, orderProfit))
const winOrders = computed(() => inWindow.value.length)
const monthOrders = computed(() => data.value.orders.filter(o => o.date.startsWith(isoDay().slice(0, 7))))
const monthSales = computed(() => sum(monthOrders.value, orderTotal))
const monthProfit = computed(() => sum(monthOrders.value, orderProfit))
const todayOrders = computed(() => data.value.orders.filter(o => o.date === isoDay()))
const todaySales = computed(() => sum(todayOrders.value, orderTotal))
const todayProfit = computed(() => sum(todayOrders.value, orderProfit))
const unpaid = computed(() => data.value.orders.filter(o => o.status === 'unpaid'))
const windowLabel = computed(() => RANGES.find(r => r.k === range.value)!.window)
const windowShort = computed(() => RANGES.find(r => r.k === range.value)!.label)

const recent = computed(() => data.value.orders.slice(0, 8))
const lowItems = computed(() => data.value.items.filter(i => stockState(i) !== 'ok'))
const noCost = computed(() => data.value.items.filter(i => i.packCost <= 0))
const summary = (o: any) => o.lines.map((l: any) => (l.qty !== 1 ? `${qtyFmt(l.qty)}× ` : '') + l.name).join(', ')
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div><div class="eyebrow">LK Home Printing</div><h1>Home</h1></div>
      <div class="actions">
        <div class="seg" role="group" aria-label="Time range">
          <button v-for="r in RANGES" :key="r.k" type="button" :aria-pressed="range === r.k" @click="range = r.k">{{ r.label }}</button>
        </div>
        <button class="btn btn-primary" type="button" @click="openNew()"><Icon name="plus" />New order</button>
      </div>
    </div>

    <div class="stack">
      <div v-if="noCost.length" class="callout">
        <div><div class="eyebrow">Cost prices missing</div><p class="ink2">Add what you paid for {{ noCost.map(i => i.name).join(', ') }} so nett profit is counted right.</p></div>
        <NuxtLink to="/inventory" class="btn btn-sm">Open inventory</NuxtLink>
      </div>

      <section class="kpis">
        <div class="card kpi hero">
          <div class="eyebrow">Total nett profit</div>
          <div class="big tnum" :class="{ neg: allProfit < 0 }">{{ rm(allProfit) }}</div>
          <div class="small">All time · {{ data.orders.length }} orders · {{ rm(allSales) }} sales</div>
        </div>
        <div class="card kpi">
          <div class="eyebrow">Today</div>
          <div class="mid tnum">{{ rm(todaySales) }}</div>
          <div class="small">{{ todayOrders.length }} {{ todayOrders.length === 1 ? 'order' : 'orders' }} · {{ rm(todayProfit) }} profit</div>
        </div>
        <div class="card kpi">
          <div class="eyebrow">Sales · {{ windowShort }}</div>
          <div class="mid tnum">{{ rm(winSales) }}</div>
          <div class="small">{{ rm(monthSales) }} this month</div>
        </div>
        <div class="card kpi">
          <div class="eyebrow">Profit · {{ windowShort }}</div>
          <div class="mid tnum" :class="{ neg: winProfit < 0 }">{{ rm(winProfit) }}</div>
          <div class="small">{{ rm(monthProfit) }} this month</div>
        </div>
        <div class="card kpi">
          <div class="eyebrow">Orders</div>
          <div class="mid tnum">{{ winOrders }}</div>
          <div class="small">{{ winOrders ? rm(winProfit / winOrders) + ' profit per order' : windowLabel }}</div>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><div><h2>Order trend</h2><div class="small">Sales and nett profit, {{ windowLabel }}</div></div></div>
        <div class="card-body">
          <TrendChart v-if="data.orders.length" :points="trend.points" />
          <div v-else class="empty" style="padding: 32px 0">No orders yet. Your trend shows up after the first order.<button class="btn btn-sm" type="button" @click="openNew()">Add first order</button></div>
        </div>
      </section>

      <div class="two">
        <section class="card">
          <div class="card-head">
            <div><h2>Order history</h2><div class="small">Latest orders with nett profit</div></div>
            <NuxtLink to="/orders" class="btn btn-ghost btn-sm">All orders<Icon name="chev" /></NuxtLink>
          </div>
          <div v-if="recent.length" class="table-wrap">
            <table class="t">
              <thead><tr><th>Order</th><th class="r hide-s">Total</th><th class="r hide-s">Cost</th><th class="r">Nett profit</th></tr></thead>
              <tbody>
                <tr v-for="o in recent" :key="o.id" class="click" tabindex="0" @click="openEdit(o)" @keydown.enter="openEdit(o)">
                  <td>
                    <div class="title ell">#{{ o.no }} · {{ o.customer || summary(o) }}</div>
                    <div class="sub ell">{{ dayLabel(o.date) }}<template v-if="o.customer"> · {{ summary(o) }}</template><template v-if="o.status === 'unpaid'"> · <span class="status st-low">Unpaid</span></template></div>
                  </td>
                  <td class="r hide-s">{{ rm(orderTotal(o)) }}</td>
                  <td class="r hide-s muted">{{ rm(orderCost(o)) }}</td>
                  <td class="r strong" :class="{ neg: orderProfit(o) < 0 }">{{ rm(orderProfit(o)) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="empty">No orders yet.</div>
          <div v-if="unpaid.length" class="foot small">{{ unpaid.length }} unpaid {{ unpaid.length === 1 ? 'order' : 'orders' }} · {{ rm(sum(unpaid, orderTotal)) }} to collect</div>
        </section>

        <div class="side-col">
          <section v-for="p in data.printers" :key="p.id" class="card">
            <div class="card-head"><div><h2>{{ p.name }}</h2><div class="small">Ink reserve</div></div><NuxtLink to="/printers" class="btn btn-ghost btn-sm">Update</NuxtLink></div>
            <div class="card-body"><PrinterStatus :printer="p" /></div>
          </section>
          <section v-if="!data.printers.length" class="card"><div class="empty">No printer added.<NuxtLink to="/printers" class="btn btn-sm">Add printer</NuxtLink></div></section>

          <section class="card">
            <div class="card-head"><div><h2>Stock to watch</h2><div class="small">Low or out of stock</div></div><NuxtLink to="/inventory" class="btn btn-ghost btn-sm">Inventory</NuxtLink></div>
            <ul v-if="lowItems.length" class="rows">
              <li v-for="i in lowItems" :key="i.id" class="row">
                <div class="title">{{ i.name }}</div>
                <span class="status" :class="'st-' + stockState(i)">{{ qtyFmt(i.stock) }} left</span>
              </li>
            </ul>
            <div v-else class="empty">All stock is above its low level.</div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.kpis { display: grid; grid-template-columns: minmax(0, 1.3fr) repeat(4, minmax(0, 1fr)); gap: 12px; }
.kpis > * { min-width: 0; }
.kpi { padding: 16px; display: grid; gap: 4px; align-content: start; }
.big { font-size: 28px; font-weight: 650; letter-spacing: -0.02em; line-height: 1.15; }
.mid { font-size: 20px; font-weight: 650; letter-spacing: -0.015em; line-height: 1.2; }
.neg { color: var(--danger); }
@media (max-width: 1100px) { .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .hero { grid-column: 1 / -1; } }
.two { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 24px; align-items: start; }
@media (max-width: 1040px) { .two { grid-template-columns: minmax(0, 1fr); } }
.side-col { display: grid; gap: 24px; }
.click { cursor: pointer; }
.ell { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 340px; }
.strong { font-weight: 650; }
.foot { padding: 10px 14px; border-top: 1px solid var(--line); }
@media (max-width: 640px) { .hide-s { display: none; } .ell { max-width: 220px; } }
</style>
