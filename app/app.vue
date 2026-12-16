<script setup lang="ts">
const { load, loaded, error } = useShop()
const auth = useState('auth', () => ({ required: false, signedIn: false, checked: false }))
async function start() {
  try { const s = await $fetch<{ required: boolean; signedIn: boolean }>('/api/auth/status'); auth.value = { ...s, checked: true } }
  catch { auth.value = { required: false, signedIn: true, checked: true } }
  if (auth.value.signedIn) await load()
}
onMounted(start)
// If the session runs out while the page is open, go back to sign-in
watch(error, e => { if (e && /sign in/i.test(e)) { auth.value.signedIn = false; error.value = null } })
</script>
<template>
  <Login v-if="auth.checked && !auth.signedIn" @done="start" />
  <template v-else>
    <NuxtLayout>
      <div v-if="error" class="page"><div class="callout" style="--tone: var(--danger)"><div><div class="eyebrow">Database not reachable</div><p class="ink2">{{ error }}. Is the dashboard still running on the laptop?</p></div><button class="btn" @click="load">Try again</button></div></div>
      <NuxtPage v-else-if="loaded" />
      <div v-else class="page"><div class="skel" /><div class="skel" style="height: 220px" /></div>
    </NuxtLayout>
    <OrderModal />
  </template>
  <Toasts />
</template>
<style>
.skel { height: 64px; border-radius: var(--radius-s); margin-bottom: 16px; background: linear-gradient(90deg, var(--surface-2) 25%, var(--surface-3) 50%, var(--surface-2) 75%); background-size: 200% 100%; animation: shimmer 1.4s linear infinite; }
@keyframes shimmer { to { background-position: -200% 0; } }
</style>
