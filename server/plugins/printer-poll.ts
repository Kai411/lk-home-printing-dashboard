/** Check printer ink levels every 15 minutes (set LK_PRINTER_POLL_MIN to change, 0 turns it off). */
export default defineNitroPlugin(() => {
  const min = Number(process.env.LK_PRINTER_POLL_MIN ?? 15)
  if (!min || min < 1) return
  const run = () => checkAllPrinters().catch(e => console.error('[printer check]', e?.message || e))
  setTimeout(run, 5000)
  setInterval(run, min * 60_000)
})
