import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** Reads .env from the repository root. Variables already set win. */
export function loadEnv() {
  const file = fileURLToPath(new URL('../.env', import.meta.url))
  if (existsSync(file)) process.loadEnvFile(file)
}

export function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Set ${name} in .env (see .env.example).`)
  return value
}
