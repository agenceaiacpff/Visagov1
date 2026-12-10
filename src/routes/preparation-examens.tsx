import { createFileRoute, Link } from '@tanstack/react-router'
import { LanguageLayout } from '../components/LanguageLayout'
import { ServiceActions } from '../components/ServiceActions'
import {
  courseOutlines,
  examPrice,
  languages,
  skills,
} from '../data/language-courses'
import { money } from '../data/services'

export const Route = createFileRoute('/preparation-examens')({
  head: () => ({
    meta: [{ title: 'Préparation aux examens de langues — VISASGOV1' }],
  }),
  component: Exams,
})

function Exams() {
  return (
    <LanguageLayout>
      <header className="language-section">
        <p className="language-kicker">ACADÉMIE · OBJECTIF EXAMEN</p>
        <h1>Préparation aux examens de langues</h1>
        <p>
          Préparez une certification linguistique avec des exercices pratiques,
          des simulations chronométrées et des sujets blancs. La préparation ne
          comprend pas l’inscription à un examen officiel.
        </p>
      </header>
      <section className="language-exams" aria-labelledby="exam-programme">
        <div>
          <p className="language-kicker">01 / LE PROGRAMME</p>
          <h2 id="exam-programme">Les étapes de la préparation</h2>
          <ul>
            {courseOutlines.examen.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Compétences évaluées</h3>
          <ul>
            {Object.values(skills).map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
        </div>
      </section>
      <section className="language-section" aria-labelledby="exam-inscription">
        <p className="language-kicker">02 / INSCRIPTION</p>
        <h2 id="exam-inscription">Choisissez votre langue</h2>
        <p>
          <strong>{money(examPrice)}</strong> par préparation. Indiquez vos
          coordonnées et disponibilités dans le formulaire. L’agence confirme la
          disponibilité du parcours avant tout paiement et active votre accès
          après vérification du règlement.
        </p>
        <div className="language-levels">
          {languages.map((language) => (
            <Link
              key={language.code}
              to="/langues/inscription"
              search={{ parcours: `${language.code}-examen` }}
            >
              {language.name}
            </Link>
          ))}
        </div>
      </section>
      <ServiceActions form="#exam-inscription" />
    </LanguageLayout>
  )
}
