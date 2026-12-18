import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { Client } from 'pg'
import { parseIntoClientConfig } from 'pg-connection-string'

async function migrate() {
  const connection = process.env.DATABASE_URL_UNPOOLED
  if (!connection) throw new Error()
  const url = new URL(connection)
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.hostname.includes('-pooler.')) throw new Error()
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (!local) {
    url.searchParams.delete('uselibpqcompat')
    url.searchParams.set('sslmode', 'verify-full')
  }
  const sql = await readFile(new URL('./migrations/001_profile_activity.sql', import.meta.url), 'utf8')
  const client = new Client({ ...parseIntoClientConfig(url.href), connectionTimeoutMillis: 10_000 })
  try {
    await client.connect()
    await client.query(sql)
    console.log('Profil ve hizmet geçmişi şeması hazır.')
  } finally {
    await client.end()
  }
}

migrate().catch((error: { code?: unknown }) => {
  const code = typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code) ? ` (${error.code})` : ''
  console.error(`Profil migrasyonu tamamlanamadı${code}. Doğrudan PostgreSQL bağlantısını ve mevcut şemayı kontrol edin.`)
  process.exitCode = 1
})
