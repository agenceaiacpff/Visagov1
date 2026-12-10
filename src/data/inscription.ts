import { money, offers, type Plan } from './services'
import { email, whatsappLines } from './site'

export const financingOptions = [
  'Autofinancement',
  'Garant familial',
  'AVI / Caution bancaire',
  'Besoin d’accompagnement / options',
]
export const availableDocuments = [
  'Passeport valide',
  'CNI / Acte de naissance',
  'Diplômes / Relevés ou justificatifs professionnels',
  'Preuve financière / Relevés / Garant',
]
export const maxFamilyCount = 15

const studentDocuments =
  'Passeport valide, pièces d’identité et d’état civil, diplômes et relevés de notes.'
const workDocuments =
  'Passeport valide, photos d’identité, CV, diplômes ou justificatifs d’activité.'
const programDetails: Record<string, { documents: string; finance?: string }> =
  {
    italie: {
      documents: `${studentDocuments} CV, photo d’identité et justificatif linguistique selon la formation.`,
    },
    espagne: {
      documents: `${studentDocuments} Photos d’identité et justificatif linguistique si demandé.`,
    },
    'canada-etudes': {
      documents: `${studentDocuments} Projet d’études, justificatifs financiers et d’hébergement.`,
    },
    belgique: {
      documents: `${studentDocuments} Pièces pour la légalisation, assurance voyage et justificatif d’hébergement.`,
    },
    france: {
      documents: `${studentDocuments} Justificatifs linguistiques, d’hébergement ou de prise en charge selon la formule.`,
    },
    'canada-residence': {
      documents: `${studentDocuments} Parcours professionnel et justificatifs de fonds si nécessaires.`,
    },
    'dubai-emploi': {
      documents:
        'Passeport valide au moins six mois, photo 4 × 4 sur fond blanc et casier judiciaire légalisé selon les modalités de l’agence.',
    },
    'dubai-freelance': {
      documents: `${workDocuments} Équivalence ou licence professionnelle selon le secteur ; examens médicaux et biométrie sur place.`,
      finance:
        'Des frais séparés peuvent s’ajouter pour les professions réglementées.',
    },
    'visa-travail': {
      documents: `${workDocuments} Anciens contrats si disponibles ; tests, permis ou attestations selon la destination.`,
      finance:
        'Billet, logement temporaire et assurance éventuels selon l’employeur et le contrat.',
    },
    conferences: {
      documents:
        'Passeport valide, CNI, deux photos, CV, dernier diplôme, preuve d’activité, lettre de motivation et justificatif de domicile.',
    },
    vacances: {
      documents:
        'Passeport valide, photos d’identité et informations du voyageur.',
      finance:
        'Les prestations incluses et les frais externes sont à confirmer avec l’agence selon la formule.',
    },
  }

export function getProgram(
  programId: string,
  planIndex: number | undefined,
  familyCount: number,
) {
  const offer = offers.find((item) => item.id === programId) ?? offers[0]
  const plan: Plan | undefined =
    planIndex === undefined && offer.requirePlanChoice
      ? undefined
      : offer.plans[planIndex ?? 0]
  const familyTotal =
    offer.familyRate &&
    Number.isInteger(familyCount) &&
    familyCount >= 1 &&
    familyCount <= maxFamilyCount
      ? offer.familyRate * familyCount
      : 0
  const details = offer.formDetails ??
    programDetails[
      offer.category === 'travail' ? 'visa-travail' : offer.id
    ] ?? {
      documents:
        'Contactez VISASGOV1 pour confirmer les pièces selon votre destination.',
    }
  return {
    offer,
    plan,
    total: plan ? plan.total + familyTotal : undefined,
    familyTotal,
    documents: details.documents,
    finance:
      details.finance ??
      offer.notes[
        offer.id === 'france'
          ? (planIndex ?? 0)
          : offer.id === 'dubai-emploi'
            ? 2
            : 0
      ]?.[1],
  }
}

export function buildSummary(
  fields: Record<string, string>,
  docs: string[],
  program: ReturnType<typeof getProgram>,
) {
  const value = (name: string, fallback = 'Non renseigné') =>
    fields[name]?.trim() || fallback
  return [
    'DEMANDE D’ACCOMPAGNEMENT & INSCRIPTION — VISASGOV1',
    '',
    '1. INFORMATIONS CANDIDAT',
    `• Nom et prénom(s) : ${value('fullname')}`,
    `• WhatsApp / Téléphone : ${value('phone')}`,
    `• E-mail : ${value('email')}`,
    `• Pays de résidence / Ville : ${value('location')}`,
    `• Niveau d’études / Situation actuelle : ${value('status')}`,
    '',
    '2. PROGRAMME SÉLECTIONNÉ',
    `• Programme : ${program.offer.name}${program.plan ? ` — ${program.plan.name}` : ''}`,
    ...(program.offer.customDestination
      ? [`• Destination souhaitée : ${value('destination')}`]
      : []),
    `• Tarif indicatif d’accompagnement : ${program.total === undefined ? (program.offer.requirePlanChoice ? 'Formule à sélectionner' : 'Sur devis') : money(program.total)}`,
    ...(program.familyTotal
      ? [
          `• Regroupement familial : ${fields.familyCount} personne(s) — ${money(program.familyTotal)}`,
        ]
      : []),
    '',
    '3. FINANCEMENT, DOCUMENTS & CALENDRIER',
    `• Financement envisagé : ${value('financing')}`,
    `• Documents disponibles : ${docs.join(', ') || 'Aucun document coché'}`,
    `• Période souhaitée : ${value('period', 'Non précisée')}`,
    `• Commentaires : ${value('comments', 'Aucun commentaire')}`,
    '',
    '4. CONDITIONS GÉNÉRALES',
    '• Conditions acceptées : paiement par tranches, frais des étapes engagées non remboursables, sans garantie de résultat.',
    '',
    `Contacts VISASGOV1 : ${whatsappLines.map((line) => line.display).join(' / ')} | ${email} | visasgov1.com`,
  ].join('\n')
}
