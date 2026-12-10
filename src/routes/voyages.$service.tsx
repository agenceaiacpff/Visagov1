import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { useRef, useState, type FormEvent } from 'react'
import {
  flightIntents,
  travelKinds,
  travelServices,
  type TravelKind,
} from '../data/travel'
import {
  PaymentTerms,
  ServiceActions,
  TransmissionLinks,
  type Receipt,
  type Transmission,
} from '../components/ServiceActions'

export const Route = createFileRoute('/voyages/$service')({
  loader: ({ params }): TravelKind => {
    const kind = travelKinds.find((item) => item === params.service)
    if (!kind) throw notFound()
    return kind
  },
  head: ({ params }) => {
    const kind = travelKinds.find((item) => item === params.service)
    return {
      meta: [
        {
          title: `${kind ? travelServices[kind].title : 'Voyages'} — VISASGOV1`,
        },
      ],
    }
  },
  component: TravelPage,
})

function TravelPage() {
  const kind = travelKinds.find((item) => item === Route.useParams().service)
  if (!kind) throw notFound()
  const service = travelServices[kind]
  return (
    <>
      <header className="masthead">
        <div className="wrap masthead-inner">
          <Link className="brand" to="/">
            <img src="/img/visasgov1-mark.webp" alt="" width="42" height="42" />
            <span>
              <strong>VISASGOV1</strong>
              <small>AGENCE DE MOBILITÉ</small>
            </span>
          </Link>
          <Link className="text-link" to="/" hash="services">
            ← Tous les services
          </Link>
        </div>
      </header>
      <main>
        <section className="portal-intro travel-intro">
          <div className="wrap">
            <p className="eyebrow">VOYAGES / {service.category}</p>
            <h1>{service.title}</h1>
            <p>{service.description}</p>
          </div>
        </section>
        <div className="wrap travel-grid">
          <section className="section-heading" aria-labelledby="modalites">
            <p className="eyebrow">AVANT DE COMMENCER</p>
            <h2 id="modalites">Tarifs et modalités</h2>
            <p>{service.conditions}</p>
            <PaymentTerms />
            <h3>Informations à préparer</h3>
            <p>{service.documents}</p>
          </section>
          <TravelForm key={kind} kind={kind} />
        </div>
        <div className="wrap">
          <ServiceActions form="#devis" />
        </div>
      </main>
    </>
  )
}

function TravelForm({ kind }: { kind: TravelKind }) {
  const submission = useRef<{ key: string; payload: string }>(undefined)
  const inFlight = useRef(false)
  const [receipt, setReceipt] = useState<Receipt>()
  const [channel, setChannel] = useState<Transmission>('whatsapp')
  const [status, setStatus] = useState<'ready' | 'pending' | 'done'>('ready')
  const [error, setError] = useState('')
  const [trip, setTrip] = useState('')
  const { fields } = travelServices[kind]

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const values = new FormData(event.currentTarget)
    setChannel(
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ===
        'email'
        ? 'email'
        : 'whatsapp',
    )
    const get = (name: string) => String(values.get(name) ?? '')
    const details = {
      kind,
      intent: get('intent'),
      ...Object.fromEntries(fields.map(({ name }) => [name, get(name)])),
    }
    inFlight.current = true
    setStatus('pending')
    setError('')
    try {
      const input = {
        action: 'travel',
        name: get('name'),
        email: get('email'),
        phone: get('phone').replace(/[\s().-]/g, ''),
        website: get('website'),
        notes: get('notes'),
        consent: values.has('consent'),
        details,
      }
      const payload = JSON.stringify(input)
      if (submission.current?.payload !== payload)
        submission.current = { key: crypto.randomUUID(), payload }
      const response = await fetch('/api/langues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...input,
          submissionKey: submission.current.key,
        }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok || !result?.reference)
        throw new Error(
          result?.error ?? 'La demande n’a pas pu être confirmée. Réessayez.',
        )
      setReceipt(result as Receipt)
      setStatus('done')
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Envoi impossible. Réessayez.',
      )
      setStatus('ready')
    } finally {
      inFlight.current = false
    }
  }

  return (
    <section className="travel-panel" aria-labelledby="devis">
      <p className="eyebrow">FORMULAIRE VISASGOV1</p>
      <h2 id="devis">
        {status === 'done' ? 'Demande reçue' : 'Demander un devis'}
      </h2>
      {receipt ? (
        <TransmissionLinks receipt={receipt} channel={channel} />
      ) : (
        <form className="travel-form" onSubmit={submit}>
          {kind === 'billets-avion' && (
            <fieldset
              className="flight-options"
              disabled={status === 'pending'}
            >
              <legend>Choisissez une option</legend>
              {Object.entries(flightIntents).map(([value, option]) => (
                <label key={value}>
                  <input type="radio" name="intent" value={value} required />
                  <span>
                    <strong>{option.title}</strong>
                    <small>{option.description}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <fieldset disabled={status === 'pending'}>
            <legend>Vos coordonnées</legend>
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
              Numéro WhatsApp (avec indicatif)
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="+237 …"
                required
                maxLength={30}
              />
            </label>
          </fieldset>
          <fieldset disabled={status === 'pending'}>
            <legend>Votre projet</legend>
            {fields.map(({ name, label, type, options, optional }) => {
              if (
                kind === 'billets-avion' &&
                name === 'returnDate' &&
                trip !== 'Aller-retour'
              )
                return null
              return (
                <label key={name}>
                  {label}
                  {optional && ' (facultatif)'}
                  {options ? (
                    <select
                      name={name}
                      required
                      defaultValue=""
                      onChange={
                        name === 'trip'
                          ? (event) => setTrip(event.target.value)
                          : undefined
                      }
                    >
                      <option value="" disabled>
                        Choisir
                      </option>
                      {options.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      name={name}
                      type={type ?? 'text'}
                      required={!optional}
                      {...(type === 'number'
                        ? { min: 1, max: 50, step: 1 }
                        : type
                          ? {}
                          : { maxLength: 120 })}
                    />
                  )}
                </label>
              )
            })}
            <label className="travel-wide">
              Précisions (facultatif)
              <textarea
                name="notes"
                rows={3}
                maxLength={1200}
                placeholder="Bagages, préférences, contraintes ou besoins particuliers. N’indiquez aucun numéro de passeport ni donnée médicale."
              />
            </label>
          </fieldset>
          <label hidden>
            Site web
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
          <label className="travel-consent">
            <input
              name="consent"
              type="checkbox"
              required
              disabled={status === 'pending'}
            />{' '}
            J’accepte que VISASGOV1 utilise ces informations pour traiter ma
            demande et me recontacter.
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="service-actions">
            <button
              className="button button-gold"
              value="whatsapp"
              disabled={status === 'pending'}
            >
              Envoyer sur WhatsApp
            </button>
            <button
              className="button button-outline"
              value="email"
              disabled={status === 'pending'}
            >
              Envoyer par e-mail
            </button>
          </div>
          {status === 'pending' && <p role="status">Enregistrement…</p>}
        </form>
      )}
    </section>
  )
}
