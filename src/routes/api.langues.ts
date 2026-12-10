import { createFileRoute } from '@tanstack/react-router'
import type {} from '@tanstack/react-start'
import {
  getLanguagePlatform,
  postLanguagePlatform,
} from '../server/language-platform.server'

export const Route = createFileRoute('/api/langues')({
  server: {
    handlers: {
      GET: ({ request }) => getLanguagePlatform(request),
      POST: ({ request }) => postLanguagePlatform(request),
    },
  },
})
