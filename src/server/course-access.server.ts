import { createHash, randomUUID } from 'node:crypto'
import { getStore } from '@netlify/blobs'
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
export const invalidCourseLogin = 'Identifiant, mot de passe ou parcours incorrect, ou compte inactif. Contactez VISASGOV1.'

const mediaTypes = [
  'application/pdf',
  'video/mp4',
  'video/webm',
  'audio/mpeg',
  'audio/ogg',
  'audio/mp4',
  'audio/wav',
]
const maxMediaSize = 4 * 1024 * 1024
const mediaStore = (request: Request) =>
  getStore(`course-media-${hash(new URL(request.url).hostname).slice(0, 24)}`)

export function privateMediaUrl(value: string, track: string) {
  const match =
    /^\/api\/langues\?view=media&track=([a-z0-9-]+)&asset=([0-9a-f-]{36})$/.exec(
      value,
    )
  return match?.[1] === track && match[2] ? value : ''
}

export async function uploadCourseMedia(
  request: Request,
  track: string,
  file: File,
) {
  if (!mediaTypes.includes(file.type) || !file.size || file.size > maxMediaSize)
    return null
  const asset = randomUUID()
  await mediaStore(request).set(`${track}/${asset}`, file, {
    metadata: { type: file.type },
  })
  return `/api/langues?view=media&track=${track}&asset=${asset}`
}

export async function readCourseMedia(
  request: Request,
  track: string,
  asset: string,
) {
  return mediaStore(request).getWithMetadata(`${track}/${asset}`, {
    type: 'arrayBuffer',
  })
}
