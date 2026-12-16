import 'dotenv/config'
import { DatabaseSync } from 'node:sqlite'
import { isDeepStrictEqual } from 'node:util'
import path from 'node:path'
import { Pool } from 'pg'
import { parseIntoClientConfig } from 'pg-connection-string'

const schemaSql = `CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, "firstName" TEXT NOT NULL, "lastName" TEXT NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', "logoUrl" TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS ranks(id TEXT PRIMARY KEY, name TEXT NOT NULL, data TEXT NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS units(id TEXT PRIMARY KEY, name TEXT NOT NULL, data TEXT NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS roster(id TEXT PRIMARY KEY, user_name TEXT, rank TEXT, badge_number TEXT, unit TEXT, data TEXT NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS slides(id TEXT PRIMARY KEY, photo TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS comments(id TEXT PRIMARY KEY, profile_id TEXT, rating INTEGER DEFAULT 0, comment TEXT DEFAULT '', created_at TEXT, author_id TEXT, author_name TEXT, mentions TEXT DEFAULT '[]', type TEXT DEFAULT 'comment');
CREATE TABLE IF NOT EXISTS case_files(id TEXT PRIMARY KEY, data TEXT NOT NULL);`

const tables = {
  users: ['id', 'firstName', 'lastName', 'password', 'role', 'logoUrl'],
  ranks: ['id', 'name', 'data'],
  units: ['id', 'name', 'data'],
  roster: ['id', 'user_name', 'rank', 'badge_number', 'unit', 'data'],
  slides: ['id', 'photo'],
  comments: ['id', 'profile_id', 'rating', 'comment', 'created_at', 'author_id', 'author_name', 'mentions', 'type'],
  case_files: ['id', 'data'],
} as const

class MigrationError extends Error {}

function readSource(file: string) {
  const sqlite = new DatabaseSync(path.resolve(file), { readOnly: true })
  try {
    sqlite.exec('BEGIN')
    return Object.entries(tables).map(([name, columns]) => {
      const columnList = columns.map((column) => `"${column}"`).join(', ')
      const rows = sqlite.prepare(`SELECT ${columnList} FROM ${name}`).all()
        .map((row) => columns.map((column) => row[column]))
      return { name, columnList, rows, placeholders: columns.map((_, index) => `$${index + 1}`).join(', ') }
    })
  } finally {
    sqlite.close()
  }
}

async function migrate() {
  const args = process.argv.slice(2)
  const checkSource = args.includes('--check-source')
  const source = readSource(args.find((arg) => arg !== '--check-source') ?? 'data/wybe.sqlite')

  if (checkSource) {
    console.table(source.map(({ name, rows }) => ({ tablo: name, SQLite: rows.length })))
    return
  }

  const connectionString = process.env.DATABASE_URL_UNPOOLED
  if (!connectionString) {
    throw new MigrationError('DATABASE_URL_UNPOOLED değerini yerel .env dosyasına ekleyin.')
  }

  const target = new URL(connectionString)
  if (!['postgres:', 'postgresql:'].includes(target.protocol) || !target.hostname || target.hostname.includes('-pooler.')) {
    throw new MigrationError('Doğrudan PostgreSQL bağlantı adresi gerekli.')
  }
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)
  const pool = new Pool({
    ...parseIntoClientConfig(connectionString),
    ...(!isLocal ? { ssl: { rejectUnauthorized: true } } : {}),
    connectionTimeoutMillis: 10_000,
  })
  try {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query("SET LOCAL lock_timeout = '10s'")
      await client.query("SELECT pg_advisory_xact_lock(hashtext('wybepd-sqlite-migration'))")
      await client.query(schemaSql)
      await client.query(`LOCK TABLE ${Object.keys(tables).join(', ')} IN SHARE ROW EXCLUSIVE MODE`)

      const counts = []
      for (const { name, columnList, rows, placeholders } of source) {
        for (const row of rows) {
          await client.query(
            `INSERT INTO ${name} (${columnList}) VALUES (${placeholders}) ON CONFLICT (id) DO NOTHING`,
            row,
          )
        }
        const result = await client.query({ text: `SELECT ${columnList} FROM ${name}`, rowMode: 'array' })
        const targetRows = new Map(result.rows.map((row) => [row[0], row]))
        if (targetRows.size !== rows.length || rows.some((row) => !isDeepStrictEqual(row, targetRows.get(row[0])))) {
          throw new MigrationError(
            `${name} tablosu SQLite ile eşleşmiyor (SQLite: ${rows.length}, PostgreSQL: ${targetRows.size}). Aktarım geri alındı.`,
          )
        }
        counts.push({ tablo: name, SQLite: rows.length, PostgreSQL: targetRows.size })
      }

      await client.query('COMMIT')
      console.table(counts)
      console.log('Aktarım tamamlandı. Tüm kayıtlar SQLite ile eşleşiyor.')
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      throw error
    } finally {
      client.release()
    }
  } finally {
    await pool.end()
  }
}

migrate().catch((error: unknown) => {
  const code = (error as { code?: unknown } | null)?.code
  const safeCode = typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? ` (${code})` : ''
  console.error(error instanceof MigrationError
    ? error.message
    : `Aktarım tamamlanamadı${safeCode}. SQLite dosyasını ve PostgreSQL bağlantı ayarlarını kontrol edin.`)
  process.exitCode = 1
})
