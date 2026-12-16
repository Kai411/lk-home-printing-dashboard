export interface ToastMsg { id: number; text: string; tone: 'ok' | 'warn' | 'danger' }
let seq = 0
export function useToast() {
  const toasts = useState<ToastMsg[]>('toasts', () => [])
  function toast(text: string, tone: ToastMsg['tone'] = 'ok') {
    const id = ++seq
    toasts.value.push({ id, text, tone })
    setTimeout(() => { toasts.value = toasts.value.filter(t => t.id !== id) }, 3200)
  }
  return { toasts, toast }
}
