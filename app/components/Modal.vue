<script setup lang="ts">
const props = withDefaults(defineProps<{ open: boolean; title: string; width?: number }>(), { width: 520 })
const emit = defineEmits<{ close: [] }>()
const panel = ref<HTMLElement | null>(null)
function onKey(e: KeyboardEvent) { if (e.key === 'Escape' && props.open) emit('close') }
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
watch(() => props.open, async o => {
  document.documentElement.style.overflow = o ? 'hidden' : ''
  if (!o) return
  await nextTick()
  // On phones, focusing a field pops the keyboard or a date picker, so just focus the dialog.
  // On desktop, focus the first field but never a date input (it opens its picker in some browsers).
  const touch = matchMedia('(pointer: coarse)').matches
  const first = touch ? null : panel.value?.querySelector<HTMLElement>('input:not([type=date]),select,textarea,button:not(.close)')
  ;(first || panel.value)?.focus({ preventScroll: true })
})
</script>
<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="open" class="overlay" @mousedown.self="emit('close')">
        <div ref="panel" class="panel" tabindex="-1" role="dialog" aria-modal="true" :aria-label="title" :style="{ maxWidth: width + 'px' }">
          <header>
            <h2>{{ title }}</h2>
            <button class="btn btn-ghost btn-icon btn-sm close" type="button" aria-label="Close" @click="emit('close')"><Icon name="x" /></button>
          </header>
          <div class="body"><slot /></div>
          <footer v-if="$slots.footer"><slot name="footer" /></footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
<style scoped>
.panel:focus { outline: none; }
.overlay { position: fixed; inset: 0; z-index: 50; background: var(--scrim); display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; padding: 24px; }
.panel { width: 100%; background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius-l); box-shadow: var(--shadow-3); max-height: calc(100dvh - 48px); display: flex; flex-direction: column; }
header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 16px 12px 20px; }
.body { padding: 4px 20px 20px; overflow-y: auto; }
footer { display: flex; gap: 8px; justify-content: flex-end; align-items: center; flex-wrap: wrap; padding: 12px 20px; border-top: 1px solid var(--line); }
.modal-enter-active { transition: opacity 200ms var(--ease-out); }
.modal-enter-active .panel { transition: opacity 200ms var(--ease-out), transform 220ms var(--ease-out); }
.modal-leave-active { transition: opacity 150ms ease; }
.modal-leave-active .panel { transition: opacity 150ms ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
.modal-enter-from .panel { opacity: 0; transform: scale(0.96); }
.modal-leave-to .panel { opacity: 0; }
@media (max-width: 640px) { .overlay { padding: 12px; } .body { padding: 4px 16px 16px; } header { padding-left: 16px; } footer { padding: 12px 16px; } }
</style>
