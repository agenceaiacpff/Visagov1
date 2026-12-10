import { createFileRoute, Link } from '@tanstack/react-router'
import { useRef, useState, type FormEvent } from 'react'
import {
  errorMessage,
  languageApi,
  LanguageLayout,
} from '../components/LanguageLayout'
import { findTrack, tracks, weekdays } from '../data/language-courses'
import { money } from '../data/services'
import {
  ServiceActions,
  TransmissionLinks,
  type Receipt,
  type Transmission,
} from '../components/ServiceActions'

export const Route = createFileRoute('/langues_/inscription')({
  validateSearch: (search: Record<string, unknown>): { parcours?: string } => ({
    parcours: findTrack(search.parcours)?.id,
  }),
  head: () => ({
    meta: [{ title: 'Inscription aux cours de langues — VISASGOV1' }],
  }),
  component: LanguageEnrollment,
})

function LanguageEnrollment() {
  const track = findTrack(Route.useSearch().parcours)
  return (
    <LanguageLayout>
      {track ? (
        <EnrollmentForm key={track.id} track={track} />
      ) : (
        <section className="language-section">
          <h1>Choisissez votre parcours</h1>
          <ul className="course-picker">
            {tracks.map((item) => (
              <li key={item.id}>
                <Link to="/langues/inscription" search={{ parcours: item.id }}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </LanguageLayout>
  )
}

function EnrollmentForm({
  track,
}: {
  track: NonNullable<ReturnType<typeof findTrack>>
}) {
  const attempt = useRef<{ key: string; payload: string }>(undefined)
  const inFlight = useRef(false)
  const [pending, setPending] = useState(false)
  const [receipt, setReceipt] = useState<Receipt>()
  const [channel, setChannel] = useState<Transmission>('whatsapp')
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const values = new FormData(event.currentTarget)
    const days = values.getAll('days')
    if (!days.length) {
      setError('Sélectionnez au moins un jour.')
      return
    }
    if (String(values.get('startTime')) >= String(values.get('endTime'))) {
      setError('L’heure de fin doit être après l’heure de début.')
      return
    }
    setPending(true)
    inFlight.current = true
    setChannel(
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ===
        'email'
        ? 'email'
        : 'whatsapp',
    )
    setError('')
    try {
      const input = {
        ...Object.fromEntries(values),
        action: 'apply',
        track: track.id,
        days,
        phone: String(values.get('phone')).replace(/[\s().-]/g, ''),
        consent: values.has('consent'),
      }
      const payload = JSON.stringify(input)
      if (attempt.current?.payload !== payload)
        attempt.current = { key: crypto.randomUUID(), payload }
      const saved = await languageApi<Receipt>('', {
        ...input,
        submissionKey: attempt.current.key,
      })
      if (!saved.reference)
        throw new Error('L’enregistrement n’a pas été confirmé. Réessayez.')
      setReceipt(saved)
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setPending(false)
      inFlight.current = false
    }
  }

  return (
    <section id="demande" className="language-section language-narrow">
      <p className="language-kicker">DEMANDE D’INSCRIPTION</p>
      <h1>{receipt ? 'Demande reçue' : track.label}</h1>
      {receipt ? (
        <div className="language-panel" role="status">
          <p>
            Votre demande pour <strong>{track.label}</strong> a été enregistrée.
            L’agence vous contactera en privé sur WhatsApp pour la suite.
            N’effectuez aucun paiement avant d’avoir reçu ses instructions.
          </p>
          <TransmissionLinks receipt={receipt} channel={channel} />
          <Link className="language-button" to="/langues">
            Retour au catalogue
          </Link>
        </div>
      ) : (
        <>
          <div className="language-panel registration-notice">
            <strong>IMPORTANT : AUCUN PAIEMENT SUR CE FORMULAIRE.</strong>
            <p>
              Remplissez le formulaire et envoyez votre demande. Attendez les
              consignes de VISASGOV1 sur WhatsApp avant d'effectuer tout
              paiement et d'obtenir l'accès aux cours. Après validation de votre
              inscription et confirmation du paiement, vos identifiants d'accès
              vous seront communiqués sur WhatsApp ou Email par VISASGOV1.
            </p>
            <p>
              Tarif du parcours : <strong>{money(track.price)}</strong>
            </p>
          </div>
          <form className="language-panel language-form" onSubmit={submit}>
            <label>
              Nom et prénom
              <input
                name="name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={120}
              />
            </label>
            <div className="language-form-grid">
              <label>
                Adresse e-mail
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={200}
                />
              </label>
              <label>
                Numéro WhatsApp (format international)
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+237…"
                  required
                  maxLength={28}
                />
              </label>
            </div>
            <fieldset>
              <legend>Jours souhaités</legend>
              <div className="language-days">
                {weekdays.map((day) => (
                  <label key={day}>
                    <input type="checkbox" name="days" value={day} /> {day}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="language-form-grid">
              <label>
                Heure de début
                <input type="time" name="startTime" required />
              </label>
              <label>
                Heure de fin
                <input type="time" name="endTime" required />
              </label>
            </div>
            <label>
              Fuseau horaire
              <input
                name="timezone"
                defaultValue="Africa/Douala"
                required
                maxLength={70}
              />
            </label>
            <div hidden>
              <label>
                Laisser ce champ vide
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <label className="language-consent">
              <input type="checkbox" name="consent" required />
              <span>
                J’accepte que VISASGOV1 utilise mes coordonnées pour traiter ma
                demande et me contacter au sujet de mon inscription.
              </span>
            </label>
            {error && (
              <p className="language-error" role="alert">
                {error}
              </p>
            )}
            <div className="service-actions">
              <button
                className="language-button"
                value="whatsapp"
                disabled={pending}
              >
                Envoyer sur WhatsApp
              </button>
              <button
                className="language-secondary"
                value="email"
                disabled={pending}
              >
                Envoyer par e-mail
              </button>
            </div>
            {pending && <p role="status">Enregistrement…</p>}
          </form>
        </>
      )}
      <ServiceActions form="#demande" />
    </section>
  )
}
