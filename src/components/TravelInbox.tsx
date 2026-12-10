import { useEffect, useState } from 'react'
import { errorMessage, languageApi } from './LanguageLayout'
import {
  requestDetails,
  requestStatusLabels,
  type RequestStatus,
  type StatusHistory,
} from '../data/requests'
import type { TravelDetails } from '../data/travel'
import { whatsapp } from '../data/site'
import {
  RequestStatusControl,
  RequestStatusFilter,
  requestDate,
} from './RequestStatus'

type TravelRequest = {
  id: string
  reference: string
  name: string
  email: string
  phone: string
  createdAt: string
  notes: string
  details: TravelDetails | { kind: 'visa'; program: string; summary: string }
  requestStatus: RequestStatus
  statusHistory: StatusHistory
  notifiedAt: string | null
}

export function TravelInbox() {
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{
    rows: TravelRequest[]
    more: boolean
  }>()
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    languageApi<{ rows: TravelRequest[]; more: boolean }>(
      `?${new URLSearchParams({ view: 'travel-admin', page: String(page), status })}`,
      undefined,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) setResult(data)
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(errorMessage(failure))
      })
    return () => controller.abort()
  }, [page, revision, status])

  async function update(action: object) {
    setBusy(true)
    setActionError('')
    try {
      await languageApi('', action)
      setRevision((current) => current + 1)
    } catch (failure) {
      setActionError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  function load(next: number) {
    setResult(undefined)
    setError('')
    setActionError('')
    setPage(next)
    setRevision((current) => current + 1)
  }

  return (
    <section className="language-section" aria-labelledby="voyages-title">
      <h2 id="voyages-title">Demandes de visas et de voyage</h2>
      <p>
        Billetterie, assurance et hébergement. Les demandes sont conservées ici
        même en l’absence de notification.
      </p>
      <div className="language-actions">
        <RequestStatusFilter
          value={status}
          onChange={(next) => {
            setStatus(next)
            load(0)
          }}
        />
        <button
          className="language-secondary"
          type="button"
          onClick={() => load(page)}
        >
          Actualiser
        </button>
        <a
          className="language-secondary"
          href={`/api/langues?${new URLSearchParams({ view: 'travel-export', status })}`}
        >
          Télécharger les demandes (CSV)
        </a>
      </div>
      {actionError && <p role="alert">{actionError}</p>}
      {error ? (
        <p role="alert">{error}</p>
      ) : !result ? (
        <p role="status">Chargement des demandes…</p>
      ) : (
        <>
          {!result.rows.length && <p>Aucune demande sur cette page.</p>}
          <div className="language-dossiers">
            {result.rows.map((item) => {
              const service = requestDetails(item.details)
              return (
                <details className="language-panel" key={item.reference}>
                  <summary>
                    <strong>{item.name}</strong> · {service.title} ·{' '}
                    {requestStatusLabels[item.requestStatus]}
                  </summary>
                  <p className="language-reference">{item.reference}</p>
                  <p>
                    {requestDate.format(new Date(item.createdAt))} ·{' '}
                    {item.email} · {item.phone}
                  </p>
                  <dl className="offer-notes">
                    {service.fields.map(({ label, value }) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd className="request-summary">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {item.notes && (
                    <p>
                      <strong>Précisions :</strong> {item.notes}
                    </p>
                  )}
                  <RequestStatusControl
                    value={item.requestStatus}
                    history={item.statusHistory}
                    busy={busy}
                    onChange={(next) =>
                      void update({
                        action: 'request-status',
                        group: 'travel',
                        id: item.id,
                        status: next,
                      })
                    }
                  />
                  <p>
                    Notification e-mail :{' '}
                    {item.notifiedAt
                      ? 'acceptée par le serveur de messagerie'
                      : 'non confirmée'}
                  </p>
                  {!item.notifiedAt && (
                    <button
                      type="button"
                      className="language-secondary"
                      disabled={busy}
                      onClick={() =>
                        void update({ action: 'travel-notify', id: item.id })
                      }
                    >
                      Relancer l’e-mail
                    </button>
                  )}
                  <a
                    className="language-secondary"
                    href={whatsapp(undefined, item.phone.replace(/\D/g, ''))}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ouvrir WhatsApp ↗
                  </a>
                </details>
              )
            })}
          </div>
          {(page > 0 || result.more) && (
            <div className="language-actions">
              <button
                className="language-secondary"
                disabled={!page}
                onClick={() => load(page - 1)}
              >
                Précédent
              </button>
              <span>Page {page + 1}</span>
              <button
                className="language-secondary"
                disabled={!result.more}
                onClick={() => load(page + 1)}
              >
                Suivant
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
