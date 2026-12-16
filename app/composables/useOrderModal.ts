import type { Order, OrderLine } from './useShop'

export interface OrderDraft {
  id?: string
  date: string; customer: string; payment: string; note: string; discount: number
  status: 'paid' | 'unpaid'; lines: OrderLine[]
}

export function useOrderModal() {
  const state = useState<{ open: boolean; draft: OrderDraft | null }>('order-modal', () => ({ open: false, draft: null }))
  const { makeLine } = useShop()

  /** Open a new order. Pass service ids (or prepared lines) to prefill. */
  function openNew(prefill: (string | OrderLine)[] = []) {
    const lines = prefill.map(p => (typeof p === 'string' ? makeLine(p) : p))
    if (!lines.length) lines.push(makeLine(null))
    state.value = { open: true, draft: { date: isoDay(), customer: '', payment: 'Cash', note: '', discount: 0, status: 'paid', lines } }
  }
  function openEdit(o: Order) {
    const { id, date, customer, payment, note, discount, status, lines } = o
    state.value = { open: true, draft: JSON.parse(JSON.stringify({ id, date, customer, payment, note, discount, status, lines })) }
  }
  function close() { state.value = { open: false, draft: state.value.draft } }
  return { state, openNew, openEdit, close }
}
