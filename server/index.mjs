import { createPreviewServer } from './app.mjs'

const port = Number(process.env.PORT || 19280)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT')
const host = process.env.HOST || '127.0.0.1'
const app = await createPreviewServer({ development: process.argv.includes('--dev') })
console.log(`Orca acceptance preview listening at ${await app.listen(port, host)}`)
let stopping = false
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  if (stopping) return
  stopping = true
  void app.close().then(() => process.exit(0))
})
