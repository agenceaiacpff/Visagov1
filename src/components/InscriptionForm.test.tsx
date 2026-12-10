import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { money, offers } from '../data/services'
import { getProgram } from '../data/inscription'
import { InscriptionForm } from './InscriptionForm'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const priceText = (value: number) => money(value).replace(/\s/g, ' ')
const labelText = { exact: false }

function simulateReceipt() {
  const fetch = vi.fn(async (_url: string, options: RequestInit) => {
    const body = JSON.parse(String(options.body))
    return Response.json({
      reference: 'VOY-EXEMPLE',
      emailed: false,
      subject: 'Demande',
      message: body.summary,
    })
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

async function sentMessage() {
  const link = await screen.findByRole('link', { name: 'Ouvrir WhatsApp' })
  return new URL((link as HTMLAnchorElement).href)
}

function fillProfile() {
  for (const [label, value] of [
    ['Nom et prénom(s)', 'Camille Exemple'],
    ['WhatsApp / Téléphone', '+237 600 00 00 00'],
    ['Adresse e-mail', 'camille@example.com'],
    ['Pays de résidence / Ville', 'Cameroun / Yaoundé'],
    ['Niveau d’études ou situation professionnelle', 'Licence'],
    ['Mode de financement envisagé', 'Autofinancement'],
  ]) {
    fireEvent.change(screen.getByLabelText(label, labelText), {
      target: { value },
    })
  }
}

describe('formulaire d’inscription', () => {
  it('renseigne les pièces pour toutes les offres du catalogue', () => {
    for (const offer of offers)
      expect(getProgram(offer.id, 0, 0).documents).toBeTruthy()
  })

  it('actualise la formule, les tranches et les ressources séparées', () => {
    render(<InscriptionForm initialProgram="france" />)
    const recap = within(
      screen.getByRole('complementary', { name: 'Fiche programme' }),
    )
    expect(recap.getByText(priceText(3250000))).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Option / Formule', labelText), {
      target: { value: '1' },
    })
    expect(recap.getByText(priceText(2400000))).toBeTruthy()
    expect(recap.queryByText(priceText(650000))).toBeNull()
    expect(recap.getByText(/lettre d’engagement/)).toBeTruthy()
  })

  it('affiche les destinations touristiques séparément avec le bon tarif', () => {
    render(<InscriptionForm initialProgram="tourisme-france" />)
    const tourism = within(
      screen.getByRole('group', { name: 'VISA TOURISTIQUE' }),
    )
    for (const [destination, price] of [
      ['France', 850000],
      ['Inde', 250000],
      ['Maroc', 350000],
      ['Chine', 500000],
    ] as const) {
      expect(
        tourism.getByRole('option', {
          name: `${destination} — ${money(price)}`,
        }),
      ).toBeTruthy()
    }
  })

  it('demande la destination libre et ne la transmet que pour cette option', async () => {
    const fetch = simulateReceipt()
    render(<InscriptionForm initialProgram="autre-destination" />)
    fillProfile()
    fireEvent.click(screen.getByRole('checkbox', { name: /J’accepte/ }))
    const send = screen.getByRole('button', { name: 'Envoyer sur WhatsApp' })
    fireEvent.click(send)
    expect(fetch).not.toHaveBeenCalled()
    fireEvent.change(
      screen.getByLabelText('Destination souhaitée', labelText),
      {
        target: { value: 'Japon' },
      },
    )
    fireEvent.click(send)
    const message = (await sentMessage()).searchParams.get('text')
    expect(message).toContain('Destination souhaitée : Japon')
    expect(message).toContain('Sur devis')
    fireEvent.change(
      screen.getByLabelText('Programme d’accompagnement', labelText),
      {
        target: { value: 'tourisme-chine' },
      },
    )
    expect(
      screen.queryByLabelText('Destination souhaitée', labelText),
    ).toBeNull()
    fireEvent.click(send)
    expect((await sentMessage()).searchParams.get('text')).not.toContain(
      'Japon',
    )
  })

  it('exige une seule formule vacances et remplace la précédente', () => {
    render(<InscriptionForm initialProgram="vacances" />)
    const choice = screen.getByLabelText(
      /Formule vacances/,
    ) as HTMLSelectElement
    const recap = within(
      screen.getByRole('complementary', { name: 'Fiche programme' }),
    )
    expect(choice.multiple).toBe(false)
    expect(choice.checkValidity()).toBe(false)
    expect(recap.getByText('Formule à sélectionner')).toBeTruthy()
    fireEvent.change(choice, { target: { value: '0' } })
    expect(recap.getByText(priceText(1950000))).toBeTruthy()
    fireEvent.change(choice, { target: { value: '5' } })
    expect(choice.selectedOptions).toHaveLength(1)
    expect(recap.getByText(priceText(1800000))).toBeTruthy()
    expect(recap.queryByText(priceText(1950000))).toBeNull()
  })

  it.each(['doctorat', 'etudes-secondaires'])(
    'oriente %s vers un devis personnalisé',
    (programme) => {
      render(<InscriptionForm initialProgram={programme} />)
      const recap = within(
        screen.getByRole('complementary', { name: 'Fiche programme' }),
      )
      expect(recap.getByText('Sur devis')).toBeTruthy()
      expect(recap.queryByText('Tranches et modalités')).toBeNull()
      expect(
        screen.getByRole('link', { name: 'Contacter VISASGOV1' }),
      ).toBeTruthy()
    },
  )

  it('calcule le regroupement familial et le réinitialise au changement de programme', () => {
    render(<InscriptionForm initialProgram="dubai-freelance" />)
    fireEvent.click(
      screen.getByRole('checkbox', {
        name: /Regroupement familial aux Émirats/,
      }),
    )
    fireEvent.change(screen.getByLabelText('Nombre de personnes', labelText), {
      target: { value: '2' },
    })
    expect(screen.getByText(priceText(5700000))).toBeTruthy()
    const chooser = screen.getByLabelText(
      'Programme d’accompagnement',
      labelText,
    )
    fireEvent.change(chooser, { target: { value: 'italie' } })
    fireEvent.change(chooser, { target: { value: 'dubai-freelance' } })
    expect(screen.queryByLabelText('Nombre de personnes', labelText)).toBeNull()
    expect(
      screen.getByText(priceText(2700000), {
        selector: '.inscription-recap-price strong',
      }),
    ).toBeTruthy()
  })

  it('bloque l’ouverture avant validation, puis préremplit la bonne ligne WhatsApp', async () => {
    const fetch = simulateReceipt()
    render(<InscriptionForm />)
    const send = screen.getByRole('button', { name: 'Envoyer sur WhatsApp' })
    fillProfile()
    fireEvent.click(send)
    expect(fetch).not.toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toMatch(
      /champs obligatoires/,
    )
    fireEvent.click(screen.getByRole('checkbox', { name: /J’accepte/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Passeport valide' }))
    fireEvent.change(screen.getByLabelText('Ligne WhatsApp VISASGOV1'), {
      target: { value: '237674788164' },
    })
    fireEvent.click(send)
    const destination = await sentMessage()
    expect(destination.href).toContain('https://wa.me/237674788164?text=')
    expect(destination.searchParams.get('text')).toContain('Camille Exemple')
    expect(destination.searchParams.get('text')).toContain('Passeport valide')
  })
})
