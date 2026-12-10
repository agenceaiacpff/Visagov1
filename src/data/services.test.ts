import { describe, expect, it } from 'vitest'
import { categories, offers } from './services'

describe('catalogue VISASGOV1', () => {
  it('contient une offre pour chaque catégorie', () => {
    for (const category of categories) {
      expect(offers.some((offer) => offer.category === category.id)).toBe(true)
    }
  })

  it('affiche des tranches qui correspondent au total annoncé', () => {
    for (const offer of offers) {
      for (const plan of offer.plans) {
        if (!plan.stages) continue
        const total = plan.stages.reduce((sum, [, value]) => sum + value, 0)
        expect(total, `${offer.name} : ${plan.name}`).toBe(plan.total)
      }
    }
  })

  it('propose une offre de travail et un tarif pour chacun des sept pays', () => {
    const work = offers.filter((offer) => offer.category === 'travail')
    expect(work.map((offer) => offer.location)).toEqual([
      'Luxembourg',
      'Canada',
      'Australie',
      'Allemagne',
      'Suisse',
      'Norvège',
      'Suède',
    ])
    expect(new Set(work.map((offer) => offer.id)).size).toBe(7)
    expect(work.map((offer) => offer.plans[0]?.total)).toEqual(
      Array(7).fill(2500000),
    )
  })

  it('distingue le tourisme, les conférences et l’immigration à Dubaï', () => {
    const getOffer = (id: string) => offers.find((offer) => offer.id === id)
    expect(getOffer('tourisme-dubai')).toMatchObject({
      category: 'tourisme',
      plans: [],
    })
    expect(getOffer('conferences')?.category).toBe('conferences')
    expect(getOffer('dubai-freelance')).toMatchObject({
      category: 'immigration',
      name: 'IMMIGRATION DUBAÏ',
      familyRate: 1500000,
      plans: [expect.objectContaining({ total: 2700000 })],
    })
  })
})
