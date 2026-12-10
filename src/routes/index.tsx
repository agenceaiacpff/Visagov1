import { createFileRoute, Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { email, whatsapp } from '../data/site'

export const Route = createFileRoute('/')({ component: Home })

const services = [
  {
    title: 'Visa',
    category: 'MOBILITÉ INTERNATIONALE',
    description: 'Études, travail, tourisme, affaires et immigration.',
    to: '/visas',
    icon: 'visa',
  },
  {
    title: 'Assurance voyage',
    category: 'PROTECTION',
    description: 'Demandez une couverture adaptée à votre séjour.',
    to: '/voyages/$service',
    params: { service: 'assurance' },
    icon: 'shield',
  },
  {
    title: 'Cours de langues en ligne',
    category: 'ACADÉMIE',
    description: 'Six langues, du niveau A1 au C2.',
    to: '/langues',
    icon: 'book',
  },
  {
    title: 'Préparation aux examens de langues',
    category: 'CERTIFICATIONS',
    description: 'Entraînements guidés, exercices et sujets blancs.',
    to: '/preparation-examens',
    icon: 'exam',
  },
  {
    title: 'Achat de billets d’avion',
    category: 'BILLETTERIE',
    description:
      'Obtenez une proposition pour un vol national ou international.',
    to: '/voyages/$service',
    params: { service: 'billets-avion' },
    icon: 'plane',
  },
  {
    title: 'Réservation d’hôtels à l’étranger',
    category: 'HÉBERGEMENT',
    description: 'Trouvez un hébergement selon vos dates et vos préférences.',
    to: '/voyages/$service',
    params: { service: 'hotels' },
    icon: 'hotel',
  },
] as const

const icons: Record<string, ReactNode> = {
  visa: (
    <>
      <rect x="5" y="2.5" width="14" height="19" rx="2" />
      <circle cx="12" cy="10" r="3" />
      <path d="M9 10h6m-6 6h6" />
    </>
  ),
  shield: (
    <path d="M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Zm-3-10 2 2 4-4" />
  ),
  book: (
    <path d="M12 6v15m0-15C8 3 5 3 2 4v15c3-1 6-1 10 2 4-3 7-3 10-2V4c-3-1-6-1-10 2Z" />
  ),
  exam: (
    <>
      <rect x="5" y="4" width="14" height="18" rx="2" />
      <path d="M9 2h6v4H9zM9 13l2 2 4-4m-6 7h6" />
    </>
  ),
  plane: (
    <path d="M17 3h4v4l-6 6 1 5-2 2-3-4-4 2-2 3-2-2 3-2 2-4-4-3 2-2 5 1Z" />
  ),
  hotel: <path d="M3 19V6m0 10h18v3m0-3v-3a3 3 0 0 0-3-3h-7v6M3 12h5m-2-4h2" />,
}

function Home() {
  return (
    <>
      <a className="skip" href="#services">
        Aller aux services
      </a>
      <header className="masthead">
        <div className="wrap masthead-inner">
          <Link className="brand" to="/">
            <img src="/img/visasgov1-mark.webp" alt="" width="42" height="42" />
            <span>
              <strong>VISASGOV1</strong>
              <small>AGENCE DE MOBILITÉ</small>
            </span>
          </Link>
          <nav className="portal-nav" aria-label="Navigation principale">
            <a href="#services">Nos services</a>
            <a href="#contact">Contact</a>
          </nav>
          <a className="button button-gold header-cta" href={whatsapp()}>
            WhatsApp ↗
          </a>
        </div>
      </header>
      <main>
        <section className="portal-intro" aria-labelledby="portal-title">
          <div className="wrap">
            <p className="eyebrow">AGENCE PRIVÉE · MOBILITÉ INTERNATIONALE</p>
            <h1 id="portal-title">
              Préparez votre <em>prochain départ.</em>
            </h1>
            <p>
              Choisissez votre service pour découvrir les offres et les
              démarches, ou envoyer une demande à VISASGOV1.
            </p>
          </div>
        </section>
        <nav
          className="wrap portal-grid"
          id="services"
          aria-label="Les six services de VISASGOV1"
        >
          {services.map(
            ({ title, category, description, icon, ...destination }, index) => (
              <Link
                {...destination}
                className={`category-card portal-card portal-${icon}`}
                key={title}
              >
                <div className="category-top">
                  <span className="category-icon">
                    <svg
                      aria-hidden="true"
                      width="23"
                      height="23"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.55"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      {icons[icon]}
                    </svg>
                  </span>
                  <span className="category-index" aria-hidden="true">
                    0{index + 1}
                  </span>
                </div>
                <span className="portal-card-kicker">{category}</span>
                <h2>{title}</h2>
                <p>{description}</p>
                <span className="portal-arrow" aria-hidden="true">
                  ↗
                </span>
              </Link>
            ),
          )}
        </nav>
        <section className="wrap portal-contact" id="contact">
          <div>
            <p className="eyebrow">CONTACT</p>
            <h2>Parlons de votre projet.</h2>
          </div>
          <a className="button button-gold" href={whatsapp()}>
            Écrire sur WhatsApp ↗
          </a>
          <a href={`mailto:${email}`}>{email}</a>
        </section>
      </main>
      <footer className="footer">
        <div className="wrap footer-inner">
          <strong>VISASGOV1</strong>
          <p>
            Agence privée d’accompagnement, sans affiliation gouvernementale.
          </p>
        </div>
      </footer>
    </>
  )
}
