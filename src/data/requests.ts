import { z } from 'zod'
import { offers } from './services'
import { flightIntents, travelServices, type TravelDetails } from './travel'

export const requestStatuses = [
  'new',
  'processing',
  'awaiting',
  'paid',
  'completed',
] as const
export const requestStatusLabels = {
  new: 'Nouvelle',
  processing: 'En cours de traitement',
  awaiting: 'En attente de paiement',
  paid: 'Payée',
  completed: 'Terminée',
} as const
export type RequestStatus = (typeof requestStatuses)[number]
export type StatusHistory = { status: RequestStatus; date: string }[]

export const visaApplication = z.object({
  action: z.literal('visa'),
  submissionKey: z.uuid(),
  name: z.string().trim().min(2).max(200),
  email: z.email().max(200),
  phone: z.string().trim().min(5).max(40),
  program: z.string().refine((id) => offers.some((offer) => offer.id === id)),
  summary: z.string().trim().min(1).max(15000),
  consent: z.literal(true),
})

export const visaFields = [
  { name: 'summary', label: 'Récapitulatif du formulaire' },
]

export function requestDetails(
  details: TravelDetails | { kind: 'visa'; program: string; summary: string },
) {
  if (details.kind === 'visa') {
    return {
      title: `Visas · ${offers.find(({ id }) => id === details.program)?.name ?? details.program}`,
      fields: visaFields.map(({ label }) => ({
        label,
        value: details.summary,
      })),
    }
  }
  const service = travelServices[details.kind]
  return {
    title: service.title,
    fields: [
      ...(details.kind === 'billets-avion' &&
      details.intent &&
      flightIntents[details.intent]
        ? [
            {
              label: 'Option choisie',
              value: flightIntents[details.intent].title,
            },
          ]
        : []),
      ...service.fields.map(({ name, label }) => ({
        label,
        value: String(Reflect.get(details, name) ?? ''),
      })),
    ].filter(({ value }) => value),
  }
}
