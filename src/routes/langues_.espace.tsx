import { logout } from '@netlify/identity'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState, type FormEvent } from 'react'
import {
  errorMessage,
  languageApi,
  LanguageLayout,
} from '../components/LanguageLayout'
import { LanguageLogin } from '../components/LanguageLogin'
import {
  findTrack,
  skills,
  tracks,
  type PublicModule,
} from '../data/language-courses'
import { whatsapp } from '../data/site'

export const Route = createFileRoute('/langues_/espace')({
  validateSearch: (search: Record<string, unknown>): { parcours?: string } => ({
    parcours: findTrack(search.parcours)?.id,
  }),
  head: () => ({
    meta: [
      { title: 'Suivre le cours — VISASGOV1' },
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: StudentRoute,
})

type Student = { name: string; track: string; modules: PublicModule[]; mode?: 'individual' | 'legacy' }
type Evaluation = {
  score: number
  total: number
  feedback: { correct: boolean; answer: string; explanation: string }[]
}

function StudentRoute() {
  const requested = Route.useSearch().parcours
  return <StudentPage key={requested ?? 'catalogue'} requested={requested} />
}

function StudentPage({ requested }: { requested?: string }) {
  const requestedTrack = findTrack(requested)
  const [legacy, setLegacy] = useState(false)
  const [session, setSession] = useState<boolean>()
  const [student, setStudent] = useState<Student>()
  const [selected, setSelected] = useState<string>()
  const [error, setError] = useState('')
  useEffect(() => {
    if (!requested) {
      setSession(false)
      return
    }
    {
      const controller = new AbortController()
      languageApi<Student>(
        `?view=student&track=${encodeURIComponent(requested)}`,
        undefined,
        controller.signal,
      )
        .then((data) => {
          if (!controller.signal.aborted) {
            setStudent(data)
            setSession(true)
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setSession(false)
        })
      return () => controller.abort()
    }
  }, [requested])
  useEffect(() => {
    if (!session || student) return
    const controller = new AbortController()
    languageApi<Student>(
      `?view=student&track=${encodeURIComponent(requested ?? '')}`,
      undefined,
      controller.signal,
    )
      .then(setStudent)
      .catch((error) => {
        if (!controller.signal.aborted) {
          setError(errorMessage(error))
          setSession(false)
        }
      })
    return () => controller.abort()
  }, [session, requested, student])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setError('')
    setSession(undefined)
    try {
      await languageApi('', {
        action: 'course-login',
        track: requested,
        login: data.get('login'),
        password: data.get('password'),
      })
      setSession(true)
    } catch (failure) {
      setError(errorMessage(failure))
      setSession(false)
    }
  }

  const track = findTrack(student?.track)
  const module =
    student?.modules.find((item) => item.id === selected) ?? student?.modules[0]
  const completed = student?.modules.filter((item) => item.result).length ?? 0

  return (
    <LanguageLayout>
      <section
        className={`language-section${student ? '' : ' language-narrow'}`}
      >
        <p className="language-kicker">ESPACE APPRENANT</p>
        <h1>{(track ?? requestedTrack)?.label ?? 'Suivre le cours'}</h1>
        {session === undefined && (
          <p role="status">Chargement de la connexion…</p>
        )}
        {!requested && (
          <ul className="course-picker">
            {tracks.map((item) => (
              <li key={item.id}>
                <Link to="/langues/espace" search={{ parcours: item.id }}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {requested && session === false && (
          <>
            <p>
              Après validation de votre paiement, utilisez les identifiants
              reçus en privé par WhatsApp ou e-mail.
            </p>
            {!legacy ? (
              <form className="language-panel language-form" onSubmit={signIn}>
                <label>
                  Identifiant
                  <input
                    name="login"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={120}
                    required
                  />
                </label>
                <label>
                  Mot de passe
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    maxLength={160}
                    required
                  />
                </label>
                <button className="language-button">Se connecter</button>
              </form>
            ) : (
              <LanguageLogin
                onLogin={() => {
                  setError('')
                  setSession(true)
                }}
              />
            )}
            {requestedTrack?.level === 'examen' && <button type="button" className="language-secondary" onClick={() => { setLegacy(!legacy); setError('') }}>{legacy ? 'Utiliser mon nouvel identifiant étudiant' : 'Ancien compte examen (connexion par e-mail)'}</button>}
            <Link to="/langues/inscription" search={{ parcours: requested }}>
              Remplir le formulaire d’inscription
            </Link>
            <p className="language-note">
              Identifiants perdus ? <a href={whatsapp()}>Contactez VISASGOV1</a>
              .
            </p>
          </>
        )}
        {session && (
          <>
            <button
              className="language-secondary"
              type="button"
              onClick={async () => {
                try {
                  await languageApi('', { action: 'course-logout' })
                  if (student?.mode === 'legacy') await logout()
                  setSession(false)
                  setStudent(undefined)
                  setError('')
                } catch {
                  setError('Déconnexion impossible. Réessayez.')
                }
              }}
            >
              Se déconnecter
            </button>
            {!student && !error && (
              <p role="status">Chargement de votre parcours…</p>
            )}
          </>
        )}
        {error && (
          <p className="language-error" role="alert">
            {error} <a href={whatsapp()}>Contacter l’agence</a>
          </p>
        )}
        {student && (
          <>
            <p>
              {student.name ? `Bienvenue, ${student.name}.` : 'Bienvenue.'}{' '}
              Avancez à votre rythme et reprenez l’évaluation autant de fois que
              nécessaire.
            </p>
            {student.modules.length ? (
              <div className="language-learning">
                <aside className="language-panel">
                  <h2>Modules</h2>
                  <label>
                    Progression : {completed} / {student.modules.length}
                    <progress value={completed} max={student.modules.length} />
                  </label>
                  <ol>
                    {student.modules.map((item) => (
                      <li key={item.id}>
                        <button
                          className="language-secondary"
                          aria-current={
                            item.id === module?.id ? 'step' : undefined
                          }
                          onClick={() => setSelected(item.id)}
                        >
                          {item.title}
                          {item.result
                            ? ` · ${item.result.score}/${item.result.total}`
                            : ''}
                        </button>
                      </li>
                    ))}
                  </ol>
                  {track?.level === 'examen' && (
                    <>
                      <h3>Bibliothèque</h3>
                      <ul>
                        {student.modules
                          .filter((item) => item.resourceUrl)
                          .map((item) => (
                            <li key={item.id}>
                              <a
                                href={item.resourceUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {item.resourceLabel}
                              </a>
                            </li>
                          ))}
                      </ul>
                      <p className="language-note">
                        Les sujets blancs originaux se trouvent dans les
                        modules. Les annales autorisées sont ajoutées à la
                        bibliothèque lorsqu’elles sont disponibles.
                      </p>
                    </>
                  )}
                </aside>
                {module && track && (
                  <Lesson
                    key={module.id}
                    module={module}
                    track={track.id}
                    locale={track.language.locale}
                    onComplete={(result) =>
                      setStudent(
                        (current) =>
                          current && {
                            ...current,
                            modules: current.modules.map((item) =>
                              item.id === module.id
                                ? {
                                    ...item,
                                    result: {
                                      score: result.score,
                                      total: result.total,
                                    },
                                  }
                                : item,
                            ),
                          },
                      )
                    }
                  />
                )}
              </div>
            ) : (
              <div className="language-panel">
                <p>
                  Aucun module n’est publié pour ce parcours pour le moment.
                </p>
                <Link to="/langues">Voir le catalogue</Link>
              </div>
            )}
          </>
        )}
      </section>
    </LanguageLayout>
  )
}

function Lesson({
  module,
  track,
  locale,
  onComplete,
}: {
  module: PublicModule
  track: string
  locale: string
  onComplete: (result: Evaluation) => void
}) {
  const [result, setResult] = useState<Evaluation>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [audio, setAudio] = useState('')
  useEffect(
    () => () => {
      window.speechSynthesis?.cancel()
    },
    [],
  )

  function play() {
    if (!window.speechSynthesis) {
      setAudio(
        'La lecture vocale n’est pas disponible. Ouvrez la transcription.',
      )
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(module.listening)
    utterance.lang = locale
    utterance.rate = 0.9
    utterance.onstart = () => setAudio('Lecture en cours…')
    utterance.onend = () => setAudio('Lecture terminée.')
    utterance.onerror = ({ error }) => {
      if (error !== 'canceled' && error !== 'interrupted')
        setAudio('Lecture impossible. Ouvrez la transcription.')
    }
    window.speechSynthesis.speak(utterance)
  }

  async function evaluate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    setResult(undefined)
    const values = new FormData(event.currentTarget)
    try {
      const evaluation = await languageApi<Evaluation>('', {
        action: 'quiz',
        track,
        id: module.id,
        answers: module.questions.map((_, index) =>
          Number(values.get(`question-${index}`)),
        ),
      })
      setResult(evaluation)
      onComplete(evaluation)
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <article className="language-panel language-lesson">
      <h2>{module.title}</h2>
      <p>{module.objective}</p>
      <section>
        <h3>Cours théorique</h3>
        <p>{module.theory}</p>
        <h3>Mise en pratique</h3>
        <p>{module.practice}</p>
      </section>
      <section>
        <h3>Compréhension écrite</h3>
        <blockquote lang={locale}>{module.reading}</blockquote>
        <h3>Compréhension orale</h3>
        {module.audioUrl ? (
          <audio
            controls
            controlsList="nodownload"
            src={module.audioUrl}
            preload="none"
            aria-label="Support de compréhension orale"
          />
        ) : (
          <div className="language-actions">
            <button className="language-secondary" onClick={play} type="button">
              Écouter le dialogue
            </button>
            <button
              className="language-secondary"
              type="button"
              onClick={() => {
                window.speechSynthesis?.cancel()
                setAudio('Lecture arrêtée.')
              }}
            >
              Arrêter
            </button>
            <span role="status">{audio}</span>
          </div>
        )}
        <details>
          <summary>Lire la transcription</summary>
          <blockquote lang={locale}>{module.listening}</blockquote>
        </details>
      </section>
      <section>
        <h3>Expression écrite</h3>
        <p>{module.writing}</p>
        <h3>Expression orale</h3>
        <p>{module.speaking}</p>
        <p className="language-note">
          Ces deux activités sont à pratiquer en autonomie ; la correction
          automatique porte sur le questionnaire.
        </p>
      </section>
      {module.resourceUrl && (
        <p>
          <a href={module.resourceUrl} target="_blank" rel="noreferrer">
            {module.resourceLabel} ↗
          </a>
        </p>
      )}
      <form className="language-form" onSubmit={evaluate}>
        <h3>Évaluation de fin de module</h3>
        {module.questions.map((question, index) => (
          <fieldset key={index}>
            <legend>
              {index + 1}. {question.prompt}
            </legend>
            <small>{skills[question.skill]}</small>
            {question.choices.map((choice, choiceIndex) => (
              <label className="language-choice" key={choice}>
                <input
                  name={`question-${index}`}
                  type="radio"
                  value={choiceIndex}
                  required
                />
                {choice}
              </label>
            ))}
            {result?.feedback[index] && (
              <p>
                <strong>
                  {result.feedback[index].correct
                    ? 'Bonne réponse.'
                    : `Réponse attendue : ${result.feedback[index].answer}.`}
                </strong>{' '}
                {result.feedback[index].explanation}
              </p>
            )}
          </fieldset>
        ))}
        {error && (
          <p className="language-error" role="alert">
            {error}
          </p>
        )}
        <button className="language-button" disabled={pending}>
          {pending ? 'Correction…' : 'Corriger mon évaluation'}
        </button>
        {result && (
          <p role="status">
            Résultat : {result.score} / {result.total}. Votre progression a été
            enregistrée.
          </p>
        )}
      </form>
    </article>
  )
}
