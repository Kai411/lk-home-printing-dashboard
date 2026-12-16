export default defineEventHandler(async () => {
  const [items, services, orders, printers, restocks] = await Promise.all(TABLES.map(t => all(t)))
  return { items, services, orders, printers, restocks }
})
