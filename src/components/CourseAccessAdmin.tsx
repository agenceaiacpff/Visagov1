import { useEffect, useState, type FormEvent } from 'react'
import { findTrack, tracks } from '../data/language-courses'
import { errorMessage, languageApi } from './LanguageLayout'

type Account = { id: string; name: string; login: string; track: string; enabled: boolean; expiresAt: string | null; createdAt: string; completed: number; totalModules: number }
const expired = (row: Account) => Boolean(row.expiresAt && new Date(row.expiresAt).getTime() <= Date.now())
const dateField = (value: string | null) => value ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0,16) : ''
const expiry = (value: FormDataEntryValue | null) => value ? new Date(String(value)).toISOString() : null
function generatePassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(18))
  return Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('')
}
export function CourseAccessAdmin() {
  const [rows, setRows] = useState<Account[]>()
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [trackFilter, setTrackFilter] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [editing, setEditing] = useState<string>()
  const [credentials, setCredentials] = useState<{ name: string; login: string; password: string; track: string }>()
  async function refresh() { setRows((await languageApi<{ rows: Account[] }>('?view=student-accounts')).rows) }
  useEffect(() => { const controller = new AbortController(); languageApi<{ rows: Account[] }>('?view=student-accounts', undefined, controller.signal).then(result => setRows(result.rows)).catch(failure => { if (!controller.signal.aborted) setError(errorMessage(failure)) }); return () => controller.abort() }, [])
  async function save(input: object, message: string, after?: () => void) {
    if (busy) return
    setBusy(true); setError(''); setNotice('')
    try { await languageApi('',input); after?.(); setNotice(message); try { await refresh() } catch { setError('Modification enregistrée, mais liste non actualisée. Rechargez la page.') } }
    catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form)
    const name = String(data.get('name')).trim(), login = String(data.get('login')).trim().toLowerCase(), track = String(data.get('track'))
    await save({ action:'student-create', name, login, track, password, expiresAt: expiry(data.get('expiresAt')) }, 'Compte étudiant créé. Communiquez les identifiants en privé.', () => { setCredentials({name,login,password,track}); form.reset(); setPassword(''); setVisible(false) })
  }
  async function edit(event: FormEvent<HTMLFormElement>, row: Account) {
    event.preventDefault(); const data = new FormData(event.currentTarget)
    const name = String(data.get('name')).trim(), login = String(data.get('login')).trim().toLowerCase(), track = String(data.get('track')), replacement = String(data.get('password') ?? '')
    await save({ action:'student-update', id: row.id, name, login, track, expiresAt: expiry(data.get('expiresAt')), ...(replacement ? { password:replacement } : {}) }, 'Compte modifié. Les anciennes sessions ont été invalidées.', () => { setEditing(undefined); if (replacement) setCredentials({name,login,password:replacement,track}) })
  }
  const filtered = rows?.filter(row => (!trackFilter || row.track === trackFilter) && `${row.name} ${row.login}`.toLowerCase().includes(query.trim().toLowerCase())) ?? []
  return <section className="language-section" aria-labelledby="level-access">
    <h2 id="level-access">Comptes étudiants individuels</h2>
    <p>Seul le propriétaire de VISASGOV1 peut créer ou modifier ces comptes. Un identifiant est unique et donne accès à un seul parcours. Communiquez les accès en privé après vérification du paiement, selon vos conditions.</p>
    {error && <p className="language-error" role="alert">{error}</p>}
    {notice && <p role="status" className="language-note">{notice}</p>}
    {rows && <>
      <p><strong>{rows.length}</strong> compte(s) · <strong>{rows.filter(r => r.enabled && !expired(r)).length}</strong> actif(s) · <strong>{rows.filter(r => !r.enabled || expired(r)).length}</strong> inactif(s)</p>
      <form className="language-panel language-form" onSubmit={create}>
        <h3>Créer un compte étudiant</h3>
        <label>Nom et prénom<input name="name" required minLength={2} maxLength={120} /></label>
        <label>Parcours autorisé<select name="track">{tracks.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label>Identifiant unique<input name="login" required minLength={3} maxLength={80} pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,79}" autoComplete="off" placeholder="ex. etu-2026-001" /></label>
        <p className="language-note">Lettres, chiffres, point, tiret ou soulignement. L’identifiant est enregistré en minuscules.</p>
        <label>Mot de passe initial (12 caractères minimum)<input name="password" type={visible ? 'text':'password'} value={password} onChange={e => setPassword(e.target.value)} required minLength={12} maxLength={160} autoComplete="new-password" /></label>
        <div className="language-actions"><button type="button" className="language-secondary" onClick={() => { setPassword(generatePassword()); setVisible(true) }}>Générer un mot de passe</button><button type="button" className="language-secondary" onClick={() => setVisible(!visible)}>{visible?'Masquer':'Afficher'}</button></div>
        <label>Expiration (date et heure locales, facultatif)<input name="expiresAt" type="datetime-local" /></label>
        <button className="language-button" disabled={busy}>Créer le compte</button>
      </form>
      {credentials && <div className="language-panel language-form" role="status"><h3>Identifiants à transmettre en privé</h3><p>Le mot de passe n’est pas récupérable après fermeture de ce panneau. Conservez-le seulement dans un gestionnaire sécurisé ou transmettez-le à l’étudiant.</p><p>{credentials.name} — {findTrack(credentials.track)?.label}</p><p>Identifiant : <strong>{credentials.login}</strong></p><p>Mot de passe : <strong style={{overflowWrap:'anywhere'}}>{credentials.password}</strong></p><div className="language-actions"><button className="language-secondary" type="button" onClick={async () => { try { await navigator.clipboard.writeText(`VISASGOV1\nParcours : ${findTrack(credentials.track)?.label}\nIdentifiant : ${credentials.login}\nMot de passe : ${credentials.password}\nConnexion : ${location.origin}/langues/espace?parcours=${credentials.track}`); setNotice('Identifiants copiés.') } catch { setError('Copie indisponible : sélectionnez et copiez le texte manuellement.') } }}>Copier les identifiants</button><button className="language-secondary" type="button" onClick={() => setCredentials(undefined)}>Masquer définitivement</button></div></div>}
      <h3>Gérer les comptes</h3>
      <div className="language-form"><label>Rechercher<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Nom ou identifiant" /></label><label>Filtrer par parcours<select value={trackFilter} onChange={e => setTrackFilter(e.target.value)}><option value="">Tous</option>{tracks.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label></div>
      {!filtered.length && <p>Aucun compte correspondant.</p>}
      {filtered.map(row => <div className="language-panel" key={row.id}>
        <h3>{row.name}</h3><p><strong>{row.login}</strong> · {findTrack(row.track)?.label ?? row.track}</p><p>Statut : {expired(row)?'Expiré':row.enabled?'Actif':'Suspendu'} · Progression : {row.completed}/{row.totalModules}</p><p>Expiration : {row.expiresAt ? new Date(row.expiresAt).toLocaleString('fr-FR') : 'Sans limite'}</p>
        <div className="language-actions"><button type="button" className="language-secondary" disabled={busy} onClick={() => setEditing(editing === row.id ? undefined : row.id)}>{editing===row.id?'Annuler':'Modifier / renouveler le mot de passe'}</button><button type="button" className="language-secondary" disabled={busy || (expired(row) && !row.enabled)} onClick={() => void save({action:'student-update',id:row.id,enabled:!row.enabled},row.enabled?'Compte suspendu.':'Compte réactivé.')}>{row.enabled?'Suspendre':'Réactiver'}</button><button type="button" className="language-secondary" disabled={busy} onClick={() => { if(window.confirm(`Supprimer définitivement le compte ${row.login} et sa progression ?`)) void save({action:'student-delete',id:row.id},'Compte supprimé.') }}>Supprimer</button></div>
        {editing===row.id && <form className="language-form" onSubmit={event => void edit(event,row)}><label>Nom<input name="name" required minLength={2} maxLength={120} defaultValue={row.name}/></label><label>Identifiant<input name="login" required minLength={3} maxLength={80} pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,79}" defaultValue={row.login}/></label><label>Parcours<select name="track" defaultValue={row.track}>{tracks.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label><label>Expiration (vide = illimitée)<input type="datetime-local" name="expiresAt" defaultValue={dateField(row.expiresAt)}/></label><label>Nouveau mot de passe (laisser vide pour conserver l’ancien)<input type="password" name="password" minLength={12} maxLength={160} autoComplete="new-password" /></label><button className="language-button" disabled={busy}>Enregistrer les modifications</button></form>}
      </div>)}
    </>}
  </section>
}
