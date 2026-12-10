import { createFileRoute, Link } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { categories, money, offers, type CategoryId } from '../data/services'
import { email, whatsapp, whatsappLines } from '../data/site'
import { PaymentTerms } from '../components/ServiceActions'

export const Route = createFileRoute('/visas')({
  component: VisaCatalogue,
  head: () => ({ meta: [{ title: 'Visas et immigration — VISASGOV1' }] }),
})

const icons: Record<string, ReactNode> = {
  arrow: <><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></>,
  diagonal: <><path d="M7 17 17 7M7 7h10v10"/></>,
  plane: <path d="M17 3h4v4l-6 6 1 5-2 2-3-4-4 2-2 3-2-2 3-2 2-4-4-3 2-2 5 1Z"/>,
  globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/></>,
  cap: <><path d="m2 9 10-5 10 5-10 5-10-5Z"/><path d="M6 11v5c3 3 9 3 12 0v-5m4-2v7"/></>,
  case: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18m-11 0v2h4v-2"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18m-13 5h4"/></>,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2A18 18 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.7 2.9a2 2 0 0 1-.5 2.1L8 10a14 14 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5l2.9.7a2 2 0 0 1 1.7 2Z"/>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>,
  chat: <><path d="M20.5 11.8A8.5 8.5 0 0 1 8 19.3L3 21l1.6-4.8a8.5 8.5 0 1 1 15.9-4.4Z"/><path d="M8 8.5c.2 3.2 2.3 5.3 5.5 6l1.4-1.2"/></>,
  pin: <><path d="M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/></>,
  down: <path d="m6 9 6 6 6-6"/>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
}

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>
}

const phone = whatsappLines[0].display
const secondPhone = whatsappLines[1].display
const nav = [['Services', '#services'], ['Tarifs', '#tarifs'], ['Notre approche', '#approche'], ['Contact', '#contact']]

function Brand() {
  return <Link className="brand" to="/" aria-label="VISASGOV1 — Accueil"><img src="/img/visasgov1-mark.webp" width="42" height="42" alt="" /><span><strong>VISASGOV1</strong><small>AGENCE DE MOBILITÉ</small></span></Link>
}

function ServiceActions({ subject, programme, primary = false }: { subject: string; programme?: string; primary?: boolean }) {
  return <div className={primary ? 'offer-actions category-actions' : 'offer-actions'}>
    <Link className={primary ? 'button button-gold' : 'text-link'} to="/inscription" search={{ programme }}>REMPLIR LE FORMULAIRE <Icon name="arrow" size={18} /></Link>
    <a className={primary ? 'button button-outline' : 'text-link'} href={whatsapp(`Bonjour VISASGOV1, je souhaite en savoir plus sur « ${subject} ».`)}>CONTACTER VISASGOV1 SUR WHATSAPP <Icon name="chat" size={18} /></a>
  </div>
}

function VisaCatalogue() {
  const [category, setCategory] = useState<CategoryId>('etudes')
  const [menuOpen, setMenuOpen] = useState(false)
  const filteredOffers = offers.filter((offer) => offer.category === category)
  const categoryLabel = categories.find((item) => item.id === category)?.label ?? ''

  return (
    <>
      <a href="#contenu" className="skip">Aller au contenu</a>
      <header id="accueil">
        <div className="utility"><div className="wrap utility-inner"><span><Icon name="globe" size={14} /> Agence indépendante de mobilité internationale</span><div><a href={`tel:+237697131800`}><Icon name="phone" size={14} /> {phone}</a><a href={`mailto:${email}`}><Icon name="mail" size={15} /> {email}</a></div></div></div>
        <div className="masthead"><div className="wrap masthead-inner">
          <Brand />
          <button className="menu-toggle" type="button" aria-controls="navigation" aria-expanded={menuOpen} aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'} /></button>
          <nav className={menuOpen ? 'site-nav is-open' : 'site-nav'} id="navigation" aria-label="Navigation principale"><Link to="/">Accueil</Link>{nav.map(([label, href]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>)}</nav>
          <a className="button button-gold header-cta" href={whatsapp()}><Icon name="chat" size={19} /> WhatsApp</a>
        </div></div>
      </header>

      <main id="contenu" tabIndex={-1}>
        <section className="hero" aria-labelledby="hero-title">
          <img className="hero-photo" src="/.netlify/images?url=/img/airport.webp&w=1600&fm=webp" srcSet="/.netlify/images?url=/img/airport.webp&w=960&fm=webp 960w, /.netlify/images?url=/img/airport.webp&w=1600&fm=webp 1600w, /.netlify/images?url=/img/airport.webp&w=1920&fm=webp 1920w" sizes="100vw" fetchPriority="high" alt="" />
          <div className="wrap hero-inner">
            <div className="hero-copy">
              <p className="hero-tag"><span /> ACCOMPAGNEMENT AUX DÉMARCHES</p>
              <h1 id="hero-title">Visas et <em>immigration.</em></h1>
              <p className="hero-description">Études, travail, tourisme, affaires ou projet d’installation : consultez les offres, les tarifs et les pièces à préparer pour votre destination.</p>
              <div className="hero-actions"><a className="button button-gold" href="#services">Choisir une catégorie <Icon name="arrow" size={19} /></a><Link className="button button-ghost" to="/inscription">Préparer ma demande <Icon name="arrow" size={19} /></Link></div>
            </div>
          </div>
        </section>

        <div className="route-strip"><div className="wrap route-inner"><span className="route-label"><Icon name="plane" size={16} /> DESTINATIONS PHARES</span><span><Icon name="pin" size={15} /> Europe</span><span><Icon name="pin" size={15} /> Canada</span><span><Icon name="pin" size={15} /> Dubaï</span><span><Icon name="pin" size={15} /> Et au-delà</span></div></div>

        <section className="section services" id="services" aria-labelledby="services-title">
          <div className="wrap">
            <div className="section-heading split-heading"><div><p className="eyebrow">NOS DOMAINES D’EXPERTISE</p><h2 id="services-title">Quel est votre projet ?</h2></div><p>Choisissez le parcours qui vous correspond pour découvrir les démarches, les tarifs et les pièces à prévoir.</p></div>
            <div className="category-grid visa-category-grid">{categories.map((item, index) => (
              <a className={`category-card tone-${item.id}`} href="#tarifs" onClick={() => setCategory(item.id)} key={item.id}>
                <div className="category-top"><span className="category-icon"><Icon name={item.icon} size={24} /></span><span className="category-index">0{index + 1}</span></div>
                <h3>{item.label}</h3><p>{item.description}</p><span className="category-bottom"><span>{item.region}</span><Icon name="diagonal" size={19} /></span>
              </a>
            ))}</div>
          </div>
        </section>

        <section className="section catalog" id="tarifs" aria-labelledby="catalog-title">
          <div className="wrap">
            <div className="section-heading"><p className="eyebrow">FORFAITS & DÉMARCHES</p><h2 id="catalog-title">Des tarifs clairs, étape par étape.</h2><p>Ouvrez une offre pour consulter les tranches, les prestations et les frais à prévoir en plus du forfait.</p></div>
            <div className="filters" role="group" aria-label="Filtrer les offres">{categories.map((item) => <button key={item.id} type="button" aria-pressed={category === item.id} onClick={() => setCategory(item.id)}><Icon name={item.icon} size={17} /> {item.label}</button>)}</div>
            <p className="visually-hidden" aria-live="polite">{categoryLabel} : {filteredOffers.length} {filteredOffers.length === 1 ? 'offre' : 'offres'}</p>
            <div className="offer-list">
              {filteredOffers.map((offer) => {
                const minimum = offer.plans.length ? Math.min(...offer.plans.map((plan) => plan.total)) : undefined
                return <details key={offer.id} className="offer">
                  <summary><span className="offer-title"><span className="offer-location">{offer.location}</span><strong>{offer.name}</strong></span><span className="offer-price">{offer.plans.length > 1 && <small>À partir de</small>}{minimum === undefined ? 'Sur devis' : money(minimum)}</span><span className="offer-toggle"><Icon name="down" size={19} /></span></summary>
                  <div className="offer-content"><p>{offer.summary}</p>
                    {offer.plans.length > 0 && <div className="plans">{offer.plans.map((plan) => <div className="plan" key={plan.name}><h3><span>{plan.name}</span><span>{money(plan.total)}</span></h3>{plan.stages && <ol>{plan.stages.map(([label, value]) => <li key={label}><span>{label}</span><strong>{money(value)}</strong></li>)}</ol>}</div>)}</div>}
                    {offer.familyRate && <p>Regroupement familial en option : {money(offer.familyRate)} par personne.</p>}
                    {offer.notes.length > 0 && <dl className="offer-notes">{offer.notes.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>}
                    <ServiceActions subject={offer.name} programme={offer.id} />
                  </div>
                </details>
              })}
            </div>
            <PaymentTerms />
            <ServiceActions subject={categoryLabel} programme={filteredOffers[0]?.id} primary />
            <p className="catalog-note">Les preuves de fonds et les délais sont des repères indicatifs de l’agence. Confirmez les exigences en vigueur auprès des autorités et des établissements concernés avant tout dépôt.</p>
          </div>
        </section>

        <section className="section approach" id="approche" aria-labelledby="approach-title"><div className="wrap approach-grid">
          <div className="section-heading"><p className="eyebrow">NOTRE APPROCHE</p><h2 id="approach-title">Un dossier préparé.<br /> Un projet mieux défini.</h2><p>De l’étude du profil au suivi de la décision, nous vous aidons à identifier les démarches utiles et à préparer vos justificatifs.</p></div>
          <div className="principles">
            <details><summary>Paiement échelonné <Icon name="down" size={18} /></summary><p>Les prestations sont réglées avant le début de chaque étape, sauf accord écrit contraire. Les montants versés pour les étapes engagées ou réalisées ne sont pas remboursables, quelle que soit l’issue. Les étapes futures non commencées ne sont pas exigibles.</p></details>
            <details><summary>Frais distincts du forfait <Icon name="down" size={18} /></summary><p>Sauf mention expresse, les preuves de fonds, cautions, billets, hébergements, frais d’établissement et frais consulaires ou gouvernementaux ne sont pas compris dans les honoraires de l’agence.</p></details>
            <details><summary>Une agence indépendante, sans garantie de résultat <Icon name="down" size={18} /></summary><p>Les autorités, établissements ou employeurs restent seuls décisionnaires. VISASGOV1 ne garantit ni visa, ni admission, ni résidence, ni emploi. Le candidat fournit des pièces authentiques et respecte les échéances et entretiens.</p></details>
            <details><summary>Programme partenaires <Icon name="down" size={18} /></summary><p>Les partenaires peuvent orienter des clients vers VISASGOV1 et recevoir une commission prédéfinie selon le service. Contactez l’agence pour connaître les modalités.</p></details>
          </div>
        </div></section>

        <section className="section contact" id="contact" aria-labelledby="contact-title"><div className="wrap contact-grid">
          <div className="section-heading"><p className="eyebrow">CONTACTEZ VISASGOV1</p><h2 id="contact-title">Parlons de votre<br /> prochain départ.</h2><p>Présentez-nous votre projet et la destination envisagée. Nous vous indiquerons les premières démarches à préparer.</p><a className="button button-gold" href={whatsapp()}><Icon name="chat" size={20} /> Écrire sur WhatsApp</a></div>
          <div className="contact-links"><a href="tel:+237697131800"><Icon name="phone"/><span><small>APPEL · LIGNE PRINCIPALE</small>{phone}</span><Icon name="diagonal" size={18}/></a><a href={whatsapp(undefined, '237674788164')}><Icon name="chat"/><span><small>WHATSAPP · SECONDE LIGNE</small>{secondPhone}</span><Icon name="diagonal" size={18}/></a><a href={`mailto:${email}`}><Icon name="mail"/><span><small>ADRESSE E-MAIL</small>{email}</span><Icon name="diagonal" size={18}/></a><a className="secondary-call" href="tel:+237674788164">Appeler la seconde ligne <Icon name="arrow" size={15}/></a></div>
        </div></section>
      </main>

      <footer className="footer"><div className="wrap footer-inner"><Brand /><p>Agence privée d’accompagnement, sans affiliation gouvernementale.</p><a href="#accueil">Retour en haut ↑</a></div></footer>
    </>
  )
}
