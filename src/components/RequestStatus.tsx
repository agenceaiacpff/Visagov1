import {
  requestStatusLabels,
  requestStatuses,
  type RequestStatus,
  type StatusHistory,
} from '../data/requests'

export const requestDate = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Douala',
})

export function RequestStatusFilter({
  value,
  onChange,
}: {
  value: string
  onChange: (next: string) => void
}) {
  return (
    <label>
      Filtrer par statut{' '}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Tous les statuts</option>
        {requestStatuses.map((status) => (
          <option key={status} value={status}>
            {requestStatusLabels[status]}
          </option>
        ))}
      </select>
    </label>
  )
}

export function RequestStatusControl({
  value,
  history,
  onChange,
  busy,
}: {
  value: RequestStatus
  history: StatusHistory
  onChange: (next: RequestStatus) => void
  busy: boolean
}) {
  return (
    <div className="language-form">
      <label>
        Statut de suivi{' '}
        <select
          value={value}
          disabled={busy}
          onChange={(event) => {
            const next = requestStatuses.find(
              (status) => status === event.target.value,
            )
            if (next) onChange(next)
          }}
        >
          {requestStatuses.map((status) => (
            <option key={status} value={status}>
              {requestStatusLabels[status]}
            </option>
          ))}
        </select>
      </label>
      <details>
        <summary>Historique des changements</summary>
        {history.length ? (
          <ol>
            {[...history].reverse().map((entry, index) => (
              <li key={`${entry.date}-${index}`}>
                {requestDate.format(new Date(entry.date))} ·{' '}
                {requestStatusLabels[entry.status]}
              </li>
            ))}
          </ol>
        ) : (
          <p>Aucun changement enregistré.</p>
        )}
      </details>
    </div>
  )
}
