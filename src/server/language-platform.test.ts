import { randomUUID, scryptSync } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findTrack, tracks } from '../data/language-courses'
import { applicationSchema, moduleSchema } from '../data/language-validation'
import { enrollmentStatus } from '../data/enrollment-status'
import { travelApplication } from '../data/travel'
import { email as agencyEmail } from '../data/site'
import { offers } from '../data/services'
import { correctQuiz, pilot } from './language-lessons.server'
import { csvCell } from './csv.server'
import {
  getLanguagePlatform,
  postLanguagePlatform,
} from './language-platform.server'

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  getProfile: vi.fn(),
  values: vi.fn(),
  saved: vi.fn(),
  savedTravel: vi.fn(),
  increase: vi.fn(),
  readEnrollment: vi.fn(),
  readModule: vi.fn(),
  readPublishedModules: vi.fn(),
  readAccess: vi.fn(),
  readSession: vi.fn(),
  readIndividualProgress: vi.fn(),
}))

vi.mock('@netlify/identity', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@netlify/identity')>()),
  getUser: mocks.getUser,
  admin: { getUser: mocks.getProfile },
}))

vi.mock('../../db', () => ({
  db: {
    insert: (table: object) => ({
      values: (value: object) => {
        mocks.values(value)
        return 'requests' in table
          ? { onConflictDoUpdate: () => ({ returning: mocks.increase }) }
          : 'details' in table
            ? {
                onConflictDoNothing: () => ({
                  returning: () => mocks.savedTravel(value),
                }),
              }
            : 'tokenHash' in table
              ? Promise.resolve()
              : {
                  onConflictDoNothing: () => ({
                    returning: () => mocks.saved(value),
                  }),
                }
      },
    }),
    delete: () => ({ where: async () => undefined }),
    select: (fields?: object) => ({
      from: (table: object) => ({
        innerJoin: () => ({ where: () => ({ limit: mocks.readSession }) }),
        leftJoin: () => ({
          where: () => ({ orderBy: mocks.readPublishedModules }),
        }),
        where: () => 'accountId' in table && 'moduleId' in table ? mocks.readIndividualProgress() : ({
          limit:
            'verifiedAt' in table
              ? async () => []
              : 'passwordHash' in table
                ? mocks.readAccess
                : fields
                  ? mocks.readEnrollment
                  : mocks.readModule,
          orderBy: async () => [],
        }),
      }),
    }),
  },
}))

const application = {
  action: 'apply',
  submissionKey: randomUUID(),
  track: 'fr-a1',
  name: 'Camille Exemple',
  email: 'camille@example.com',
  phone: '+237600000000',
  days: ['Lundi', 'Mercredi'],
  startTime: '10:00',
  endTime: '11:00',
  timezone: 'Africa/Douala',
  consent: true,
  website: '',
}

const ticket = {
  action: 'travel',
  submissionKey: randomUUID(),
  name: application.name,
  email: application.email,
  phone: application.phone,
  consent: true,
  website: '',
  notes: '',
  details: {
    kind: 'billets-avion',
    intent: 'reservation',
    origin: 'Douala',
    destination: 'Paris',
    departure: '2027-04-04',
    returnDate: '',
    trip: 'Aller simple',
    cabin: 'Économique',
    travelers: '1',
  },
}

function post(body: object, origin = 'https://visas.example') {
  return new Request('https://visas.example/api/langues', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.getUser.mockResolvedValue(null)
  mocks.readIndividualProgress.mockResolvedValue([])
  mocks.increase.mockResolvedValue([{ requests: 1 }])
  mocks.saved.mockImplementation(async (value) => [value])
  mocks.savedTravel.mockImplementation(async (value) => [value])
})

describe('demandes de voyage et exports', () => {
  it('enregistre le devis avant de confirmer la demande et garde la référence interne', async () => {
    const response = await postLanguagePlatform(post(ticket))
    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({
      reference: expect.stringMatching(/^VOY-/),
      message: expect.stringContaining('FAIRE UNE RÉSERVATION SANS PAYER'),
    })
    expect(mocks.values).toHaveBeenCalledWith(
      expect.objectContaining({
        reference: expect.stringMatching(/^VOY-/),
        details: ticket.details,
      }),
    )
    expect(mocks.savedTravel).toHaveBeenCalledOnce()
    mocks.savedTravel.mockRejectedValueOnce(new Error('base indisponible'))
    expect((await postLanguagePlatform(post(ticket))).status).toBe(503)
  })

  it('valide les champs et la chronologie propres à chaque service', () => {
    expect(travelApplication.safeParse(ticket).success).toBe(true)
    expect(
      travelApplication.safeParse({
        ...ticket,
        details: { ...ticket.details, intent: undefined },
      }).success,
    ).toBe(false)
    expect(
      travelApplication.safeParse({
        ...ticket,
        details: { ...ticket.details, trip: 'Aller-retour' },
      }).success,
    ).toBe(false)
    expect(
      travelApplication.safeParse({
        ...ticket,
        details: {
          kind: 'hotels',
          destination: 'Paris, France',
          departure: '2027-04-04',
          returnDate: '2027-04-04',
          travelers: '1',
          accommodation: 'Hôtel',
          rooms: '1',
          budget: '',
        },
      }).success,
    ).toBe(false)
    expect(
      travelApplication.safeParse({
        ...ticket,
        details: {
          kind: 'assurance',
          residence: 'Cameroun',
          destination: 'France',
          departure: '2027-04-04',
          returnDate: '2027-04-05',
          travelers: '2',
          purpose: 'Visite',
        },
      }).success,
    ).toBe(true)
  })

  it('réserve les listes et téléchargements à une session autorisée', async () => {
    for (const view of ['travel-admin', 'travel-export', 'export']) {
      const request = new Request(
        `https://visas.example/api/langues?view=${view}`,
      )
      mocks.getUser.mockResolvedValue(null)
  mocks.readIndividualProgress.mockResolvedValue([])
      expect((await getLanguagePlatform(request)).status).toBe(401)
      mocks.getUser.mockResolvedValue({ email: application.email })
      expect((await getLanguagePlatform(request)).status).toBe(403)
    }
  })

  it('autorise le compte agence après confirmation Identity sans code SMTP supplémentaire', async () => {
    mocks.getUser.mockResolvedValue({ id: randomUUID(), email: agencyEmail })
    const request = new Request('https://visas.example/api/langues?view=export')
    mocks.getProfile.mockResolvedValue({
      email: agencyEmail,
      confirmedAt: '2026-12-09T15:00:00Z',
    })
    expect((await getLanguagePlatform(request)).status).toBe(403)
    mocks.getProfile.mockResolvedValue({
      email: agencyEmail,
      confirmationSentAt: '2026-12-09T14:50:00Z',
      confirmedAt: '2026-12-09T15:00:00Z',
    })
    const response = await getLanguagePlatform(request)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/csv')
  })

  it('neutralise les formules de tableur et protège les guillemets', () => {
    expect(csvCell(' =1+1')).toBe('"\' =1+1"')
    expect(csvCell('Douala; "centre"')).toBe('"Douala; ""centre"""')
  })

  it('préserve l’état des anciens dossiers payés ou déjà actifs', () => {
    expect(
      enrollmentStatus({ active: false, paidAt: null, paymentStage: 'new' }),
    ).toBe('new')
    expect(
      enrollmentStatus({
        active: false,
        paidAt: null,
        paymentStage: 'received',
      }),
    ).toBe('received')
    expect(
      enrollmentStatus({
        active: false,
        paidAt: new Date(),
        paymentStage: 'new',
      }),
    ).toBe('confirmed')
    expect(
      enrollmentStatus({
        active: true,
        paidAt: new Date(),
        paymentStage: 'new',
      }),
    ).toBe('active')
  })
})

describe('catalogue et parcours', () => {
  it('propose 36 parcours CECRL et six préparations aux examens distincts', () => {
    expect(tracks.filter((track) => track.level !== 'examen')).toHaveLength(36)
    expect(tracks.filter((track) => track.level === 'examen')).toHaveLength(6)
    expect(new Set(tracks.map((track) => track.id)).size).toBe(42)
    expect(findTrack('en-c2')?.price).toBe(30000)
    expect(findTrack('zh-b2')?.price).toBe(50000)
    expect(findTrack('de-examen')?.price).toBe(85000)
  })

  it('rejette les créneaux non valides ou sans consentement', () => {
    expect(applicationSchema.safeParse(application).success).toBe(true)
    expect(
      applicationSchema.safeParse({ ...application, days: ['Lundi', 'Lundi'] })
        .success,
    ).toBe(false)
    expect(
      applicationSchema.safeParse({ ...application, startTime: '12:00' })
        .success,
    ).toBe(false)
    expect(
      applicationSchema.safeParse({
        ...application,
        timezone: 'Invalid/Timezone',
      }).success,
    ).toBe(false)
    expect(
      applicationSchema.safeParse({ ...application, consent: false }).success,
    ).toBe(false)
  })

  it('valide le pilote et calcule les corrections côté serveur', () => {
    expect(moduleSchema.safeParse(pilot).success).toBe(true)
    expect(correctQuiz(pilot, [1, 0, 2, 1])?.score).toBe(4)
    expect(correctQuiz(pilot, [0, 0, 0, 0])?.score).toBe(1)
    expect(correctQuiz(pilot, [1])).toBeNull()
  })
})

describe('confidentialité et accès', () => {
  it('calcule le prix et la référence du récapitulatif côté serveur', async () => {
    const response = await postLanguagePlatform(
      post({ ...application, price: 1, reference: 'client' }),
    )
    expect(response.status).toBe(201)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toMatchObject({
      reference: expect.stringMatching(/^LANG-/),
      message: expect.stringContaining(application.email),
    })
    expect(mocks.values).toHaveBeenCalledWith(
      expect.objectContaining({
        price: 30000,
        reference: expect.stringMatching(/^LANG-[0-9A-F-]{36}$/),
      }),
    )
  })

  it('bloque les écritures d’une autre origine et ignore un champ piège rempli', async () => {
    expect(
      (await postLanguagePlatform(post(application, 'https://other.example')))
        .status,
    ).toBe(403)
    expect(
      (await postLanguagePlatform(post({ ...application, website: 'robot' })))
        .status,
    ).toBe(400)
    expect(mocks.values).not.toHaveBeenCalled()
  })

  it('refuse l’administration sans session, ainsi que l’activation par un apprenant', async () => {
    expect(
      (
        await getLanguagePlatform(
          new Request('https://visas.example/api/langues?view=admin'),
        )
      ).status,
    ).toBe(401)
    mocks.getUser.mockResolvedValue({
      id: randomUUID(),
      email: application.email,
      roles: [],
    })
    expect(
      (
        await getLanguagePlatform(
          new Request('https://visas.example/api/langues?view=admin'),
        )
      ).status,
    ).toBe(403)
    expect(
      (
        await postLanguagePlatform(
          post({ action: 'activate', id: randomUUID() }),
        )
      ).status,
    ).toBe(403)
  })

  it('exige un accès actif et un module du parcours lors de la correction', async () => {
    mocks.getUser.mockResolvedValue({
      id: randomUUID(),
      email: application.email,
    })
    const quiz = { action: 'quiz', id: randomUUID(), answers: [1, 0, 2, 1] }
    mocks.readEnrollment.mockResolvedValueOnce([])
    expect((await postLanguagePlatform(post(quiz))).status).toBe(403)
    mocks.readEnrollment.mockResolvedValueOnce([
      { id: randomUUID(), track: 'fr-examen', paidAt: new Date() },
    ])
    mocks.readModule.mockResolvedValueOnce([])
    expect((await postLanguagePlatform(post(quiz))).status).toBe(404)
    expect(mocks.values).not.toHaveBeenCalled()
  })

  it('ne révèle ni la référence du dossier ni le corrigé dans l’espace apprenant', async () => {
    const identityId = randomUUID()
    const moduleId = randomUUID()
    mocks.getUser.mockResolvedValue({ id: identityId })
    mocks.readEnrollment.mockResolvedValueOnce([
      {
        id: randomUUID(),
        name: 'Camille',
        track: 'en-examen',
        paidAt: new Date(),
        reference: 'LANG-INTERNE',
      },
    ])
    mocks.readPublishedModules.mockResolvedValueOnce([
      { module: { id: moduleId, content: pilot }, score: null, total: null },
    ])

    const response = await getLanguagePlatform(
      new Request('https://visas.example/api/langues?view=student'),
    )
    const body = await response.text()

    expect(response.status).toBe(200)
    expect(body).not.toContain('LANG-INTERNE')
    expect(body).not.toContain('"answer"')
    expect(body).not.toContain('"explanation"')
    expect(JSON.parse(body).modules[0].id).toBe(moduleId)
  })

  it('enregistre un dossier visa et restitue le récapitulatif même sans notification', async () => {
    const response = await postLanguagePlatform(
      post({
        action: 'visa',
        submissionKey: randomUUID(),
        name: application.name,
        email: application.email,
        phone: application.phone,
        program: offers[0].id,
        summary: 'Projet de visa',
        consent: true,
      }),
    )
    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({
      message: expect.stringContaining('Projet de visa'),
    })
    expect(mocks.savedTravel).toHaveBeenCalledWith(
      expect.objectContaining({
        details: expect.objectContaining({
          kind: 'visa',
          program: offers[0].id,
        }),
      }),
    )
  })

  it('refuse un niveau et un support privé sans la session dédiée, même avec une session Identity', async () => {
    mocks.getUser.mockResolvedValue({
      id: randomUUID(),
      email: application.email,
    })
    const asset = randomUUID()
    for (const query of [
      'view=student&track=fr-a1',
      `view=media&track=fr-a1&asset=${asset}`,
    ]) {
      const result = await getLanguagePlatform(
        new Request(`https://visas.example/api/langues?${query}`),
      )
      expect(result.status).toBe(401)
      expect(result.headers.get('cache-control')).toBe('private, no-store')
    }
    mocks.readEnrollment.mockResolvedValueOnce([
      { id: randomUUID(), track: 'fr-a1', paidAt: new Date() },
    ])
    expect(
      (
        await getLanguagePlatform(
          new Request('https://visas.example/api/langues?view=student'),
        )
      ).status,
    ).toBe(401)
  })

  it('réserve la création de comptes au propriétaire, même face à un autre administrateur', async () => {
    const data = { action: 'student-create', name: 'Test Apprenant', login: 'test-001', password: 'mot-de-passe-test', track: 'fr-a1', expiresAt: null }
    expect((await postLanguagePlatform(post(data))).status).toBe(401)
    mocks.getUser.mockResolvedValue({ id: randomUUID(), email: application.email, roles: ['language-admin'] })
    expect((await postLanguagePlatform(post(data))).status).toBe(403)
    expect((await getLanguagePlatform(new Request('https://visas.example/api/langues?view=student-accounts'))).status).toBe(403)
    expect(mocks.values).not.toHaveBeenCalled()
    mocks.getUser.mockResolvedValue({ id: randomUUID(), email: agencyEmail, roles: ['language-admin'] })
    expect((await postLanguagePlatform(post(data))).status).toBe(201)
    expect(mocks.values).toHaveBeenCalledWith(expect.objectContaining({ login: 'test-001', passwordHash: expect.stringMatching(/^[a-f0-9]{32}:[a-f0-9]{128}$/) }))
    expect(mocks.values.mock.calls.at(-1)?.[0]).not.toHaveProperty('password')
  })

  it('vérifie les deux champs et délivre une session strictement limitée au niveau', async () => {
    const login = randomUUID()
    const password = randomUUID()
    const salt = randomUUID()
    mocks.readAccess.mockResolvedValue([
      {
        enabled: true,
        version: randomUUID(),
        id: randomUUID(), name: 'Camille Exemple', login, track: 'fr-a1', expiresAt: null,
        passwordHash: `${salt}:${scryptSync(password, salt, 64).toString('hex')}`,
      },
    ])
    const credentials = {
      action: 'course-login',
      track: 'fr-a1',
      login,
      password,
    }
    expect(
      (
        await postLanguagePlatform(
          post({ ...credentials, login: 'incorrect' }),
        )
      ).status,
    ).toBe(401)
    expect(
      (
        await postLanguagePlatform(
          post({ ...credentials, password: `${password} ` }),
        )
      ).status,
    ).toBe(401)
    expect((await postLanguagePlatform(post({ ...credentials, track: 'fr-b1' }))).status).toBe(401)
    const response = await postLanguagePlatform(post({ ...credentials, login: login.toUpperCase() }))
    const cookie = response.headers.get('set-cookie')
    expect(response.status).toBe(200)
    expect(cookie).toContain('HttpOnly; Secure; SameSite=Lax')
    expect(await response.json()).toEqual({ ok: true })
    const headers = { cookie: cookie?.split(';')[0] ?? '' }
    mocks.readSession.mockResolvedValue([{ id: randomUUID(), name: 'Camille Exemple', track: 'fr-a1' }])
    mocks.readPublishedModules.mockResolvedValue([])
    const get = (track: string) =>
      getLanguagePlatform(
        new Request(
          `https://visas.example/api/langues?view=student&track=${track}`,
          { headers },
        ),
      )
    const own = await get('fr-a1')
    expect(own.status).toBe(200)
    expect(await own.json()).toMatchObject({ name: 'Camille Exemple', track: 'fr-a1', mode: 'individual' })
    expect((await get('fr-b1')).status).toBe(401)
    mocks.readSession.mockResolvedValue([])
    expect((await get('fr-a1')).status).toBe(401)
  })
})
