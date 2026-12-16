<script setup lang="ts">
import { orderTotal, orderProfit, orderCost, type Order } from '~/composables/useShop'
const { data, deleteOrder } = useShop()
const { openNew, openEdit } = useOrderModal()
const { toast } = useToast()

const q = ref('')
const month = ref('all')
const status = ref<'all' | 'paid' | 'unpaid'>('all')
const months = computed(() => [...new Set(data.value.orders.map(o => o.date.slice(0, 7)))].sort().reverse())
const monthLabel = (m: string) => { const [y, mm] = m.split('-').map(Number); return new Date(y!, mm! - 1, 1).toLocaleDateString('en-MY', { month: 'long', year: 'numeric' }) }

const list = computed(() => {
  const s = q.value.trim().toLowerCase()
  return data.value.orders.filter(o =>
    (month.value === 'all' || o.date.startsWith(month.value)) &&
    (status.value === 'all' || o.status === status.value) &&
    (!s || `#${o.no} ${o.customer} ${o.note} ${o.payment} ${o.lines.map(l => l.name).join(' ')}`.toLowerCase().includes(s)))
})
const tot = computed(() => ({
  sales: list.value.reduce((a, o) => a + orderTotal(o), 0),
  cost: list.value.reduce((a, o) => a + orderCost(o), 0),
  profit: list.value.reduce((a, o) => a + orderProfit(o), 0),
}))
const summary = (o: Order) => o.lines.map(l => (l.qty !== 1 ? `${qtyFmt(l.qty)}× ` : '') + l.name).join(', ')

const toDelete = ref<Order | null>(null)
async function confirmDelete() {
  const o = toDelete.value; toDelete.value = null; if (!o) return
  try { await deleteOrder(o.id); toast(`Order #${o.no} deleted, stock put back`) } catch { toast('Could not delete the order', 'danger') }
}
const { saveOrder } = useShop()
async function markPaid(o: Order) {
  try { await saveOrder({ ...o, status: o.status === 'paid' ? 'unpaid' : 'paid' }); } catch { toast('Could not update the order', 'danger') }
}

function csv() {
  const rows = [['Order', 'Date', 'Customer', 'Items', 'Payment', 'Status', 'Total (RM)', 'Cost (RM)', 'Nett profit (RM)', 'Note']]
  for (const o of list.value) rows.push([String(o.no), o.date, o.customer, summary(o), o.payment, o.status, orderTotal(o).toFixed(2), orderCost(o).toFixed(2), orderProfit(o).toFixed(2), o.note])
  const text = rows.map(r => r.map(c => /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c).join(',')).join('\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = `lk-orders-${isoDay()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div><div class="eyebrow">Shop</div><h1>Orders</h1><p>Every order, with what it cost you and what you kept.</p></div>
      <div class="actions">
        <button class="btn" type="button" :disabled="!list.length" @click="csv"><Icon name="download" />Export CSV</button>
        <button class="btn btn-primary" type="button" @click="openNew()"><Icon name="plus" />New order</button>
      </div>
    </div>

    <div class="filters">
      <div class="prefix search"><em><Icon name="search" /></em><input v-model="q" class="input" type="search" placeholder="Search customer, item, order no." aria-label="Search orders"></div>
      <select v-model="month" class="select" aria-label="Month"><option value="all">All months</option><option v-for="m in months" :key="m" :value="m">{{ monthLabel(m) }}</option></select>
      <div class="seg" role="group" aria-label="Payment status">
        <button type="button" :aria-pressed="status === 'all'" @click="status = 'all'">All</button>
        <button type="button" :aria-pressed="status === 'paid'" @click="status = 'paid'">Paid</button>
        <button type="button" :aria-pressed="status === 'unpaid'" @click="status = 'unpaid'">Unpaid</button>
      </div>
    </div>

    <section class="card">
      <div v-if="list.length" class="table-wrap">
        <table class="t ot">
          <thead><tr><th>No.</th><th>Date</th><th>Customer and items</th><th class="hide-m">Payment</th><th class="r">Total</th><th class="r hide-s">Cost</th><th class="r">Nett profit</th><th class="acts"><span class="sr">Actions</span></th></tr></thead>
          <TransitionGroup tag="tbody" name="list">
            <tr v-for="o in list" :key="o.id" class="orow" @click="($event.target as HTMLElement).closest('button') || openEdit(o)">
              <td class="mono muted nowrap c-no">#{{ o.no }}</td>
              <td class="nowrap c-date">{{ dayLabel(o.date) }}</td>
              <td class="wide">
                <div class="title">{{ o.customer || 'Walk-in' }}</div>
                <div class="sub"><span class="m-only">#{{ o.no }} · {{ dayLabel(o.date) }} · </span>{{ summary(o) }}<template v-if="o.discount"> · RM {{ o.discount.toFixed(2) }} off</template><template v-if="o.note"> · {{ o.note }}</template></div>
              </td>
              <td class="hide-m nowrap">
                <button class="pill" type="button" :title="o.status === 'paid' ? 'Mark as unpaid' : 'Mark as paid'" @click="markPaid(o)"><span class="status" :class="o.status === 'paid' ? 'st-ok' : 'st-low'">{{ o.status === 'paid' ? o.payment : 'Unpaid' }}</span></button>
              </td>
              <td class="r c-total">{{ rm(orderTotal(o)) }}</td>
              <td class="r hide-s muted">{{ rm(orderCost(o)) }}</td>
              <td class="r strong c-profit" :class="{ neg: orderProfit(o) < 0 }">{{ rm(orderProfit(o)) }}</td>
              <td class="acts c-acts">
                <button class="btn btn-ghost btn-icon btn-sm" type="button" :aria-label="`Edit order ${o.no}`" @click="openEdit(o)"><Icon name="edit" /></button>
                <button class="btn btn-ghost btn-icon btn-sm" type="button" :aria-label="`Delete order ${o.no}`" @click="toDelete = o"><Icon name="trash" /></button>
              </td>
            </tr>
          </TransitionGroup>
          <tfoot>
            <tr><td colspan="3"><b>{{ list.length }} {{ list.length === 1 ? 'order' : 'orders' }}</b></td><td class="hide-m" /><td class="r"><b>{{ rm(tot.sales) }}</b></td><td class="r hide-s muted">{{ rm(tot.cost) }}</td><td class="r strong" :class="{ neg: tot.profit < 0 }">{{ rm(tot.profit) }}</td><td /></tr>
          </tfoot>
        </table>
      </div>
      <div v-else class="empty">{{ data.orders.length ? 'No orders match these filters.' : 'No orders yet.' }}<button v-if="!data.orders.length" class="btn btn-sm" type="button" @click="openNew()">Add first order</button></div>
    </section>

    <Modal :open="!!toDelete" title="Delete this order?" :width="420" @close="toDelete = null">
      <p class="ink2">Order #{{ toDelete?.no }} ({{ toDelete ? rm(orderTotal(toDelete)) : '' }}) will be removed and its paper goes back into stock. This can't be undone.</p>
      <template #footer>
        <button class="btn btn-ghost" type="button" @click="toDelete = null">Cancel</button>
        <button class="btn btn-danger" type="button" @click="confirmDelete">Delete order</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.filters { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; align-items: center; }
.search { flex: 1 1 240px; }
.search em svg { width: 15px; height: 15px; display: block; }
.filters .select { width: auto; min-width: 160px; flex: 0 1 200px; }
.nowrap { white-space: nowrap; }
.wide { min-width: 200px; }
.strong { font-weight: 650; }
.neg { color: var(--danger); }
.pill { border: 0; background: none; padding: 4px 6px; margin: -4px -6px; border-radius: 6px; cursor: pointer; }
@media (hover: hover) and (pointer: fine) { .pill:hover { background: var(--surface-3); } }
tfoot td { border-top: 1px solid var(--line); border-bottom: 0; background: var(--surface-2); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 900px) { .hide-m { display: none; } }
.orow { cursor: pointer; }
.m-only { display: none; }
@media (max-width: 640px) {
  .hide-s { display: none; }
  .ot thead { display: none; }
  .ot tbody tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; border-bottom: 1px solid var(--line); }
  .ot tbody td { border: 0; padding: 0 14px; }
  .ot .c-no, .ot .c-date, .ot .c-acts { display: none; }
  .ot .wide { min-width: 0; grid-row: span 2; padding: 11px 0 11px 14px; }
  .ot .c-total { padding-top: 11px; color: var(--ink-2); }
  .ot .c-profit { padding-bottom: 11px; }
  .m-only { display: inline; }
  .ot tfoot tr { display: flex; justify-content: space-between; }
  .ot tfoot td:empty { display: none; }
}
</style>
