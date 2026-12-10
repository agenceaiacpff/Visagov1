import { z } from 'zod'

export const travelKinds = ['assurance', 'billets-avion', 'hotels'] as const
export type TravelKind = (typeof travelKinds)[number]

type Field = {
  name: string
  label: string
  type?: 'date' | 'number'
  options?: readonly string[]
  optional?: boolean
}

const tripTypes = ['Aller simple', 'Aller-retour'] as const
const cabins = [
  'Économique',
  'Économique premium',
  'Affaires',
  'Première',
] as const
const accommodation = [
  'Hôtel',
  'Appartement',
  'Résidence',
  'Sans préférence',
] as const

export const travelServices: Record<
  TravelKind,
  {
    title: string
    category: string
    description: string
    conditions: string
    documents: string
    fields: Field[]
  }
> = {
  assurance: {
    title: 'Assurance voyage',
    category: 'PROTECTION',
    description:
      'Demandez une proposition d’assurance pour un séjour touristique, professionnel ou d’études.',
    conditions:
      'Après remplissage du formulaire ci-dessous et envoi de votre demande, VISASGOV1 vous recontactera aux coordonnées que vous aurez indiquées. Un devis adapté à vos besoins vous sera communiqué, ainsi que les modalités de paiement. Une fois votre assurance voyage établie, elle vous sera transmise par e-mail et WhatsApp.',
    documents:
      'Préparez les dates et les destinations du séjour. Une pièce d’identité peut être demandée au moment de souscrire, pas dans ce formulaire.',
    fields: [
      { name: 'residence', label: 'Pays de résidence' },
      { name: 'destination', label: 'Pays de destination' },
      { name: 'departure', label: 'Début de couverture', type: 'date' },
      { name: 'returnDate', label: 'Fin de couverture', type: 'date' },
      { name: 'travelers', label: 'Personnes à assurer', type: 'number' },
      { name: 'purpose', label: 'Motif du séjour' },
    ],
  },
  'billets-avion': {
    title: 'Achat de billets d’avion',
    category: 'BILLETTERIE',
    description:
      'Demandez des propositions pour un vol national ou international, en aller simple ou aller-retour.',
    conditions:
      'L’agence recherche les horaires, tarifs et conditions de bagages adaptés. Les prix et les places peuvent changer avant l’émission du billet.',
    documents:
      'Indiquez les villes ou aéroports et les dates. Le nom exact figurant sur le document de voyage sera demandé avant l’émission.',
    fields: [
      { name: 'origin', label: 'Ville ou aéroport de départ' },
      { name: 'destination', label: 'Ville ou aéroport d’arrivée' },
      { name: 'trip', label: 'Type de trajet', options: tripTypes },
      { name: 'cabin', label: 'Classe de voyage', options: cabins },
      { name: 'departure', label: 'Date de départ', type: 'date' },
      { name: 'returnDate', label: 'Date de retour', type: 'date' },
      { name: 'travelers', label: 'Nombre de voyageurs', type: 'number' },
    ],
  },
  hotels: {
    title: 'Réservation d’hôtels à l’étranger',
    category: 'HÉBERGEMENT',
    description:
      'Trouvez un hôtel, un appartement ou une résidence en fonction de votre destination, de votre budget et de vos préférences.',
    conditions:
      'L’agence vous présente les options disponibles, les prestations incluses et les conditions d’annulation avant toute confirmation.',
    documents:
      'La ville, le pays, les dates et le nombre de personnes suffisent pour commencer la recherche. Aucun justificatif n’est demandé à ce stade.',
    fields: [
      { name: 'destination', label: 'Ville et pays de destination' },
      {
        name: 'accommodation',
        label: 'Type d’hébergement',
        options: accommodation,
      },
      { name: 'departure', label: 'Date d’arrivée', type: 'date' },
      { name: 'returnDate', label: 'Date de départ', type: 'date' },
      { name: 'travelers', label: 'Nombre de voyageurs', type: 'number' },
      { name: 'rooms', label: 'Nombre de chambres', type: 'number' },
      {
        name: 'budget',
        label: 'Budget par nuit (montant et devise)',
        optional: true,
      },
    ],
  },
}

const shortText = z.string().trim().min(2).max(120)
export const flightIntents = {
  reservation: {
    title: 'OPTION 1 : FAIRE UNE RÉSERVATION SANS PAYER',
    description:
      'Pour les personnes qui ont besoin d’une réservation de billet d’avion dans le cadre d’une demande de visa.',
  },
  purchase: {
    title: 'OPTION 2 : PAYER UN BILLET D’AVION',
    description:
      'Pour les personnes qui souhaitent acheter effectivement leur billet d’avion.',
  },
} as const
const countField = z.string().regex(/^(?:[1-9]|[1-4][0-9]|50)$/)
const day = z.iso.date()
const common = {
  destination: shortText,
  departure: day,
  travelers: countField,
}

export const travelDetails = z
  .discriminatedUnion('kind', [
    z.object({
      kind: z.literal('assurance'),
      ...common,
      residence: shortText,
      purpose: shortText,
      returnDate: day,
    }),
    z.object({
      kind: z.literal('billets-avion'),
      intent: z.enum(['reservation', 'purchase']),
      ...common,
      origin: shortText,
      trip: z.enum(tripTypes),
      cabin: z.enum(cabins),
      returnDate: z.union([day, z.literal('')]),
    }),
    z.object({
      kind: z.literal('hotels'),
      ...common,
      accommodation: z.enum(accommodation),
      returnDate: day,
      rooms: countField,
      budget: z.string().trim().max(120),
    }),
  ])
  .refine((value) => {
    if (value.kind === 'hotels') return value.returnDate > value.departure
    if (value.kind === 'billets-avion' && value.trip === 'Aller simple')
      return value.returnDate === ''
    return value.returnDate >= value.departure
  }, 'Vérifiez les dates du voyage ou du séjour.')

export const travelApplication = z.object({
  submissionKey: z.uuid(),
  name: shortText,
  email: z.email().max(200),
  phone: z.string().regex(/^\+[1-9][0-9]{7,14}$/),
  notes: z.string().trim().max(1200),
  website: z.literal(''),
  consent: z.literal(true),
  details: travelDetails,
})

export type TravelDetails = z.output<typeof travelDetails>
