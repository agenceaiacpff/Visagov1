import { Link } from '@tanstack/react-router'

export function NotFoundPage() {
  return (
    <main className="wrap not-found">
      <h1>Page introuvable</h1>
      <p>Cette page n’est plus disponible ou l’adresse est incorrecte.</p>
      <Link to="/" className="text-link">
        Retour à l’accueil
      </Link>
    </main>
  )
}
