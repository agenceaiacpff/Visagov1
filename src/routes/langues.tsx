import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { LanguageLayout, languageApi } from '../components/LanguageLayout'
import { courseLevelLabel, languages, levels } from '../data/language-courses'
import { ServiceActions } from '../components/ServiceActions'
import { money } from '../data/services'

export const Route = createFileRoute('/langues')({
  head: () => ({
    meta: [
      { title: 'Cours de langues en ligne — VISASGOV1' },
      {
        name: 'description',
        content:
          'Six langues, six niveaux et des préparations aux examens. Étudiez en ligne avec VISASGOV1, à votre rythme.',
      },
    ],
  }),
  component: LanguageCatalogue,
})

function LanguageCatalogue() {
  const [available, setAvailable] = useState<string[]>()
  useEffect(() => {
    const controller = new AbortController()
    languageApi<{ available: string[] }>(
      '?view=catalogue',
      undefined,
      controller.signal,
    )
      .then((data) => setAvailable(data.available))
      .catch(() => undefined)
    return () => controller.abort()
  }, [])

  return (
    <LanguageLayout>
      <header className="language-hero">
        <div>
          <p className="language-kicker">L’ACADÉMIE VISASGOV1</p>
          <h1>
            Cours de langues <em>en ligne.</em>
          </h1>
          <p>
            Choisissez une langue et un niveau, fixez vos créneaux et avancez à
            votre rythme, où que vous soyez.
          </p>
          <a className="language-button language-button-gold" href="#parcours">
            Choisir mon parcours ↓
          </a>
        </div>
        <div className="language-editorial" aria-hidden="true">
          <span>01 / 06</span>
          <b>
            Bonjour<span>你好</span>
          </b>
          <span>HELLO · HOLA · CIAO · HALLO</span>
        </div>
      </header>
      <section
        className="language-section"
        id="parcours"
        aria-labelledby="language-programs"
      >
        <p className="language-kicker">01 / LES PARCOURS</p>
        <h2 id="language-programs">Une langue, six niveaux.</h2>
        <p>
          Sélectionnez un niveau pour accéder à sa page de connexion ou pour
          vous inscrire. Les parcours de chinois sont présentés par niveau HSK.
        </p>
        <div className="language-grid">
          {languages.map((language, index) => (
            <details key={language.code} className="language-card">
              <summary>
                <span className="language-card-index">
                  0{index + 1} · {language.code.toUpperCase()}
                </span>
                <span className="language-card-title">
                  {language.name}
                  <span aria-hidden="true">+</span>
                </span>
                <span className="language-card-price">
                  {money(language.price)} / niveau
                </span>
              </summary>
              <div className="language-levels">
                {levels.map((level) => {
                  const track = `${language.code}-${level.toLowerCase()}`
                  return (
                    <div key={level} className="course-level-actions">
                      <Link
                        to="/langues/espace"
                        search={{ parcours: track }}
                        aria-label={`Connexion · ${language.name} ${courseLevelLabel(language.code, level)}`}
                      >
                        {courseLevelLabel(language.code, level)}
                        {available?.includes(track) && (
                          <span aria-hidden="true" className="language-live" />
                        )}
                      </Link>
                      <Link
                        to="/langues/inscription"
                        search={{ parcours: track }}
                        aria-label={`Inscription · ${language.name} ${courseLevelLabel(language.code, level)}`}
                      >
                        S’inscrire
                      </Link>
                    </div>
                  )
                })}
              </div>
            </details>
          ))}
        </div>
        <p className="language-note">
          {available && available.length > 0
            ? 'Le point vert indique qu’au moins un module est publié. Les autres parcours sont ouverts à la préinscription.'
            : 'Vous pouvez déposer une demande de préinscription. L’agence vous confirme la disponibilité du parcours avant tout paiement.'}
        </p>
      </section>
      <section
        className="language-section"
        aria-labelledby="language-exam-title"
      >
        <p className="language-kicker">02 / OBJECTIF EXAMEN</p>
        <h2 id="language-exam-title">Vous préparez une certification ?</h2>
        <Link className="language-secondary" to="/preparation-examens">
          Voir la préparation aux examens ↗
        </Link>
      </section>
      <section className="language-section" aria-labelledby="language-process">
        <p className="language-kicker">03 / CÔTÉ PRATIQUE</p>
        <h2 id="language-process">De la demande au premier cours.</h2>
        <ol className="language-steps">
          <li>
            <b>Inscrivez-vous</b>
            <p>Choisissez votre parcours et indiquez vos disponibilités.</p>
          </li>
          <li>
            <b>Échangez sur WhatsApp</b>
            <p>
              L’agence vous confirme la disponibilité, vous donne les modalités
              de paiement et vérifie votre reçu.
            </p>
          </li>
          <li>
            <b>Connectez-vous</b>
            <p>
              Une fois votre paiement validé, l’agence vous transmet vos
              identifiants en privé.
            </p>
          </li>
        </ol>
      </section>
      <ServiceActions form="/langues/inscription" />
    </LanguageLayout>
  )
}
