import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import '../languages.css'

export function LanguageLayout({ children }: { children: ReactNode }) {
  return (
    <main className="language-site">
      <div className="language-shell">
        <nav className="language-nav" aria-label="Navigation des cours">
          <Link className="brand" to="/">
            <img src="/img/visasgov1-mark.webp" alt="" width="42" height="42" />
            <span>
              <strong>VISASGOV1</strong>
              <small>ACADÉMIE DE LANGUES</small>
            </span>
          </Link>
          <div>
            <Link to="/langues">Catalogue</Link>
            <Link className="language-button" to="/langues/espace">
              Suivre le cours <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </nav>
        {children}
        <footer className="language-footer">
          <Link to="/">← Accueil VISASGOV1</Link> · <Link to="/langues/administration">Administration</Link>
        </footer>
      </div>
    </main>
  )
}

export async function languageApi<Result>(
  query = '',
  data?: object,
  signal?: AbortSignal,
): Promise<Result> {
  const response = await fetch(`/api/langues${query}`, {
    signal,
    ...(data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      : {}),
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result)
    throw new Error(
      result?.error ?? 'Service indisponible. Veuillez réessayer.',
    )
  return result as Result
}

export const errorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : 'Une erreur est survenue. Veuillez réessayer.'
