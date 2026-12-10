import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  availableDocuments,
  buildSummary,
  financingOptions,
  getProgram,
  maxFamilyCount,
} from '../data/inscription'
import { categories, money, offers } from '../data/services'
import { email, whatsapp, whatsappLines } from '../data/site'
import { errorMessage, languageApi } from './LanguageLayout'
import {
  PaymentTerms,
  TransmissionLinks,
  type Receipt,
  type Transmission,
} from './ServiceActions'

const profileFields = [
  {
    name: 'fullname',
    label: 'Nom et prénom(s)',
    type: 'text',
    autoComplete: 'name',
    placeholder: 'Ex. Kouassi Jean-Luc',
  },
  {
    name: 'phone',
    label: 'WhatsApp / Téléphone',
    type: 'tel',
    autoComplete: 'tel',
    placeholder: 'Ex. +237 6XX XX XX XX',
  },
  {
    name: 'email',
    label: 'Adresse e-mail',
    type: 'email',
    autoComplete: 'email',
    placeholder: 'Ex. candidat@exemple.com',
  },
  {
    name: 'location',
    label: 'Pays de résidence / Ville',
    type: 'text',
    placeholder: 'Ex. Cameroun / Yaoundé',
  },
  {
    name: 'status',
    label: 'Niveau d’études ou situation professionnelle',
    type: 'text',
    placeholder: 'Ex. Licence, salarié, indépendant…',
  },
]

function Step({
  number,
  title,
  description,
  children,
}: {
  number: number
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section
      className="inscription-card"
      aria-labelledby={`inscription-step-${number}`}
    >
      <div className="inscription-step">
        <span aria-hidden="true">0{number}</span>
        <div>
          <h2 id={`inscription-step-${number}`}>{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function Required() {
  return (
    <span className="inscription-required" aria-hidden="true">
      {' '}
      *
    </span>
  )
}

function readForm(form: HTMLFormElement) {
  const data = new FormData(form)
  return {
    fields: Object.fromEntries(
      Array.from(data, ([name, value]) => [name, String(value)]),
    ),
    docs: data.getAll('docs').map(String),
  }
}

function selectedPlan(value?: string) {
  return value ? Number(value) : undefined
}

export function InscriptionForm({
  initialProgram = offers[0].id,
}: {
  initialProgram?: string
}) {
  const form = useRef<HTMLFormElement>(null)
  const preview = useRef<HTMLTextAreaElement>(null)
  const submission = useRef<{ key: string; message: string }>(undefined)
  const inFlight = useRef(false)
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState<{
    receipt: Receipt
    channel: Transmission
    number: string
  }>()
  const [formState, setFormState] = useState<{
    fields: Record<string, string>
    docs: string[]
  }>({ fields: {}, docs: [] })
  const [editedSummary, setEditedSummary] = useState<string>()
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>()
  const { fields, docs } = formState
  const programId = fields.program || initialProgram
  const planIndex = selectedPlan(fields.plan)
  const familyCount = fields.family ? Number(fields.familyCount ?? 1) : 0
  const program = getProgram(programId, planIndex, familyCount)
  const { offer, plan, total, familyTotal, documents, finance } = program
  const needsQuote = offer.plans.length === 0
  const summary =
    fields.terms &&
    (!offer.requirePlanChoice || plan) &&
    (!offer.customDestination || fields.destination?.trim())
      ? (editedSummary ??
        buildSummary(
          { ...fields, familyCount: String(familyCount) },
          docs,
          program,
        ))
      : ''

  function updateForm(event: FormEvent<HTMLFormElement>) {
    const next = readForm(event.currentTarget)
    if (
      event.target instanceof HTMLSelectElement &&
      event.target.name === 'program'
    ) {
      delete next.fields.plan
      delete next.fields.family
      delete next.fields.familyCount
      delete next.fields.destination
    }
    setFormState(next)
    if (!(
      event.target instanceof HTMLSelectElement &&
      event.target.name === 'whatsappLine'
    ))
      setEditedSummary(undefined)
    setFeedback(undefined)
    setSent(undefined)
  }

  async function act(action: 'copy' | 'whatsapp' | 'email') {
    if (!form.current?.reportValidity()) return
    const current = readForm(form.current)
    const selection = getProgram(
      current.fields.program,
      selectedPlan(current.fields.plan),
      current.fields.family ? Number(current.fields.familyCount) : 0,
    )
    const message =
      editedSummary ?? buildSummary(current.fields, current.docs, selection)
    setFormState(current)
    if (!message.trim()) {
      setFeedback({ text: 'Le résumé ne peut pas être vide.', error: true })
      preview.current?.focus()
      return
    }
    if (action === 'copy') {
      try {
        await navigator.clipboard.writeText(message)
        setFeedback({ text: 'Résumé copié dans le presse-papiers.' })
      } catch {
        preview.current?.focus()
        preview.current?.select()
        setFeedback({
          text: 'Copie automatique indisponible. Copiez manuellement le texte sélectionné.',
        })
      }
      return
    }
    if (inFlight.current) return
    inFlight.current = true
    setPending(true)
    setFeedback(undefined)
    try {
      const original = buildSummary(current.fields, current.docs, selection)
      const complete =
        message === original
          ? original
          : `${original}\n\nMessage complémentaire :\n${message}`
      if (submission.current?.message !== complete)
        submission.current = { key: crypto.randomUUID(), message: complete }
      const receipt = await languageApi<Receipt>('', {
        action: 'visa',
        submissionKey: submission.current.key,
        name: current.fields.fullname,
        email: current.fields.email,
        phone: current.fields.phone,
        program: selection.offer.id,
        consent: Boolean(current.fields.terms),
        summary: complete,
      })
      if (!receipt.reference)
        throw new Error('L’enregistrement n’a pas été confirmé. Réessayez.')
      const line =
        whatsappLines.find(
          ({ number }) => number === current.fields.whatsappLine,
        ) ?? whatsappLines[0]
      setSent({ receipt, channel: action, number: line.number })
    } catch (error) {
      setFeedback({ text: errorMessage(error), error: true })
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return (
    <div className="inscription-layout">
      <form
        id="inscription-form"
        ref={form}
        onSubmit={(event) => event.preventDefault()}
        onChange={updateForm}
        onInvalidCapture={() =>
          setFeedback({
            text: 'Vérifiez les champs obligatoires (*) et acceptez les conditions générales.',
            error: true,
          })
        }
      >
        <Step
          number={1}
          title="Informations personnelles du candidat"
          description="Les champs marqués d’un astérisque (*) sont obligatoires."
        >
          <div className="inscription-fields inscription-grid">
            {profileFields.map(({ name, label, type, ...attributes }) => (
              <label
                key={name}
                className={name === 'status' ? 'inscription-wide' : undefined}
              >
                <span>
                  {label}
                  <Required />
                </span>
                <input
                  {...attributes}
                  name={name}
                  type={type}
                  required
                  maxLength={160}
                  pattern={
                    type === 'tel'
                      ? '\\+?(?:[ .\\(\\)\\-]*[0-9]){7,15}[ .\\(\\)\\-]*'
                      : type === 'text'
                        ? '.*\\S.*'
                        : undefined
                  }
                  title={
                    type === 'tel'
                      ? 'Indiquez entre 7 et 15 chiffres, avec le préfixe international si nécessaire.'
                      : undefined
                  }
                />
              </label>
            ))}
          </div>
        </Step>
        <Step
          number={2}
          title="Choix du service / programme"
          description="La fiche programme s’actualise à chaque sélection."
        >
          <div className="inscription-fields">
            <label>
              <span>
                Programme d’accompagnement
                <Required />
              </span>
              <select name="program" defaultValue={offer.id} required>
                {categories.map((category) => (
                  <optgroup label={category.label} key={category.id}>
                    {offers
                      .filter((item) => item.category === category.id)
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                          {item.category === 'tourisme' &&
                          item.plans.length === 1
                            ? ` — ${money(item.plans[0].total)}`
                            : item.plans.length === 0
                              ? ' — Sur devis'
                              : ''}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="inscription-fields" key={offer.id}>
              {offer.customDestination && (
                <label>
                  <span>
                    Destination souhaitée
                    <Required />
                  </span>
                  <input
                    name="destination"
                    required
                    maxLength={160}
                    pattern=".*\S.*"
                    placeholder="Ex. Japon"
                  />
                </label>
              )}
              {needsQuote && (
                <div>
                  <p>{offer.summary}</p>
                  <a
                    className="text-link"
                    href={whatsapp(
                      `Bonjour VISASGOV1, je souhaite un devis pour « ${offer.name} »${offer.customDestination && fields.destination?.trim() ? ` : ${fields.destination.trim()}` : ''}.`,
                    )}
                  >
                    Contacter VISASGOV1
                  </a>
                </div>
              )}
              {offer.plans.length > 1 && (
                <label>
                  <span>
                    {offer.requirePlanChoice
                      ? 'Formule vacances (un seul choix)'
                      : 'Option / Formule'}
                    <Required />
                  </span>
                  <select
                    name="plan"
                    defaultValue={offer.requirePlanChoice ? '' : '0'}
                    required
                  >
                    {offer.requirePlanChoice && (
                      <option value="">Sélectionnez une formule</option>
                    )}
                    {offer.plans.map((item, index) => (
                      <option value={index} key={item.name}>
                        {item.name} — {money(item.total)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {offer.familyRate && (
                <div className="inscription-addon">
                  <label className="inscription-choice">
                    <input type="checkbox" name="family" />
                    <span>
                      <strong>Regroupement familial aux Émirats</strong>
                      <small>
                        {money(offer.familyRate)} / personne · délai estimé à un
                        mois, sous conditions
                      </small>
                    </span>
                  </label>
                  {fields.family && (
                    <label className="inscription-count">
                      <span>
                        Nombre de personnes
                        <Required />
                      </span>
                      <input
                        name="familyCount"
                        type="number"
                        min="1"
                        max={maxFamilyCount}
                        defaultValue="1"
                        required
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
            <a
              className="inscription-recap-jump text-link"
              href="#fiche-programme"
            >
              Voir le tarif et les pièces à prévoir ↓
            </a>
          </div>
        </Step>
        <Step
          number={3}
          title="Financement et documents"
          description="Précisez votre financement, les pièces disponibles et votre calendrier."
        >
          <div className="inscription-fields">
            <label>
              <span>
                Mode de financement envisagé
                <Required />
              </span>
              <select name="financing" required defaultValue="">
                <option value="">Sélectionnez un mode de financement</option>
                {financingOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
            <fieldset className="inscription-docs">
              <legend>Documents de base disponibles</legend>
              <div className="inscription-grid">
                {availableDocuments.map((doc) => (
                  <label key={doc} className="inscription-choice">
                    <input type="checkbox" name="docs" value={doc} />
                    <span>{doc}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="inscription-grid">
              <label>
                <span>Période souhaitée</span>
                <input
                  name="period"
                  maxLength={100}
                  placeholder="Ex. Rentrée 2027"
                />
              </label>
              <label>
                <span>Ligne WhatsApp VISASGOV1</span>
                <select name="whatsappLine">
                  {whatsappLines.map((line) => (
                    <option key={line.number} value={line.number}>
                      {line.display} · {line.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              <span>Commentaires ou questions</span>
              <textarea
                name="comments"
                rows={3}
                maxLength={800}
                placeholder="Précisez votre projet ou les questions à poser à l’agence…"
              />
            </label>
          </div>
        </Step>
        <Step
          number={4}
          title="Conditions générales VISASGOV1"
          description="Votre accord est nécessaire avant la préparation et l’envoi du résumé."
        >
          <label className="inscription-choice inscription-terms">
            <input type="checkbox" name="terms" required />
            <span>
              J’accepte le{' '}
              <strong>paiement par tranches avant chaque étape</strong>, sauf
              accord écrit contraire, et le caractère{' '}
              <strong>
                non remboursable des frais des étapes engagées ou réalisées
              </strong>
              , quelle que soit l’issue. L’agence{' '}
              <strong>
                ne garantit ni visa, ni admission, ni résidence, ni emploi
              </strong>{' '}
              : les décisions relèvent des autorités, des établissements ou des
              employeurs compétents.
              <Required />
            </span>
          </label>
        </Step>
      </form>

      <div className="inscription-sidebar">
        <aside
          id="fiche-programme"
          className="inscription-recap"
          aria-label="Fiche programme"
          aria-live="polite"
          tabIndex={-1}
        >
          <div className="inscription-recap-head">
            <p className="inscription-kicker">Fiche programme en temps réel</p>
            <h2>
              {offer.name}
              {offer.plans.length > 1 && plan ? ` — ${plan.name}` : ''}
            </h2>
            <p>{offer.location}</p>
          </div>
          <div className="inscription-recap-price">
            <span>Tarif d’accompagnement</span>
            <strong>
              {total === undefined
                ? needsQuote
                  ? 'Sur devis'
                  : 'Formule à sélectionner'
                : money(total)}
            </strong>
          </div>
          <div className="inscription-recap-body">
            {plan && (
              <div>
                <h3>Tranches et modalités</h3>
                <ul className="inscription-stages">
                  {(
                    plan.stages ?? [
                      ['Tarif de la formule', plan.total] as const,
                    ]
                  ).map(([label, amount]) => (
                    <li key={label}>
                      <span>{label}</span>
                      <strong>{money(amount)}</strong>
                    </li>
                  ))}
                  {familyTotal > 0 && (
                    <li>
                      <span>Regroupement familial · {familyCount} pers.</span>
                      <strong>{money(familyTotal)}</strong>
                    </li>
                  )}
                </ul>
              </div>
            )}
            <div>
              <h3>Exigences financières indicatives</h3>
              <p>
                {finance} Les justificatifs et frais externes dépendent du
                dossier ; confirmez les exigences en vigueur avant le dépôt.
              </p>
            </div>
            <div>
              <h3>Pièces de base à préparer</h3>
              <p>{documents}</p>
            </div>
          </div>
        </aside>
        <Step
          number={5}
          title="Résumé du dossier et envoi rapide"
          description="Relisez votre résumé, puis choisissez comment le transmettre."
        >
          <div className="inscription-fields">
            <label>
              <span>Résumé structuré de votre demande</span>
              <textarea
                ref={preview}
                rows={9}
                maxLength={3400}
                value={summary}
                readOnly={!fields.terms}
                placeholder="Le résumé apparaît après acceptation des conditions générales."
                onChange={(event) => {
                  setEditedSummary(event.target.value)
                  setFeedback(undefined)
                }}
              />
            </label>
            <p className="inscription-privacy">
              La demande est enregistrée pour permettre à VISASGOV1 de la
              traiter. N’ajoutez ni pièce d’identité ni coordonnées bancaires.
            </p>
            <div className="inscription-actions">
              <button
                type="button"
                className="inscription-copy"
                onClick={() => void act('copy')}
              >
                Copier le résumé
              </button>
              <button
                type="button"
                className="inscription-whatsapp"
                disabled={pending}
                onClick={() => void act('whatsapp')}
              >
                Envoyer sur WhatsApp
              </button>
              <button
                type="button"
                className="inscription-email"
                disabled={pending}
                onClick={() => void act('email')}
              >
                Envoyer par e-mail
              </button>
            </div>
            {pending && <p role="status">Enregistrement…</p>}
            {sent && <TransmissionLinks {...sent} />}
            <div
              role="status"
              className={
                feedback
                  ? `inscription-feedback${feedback.error ? ' is-error' : ''}`
                  : undefined
              }
            >
              {feedback?.text}
            </div>
          </div>
        </Step>
        <PaymentTerms />
        <footer className="inscription-contacts">
          <h2 className="inscription-kicker">Coordonnées VISASGOV1</h2>
          {whatsappLines.map((line) => (
            <a key={line.number} href={whatsapp(undefined, line.number)}>
              WhatsApp {line.display}
            </a>
          ))}
          <a href={`mailto:${email}`}>{email}</a>
          <a href="https://visasgov1.com">visasgov1.com</a>
        </footer>
      </div>
    </div>
  )
}
