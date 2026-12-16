/** Look for a new dashboard build every hour (LK_UPDATE_MIN to change). */
export default defineNitroPlugin(() => {
  if (!updatesEnabled()) return
  const min = Math.max(10, Number(process.env.LK_UPDATE_MIN || 60))
  setTimeout(() => checkForUpdate(), 60_000)
  setInterval(() => checkForUpdate(), min * 60_000)
})
