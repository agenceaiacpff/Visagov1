export const site = {
  name: 'VISASGOV1',
  description:
    'Agence privée de mobilité : visas, assurance voyage, cours et examens de langues, billets d’avion et hébergement à l’étranger.',
}

export const email = 'visasgov1@gmail.com'
export const whatsappLines = [
  { number: '237697131800', display: '+237 697 13 18 00', label: 'Principale' },
  { number: '237674788164', display: '+237 674 78 81 64', label: 'Secondaire' },
] as const
export const whatsapp = (
  message?: string,
  number: string = whatsappLines[0].number,
) =>
  `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ''}`
