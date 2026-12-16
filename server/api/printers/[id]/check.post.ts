export default defineEventHandler(async e => {
  const p = await one<any>('printers', getRouterParam(e, 'id')!)
  if (!p) throw createError({ statusCode: 404, statusMessage: 'Printer not found' })
  if (!p.ipp) throw createError({ statusCode: 400, statusMessage: 'Add the printer\'s network address first' })
  return await checkPrinter(p)
})
