import { login, signup, requestPasswordRecovery } from '@netlify/identity'
import { useState, type FormEvent } from 'react'
import { email } from '../data/site'

export function LanguageLogin({
  manager = false,
  onLogin,
}: {
  manager?: boolean
  onLogin: () => void
}) {
  const [register, setRegister] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [recoveryNotice, setRecoveryNotice] = useState('')
  async function requestReset() {
    setPending(true); setError(''); setRecoveryNotice('')
    try { await requestPasswordRecovery(email); setRecoveryNotice('Si le compte existe, consultez la boîte de réception de l’agence et ouvrez le lien de réinitialisation.') }
    catch { setError('La demande n’a pas abouti. Vérifiez votre boîte de réception et réessayez après 15 minutes, ou utilisez Identity → Users dans Netlify.') }
    finally { setPending(false) }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError('')
    const fields = new FormData(event.currentTarget)
    const loginName = String(fields.get('login')).trim().toLowerCase()
    const password = String(fields.get('password'))
    try {
      if (register) {
        await signup(email, password)
        setSent(true)
      } else {
        await login(loginName, password)
        onLogin()
      }
    } catch {
      setError(
        register
          ? 'Création du compte impossible. Si le compte existe déjà, connectez-vous.'
          : 'Connexion impossible. Vérifiez vos identifiants et réessayez.',
      )
    } finally {
      setPending(false)
    }
  }

  if (sent)
    return (
      <p className="language-panel" role="status">
        Consultez la boîte de réception de VISASGOV1 et ouvrez le lien de
        confirmation avant de vous connecter.
      </p>
    )

  return (
    <form className="language-panel language-form" onSubmit={submit}>
      <label>
        {manager
          ? 'E-mail du compte agence'
          : 'Identifiant transmis par VISASGOV1'}
        <input
          name="login"
          type="email"
          autoComplete="username"
          required
          readOnly={register}
          key={String(register)}
          defaultValue={register || manager ? email : undefined}
        />
      </label>
      <label>
        Mot de passe
        <input
          type="password"
          name="password"
          autoComplete={register ? 'new-password' : 'current-password'}
          required
          minLength={register ? 12 : undefined}
        />
      </label>
      {manager && !register && <button className="language-secondary" type="button" disabled={pending} onClick={() => void requestReset()}>Mot de passe oublié (compte agence)</button>}
      {recoveryNotice && <p role="status">{recoveryNotice}</p>}
      {error && (
        <p className="language-error" role="alert">
          {error}
        </p>
      )}
      <div className="language-actions">
        <button className="language-button" disabled={pending}>
          {pending
            ? 'Patientez…'
            : register
              ? 'Créer le compte agence'
              : 'Se connecter'}
        </button>
        {manager && (
          <button
            className="language-secondary"
            type="button"
            disabled={pending}
            onClick={() => {
              setRegister(!register)
              setError('')
            }}
          >
            {register
              ? 'Revenir à la connexion'
              : 'Première connexion : créer le compte'}
          </button>
        )}
      </div>
    </form>
  )
}
