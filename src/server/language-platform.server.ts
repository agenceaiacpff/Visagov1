import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { admin, getUser, verifyRequestOrigin } from '@netlify/identity'
import { and, asc, count, desc, eq, gt, isNull, lt, or, sql } from 'drizzle-orm'
import nodemailer from 'nodemailer'
import OpenAI from 'openai'
import { db } from '../../db'
import {
  courseModules,
  studentProgress,
  enrollments,
  managers,
  progress,
  rateLimits,
  travelRequests,
} from '../../db/schema'
import { enrollmentLabels, enrollmentStatus } from '../data/enrollment-status'
import { findTrack } from '../data/language-courses'
import {
  actionSchema,
  applicationSchema,
  moduleSchema,
} from '../data/language-validation'
import { money } from '../data/services'
import { email } from '../data/site'
import { travelApplication } from '../data/travel'
import {
  requestDetails,
  requestStatusLabels,
  requestStatuses,
  visaApplication,
  type RequestStatus,
} from '../data/requests'
import { correctQuiz, pilot } from './language-lessons.server'
import { csvDownload } from './csv.server'
import {
  invalidCourseLogin,
  privateMediaUrl,
  readCourseMedia,
  uploadCourseMedia,
} from './course-access.server'
import { authorizeStudent, loginStudent, logoutStudent, listStudentAccounts, createStudent, updateStudent, deleteStudent, readStudentProgress } from './student-accounts.server'

const headers = { 'Cache-Control': 'private, no-store' }
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers })
const failure = (error: string, status = 400) => json({ error }, status)
const badRequest = () => failure('Vérifiez les informations et réessayez.')
const unavailable = () =>
  failure(
    'Service momentanément indisponible. Réessayez dans quelques instants.',
    503,
  )
type IdentityUser = NonNullable<Awaited<ReturnType<typeof getUser>>>
const isAgency = (user: IdentityUser) => user.email?.toLowerCase() === email
const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex')

async function isManager(user: IdentityUser) {
  if (user.roles?.includes('language-admin')) return true
  if (!isAgency(user)) return false
  const [manager] = await db
    .select()
    .from(managers)
    .where(eq(managers.identityId, user.id))
    .limit(1)
  if (manager?.verifiedAt) return true
  const profile = await admin.getUser(user.id)
  return Boolean(
    isAgency(profile) &&
    profile.confirmedAt &&
    profile.confirmationSentAt &&
    Date.parse(profile.confirmedAt) >= Date.parse(profile.confirmationSentAt),
  )
}

async function readJson(request: Request) {
  const reader = request.body?.getReader()
  if (
    !reader ||
    !request.headers.get('content-type')?.startsWith('application/json')
  )
    return null
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  try {
    for (;;) {
      const part = await reader.read()
      if (part.done) break
      size += part.value.byteLength
      if (size > 150_000) {
        await reader.cancel()
        return null
      }
      text += decoder.decode(part.value, { stream: true })
    }
    return JSON.parse(text + decoder.decode()) as unknown
  } catch {
    return null
  }
}

async function sendAgencyMail(subject: string, text: string, replyTo?: string) {
  if (!process.env.LANGUAGE_SMTP_URL || !process.env.LANGUAGE_SMTP_FROM)
    return false
  try {
    const transport = nodemailer.createTransport({
      ...smtpOptions(process.env.LANGUAGE_SMTP_URL),
      requireTLS: true,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 8000,
    })
    const message = await transport.sendMail({
      from: process.env.LANGUAGE_SMTP_FROM,
      to: email,
      replyTo,
      subject,
      text,
    })
    return message.accepted.length > 0
  } catch {
    return false
  }
}

function enrollmentMessage(enrollment: typeof enrollments.$inferSelect) {
  const track = findTrack(enrollment.track)
  return {
    subject: `Inscription aux cours · ${enrollment.reference}`,
    message: [
      `Référence interne : ${enrollment.reference}`,
      `Candidat : ${enrollment.name}`,
      `E-mail : ${enrollment.email}`,
      `WhatsApp : ${enrollment.phone}`,
      `Formation : ${track?.label ?? enrollment.track}`,
      `Tarif : ${money(enrollment.price)}`,
      `Disponibilités : ${enrollment.days.join(', ')} · ${enrollment.startTime}–${enrollment.endTime} (${enrollment.timezone})`,
      'Contactez le candidat en privé sur WhatsApp. Vérifiez son justificatif avant d’activer son accès dans l’administration des cours.',
    ].join('\n'),
  }
}

async function notifyAgency(enrollment: typeof enrollments.$inferSelect) {
  const { subject, message } = enrollmentMessage(enrollment)
  const delivered = await sendAgencyMail(subject, message, enrollment.email)
  if (delivered)
    await db
      .update(enrollments)
      .set({ notifiedAt: new Date() })
      .where(eq(enrollments.id, enrollment.id))
      .catch(() => undefined)
  return delivered
}

function smtpOptions(value: string) {
  const url = new URL(value)
  if (
    !['smtp:', 'smtps:'].includes(url.protocol) ||
    !url.username ||
    !url.password
  )
    throw new Error('SMTP configuration invalid')
  const secure = url.protocol === 'smtps:'
  return {
    host: url.hostname,
    port: Number(url.port || (secure ? 465 : 587)),
    secure,
    auth: {
      user: decodeURIComponent(url.username),
      pass: decodeURIComponent(url.password),
    },
  }
}

async function maySubmit(
  request: Request,
  kind: 'language' | 'travel' | 'course-login',
) {
  const source = request.headers.get('x-nf-client-connection-ip') ?? 'unknown'
  const bucket = Math.floor(Date.now() / 900_000)
  const key = digest(`${kind}:${bucket}:${source}`)
  const [limit] = await db
    .insert(rateLimits)
    .values({ key, requests: 1, expiresAt: new Date((bucket + 2) * 900_000) })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: { requests: sql`${rateLimits.requests} + 1` },
    })
    .returning()
  await db.delete(rateLimits).where(lt(rateLimits.expiresAt, new Date()))
  return limit.requests <= 10
}

async function apply(
  input: ReturnType<typeof applicationSchema.parse>,
  request: Request,
) {
  const track = findTrack(input.track)
  if (!track) return badRequest()
  if (input.website) return badRequest()
  if (!(await maySubmit(request, 'language')))
    return failure('Trop de demandes. Réessayez dans quelques minutes.', 429)
  const [saved] = await db
    .insert(enrollments)
    .values({
      reference: `LANG-${randomUUID().toUpperCase()}`,
      submissionKey: input.submissionKey,
      track: track.id,
      price: track.price,
      name: input.name,
      email: input.email,
      phone: input.phone,
      days: input.days,
      startTime: input.startTime,
      endTime: input.endTime,
      timezone: input.timezone,
    })
    .onConflictDoNothing({ target: enrollments.submissionKey })
    .returning()
  const [enrollment] = saved
    ? [saved]
    : await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.submissionKey, input.submissionKey))
        .limit(1)
  if (!enrollment) return unavailable()
  const emailed =
    Boolean(enrollment.notifiedAt) ||
    (saved ? await notifyAgency(saved).catch(() => false) : false)
  return json(
    {
      reference: enrollment.reference,
      emailed,
      ...enrollmentMessage(enrollment),
    },
    201,
  )
}

async function submitTravel(
  input:
    | ReturnType<typeof travelApplication.parse>
    | ReturnType<typeof visaApplication.parse>,
  request: Request,
) {
  if (!(await maySubmit(request, 'travel')))
    return failure('Trop de demandes. Réessayez dans quelques minutes.', 429)
  const [saved] = await db
    .insert(travelRequests)
    .values({
      reference: `VOY-${randomUUID().toUpperCase()}`,
      submissionKey: input.submissionKey,
      name: input.name,
      email: input.email,
      phone: input.phone,
      notes: 'notes' in input ? input.notes : '',
      details:
        'details' in input
          ? input.details
          : { kind: 'visa', program: input.program, summary: input.summary },
    })
    .onConflictDoNothing({ target: travelRequests.submissionKey })
    .returning()
  const [record] = saved
    ? [saved]
    : await db
        .select()
        .from(travelRequests)
        .where(eq(travelRequests.submissionKey, input.submissionKey))
        .limit(1)
  if (!record) return unavailable()
  const emailed =
    Boolean(record.notifiedAt) || (saved ? await notifyTravel(saved) : false)
  return json(
    { reference: record.reference, emailed, ...travelMessage(record) },
    201,
  )
}

function travelMessage(record: typeof travelRequests.$inferSelect) {
  const { title, fields } = requestDetails(record.details)
  const subject = `${title} · ${record.reference}`
  const message = [
    subject,
    `Nom : ${record.name}`,
    `E-mail : ${record.email}`,
    `WhatsApp / Téléphone : ${record.phone}`,
    ...fields.map(({ label, value }) => `${label} : ${value}`),
    ...(record.notes ? [`Précisions : ${record.notes}`] : []),
  ].join('\n')
  return { subject, message }
}

async function notifyTravel(record: typeof travelRequests.$inferSelect) {
  const { subject, message } = travelMessage(record)
  const delivered = await sendAgencyMail(subject, message, record.email)
  if (delivered)
    await db
      .update(travelRequests)
      .set({ notifiedAt: new Date() })
      .where(eq(travelRequests.id, record.id))
      .catch(() => undefined)
  return delivered
}

async function studentEnrollment(identityId: string) {
  const [enrollment] = await db
    .select({
      id: enrollments.id,
      track: enrollments.track,
      name: enrollments.name,
      paidAt: enrollments.paidAt,
    })
    .from(enrollments)
    .where(
      and(eq(enrollments.identityId, identityId), eq(enrollments.active, true)),
    )
    .limit(1)
  return enrollment?.paidAt && findTrack(enrollment.track)?.level === 'examen'
    ? enrollment
    : null
}

async function studentAccess(request: Request, track: string | null) {
  const scoped = findTrack(track)
  if (scoped) {
    const account = await authorizeStudent(request, scoped.id)
    if (account) return { id: null, accountId: account.id, name: account.name, track: account.track }
    if (scoped.level !== 'examen') return null
  }
  // Maintien des anciens comptes individuels d’examen uniquement.
  const user = await getUser()
  const enrollment = user ? await studentEnrollment(user.id) : null
  return enrollment && (!track || track === enrollment.track)
    ? { ...enrollment, accountId: null }
    : null
}

async function courseMedia(request: Request, params: URLSearchParams) {
  const track = findTrack(params.get('track'))
  const asset = params.get('asset')
  if (!track || !asset || !/^[0-9a-f-]{36}$/.test(asset))
    return failure('Support introuvable.', 404)
  if (!(await studentAccess(request, track.id)))
    return failure('Connectez-vous à ce cours.', 401)
  const url = `/api/langues?view=media&track=${track.id}&asset=${asset}`
  const [published] = await db
    .select({ id: courseModules.id })
    .from(courseModules)
    .where(
      and(
        eq(courseModules.track, track.id),
        eq(courseModules.published, true),
        sql`(${courseModules.content}->>'audioUrl' = ${url} or ${courseModules.content}->>'resourceUrl' = ${url})`,
      ),
    )
    .limit(1)
  if (!published) return failure('Support introuvable.', 404)
  const media = await readCourseMedia(request, track.id, asset)
  if (!media) return failure('Support introuvable.', 404)
  const size = media.data.byteLength
  const mediaHeaders = {
    ...headers,
    'Content-Type': String(media.metadata.type),
    'Content-Disposition': 'inline',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Accept-Ranges': 'bytes',
  }
  const range = request.headers.get('range')
  if (!range)
    return new Response(media.data, {
      headers: { ...mediaHeaders, 'Content-Length': String(size) },
    })
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  const start = match?.[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match?.[2]))
  const end =
    match?.[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  if (!match || !(start <= end))
    return new Response(null, {
      status: 416,
      headers: { ...mediaHeaders, 'Content-Range': `bytes */${size}` },
    })
  return new Response(media.data.slice(start, end + 1), {
    status: 206,
    headers: {
      ...mediaHeaders,
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
    },
  })
}

async function generation(trackId: string, topic: string) {
  const track = findTrack(trackId)
  if (!track) return badRequest()
  const existing = await db
    .select()
    .from(courseModules)
    .where(eq(courseModules.track, track.id))
    .orderBy(asc(courseModules.position))
  const position = (existing.at(-1)?.position ?? 0) + 1
  const completion = await new OpenAI({
    timeout: 35_000,
    maxRetries: 0,
  }).chat.completions.create({
    model: 'gpt-5.4-mini',
    response_format: { type: 'json_object' },
    max_completion_tokens: 6000,
    messages: [
      {
        role: 'system',
        content: `Vous concevez un module pédagogique original pour un public francophone. Répondez exclusivement avec un objet JSON : title, objective, theory, practice, reading, listening, audioUrl, writing, speaking, resourceUrl, resourceLabel (chaînes) et questions (liste de 4 à 6 objets avec skill, prompt, choices [3 chaînes distinctes], answer [index 0, 1 ou 2], explanation). Utilisez les valeurs de skill comprehensionEcrite et comprehensionOrale, au moins deux questions par compétence. Les supports reading et listening sont dans la langue étudiée, les consignes explicites et les corrections pédagogiques. Le module doit contenir de la théorie détaillée, des exemples et des activités de production écrite et orale, et une évaluation qui se fonde sur les supports. Laissez audioUrl, resourceUrl et resourceLabel vides. N’inventez jamais d’annales officielles : pour un examen, créez des sujets blancs originaux, en précisant qu’ils ne sont pas officiels. Si un niveau CECRL est demandé, calibrez le vocabulaire, les tâches et la complexité pour ce niveau.`,
      },
      {
        role: 'user',
        content: JSON.stringify({
          parcours: track.label,
          module: position,
          sujet: topic || 'Choisissez une progression cohérente',
          dejaCouverts: existing.map((item) => item.content.title).slice(-15),
        }),
      },
    ],
  })
  const content = moduleSchema.safeParse(
    JSON.parse(completion.choices[0]?.message.content ?? 'null'),
  )
  if (!content.success)
    return failure(
      'Le brouillon généré est incomplet. Relancez la génération.',
      502,
    )
  const [created] = await db
    .insert(courseModules)
    .values({ track: track.id, content: content.data, position })
    .returning()
  return json(created, 201)
}

export async function getLanguagePlatform(request: Request) {
  try {
    const params = new URL(request.url).searchParams
    const view = params.get('view')
    if (view === 'media') return await courseMedia(request, params)
    if (view === 'catalogue') {
      const available = await db
        .selectDistinct({ track: courseModules.track })
        .from(courseModules)
        .where(eq(courseModules.published, true))
      return json({ available: available.map((item) => item.track) })
    }
    if (
      view === 'admin' ||
      view === 'export' ||
      view === 'travel-admin' ||
      view === 'travel-export' ||
      view === 'student-accounts'
    ) {
      const user = await getUser()
      if (!user)
        return failure('Connectez-vous pour accéder à cet espace.', 401)
      if (!(await isManager(user)))
        return view === 'admin' && isAgency(user)
          ? json({ verificationRequired: true })
          : failure('Cet espace est réservé à VISASGOV1.', 403)
      if (view === 'student-accounts') {
        if (!isAgency(user)) return failure('Seul le propriétaire peut gérer les comptes.', 403)
        return json({ rows: await listStudentAccounts() })
      }
      const reference = params.get('reference')?.trim().toUpperCase()
      const requestStatus = requestStatuses.find(
        (status) => status === params.get('status'),
      )
      const page = Math.max(
        0,
        Math.min(
          Math.floor(Number.MAX_SAFE_INTEGER / 25),
          Number.parseInt(params.get('page') ?? '0', 10) || 0,
        ),
      )
      if (view === 'travel-admin' || view === 'travel-export') {
        const query = db
          .select({
            id: travelRequests.id,
            reference: travelRequests.reference,
            name: travelRequests.name,
            email: travelRequests.email,
            phone: travelRequests.phone,
            createdAt: travelRequests.createdAt,
            notes: travelRequests.notes,
            details: travelRequests.details,
            requestStatus: travelRequests.requestStatus,
            statusHistory: travelRequests.statusHistory,
            notifiedAt: travelRequests.notifiedAt,
          })
          .from(travelRequests)
          .where(
            and(
              reference ? eq(travelRequests.reference, reference) : undefined,
              requestStatus
                ? eq(travelRequests.requestStatus, requestStatus)
                : undefined,
            ),
          )
          .orderBy(desc(travelRequests.createdAt), desc(travelRequests.id))
        if (view === 'travel-admin') {
          const rows = await query.limit(26).offset(page * 25)
          return json({ rows: rows.slice(0, 25), more: rows.length > 25 })
        }
        const rows = await query
        return csvDownload(
          'demandes-voyage.csv',
          [
            'Référence',
            'Service',
            'Nom',
            'E-mail',
            'WhatsApp',
            'Date de réception (UTC)',
            'Statut',
            'Projet',
            'Précisions',
          ],
          rows.map((item) => {
            const service = requestDetails(item.details)
            return [
              item.reference,
              service.title,
              item.name,
              item.email,
              item.phone,
              item.createdAt.toISOString(),
              requestStatusLabels[item.requestStatus],
              service.fields
                .map(({ value, label }) => `${label} : ${value}`)
                .join('\n'),
              item.notes,
            ]
          }),
        )
      }
      if (view === 'export') {
        const rows = await db
          .select()
          .from(enrollments)
          .where(reference ? eq(enrollments.reference, reference) : undefined)
          .orderBy(desc(enrollments.createdAt), desc(enrollments.id))
        return csvDownload(
          'inscriptions-langues.csv',
          [
            'Référence',
            'Nom',
            'E-mail',
            'WhatsApp',
            'Formation',
            'Niveau',
            'Tarif FCFA',
            'Statut',
            'Date de réception (UTC)',
            'Jours',
            'Début',
            'Fin',
            'Fuseau',
          ],
          rows.map((item) => {
            const track = findTrack(item.track)
            return [
              item.reference,
              item.name,
              item.email,
              item.phone,
              track?.label ?? item.track,
              track?.level === 'examen'
                ? 'Préparation aux examens'
                : track?.level,
              item.price,
              enrollmentLabels[enrollmentStatus(item)],
              item.createdAt.toISOString(),
              item.days.join(', '),
              item.startTime,
              item.endTime,
              item.timezone,
            ]
          }),
        )
      }
      const [rows, modules] = await Promise.all([
        db
          .select({
            id: enrollments.id,
            reference: enrollments.reference,
            name: enrollments.name,
            email: enrollments.email,
            phone: enrollments.phone,
            track: enrollments.track,
            price: enrollments.price,
            days: enrollments.days,
            startTime: enrollments.startTime,
            endTime: enrollments.endTime,
            timezone: enrollments.timezone,
            createdAt: enrollments.createdAt,
            notifiedAt: enrollments.notifiedAt,
            paidAt: enrollments.paidAt,
            paymentStage: enrollments.paymentStage,
            requestStatus: enrollments.requestStatus,
            statusHistory: enrollments.statusHistory,
            active: enrollments.active,
            hasLogin: sql<boolean>`${enrollments.identityId} is not null`,
            completed: sql<number>`(select count(*)::int from language_progress entry join language_modules lesson on lesson.id = entry.module_id where entry.enrollment_id = language_enrollments.id and lesson.published)`,
            totalModules: sql<number>`(select count(*)::int from language_modules lesson where lesson.track = language_enrollments.track and lesson.published)`,
          })
          .from(enrollments)
          .where(
            and(
              reference ? eq(enrollments.reference, reference) : undefined,
              requestStatus
                ? eq(enrollments.requestStatus, requestStatus)
                : undefined,
            ),
          )
          .orderBy(desc(enrollments.createdAt), desc(enrollments.id))
          .limit(26)
          .offset(page * 25),
        db
          .select()
          .from(courseModules)
          .where(
            eq(
              courseModules.track,
              findTrack(params.get('track'))?.id ?? 'en-a1',
            ),
          )
          .orderBy(asc(courseModules.position)),
      ])
      return json({ rows: rows.slice(0, 25), more: rows.length > 25, modules })
    }
    if (view !== 'student') return failure('Page introuvable.', 404)
    const enrollment = await studentAccess(request, params.get('track'))
    if (!enrollment)
      return failure(
        'Aucun accès actif. Contactez VISASGOV1 si votre paiement a été confirmé.',
        401,
      )
    const modules = await db
      .select({
        module: courseModules,
        score: progress.score,
        total: progress.total,
      })
      .from(courseModules)
      .leftJoin(
        progress,
        and(
          eq(progress.moduleId, courseModules.id),
          enrollment.id ? eq(progress.enrollmentId, enrollment.id) : sql`false`,
        ),
      )
      .where(
        and(
          eq(courseModules.track, enrollment.track),
          eq(courseModules.published, true),
        ),
      )
      .orderBy(asc(courseModules.position))
    const individualResults = enrollment.accountId ? await readStudentProgress(enrollment.accountId) : []
    const byModule = new Map(individualResults.map((item) => [item.moduleId, item]))
    return json({
      name: enrollment.name,
      mode: enrollment.accountId ? 'individual' : 'legacy',
      track: enrollment.track,
      modules: modules.map(({ module, score, total }) => ({
        id: module.id,
        ...module.content,
        audioUrl: privateMediaUrl(module.content.audioUrl, enrollment.track),
        resourceUrl: privateMediaUrl(
          module.content.resourceUrl,
          enrollment.track,
        ),
        questions: module.content.questions.map(
          ({ skill, prompt, choices }) => ({ skill, prompt, choices }),
        ),
        ...(byModule.has(module.id)
          ? { result: { score: byModule.get(module.id)!.score, total: byModule.get(module.id)!.total } }
          : score !== null && total !== null ? { result: { score, total } } : {}),
      })),
    })
  } catch {
    return unavailable()
  }
}

export async function postLanguagePlatform(request: Request) {
  try {
    verifyRequestOrigin(request)
  } catch {
    return failure('Origine de la demande refusée.', 403)
  }
  try {
    if (
      request.headers.get('content-type')?.startsWith('multipart/form-data')
    ) {
      const user = await getUser()
      if (!user || !(await isManager(user)))
        return failure('Cet espace est réservé à VISASGOV1.', 403)
      const size = Number(request.headers.get('content-length'))
      if (size > 4_300_000)
        return failure('Le fichier doit faire au maximum 4 Mio.', 413)
      const form = await request.formData()
      const track = findTrack(form.get('track'))
      const file = form.get('file')
      const url =
        track && file instanceof File
          ? await uploadCourseMedia(request, track.id, file)
          : null
      return url
        ? json({ url }, 201)
        : failure(
            'Choisissez un PDF, une vidéo MP4/WebM ou un audio accepté de 4 Mio au maximum.',
          )
    }
    const body = await readJson(request)
    if (
      body &&
      typeof body === 'object' &&
      'action' in body &&
      body.action === 'apply'
    ) {
      const parsed = applicationSchema.safeParse(body)
      return parsed.success ? await apply(parsed.data, request) : badRequest()
    }
    if (
      body &&
      typeof body === 'object' &&
      'action' in body &&
      body.action === 'travel'
    ) {
      if (
        'website' in body &&
        typeof body.website === 'string' &&
        body.website.length > 0
      )
        return badRequest()
      const parsed = travelApplication.safeParse(body)
      return parsed.success
        ? await submitTravel(parsed.data, request)
        : failure(
            'Vérifiez les dates et les coordonnées. Le numéro WhatsApp doit inclure l’indicatif international.',
          )
    }
    if (
      body &&
      typeof body === 'object' &&
      'action' in body &&
      body.action === 'visa'
    ) {
      const parsed = visaApplication.safeParse(body)
      return parsed.success
        ? await submitTravel(parsed.data, request)
        : badRequest()
    }
    const parsed = actionSchema.safeParse(body)
    if (!parsed.success) return badRequest()
    const input = parsed.data
    if (input.action === 'course-login') {
      if (!(await maySubmit(request, 'course-login')))
        return failure(
          'Trop de tentatives. Réessayez dans quelques minutes.',
          429,
        )
      const track = findTrack(input.track)
      const session =
        track
          ? await loginStudent(request, track.id, input.login, input.password)
          : null
      return session
        ? Response.json(
            { ok: true },
            { headers: { ...headers, 'Set-Cookie': session } },
          )
        : failure(invalidCourseLogin, 401)
    }
    if (input.action === 'course-logout')
      return Response.json(
        { ok: true },
        { headers: { ...headers, 'Set-Cookie': await logoutStudent(request) } },
      )
    if (input.action === 'quiz') {
      const enrollment = await studentAccess(request, input.track ?? null)
      if (!enrollment) return failure('Aucun accès actif.', 403)
      const [module] = await db
        .select()
        .from(courseModules)
        .where(
          and(
            eq(courseModules.id, input.id),
            eq(courseModules.track, enrollment.track),
            eq(courseModules.published, true),
          ),
        )
        .limit(1)
      if (!module) return failure('Module indisponible.', 404)
      const result = correctQuiz(module.content, input.answers)
      if (!result) return badRequest()
      if (enrollment.accountId) {
        await db.insert(studentProgress).values({ accountId: enrollment.accountId, moduleId: module.id, score: result.score, total: result.total }).onConflictDoUpdate({ target: [studentProgress.accountId, studentProgress.moduleId], set: { score: result.score, total: result.total, completedAt: new Date() } })
      }
      if (enrollment.id)
        await db
          .insert(progress)
          .values({
            enrollmentId: enrollment.id,
            moduleId: module.id,
            score: result.score,
            total: result.total,
          })
          .onConflictDoUpdate({
            target: [progress.enrollmentId, progress.moduleId],
            set: {
              score: result.score,
              total: result.total,
              completedAt: new Date(),
            },
          })
      return json(result)
    }
    const user = await getUser()
    if (!user) return failure('Connectez-vous pour accéder à cet espace.', 401)
    if (input.action === 'admin-code' || input.action === 'admin-verify') {
      if (!isAgency(user))
        return failure('Cet espace est réservé à VISASGOV1.', 403)
      if (await isManager(user)) return json({ ok: true })
      if (input.action === 'admin-code') {
        const code = randomBytes(8).toString('hex').toUpperCase()
        const expiresAt = new Date(Date.now() + 15 * 60_000)
        const codeHash = digest(code)
        const [challenge] = await db
          .insert(managers)
          .values({ identityId: user.id, codeHash, expiresAt })
          .onConflictDoUpdate({
            target: managers.identityId,
            set: { codeHash, expiresAt },
            setWhere: and(
              isNull(managers.verifiedAt),
              or(
                isNull(managers.expiresAt),
                lt(managers.expiresAt, new Date(expiresAt.getTime() - 60_000)),
              ),
            ),
          })
          .returning({ identityId: managers.identityId })
        if (!challenge)
          return failure(
            'Patientez une minute avant de demander un autre code.',
            429,
          )
        const sent = await sendAgencyMail(
          'Activation de l’administration des cours VISASGOV1',
          `Votre code d’activation : ${code}\n\nCe code expire dans quinze minutes. Ne le partagez pas.`,
        )
        return sent
          ? json({ ok: true })
          : failure('L’e-mail de vérification n’a pas pu être envoyé.', 502)
      }
      const [confirmed] = await db
        .update(managers)
        .set({ verifiedAt: new Date(), codeHash: null, expiresAt: null })
        .where(
          and(
            eq(managers.identityId, user.id),
            eq(managers.codeHash, digest(input.code)),
            gt(managers.expiresAt, new Date()),
            isNull(managers.verifiedAt),
          ),
        )
        .returning({ identityId: managers.identityId })
      return confirmed
        ? json({ ok: true })
        : failure('Code invalide ou expiré.')
    }
    if (!(await isManager(user)))
      return failure('Cet espace est réservé à VISASGOV1.', 403)
    if (input.action === 'student-create' || input.action === 'student-update' || input.action === 'student-delete') {
      if (!isAgency(user)) return failure('Seul le propriétaire peut gérer les comptes.', 403)
      if (input.action === 'student-delete') return (await deleteStudent(input.id)) ? json({ ok: true }) : failure('Compte introuvable.', 404)
      if (input.track !== undefined && !findTrack(input.track)) return badRequest()
      const expiry = input.expiresAt === undefined ? undefined : input.expiresAt === null ? null : new Date(input.expiresAt)
      if (expiry && (!Number.isFinite(expiry.getTime()) || expiry <= new Date())) return failure('Choisissez une date d’expiration future.')
      if (input.action === 'student-create') {
        const row = await createStudent({ name: input.name, login: input.login, password: input.password, track: input.track, expiresAt: expiry ?? null })
        return row ? json({ ok: true, id: row.id }, 201) : failure('Cet identifiant est déjà utilisé.', 409)
      }
      const { action: _action, id, expiresAt: _expiresAt, ...fields } = input
      try {
        const row = await updateStudent(id, { ...fields, ...(expiry === undefined ? {} : { expiresAt: expiry }) })
        return row ? json({ ok: true }) : failure('Compte introuvable.', 404)
      } catch (error) {
        const cause = error instanceof Error ? error.cause : null
        if ([error, cause].some((item) => item && typeof item === 'object' && 'code' in item && item.code === '23505')) return failure('Cet identifiant est déjà utilisé.', 409)
        throw error
      }
    }
    if (input.action === 'request-status') {
      const table = input.group === 'language' ? enrollments : travelRequests
      const [updated] = await db
        .update(table)
        .set({
          requestStatus: input.status,
          statusHistory: appendStatus(
            table.statusHistory,
            table.requestStatus,
            input.status,
          ),
        })
        .where(eq(table.id, input.id))
        .returning({ id: table.id })
      return updated ? json({ ok: true }) : failure('Dossier introuvable.', 404)
    }
    if (input.action === 'travel-notify') {
      const [record] = await db
        .select()
        .from(travelRequests)
        .where(eq(travelRequests.id, input.id))
        .limit(1)
      if (!record) return failure('Dossier introuvable.', 404)
      return record.notifiedAt || (await notifyTravel(record))
        ? json({ ok: true })
        : failure(
            'L’e-mail n’a pas pu être envoyé. La demande reste disponible dans le tableau de bord.',
            502,
          )
    }
    if (input.action === 'generate')
      return await generation(input.track, input.topic)
    if (input.action === 'pilot') {
      const [existing] = await db
        .select({ id: courseModules.id })
        .from(courseModules)
        .where(
          and(eq(courseModules.track, 'en-a1'), eq(courseModules.position, 1)),
        )
        .limit(1)
      if (existing)
        return failure('Le premier module d’anglais A1 existe déjà.', 409)
      await db
        .insert(courseModules)
        .values({ track: 'en-a1', position: 1, content: pilot })
      return json({ ok: true })
    }
    if (input.action === 'save') {
      if (!findTrack(input.track)) return badRequest()
      if (input.id) {
        const [updated] = await db
          .update(courseModules)
          .set({ position: input.position, content: input.content })
          .where(
            and(
              eq(courseModules.id, input.id),
              eq(courseModules.track, input.track),
              eq(courseModules.published, false),
            ),
          )
          .returning({ id: courseModules.id })
        return updated
          ? json({ ok: true })
          : failure(
              'Retirez le module de la publication avant de le modifier.',
              409,
            )
      }
      await db.insert(courseModules).values({
        track: input.track,
        position: input.position,
        content: input.content,
      })
      return json({ ok: true })
    }
    if (input.action === 'publish') {
      const [updated] = await db
        .update(courseModules)
        .set({ published: input.published })
        .where(eq(courseModules.id, input.id))
        .returning({ id: courseModules.id })
      return updated ? json({ ok: true }) : failure('Module introuvable.', 404)
    }
    const [enrollment] = await db
      .select()
      .from(enrollments)
      .where(eq(enrollments.id, input.id))
      .limit(1)
    if (!enrollment) return failure('Dossier introuvable.', 404)
    if (input.action === 'notify') {
      if (enrollment.notifiedAt || (await notifyAgency(enrollment)))
        return json({ ok: true })
      return failure(
        'L’e-mail n’a pas pu être envoyé. Le dossier reste disponible ici.',
        502,
      )
    }
    if ((input.action === 'activate' || input.action === 'revoke') && !isAgency(user)) return failure('Seul le propriétaire peut gérer les accès.', 403)
    if (input.action === 'revoke') {
      await db
        .update(enrollments)
        .set({ active: false })
        .where(eq(enrollments.id, input.id))
      return json({ ok: true })
    }
    if (input.action === 'stage') {
      const status =
        input.stage === 'awaiting'
          ? 'awaiting'
          : input.stage === 'new'
            ? 'new'
            : 'processing'
      const [updated] = await db
        .update(enrollments)
        .set({
          paymentStage: input.stage,
          paidAt: null,
          requestStatus: status,
          statusHistory: appendStatus(
            enrollments.statusHistory,
            enrollments.requestStatus,
            status,
          ),
        })
        .where(and(eq(enrollments.id, input.id), eq(enrollments.active, false)))
        .returning({ id: enrollments.id })
      return updated
        ? json({ ok: true })
        : failure('Suspendez d’abord l’accès à la formation.', 409)
    }
    if (input.action === 'paid') {
      await db
        .update(enrollments)
        .set({
          paidAt: new Date(),
          paymentStage: 'received',
          requestStatus: 'paid',
          statusHistory: appendStatus(
            enrollments.statusHistory,
            enrollments.requestStatus,
            'paid',
          ),
        })
        .where(and(eq(enrollments.id, input.id), isNull(enrollments.paidAt)))
      return json({ ok: true })
    }
    if (!enrollment.paidAt)
      return failure(
        'Confirmez d’abord le paiement après avoir vérifié le justificatif.',
        409,
      )
    if (findTrack(enrollment.track)?.level !== 'examen')
      return failure('Gérez les identifiants dans Comptes étudiants individuels.', 409)
    const [available] = await db
      .select({ total: count() })
      .from(courseModules)
      .where(
        and(
          eq(courseModules.track, enrollment.track),
          eq(courseModules.published, true),
        ),
      )
    if (!available.total)
      return failure(
        'Publiez un premier module pour ce parcours avant d’ouvrir un accès.',
        409,
      )
    const login = `cours-${randomBytes(12).toString('hex')}@visasgov1.netlify.app`
    const password = randomBytes(24).toString('base64url')
    const account = await admin.createUser({ email: login, password })
    const [updated] = await db
      .update(enrollments)
      .set({ identityId: account.id, login, active: true })
      .where(
        and(
          eq(enrollments.id, input.id),
          eq(enrollments.active, enrollment.active),
          eq(enrollments.paidAt, enrollment.paidAt),
          enrollment.identityId
            ? eq(enrollments.identityId, enrollment.identityId)
            : isNull(enrollments.identityId),
        ),
      )
      .returning({ id: enrollments.id })
    if (!updated) {
      await admin.deleteUser(account.id).catch(() => undefined)
      return failure(
        'Le dossier a été modifié. Actualisez la liste avant de réessayer.',
        409,
      )
    }
    if (enrollment.identityId)
      await admin.deleteUser(enrollment.identityId).catch(() => undefined)
    return json({ login, password })
  } catch {
    return unavailable()
  }
}

function appendStatus(
  history:
    typeof enrollments.statusHistory | typeof travelRequests.statusHistory,
  current:
    typeof enrollments.requestStatus | typeof travelRequests.requestStatus,
  status: RequestStatus,
) {
  const entry = JSON.stringify([{ status, date: new Date().toISOString() }])
  return sql`case when ${current} = ${status} then ${history} else ${history} || ${entry}::jsonb end`
}
