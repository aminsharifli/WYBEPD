import 'dotenv/config'
import 'express-async-errors'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { Pool } from 'pg'
import { parseIntoClientConfig } from 'pg-connection-string'
import { attachDatabasePool } from '@vercel/functions'
import { z } from 'zod'
import { randomBytes, randomUUID } from 'node:crypto'

const pool = new Pool({ ...parseIntoClientConfig(process.env.DATABASE_URL || ''), max: 5, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 5_000 })
pool.on('error', () => console.error('Boştaki veritabanı bağlantısı kapandı.'))
if (process.env.VERCEL) attachDatabasePool(pool)
const secret = process.env.JWT_SECRET || randomBytes(32).toString('hex')
const id = () => randomUUID()
const query = (text: string, values: unknown[] = []) => {
  let index = 0
  const statement = text.replace(/\?/g, () => `$${++index}`)
  return pool.query(statement, values)
}
const db = {
  prepare(text: string) {
    return {
      async all(...params: unknown[]) { return (await query(text, params)).rows },
      async get(...params: unknown[]) { return (await query(text, params)).rows[0] },
      async run(...params: unknown[]) { const result = await query(text, params); return { changes: result.rowCount || 0, rows: result.rows } },
    }
  },
}

const app = express()
app.set('trust proxy', 1)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors())
app.use(express.json({ limit: '8mb' }))
app.use('/api', (_req, res, next) => {
  if (process.env.DATABASE_URL && (!process.env.VERCEL || process.env.JWT_SECRET)) return next()
  res.status(503).json({ error: 'Sunucu yapılandırması eksik.' })
})

const shape = (row: any) => row?.data ? { ...JSON.parse(row.data), id: row.id } : row
async function rows(table: string) { return db.prepare(`SELECT * FROM ${table}`).all() as Promise<any[]> }
function auth(req: any, res: any, next: any) { try { req.user = jwt.verify(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''), secret); next() } catch { res.status(401).json({ error: 'Oturum açmanız gerekiyor.' }) } }
function admin(req: any, res: any, next: any) { if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Bu işlem için yönetici yetkisi gerekiyor.' }); next() }
const caseEditors = new Set(['Dedektif','Kıdemli Dedektif','Polis Şefi','Polis Şefi Yardımcısı','Binbaşı','Yüzbaşı','Kıdemli Teğmen','Teğmen'])
const commandRanks = new Set(['Polis Şefi','Polis Şefi Yardımcısı','Binbaşı','Yüzbaşı','Kıdemli Teğmen','Teğmen'])
async function rankFor(userId: string) { const u=await db.prepare('SELECT "firstName","lastName" FROM users WHERE id=?').get(userId) as any; if(!u)return ''; const member=await db.prepare('SELECT rank FROM roster WHERE lower(user_name)=lower(?)').get(`${u.firstName} ${u.lastName}`) as any; return member?.rank||'' }
async function canEditFile(userId: string, role: string, file: any) { return role==='admin'||String(file.profil_id)===String(userId)||caseEditors.has(await rankFor(userId)) }
const userSelect = 'SELECT id,"firstName","lastName",role,"logoUrl" FROM users'

app.post('/api/auth/login', async (req,res) => { const s=z.object({firstName:z.string().min(1),lastName:z.string().min(1),password:z.string().min(1)}).safeParse(req.body); if(!s.success)return res.status(400).json({error:'Ad, soyad ve şifre alanlarını doldurun.'}); const u=await db.prepare('SELECT * FROM users WHERE lower("firstName")=lower(?) AND lower("lastName")=lower(?)').get(s.data.firstName,s.data.lastName) as any; if(!u || !bcrypt.compareSync(s.data.password,u.password)) return res.status(401).json({error:'Ad, soyad veya şifre yanlış.'}); res.json({user:{id:u.id,firstName:u.firstName,lastName:u.lastName,role:u.role,logoUrl:u.logoUrl||''},token:jwt.sign({id:u.id,role:u.role},secret,{expiresIn:'7d'})}) })
app.put('/api/auth/password', auth, async (req: express.Request & { user?: { id: string } }, res) => {
  const input = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(6).refine((value) => Buffer.byteLength(value) <= 72),
  }).safeParse(req.body)
  if (!input.success) return res.status(400).json({ error: 'Mevcut şifrenizi girin. Yeni şifre en az 6 karakter ve en fazla 72 bayt olmalıdır.' })

  const userId = req.user!.id
  const account = await db.prepare('SELECT password FROM users WHERE id=?').get(userId)
  if (!account || !await bcrypt.compare(input.data.currentPassword, account.password)) {
    return res.status(401).json({ error: 'Mevcut şifre yanlış.' })
  }
  const hash = await bcrypt.hash(input.data.newPassword, 10)
  const result = await db.prepare('UPDATE users SET password=? WHERE id=? AND password=?').run(hash, userId, account.password)
  if (!result.changes) return res.status(409).json({ error: 'Şifre değişti. Güncel şifrenizle tekrar deneyin.' })
  res.json({ ok: true })
})
app.get('/api/users', auth, async (_req,res)=>res.json(await db.prepare(userSelect).all()))
app.post('/api/users', auth, admin, async (req,res)=>{const s=z.object({firstName:z.string().trim().min(1),lastName:z.string().trim().min(1),password:z.string().min(6),role:z.enum(['admin','user']).optional()}).safeParse(req.body);if(!s.success)return res.status(400).json({error:'Kullanıcı bilgilerini kontrol edin.'});const x=s.data,u={id:id(),firstName:x.firstName,lastName:x.lastName,role:x.role||'user'};await db.prepare('INSERT INTO users(id,"firstName","lastName",password,role,"logoUrl") VALUES(?,?,?,?,?,?)').run(u.id,u.firstName,u.lastName,bcrypt.hashSync(x.password,10),u.role,'');res.status(201).json({...u,logoUrl:''})})
app.put('/api/users/:id',auth,admin,async (req,res)=>{const old=await db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id) as any;if(!old)return res.status(404).json({ error: 'İstenen kayıt bulunamadı.' });const b=req.body||{};await db.prepare('UPDATE users SET "firstName"=?,"lastName"=?,role=?,password=?,"logoUrl"=? WHERE id=?').run(b.firstName||old.firstName,b.lastName||old.lastName,b.role||old.role,b.password?bcrypt.hashSync(b.password,10):old.password,b.logoUrl??old.logoUrl??'',old.id);res.json(await db.prepare(userSelect+' WHERE id=?').get(old.id))})
app.delete('/api/users/:id',auth,admin,async (req,res)=>res.json({ok:!!(await db.prepare('DELETE FROM users WHERE id=?').run(req.params.id)).changes}))
app.get('/api/schema',auth,async (_req,res)=>{const [ranks,units,roster]=await Promise.all([rows('ranks'),rows('units'),rows('roster')]);res.json({ranks:ranks.map(shape),units:units.map(shape),roster:roster.map(shape)})})
for(const [route,table] of [['ranks','ranks'],['units','units'],['roster','roster']] as const){app.get(`/api/${route}`,auth,async (_q,res)=>res.json((await rows(table)).map(shape)));app.post(`/api/${route}`,auth,admin,async (q:any,res)=>{const x={...q.body,id:id()};if(table==='roster')await db.prepare('INSERT INTO roster(id,user_name,rank,badge_number,unit,data) VALUES(?,?,?,?,?,?)').run(x.id,x.user_name||'',x.rank||'',x.badge_number||'',x.unit||'',JSON.stringify(x));else await db.prepare(`INSERT INTO ${table}(id,name,data) VALUES(?,?,?)`).run(x.id,x.name||'',JSON.stringify(x));res.status(201).json(x)});app.put(`/api/${route}/:id`,auth,admin,async (q,res)=>{const old=await db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(q.params.id) as any;if(!old)return res.status(404).json({ error: 'İstenen kayıt bulunamadı.' });const x={...shape(old),...q.body,id:old.id};if(table==='roster')await db.prepare('UPDATE roster SET user_name=?,rank=?,badge_number=?,unit=?,data=? WHERE id=?').run(x.user_name,x.rank,x.badge_number,x.unit,JSON.stringify(x),x.id);else await db.prepare(`UPDATE ${table} SET name=?,data=? WHERE id=?`).run(x.name,JSON.stringify(x),x.id);res.json(x)});app.delete(`/api/${route}/:id`,auth,admin,async (q,res)=>res.json({ok:!!(await db.prepare(`DELETE FROM ${table} WHERE id=?`).run(q.params.id)).changes}))}
app.get('/api/slider',async (_q,res)=>res.json(await rows('slides')))
app.post('/api/slider',auth,admin,async (q:any,res)=>{const s=z.string().url().safeParse(q.body?.photo);if(!s.success||!/^https?:\/\//i.test(s.data||''))return res.status(400).json({error:'Geçerli bir görsel adresi girin.'});const x={id:id(),photo:s.data};await db.prepare('INSERT INTO slides(id,photo) VALUES(?,?)').run(x.id,x.photo);res.status(201).json(x)})
app.delete('/api/slider/:id',auth,admin,async (q,res)=>res.json({ok:!!(await db.prepare('DELETE FROM slides WHERE id=?').run(q.params.id)).changes}))
app.get('/api/comments',auth,async (_q,res)=>res.json((await rows('comments')).map(x=>({...x,mentions:typeof x.mentions==='string'?JSON.parse(x.mentions||'[]'):x.mentions||[]}))))
app.post('/api/comments',auth,async (q:any,res)=>{const s=z.object({profile_id:z.string().optional(),comment:z.string().max(5000).optional(),author_name:z.string().max(120).optional(),mentions:z.array(z.any()).optional(),type:z.enum(['comment','like','announcement']).optional()}).safeParse(q.body);if(!s.success)return res.status(400).json({error:'Yorum bilgileri geçersiz.'});const b=s.data;if(b.type==='announcement'&&q.user.role!=='admin'&&!['Çavuş','Çavuş (Dedektif)','Dedektif','Kıdemli Çavuş','Kıdemli Dedektif',...commandRanks].includes(await rankFor(q.user.id)))return res.status(403).json({ error: 'Bu işlem için yetkiniz yok.' });const x={id:id(),profile_id:String(b.profile_id||''),rating:0,comment:String(b.comment||''),created_at:new Date().toISOString(),author_id:String(q.user.id),author_name:b.author_name||'',mentions:JSON.stringify(b.mentions||[]),type:b.type||'comment'};await db.prepare('INSERT INTO comments(id,profile_id,rating,comment,created_at,author_id,author_name,mentions,type) VALUES(?,?,?,?,?,?,?,?,?)').run(x.id,x.profile_id,x.rating,x.comment,x.created_at,x.author_id,x.author_name,x.mentions,x.type);res.status(201).json({...x,mentions:JSON.parse(x.mentions)})})
app.delete('/api/comments/:id',auth,async (q:any,res)=>{const x=await db.prepare('SELECT * FROM comments WHERE id=?').get(q.params.id) as any;if(!x)return res.status(404).json({ error: 'İstenen kayıt bulunamadı.' });if(q.user.role!=='admin'&&x.author_id!==q.user.id)return res.status(403).json({ error: 'Bu işlem için yetkiniz yok.' });await db.prepare('DELETE FROM comments WHERE id=?').run(q.params.id);res.json({ok:true})})
app.get('/api/case-files',auth,async (_q,res)=>res.json((await rows('case_files')).map(shape)))
app.post('/api/case-files',auth,async (q:any,res)=>{const s=z.object({caseId:z.string().min(1).max(80),documentType:z.string().min(1).max(100),date:z.string().min(1),officerName:z.string().min(1).max(160)}).passthrough().safeParse(q.body);if(!s.success)return res.status(400).json({error:'Dosya bilgileri eksik.'});const x={...s.data,id:id(),profil_id:String(q.user.id)};await db.prepare('INSERT INTO case_files(id,data) VALUES(?,?)').run(x.id,JSON.stringify(x));res.status(201).json(x)})
app.get('/api/case-files/:id',auth,async (q,res)=>{const x=await db.prepare('SELECT * FROM case_files WHERE id=?').get(q.params.id) as any;x?res.json(shape(x)):res.status(404).json({ error: 'İstenen kayıt bulunamadı.' })})
app.put('/api/case-files/:id',auth,async (q:any,res)=>{const row=await db.prepare('SELECT * FROM case_files WHERE id=?').get(q.params.id) as any;if(!row)return res.status(404).json({ error: 'İstenen kayıt bulunamadı.' });const current=shape(row);if(!await canEditFile(q.user.id,q.user.role,current))return res.status(403).json({ error: 'Bu işlem için yetkiniz yok.' });const s=z.record(z.any()).safeParse(q.body);if(!s.success)return res.status(400).json({error:'Değişiklik bilgileri geçersiz.'});if(['status','amirApproval','rejected','rejectedBy','rejectedAt','rejectionReason'].some(k=>k in s.data)&&q.user.role!=='admin'&&!commandRanks.has(await rankFor(q.user.id)))return res.status(403).json({ error: 'Bu işlem için yetkiniz yok.' });const x={...current,...s.data,id:row.id};await db.prepare('UPDATE case_files SET data=? WHERE id=?').run(JSON.stringify(x),row.id);res.json(x)})
app.delete('/api/case-files/:id',auth,async (q:any,res)=>{const row=await db.prepare('SELECT * FROM case_files WHERE id=?').get(q.params.id) as any;if(!row)return res.status(404).json({ error: 'İstenen kayıt bulunamadı.' });if(!await canEditFile(q.user.id,q.user.role,shape(row)))return res.status(403).json({ error: 'Bu işlem için yetkiniz yok.' });res.json({ok:!!(await db.prepare('DELETE FROM case_files WHERE id=?').run(q.params.id)).changes})})
app.get('/api/health', async (_req, res) => {
  try {
    await db.prepare('SELECT 1 FROM users LIMIT 0').all()
    res.json({ ok: true })
  } catch {
    res.status(503).json({ error: 'Veritabanı kullanılamıyor.' })
  }
})
app.use('/api',( _q,res)=>res.status(404).json({error:'İstenen API adresi bulunamadı.'}))
app.use((error: { type?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'İstek gövdesi geçerli JSON olmalıdır.' })
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'İstek izin verilen boyutu aşıyor.' })
  res.status(500).json({ error: 'Sunucu isteği tamamlayamadı.' })
})

export default app
