import { getUser, handleAuthCallback, logout, recoverPassword } from '@netlify/identity'
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState, type FormEvent } from 'react'
import type { input as SchemaInput } from 'zod'
import {
  errorMessage,
  languageApi,
  LanguageLayout,
} from '../components/LanguageLayout'
import { LanguageLogin } from '../components/LanguageLogin'
import { TravelInbox } from '../components/TravelInbox'
import { CourseAccessAdmin } from '../components/CourseAccessAdmin'
import {
  RequestStatusControl,
  RequestStatusFilter,
} from '../components/RequestStatus'
import {
  requestStatusLabels,
  type RequestStatus,
  type StatusHistory,
} from '../data/requests'
import {
  enrollmentLabels,
  enrollmentStatus,
  paymentStages,
  type PaymentStage,
} from '../data/enrollment-status'
import {
  courseOutlines,
  findTrack,
  tracks,
  type CourseModule,
} from '../data/language-courses'
import { moduleSchema, type actionSchema } from '../data/language-validation'
import { money } from '../data/services'
import { email, whatsapp } from '../data/site'

export const Route = createFileRoute('/langues_/administration')({
  head: () => ({
    meta: [
      { title: 'Tableau de bord — VISASGOV1' },
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: Administration,
})

type Dossier = {
  id: string
  reference: string
  name: string
  email: string
  phone: string
  track: string
  price: number
  days: string[]
  startTime: string
  endTime: string
  timezone: string
  createdAt: string
  notifiedAt: string | null
  paidAt: string | null
  paymentStage: PaymentStage
  requestStatus: RequestStatus
  statusHistory: StatusHistory
  active: boolean
  hasLogin: boolean
  completed: number
  totalModules: number
}
type Draft = {
  id: string
  track: string
  position: number
  published: boolean
  content: CourseModule
}
type Dashboard = { rows: Dossier[]; more: boolean; modules: Draft[] }
type Credentials = {
  dossier: Dossier
  login: string
  password: string
  courseUrl: string
}
const date = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Douala',
})

function Administration() {
  const [showTravel, setShowTravel] = useState(false)
  const [session, setSession] = useState<boolean>()
  const [verification, setVerification] = useState(false)
  const [data, setData] = useState<Dashboard>()
  const [track, setTrack] = useState('en-a1')
  const [revision, setRevision] = useState(0)
  const [page, setPage] = useState(0)
  const [reference, setReference] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [credentials, setCredentials] = useState<Credentials>()
  const [editing, setEditing] = useState<Draft | 'new'>()
  const [recoveryToken, setRecoveryToken] = useState('')
  const [resetPending, setResetPending] = useState(false)
  async function resetOwnerPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    const fields = new FormData(event.currentTarget)
    const password = String(fields.get('password') ?? '')
    if (password.length < 12 || password !== fields.get('confirm')) { setError('Les mots de passe doivent être identiques et contenir au moins 12 caractères.'); return }
    setResetPending(true)
    try {
      const user = await recoverPassword(recoveryToken, password)
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
      setRecoveryToken('')
      if (user.email?.toLowerCase() !== email) { await logout(); setSession(false); setError('Ce compte n’est pas celui du propriétaire.'); return }
      setNotice('Mot de passe de l’agence réinitialisé.'); setSession(true)
    } catch { setError('Lien invalide ou expiré. Demandez un nouveau lien de récupération.') }
    finally { setResetPending(false) }
  }

  useEffect(() => {
    async function initialize() {
      const token = new URLSearchParams(window.location.hash.slice(1)).get('recovery_token')
      if (token) { setRecoveryToken(token); setSession(false); return }
      if (
        new URLSearchParams(window.location.hash.slice(1)).has(
          'confirmation_token',
        )
      )
        await handleAuthCallback()
      setSession(Boolean(await getUser()))
    }
    initialize().catch(() => {
      setSession(false)
      setError(
        'Impossible de confirmer cette connexion. Réessayez depuis le lien reçu par e-mail.',
      )
    })
  }, [])

  useEffect(() => {
    if (!session) return
    const controller = new AbortController()
    setLoading(true)
    const query = new URLSearchParams({
      view: 'admin',
      track,
      page: String(page),
      reference,
      status,
    })
    languageApi<Dashboard | { verificationRequired: true }>(
      `?${query}`,
      undefined,
      controller.signal,
    )
      .then((result) => {
        if ('verificationRequired' in result) {
          setVerification(true)
          setData(undefined)
        } else {
          setVerification(false)
          setData(result)
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setError(errorMessage(error))
          setData(undefined)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [session, track, reference, page, revision, status])

  async function execute(
    input: SchemaInput<typeof actionSchema>,
    success: string,
    dossier?: Dossier,
  ) {
    if (busy) return false
    setBusy(input.action)
    setError('')
    setNotice('')
    try {
      const response = await languageApi<{ login?: string; password?: string }>(
        '',
        input,
      )
      if (dossier && response.login && response.password)
        setCredentials({
          dossier,
          login: response.login,
          password: response.password,
          courseUrl: `${window.location.origin}/langues/espace?${new URLSearchParams({ parcours: dossier.track })}`,
        })
      setNotice(success)
      setRevision((value) => value + 1)
      return true
    } catch (error) {
      setError(errorMessage(error))
      return false
    } finally {
      setBusy('')
    }
  }

  async function signOut() {
    try {
      await logout()
      setSession(false)
      setVerification(false)
      setData(undefined)
      setCredentials(undefined)
      setEditing(undefined)
      setNotice('')
      setError('')
      setLoading(false)
    } catch {
      setError('Déconnexion impossible. Réessayez.')
    }
  }

  async function generateOutline(modules: Draft[]) {
    const selected = findTrack(track)
    if (!selected || busy || loading) return
    const outline = courseOutlines[selected.level]
    const start = modules.length
    setBusy('outline')
    setError('')
    setNotice('')
    let saved = start
    try {
      for (const topic of outline.slice(start)) {
        setNotice(
          `Génération du brouillon ${saved + 1} / ${outline.length}… Gardez cette page ouverte.`,
        )
        await languageApi('', { action: 'generate', track, topic })
        saved += 1
      }
      setNotice(
        `${saved - start} brouillon(s) généré(s). Relisez chaque module avant publication.`,
      )
    } catch (error) {
      setNotice(
        `${saved - start} brouillon(s) enregistré(s) avant l’interruption.`,
      )
      setError(errorMessage(error))
    } finally {
      setRevision((value) => value + 1)
      setBusy('')
    }
  }

  return (
    <LanguageLayout>
      <section className="language-section language-admin">
        <p className="language-kicker">ESPACE RÉSERVÉ À VISASGOV1</p>
        <h1>Tableau de bord VISASGOV1</h1>
        {session === undefined && (
          <p role="status">Vérification de la connexion…</p>
        )}
        {recoveryToken && <form className="language-panel language-form" onSubmit={resetOwnerPassword}><h2>Réinitialiser le mot de passe du propriétaire</h2><label>Nouveau mot de passe<input type="password" name="password" required minLength={12} maxLength={160} autoComplete="new-password" /></label><label>Confirmez le mot de passe<input type="password" name="confirm" required minLength={12} maxLength={160} autoComplete="new-password" /></label><button className="language-button" disabled={resetPending}>Enregistrer le nouveau mot de passe</button><button type="button" className="language-secondary" onClick={() => { window.history.replaceState(null, '', window.location.pathname + window.location.search); setRecoveryToken(''); setError('') }}>Annuler / demander un nouveau lien</button></form>}
        {session === false && !recoveryToken && (
          <LanguageLogin
            manager
            onLogin={() => {
              setError('')
              setSession(true)
            }}
          />
        )}
        {session && (
          <button
            className="language-secondary"
            onClick={signOut}
            disabled={Boolean(busy)}
          >
            Se déconnecter
          </button>
        )}
        {error && (
          <p className="language-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="language-note" role="status">
            {notice}
          </p>
        )}
        {loading && <p role="status">Actualisation du tableau de bord…</p>}
        {session && verification && (
          <div className="language-panel language-form">
            <h2>Vérifier la boîte de réception de l’agence</h2>
            <p>
              Lors de la première connexion, recevez un code à usage unique à
              l’adresse {email}.
            </p>
            <button
              className="language-secondary"
              type="button"
              disabled={Boolean(busy)}
              onClick={() =>
                void execute(
                  { action: 'admin-code' },
                  'Code envoyé. Consultez votre boîte de réception.',
                )
              }
            >
              Envoyer le code par e-mail
            </button>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                const code = String(
                  new FormData(event.currentTarget).get('code') ?? '',
                )
                void execute(
                  { action: 'admin-verify', code },
                  'Accès à l’administration confirmé.',
                )
              }}
              className="language-form"
            >
              <label>
                Code reçu
                <input
                  name="code"
                  required
                  minLength={16}
                  maxLength={16}
                  autoComplete="one-time-code"
                />
              </label>
              <button className="language-button" disabled={Boolean(busy)}>
                Vérifier le code
              </button>
            </form>
          </div>
        )}
        {session && data && (
          <>
            <div
              className="language-actions"
              role="group"
              aria-label="Vue du tableau de bord"
            >
              <button
                className={
                  showTravel ? 'language-secondary' : 'language-button'
                }
                aria-pressed={!showTravel}
                onClick={() => setShowTravel(false)}
              >
                Inscriptions aux cours
              </button>
              <button
                className={
                  showTravel ? 'language-button' : 'language-secondary'
                }
                aria-pressed={showTravel}
                onClick={() => {
                  setCredentials(undefined)
                  setShowTravel(true)
                }}
              >
                Visas et voyages
              </button>
            </div>
            {showTravel && <TravelInbox />}
            {!showTravel && <CourseAccessAdmin />}
            <section
              className="language-section"
              aria-labelledby="dossiers-title"
              hidden={showTravel}
            >
              <RequestStatusFilter
                value={status}
                onChange={(next) => {
                  setPage(0)
                  setStatus(next)
                }}
              />
              <h2 id="dossiers-title">Dossiers d’inscription</h2>
              <p>
                Vérifiez les reçus transmis sur WhatsApp avant de confirmer le
                paiement. Chaque demande est conservée ici, indépendamment de
                l’e-mail. Ne communiquez pas la référence interne au candidat.
              </p>
              <div className="language-actions">
                <button
                  className="language-secondary"
                  type="button"
                  disabled={loading}
                  onClick={() => setRevision((current) => current + 1)}
                >
                  Actualiser
                </button>
                <a
                  className="language-secondary"
                  href={`/api/langues?${new URLSearchParams({ view: 'export', reference })}`}
                >
                  {reference
                    ? 'Télécharger ce dossier (CSV)'
                    : 'Télécharger les inscriptions (CSV)'}
                </a>
              </div>
              {credentials && (
                <CredentialsPanel
                  credentials={credentials}
                  close={() => setCredentials(undefined)}
                />
              )}
              <form
                className="language-actions language-search"
                onSubmit={(event) => {
                  event.preventDefault()
                  setReference(
                    String(
                      new FormData(event.currentTarget).get('reference'),
                    ).trim(),
                  )
                  setPage(0)
                }}
              >
                <label>
                  Référence de dossier
                  <input name="reference" placeholder="LANG-…" maxLength={42} />
                </label>
                <button className="language-button" disabled={loading}>
                  Rechercher
                </button>
                <button
                  className="language-secondary"
                  type="reset"
                  onClick={() => {
                    setReference('')
                    setPage(0)
                  }}
                >
                  Tous les dossiers
                </button>
              </form>
              {!data.rows.length && (
                <p>Aucun dossier ne correspond à cette recherche.</p>
              )}
              <div className="language-dossiers">
                {data.rows.map((item) => (
                  <details className="language-panel" key={item.id}>
                    <summary>
                      <strong>{item.name}</strong> ·{' '}
                      {findTrack(item.track)?.label}{' '}
                      <span className="language-status">
                        {requestStatusLabels[item.requestStatus]}
                      </span>
                    </summary>
                    <p className="language-reference">{item.reference}</p>
                    <p>
                      {date.format(new Date(item.createdAt))} ·{' '}
                      {money(item.price)} · Progression : {item.completed} /{' '}
                      {item.totalModules} modules
                    </p>
                    <p>
                      {item.email} · {item.phone}
                      <br />
                      {item.days.join(', ')} · {item.startTime}–{item.endTime} (
                      {item.timezone})
                    </p>
                    <p>
                      Notification :{' '}
                      {item.notifiedAt
                        ? 'acceptée par le serveur e-mail'
                        : 'non confirmée'}
                    </p>
                    <RequestStatusControl
                      value={item.requestStatus}
                      history={item.statusHistory}
                      busy={Boolean(busy)}
                      onChange={(next) =>
                        void execute(
                          {
                            action: 'request-status',
                            group: 'language',
                            id: item.id,
                            status: next,
                          },
                          'Statut de suivi mis à jour.',
                        )
                      }
                    />
                    <div className="language-actions">
                      {!item.active && (
                        <label>
                          Suivi du paiement
                          <select
                            value={enrollmentStatus(item)}
                            disabled={Boolean(busy)}
                            onChange={(event) => {
                              const stage = paymentStages.find(
                                (option) => option === event.target.value,
                              )
                              if (
                                stage &&
                                (!item.paidAt ||
                                  window.confirm(
                                    'Retirer la confirmation de paiement pour ce dossier ?',
                                  ))
                              )
                                void execute(
                                  { action: 'stage', id: item.id, stage },
                                  'Statut mis à jour.',
                                )
                            }}
                          >
                            {paymentStages.map((stage) => (
                              <option key={stage} value={stage}>
                                {enrollmentLabels[stage]}
                              </option>
                            ))}
                            {item.paidAt && (
                              <option value="confirmed">
                                {enrollmentLabels.confirmed}
                              </option>
                            )}
                          </select>
                        </label>
                      )}
                      <a
                        className="language-secondary"
                        href={whatsapp(undefined, item.phone.slice(1))}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Ouvrir WhatsApp ↗
                      </a>
                      {!item.notifiedAt && (
                        <button
                          className="language-secondary"
                          disabled={Boolean(busy)}
                          onClick={() =>
                            void execute(
                              { action: 'notify', id: item.id },
                              'Notification acceptée par le serveur e-mail.',
                            )
                          }
                        >
                          Renvoyer l’e-mail
                        </button>
                      )}
                      {!item.paidAt && (
                        <button
                          className="language-button"
                          disabled={Boolean(busy)}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Confirmez-vous avoir vérifié le paiement de ${money(item.price)} ?`,
                              )
                            )
                              void execute(
                                { action: 'paid', id: item.id },
                                'Paiement confirmé. Vous pouvez générer les identifiants.',
                              )
                          }}
                        >
                          Confirmer le paiement
                        </button>
                      )}
                      {item.paidAt &&
                        findTrack(item.track)?.level === 'examen' && (
                          <button
                            className="language-button"
                            disabled={Boolean(busy)}
                            onClick={() => {
                              if (
                                !item.hasLogin ||
                                window.confirm(
                                  'Générer de nouveaux identifiants ? Les précédents cesseront de donner accès au cours.',
                                )
                              )
                                void execute(
                                  { action: 'activate', id: item.id },
                                  'Accès activé. Transmettez les identifiants au candidat sur WhatsApp.',
                                  item,
                                )
                            }}
                          >
                            {item.hasLogin
                              ? 'Remplacer les identifiants'
                              : 'Activer et générer les identifiants'}
                          </button>
                        )}
                      {item.paidAt &&
                        findTrack(item.track)?.level !== 'examen' && (
                          <p>
                            Paiement confirmé. Transmettez en privé les
                            identifiants individuels créés dans « Comptes étudiants individuels ».
                          </p>
                        )}
                      {item.active &&
                        findTrack(item.track)?.level === 'examen' && (
                          <button
                            className="language-secondary"
                            disabled={Boolean(busy)}
                            onClick={() => {
                              if (
                                window.confirm(
                                  'Suspendre immédiatement cet accès ?',
                                )
                              )
                                void execute(
                                  { action: 'revoke', id: item.id },
                                  'Accès suspendu.',
                                )
                            }}
                          >
                            Suspendre l’accès
                          </button>
                        )}
                    </div>
                  </details>
                ))}
              </div>
              {(page > 0 || data.more) && (
                <div className="language-actions">
                  <button
                    className="language-secondary"
                    disabled={page === 0 || loading}
                    onClick={() => setPage(page - 1)}
                  >
                    Précédent
                  </button>
                  <span>Page {page + 1}</span>
                  <button
                    className="language-secondary"
                    disabled={!data.more || loading}
                    onClick={() => setPage(page + 1)}
                  >
                    Suivant
                  </button>
                </div>
              )}
            </section>
            <section
              className="language-section"
              aria-labelledby="studio-title"
              hidden={showTravel}
            >
              <p className="language-kicker">ATELIER PÉDAGOGIQUE</p>
              <h2 id="studio-title">Créer et publier les cours</h2>
              <p>
                Générez les modules successifs du parcours choisi ou rédigez-les
                vous-même. Relisez le contenu et vérifiez les corrections avant
                de publier. N’ajoutez que des annales et des audios que vous
                avez le droit de partager.
              </p>
              <form
                className="language-panel language-form"
                onSubmit={(event) => {
                  event.preventDefault()
                  const topic = String(
                    new FormData(event.currentTarget).get('topic') ?? '',
                  )
                  void execute(
                    { action: 'generate', track, topic },
                    'Brouillon généré. Relisez-le avant publication.',
                  )
                }}
              >
                <label>
                  Parcours
                  <select
                    value={track}
                    disabled={Boolean(busy)}
                    onChange={(event) => {
                      setTrack(event.target.value)
                      setEditing(undefined)
                    }}
                  >
                    {tracks.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Thème du prochain module (facultatif)
                  <input
                    name="topic"
                    maxLength={180}
                    placeholder="Ex. se présenter, écrire une lettre, sujet blanc…"
                  />
                </label>
                <div className="language-actions">
                  <button
                    className="language-button"
                    disabled={Boolean(busy) || loading}
                  >
                    {busy === 'generate'
                      ? 'Génération en cours…'
                      : 'Générer le prochain module'}
                  </button>
                  {data.modules.length < 4 && (
                    <button
                      className="language-secondary"
                      type="button"
                      disabled={Boolean(busy) || loading || Boolean(editing)}
                      onClick={() => void generateOutline(data.modules)}
                    >
                      {data.modules.length
                        ? 'Compléter le programme de 4 modules'
                        : 'Générer un programme de 4 modules'}
                    </button>
                  )}
                  <button
                    className="language-secondary"
                    type="button"
                    disabled={Boolean(busy) || loading}
                    onClick={() => setEditing('new')}
                  >
                    Rédiger un module
                  </button>
                  {track === 'en-a1' &&
                    !data.modules.some((item) => item.position === 1) && (
                      <button
                        className="language-secondary"
                        type="button"
                        disabled={Boolean(busy) || loading}
                        onClick={() =>
                          void execute(
                            { action: 'pilot' },
                            'Module pilote ajouté aux brouillons.',
                          )
                        }
                      >
                        Importer le module pilote
                      </button>
                    )}
                </div>
              </form>
              {editing && (
                <ModuleEditor
                  key={`${track}:${editing === 'new' ? 'new' : editing.id}`}
                  track={track}
                  draft={editing === 'new' ? undefined : editing}
                  defaultPosition={(data.modules.at(-1)?.position ?? 0) + 1}
                  busy={Boolean(busy)}
                  cancel={() => setEditing(undefined)}
                  save={async (content, position) => {
                    if (
                      await execute(
                        {
                          action: 'save',
                          id: editing === 'new' ? undefined : editing.id,
                          track,
                          content,
                          position,
                        },
                        'Brouillon enregistré.',
                      )
                    )
                      setEditing(undefined)
                  }}
                />
              )}
              {!data.modules.length && <p>Aucun module pour ce parcours.</p>}
              {data.modules.map((item) => (
                <div className="language-panel language-actions" key={item.id}>
                  <strong>
                    {item.position}. {item.content.title}
                  </strong>
                  <span className="language-status">
                    {item.published ? 'Publié' : 'Brouillon'}
                  </span>
                  {!item.published && (
                    <button
                      className="language-secondary"
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => setEditing(item)}
                    >
                      Relire et modifier
                    </button>
                  )}
                  <button
                    className="language-secondary"
                    type="button"
                    disabled={Boolean(busy) || Boolean(editing)}
                    onClick={() => {
                      if (
                        window.confirm(
                          item.published
                            ? 'Retirer ce module de l’espace apprenant ?'
                            : 'Confirmez-vous avoir relu ce module et vérifié ses corrections ?',
                        )
                      )
                        void execute(
                          {
                            action: 'publish',
                            id: item.id,
                            published: !item.published,
                          },
                          item.published ? 'Module retiré.' : 'Module publié.',
                        )
                    }}
                  >
                    {item.published ? 'Retirer de la publication' : 'Publier'}
                  </button>
                </div>
              ))}
            </section>
          </>
        )}
      </section>
    </LanguageLayout>
  )
}

function CredentialsPanel({
  credentials,
  close,
}: {
  credentials: Credentials
  close: () => void
}) {
  const [copied, setCopied] = useState(false)
  const message = `Bonjour ${credentials.dossier.name}, votre accès à la formation est activé.\nIdentifiant : ${credentials.login}\nMot de passe : ${credentials.password}\nConnexion : ${credentials.courseUrl}`
  return (
    <div
      className="language-panel language-form"
      role="region"
      aria-label="Identifiants à transmettre"
    >
      <h3>Identifiants à transmettre à {credentials.dossier.name}</h3>
      <p>
        Copiez ce message et collez-le dans la conversation privée du candidat.
        Le mot de passe ne sera plus affiché après fermeture.
      </p>
      <label>
        Message à transmettre
        <textarea readOnly rows={5} value={message} />
      </label>
      <div className="language-actions">
        <button
          className="language-secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(message)
              setCopied(true)
            } catch {
              setCopied(false)
            }
          }}
        >
          {copied ? 'Message copié' : 'Copier le message'}
        </button>
        <a
          className="language-secondary"
          href={whatsapp(undefined, credentials.dossier.phone.slice(1))}
          target="_blank"
          rel="noreferrer"
        >
          Ouvrir WhatsApp ↗
        </a>
        <button className="language-secondary" onClick={close}>
          Masquer les identifiants
        </button>
      </div>
    </div>
  )
}

const moduleFields = [
  ['objective', 'Objectif du module'],
  ['theory', 'Cours théorique'],
  ['practice', 'Exercice pratique'],
  ['reading', 'Texte de compréhension écrite'],
  ['listening', 'Transcription du support oral'],
  ['writing', 'Activité d’expression écrite'],
  ['speaking', 'Activité d’expression orale'],
] as const

function ModuleEditor({
  draft,
  track,
  defaultPosition,
  busy,
  cancel,
  save,
}: {
  draft?: Draft
  track: string
  defaultPosition: number
  busy: boolean
  cancel: () => void
  save: (content: CourseModule, position: number) => Promise<void>
}) {
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [media, setMedia] = useState({
    audioUrl: draft?.content.audioUrl ?? '',
    resourceUrl: draft?.content.resourceUrl ?? '',
  })
  const [questions, setQuestions] = useState<CourseModule['questions']>(
    draft?.content.questions ?? [
      emptyQuestion('comprehensionEcrite'),
      emptyQuestion('comprehensionOrale'),
    ],
  )

  function editQuestion(
    index: number,
    patch: Partial<CourseModule['questions'][number]>,
  ) {
    setQuestions((current) =>
      current.map((question, questionIndex) =>
        index === questionIndex ? { ...question, ...patch } : question,
      ),
    )
  }

  async function upload(field: keyof typeof media, file: File | undefined) {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const form = new FormData()
      form.set('track', track)
      form.set('file', file)
      const response = await fetch('/api/langues', {
        method: 'POST',
        body: form,
      })
      const result = await response.json()
      if (!response.ok || !result.url)
        throw new Error(result.error ?? 'Téléversement impossible.')
      setMedia((current) => ({ ...current, [field]: result.url }))
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setUploading(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (uploading) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const parsed = moduleSchema.safeParse({ ...values, questions })
    if (!parsed.success) {
      setError(
        'Vérifiez les champs : prévoyez au moins une question écrite et une question orale, trois choix distincts pour chacune et un libellé pour chaque ressource liée.',
      )
      return
    }
    setError('')
    void save(parsed.data, Number(values.position))
  }

  return (
    <form className="language-panel language-form" onSubmit={submit}>
      <h3>{draft ? 'Relire et modifier le brouillon' : 'Nouveau module'}</h3>
      <div className="language-form-grid">
        <label>
          Titre
          <input
            name="title"
            maxLength={160}
            minLength={4}
            required
            defaultValue={draft?.content.title}
          />
        </label>
        <label>
          Ordre dans le parcours
          <input
            name="position"
            type="number"
            defaultValue={draft?.position ?? defaultPosition}
            min={1}
            max={1000}
            required
          />
        </label>
      </div>
      {moduleFields.map(([key, label]) => (
        <label key={key}>
          {label}
          <textarea
            name={key}
            defaultValue={draft?.content[key]}
            rows={4}
            minLength={10}
            maxLength={7000}
            required
          />
        </label>
      ))}
      <label>
        Audio privé (facultatif, 4 Mio maximum)
        <input
          type="file"
          accept="audio/mpeg,audio/ogg,audio/mp4,audio/wav"
          disabled={uploading || busy}
          onChange={(event) => void upload('audioUrl', event.target.files?.[0])}
        />
      </label>
      <input type="hidden" name="audioUrl" value={media.audioUrl} />
      {media.audioUrl && (
        <button
          className="language-secondary"
          type="button"
          onClick={() => setMedia((current) => ({ ...current, audioUrl: '' }))}
        >
          Retirer l’audio associé
        </button>
      )}
      <div className="language-form-grid">
        <label>
          Libellé de la ressource (annale autorisée, exercice type…)
          <input
            name="resourceLabel"
            maxLength={160}
            defaultValue={draft?.content.resourceLabel}
          />
        </label>
        <label>
          Document ou vidéo privés (facultatif, 4 Mio maximum)
          <input
            type="file"
            accept="application/pdf,video/mp4,video/webm"
            disabled={uploading || busy}
            onChange={(event) =>
              void upload('resourceUrl', event.target.files?.[0])
            }
          />
        </label>
      </div>
      <input type="hidden" name="resourceUrl" value={media.resourceUrl} />
      {media.resourceUrl && (
        <button
          className="language-secondary"
          type="button"
          onClick={() =>
            setMedia((current) => ({ ...current, resourceUrl: '' }))
          }
        >
          Retirer la ressource associée
        </button>
      )}
      {uploading && <p role="status">Téléversement privé en cours…</p>}
      <h4>Évaluation de fin de module</h4>
      {questions.map((question, index) => (
        <fieldset key={index} className="language-form">
          <legend>Question {index + 1}</legend>
          <label>
            Compétence
            <select
              value={question.skill}
              onChange={(event) =>
                editQuestion(index, {
                  skill:
                    event.target.value === 'comprehensionOrale'
                      ? 'comprehensionOrale'
                      : 'comprehensionEcrite',
                })
              }
            >
              <option value="comprehensionEcrite">Compréhension écrite</option>
              <option value="comprehensionOrale">Compréhension orale</option>
            </select>
          </label>
          <label>
            Énoncé
            <input
              value={question.prompt}
              maxLength={700}
              minLength={4}
              required
              onChange={(event) =>
                editQuestion(index, { prompt: event.target.value })
              }
            />
          </label>
          {question.choices.map((choice, choiceIndex) => (
            <label key={choiceIndex}>
              Choix {choiceIndex + 1}
              <input
                value={choice}
                maxLength={400}
                required
                onChange={(event) => {
                  const choices = [
                    ...question.choices,
                  ] as typeof question.choices
                  choices[choiceIndex] = event.target.value
                  editQuestion(index, { choices })
                }}
              />
            </label>
          ))}
          <label>
            Bonne réponse
            <select
              value={question.answer}
              onChange={(event) =>
                editQuestion(index, { answer: Number(event.target.value) })
              }
            >
              {question.choices.map((_, choiceIndex) => (
                <option value={choiceIndex} key={choiceIndex}>
                  Choix {choiceIndex + 1}
                </option>
              ))}
            </select>
          </label>
          <label>
            Explication de la correction
            <textarea
              value={question.explanation}
              maxLength={800}
              minLength={4}
              required
              onChange={(event) =>
                editQuestion(index, { explanation: event.target.value })
              }
            />
          </label>
          {questions.length > 2 && (
            <button
              className="language-secondary"
              type="button"
              onClick={() =>
                setQuestions((current) =>
                  current.filter((_, questionIndex) => questionIndex !== index),
                )
              }
            >
              Retirer cette question
            </button>
          )}
        </fieldset>
      ))}
      {error && (
        <p className="language-error" role="alert">
          {error}
        </p>
      )}
      <div className="language-actions">
        <button
          className="language-secondary"
          type="button"
          disabled={questions.length >= 12}
          onClick={() =>
            setQuestions((current) => [
              ...current,
              emptyQuestion('comprehensionEcrite'),
            ])
          }
        >
          Ajouter une question
        </button>
        <button className="language-button" disabled={busy}>
          Enregistrer le brouillon
        </button>
        <button className="language-secondary" type="button" onClick={cancel}>
          Fermer
        </button>
      </div>
    </form>
  )
}

function emptyQuestion(
  skill: CourseModule['questions'][number]['skill'],
): CourseModule['questions'][number] {
  return {
    skill,
    prompt: '',
    choices: ['', '', ''],
    answer: 0,
    explanation: '',
  }
}
