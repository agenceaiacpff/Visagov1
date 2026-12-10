export const paymentStages = ['new', 'awaiting', 'received'] as const
export type PaymentStage = (typeof paymentStages)[number]

export const enrollmentLabels = {
  new: 'Nouvelle demande',
  awaiting: 'En attente de paiement',
  received: 'Paiement reçu',
  confirmed: 'Paiement confirmé',
  active: 'Accès activé',
} as const

export function enrollmentStatus(item: {
  active: boolean
  paidAt: unknown
  paymentStage: PaymentStage
}) {
  return item.active ? 'active' : item.paidAt ? 'confirmed' : item.paymentStage
}
