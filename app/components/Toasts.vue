<script setup lang="ts">
const { toasts } = useToast()
</script>
<template>
  <div class="toasts" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="'tone-' + t.tone">{{ t.text }}</div>
    </TransitionGroup>
  </div>
</template>
<style scoped>
.toasts { position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); z-index: 80; display: grid; gap: 8px; justify-items: center; pointer-events: none; }
.toast { display: flex; align-items: center; gap: 9px; max-width: min(440px, 90vw); padding: 10px 14px; background: var(--surface); color: var(--ink); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow-3); font-size: 13.5px; font-weight: 500; }
.toast::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--st-done); flex: none; }
.tone-warn::before { background: var(--st-warn); } .tone-danger::before { background: var(--danger); }
.toast-enter-active { transition: opacity 260ms var(--ease-out), transform 260ms var(--ease-out); }
.toast-enter-from { opacity: 0; transform: translateY(12px) scale(0.98); }
.toast-leave-active { transition: opacity 160ms ease; }
.toast-leave-to { opacity: 0; }
</style>
