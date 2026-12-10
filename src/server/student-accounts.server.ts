import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { and, eq, gt, isNull, lt, or, desc, sql } from 'drizzle-orm'
import { db } from '../../db'
import { studentAccounts, studentSessions, studentProgress } from '../../db/schema'
const derive = promisify(scrypt)
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const lifetime = 4 * 3600
const cookieName = 'vg_student'
export const normalizeLogin = (value: string) => value.trim().toLowerCase()
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  const key = (await derive(password, salt, 64)) as Buffer
  return `${salt}:${key.toString('hex')}`
}
export async function matchesPassword(password: string, stored?: string) {
  const [salt, expected] = stored?.split(':') ?? ['0'.repeat(32), '0'.repeat(128)]
  const calculated = (await derive(password, salt, 64)) as Buffer
  const buffer = Buffer.from(expected ?? '', 'hex')
  return buffer.length === calculated.length && timingSafeEqual(calculated, buffer) && Boolean(stored)
}
function tokenFrom(request: Request) {
  return request.headers.get('cookie')?.match(/(?:^|;\s*)vg_student=([a-zA-Z0-9_-]{43})(?:;|$)/)?.[1]
}
function cookie(token: string, age: number) {
  return `${cookieName}=${token}; Path=/api/langues; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`
}
export async function authorizeStudent(request: Request, track: string | null) {
  const token = tokenFrom(request)
  if (!token || !track) return null
  const now = new Date()
  const [account] = await db.select({ id: studentAccounts.id, name: studentAccounts.name, track: studentAccounts.track })
    .from(studentSessions).innerJoin(studentAccounts, and(eq(studentAccounts.id, studentSessions.accountId), eq(studentAccounts.version, studentSessions.version)))
    .where(and(eq(studentSessions.tokenHash, hash(token)), eq(studentAccounts.track, track), eq(studentAccounts.enabled, true), gt(studentSessions.expiresAt, now), or(isNull(studentAccounts.expiresAt), gt(studentAccounts.expiresAt, now)))).limit(1)
  return account?.track === track ? account : null
}
export async function loginStudent(request: Request, track: string, login: string, password: string) {
  const [account] = await db.select().from(studentAccounts).where(eq(studentAccounts.login, normalizeLogin(login))).limit(1)
  const matches = await matchesPassword(password, account?.passwordHash)
  if (!matches || !account || !account.enabled || account.login !== normalizeLogin(login) || account.track !== track || (account.expiresAt && account.expiresAt <= new Date())) return null
  const token = randomBytes(32).toString('base64url')
  const previous = tokenFrom(request)
  await db.delete(studentSessions).where(lt(studentSessions.expiresAt, new Date()))
  if (previous) await db.delete(studentSessions).where(eq(studentSessions.tokenHash, hash(previous)))
  const expiresAt = new Date(Math.min(Date.now() + lifetime * 1000, account.expiresAt?.getTime() ?? Infinity))
  await db.insert(studentSessions).values({ tokenHash: hash(token), accountId: account.id, version: account.version, expiresAt })
  return cookie(token, Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000)))
}
export async function logoutStudent(request: Request) {
  const token = tokenFrom(request)
  if (token) await db.delete(studentSessions).where(eq(studentSessions.tokenHash, hash(token)))
  return cookie('', 0)
}
export async function listStudentAccounts() {
  return db.select({ id: studentAccounts.id, name: studentAccounts.name, login: studentAccounts.login, track: studentAccounts.track, enabled: studentAccounts.enabled, expiresAt: studentAccounts.expiresAt, createdAt: studentAccounts.createdAt,
    completed: sql<number>`(select count(*)::int from student_progress p join language_modules m on m.id = p.module_id where p.account_id = student_accounts.id and m.track = student_accounts.track and m.published)`,
    totalModules: sql<number>`(select count(*)::int from language_modules m where m.track = student_accounts.track and m.published)`
  }).from(studentAccounts).orderBy(desc(studentAccounts.createdAt))
}
export async function createStudent(input: { name: string; login: string; password: string; track: string; expiresAt: Date | null }) {
  const { password, ...fields } = input
  const [row] = await db.insert(studentAccounts).values({ ...fields, login: normalizeLogin(fields.login), passwordHash: await hashPassword(password) }).onConflictDoNothing({ target: studentAccounts.login }).returning({ id: studentAccounts.id })
  return row
}
export async function updateStudent(id: string, input: { name?: string; login?: string; track?: string; enabled?: boolean; expiresAt?: Date | null; password?: string }) {
  const { password, login, ...fields } = input
  const [row] = await db.update(studentAccounts).set({ ...fields, ...(login !== undefined ? { login: normalizeLogin(login) } : {}), ...(password !== undefined ? { passwordHash: await hashPassword(password) } : {}), version: randomUUID() }).where(eq(studentAccounts.id,id)).returning({ id: studentAccounts.id })
  return row
}
export async function deleteStudent(id: string) {
  const [row] = await db.delete(studentAccounts).where(eq(studentAccounts.id,id)).returning({ id: studentAccounts.id })
  return row
}
export async function readStudentProgress(accountId: string) {
  return db.select({ moduleId: studentProgress.moduleId, score: studentProgress.score, total: studentProgress.total }).from(studentProgress).where(eq(studentProgress.accountId,accountId))
}
