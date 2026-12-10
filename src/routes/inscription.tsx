import { createFileRoute, Link } from '@tanstack/react-router'
import { InscriptionForm } from '../components/InscriptionForm'
import { offers } from '../data/services'
import '../inscription.css'

export const Route = createFileRoute('/inscription')({
  validateSearch: (search: Record<string, unknown>): { programme?: string } =>
    typeof search.programme === 'string' &&
    offers.some((offer) => offer.id === search.programme)
      ? { programme: search.programme }
      : {},
  head: () => ({
    meta: [
      { title: 'Inscription et demande d’accompagnement — VISASGOV1' },
      {
        name: 'description',
        content:
          'Choisissez votre programme VISASGOV1, consultez le tarif et les pièces à prévoir, puis préparez votre demande d’accompagnement.',
      },
    ],
  }),
  component: InscriptionPage,
})

function InscriptionPage() {
  const { programme } = Route.useSearch()

  return (
    <main className="inscription">
      <div className="inscription-shell">
        <nav className="inscription-nav" aria-label="Retour à l’accueil">
          <Link className="brand" to="/">
            <img src="/img/visasgov1-mark.webp" alt="" width="42" height="42" />
            <span>
              <strong>VISASGOV1</strong>
              <small>AGENCE DE MOBILITÉ</small>
            </span>
          </Link>
          <Link className="text-link" to="/">
            ← Retour à l’accueil
          </Link>
        </nav>
        <header className="inscription-hero">
          <p className="inscription-kicker">
            Dossier d’inscription <span>·</span> Agence indépendante
          </p>
          <h1>Inscription et demande d’accompagnement</h1>
          <p>
            Renseignez votre profil et choisissez un programme pour consulter
            son tarif ou les modalités de devis, ainsi que les pièces à prévoir.
            Transmettez ensuite votre résumé par WhatsApp ou par e-mail.
          </p>
        </header>
        <noscript>
          <p>
            Activez JavaScript pour préparer votre résumé, ou contactez
            directement l’agence.
          </p>
        </noscript>
        <InscriptionForm key={programme} initialProgram={programme} />
      </div>
    </main>
  )
}
