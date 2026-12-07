import { createApp } from './app.ts'
import { readConfig } from './config.ts'
import { assertSafeRole } from './db.ts'
import { loadEnv } from './env.ts'

loadEnv()
const config = readConfig()
const app = createApp(config)
await assertSafeRole(app.db)

app.server.listen(config.port, config.host, () => {
  console.log(`API on http://${config.host}:${config.port} (web app: ${config.appUrl})`)
  if (!config.smtp) console.log('SMTP is not set: confirmation and reset links are printed here.')
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.close().then(() => process.exit(0)))
}
