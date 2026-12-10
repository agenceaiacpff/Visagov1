export const categories = [
  { id: 'etudes', icon: 'cap', label: 'VISA ÉTUDIANT', description: 'Licence, Master, Doctorat et études secondaires.', region: 'EUROPE & CANADA' },
  { id: 'immigration', icon: 'globe', label: 'IMMIGRATION', description: 'Résidence permanente au Canada et résidence freelance à Dubaï.', region: 'CANADA & DUBAÏ' },
  { id: 'travail', icon: 'case', label: 'VISA DE TRAVAIL', description: 'Comparez les démarches et le tarif d’accompagnement par pays.', region: '7 DESTINATIONS' },
  { id: 'emploi', icon: 'case', label: 'VISA EMPLOI', description: 'Découvrez les parcours de recherche d’emploi à Dubaï.', region: 'DUBAÏ' },
  { id: 'tourisme', icon: 'plane', label: 'VISA TOURISTIQUE', description: 'Visas touristiques, formalités d’entrée et forfaits vacances.', region: 'EUROPE & MONDE' },
  { id: 'conferences', icon: 'calendar', label: 'VISA D’AFFAIRES', description: 'Déplacements professionnels et accompagnement pour des conférences.', region: 'AFFAIRES & CONFÉRENCES' },
] as const

export type CategoryId = (typeof categories)[number]['id']

export type Plan = { name: string; total: number; stages?: [string, number][] }
type Offer = {
  id: string; category: CategoryId; name: string; location: string; summary: string
  plans: Plan[]; notes: [string, string][]; familyRate?: number
  customDestination?: boolean; requirePlanChoice?: boolean
  formDetails?: { documents: string; finance?: string }
}

const franceStages: [string, number][] = [['Ouverture et stratégie académique', 350000], ['Recherche d’admission et inscription', 750000], ['Documentation, Campus France et visa', 1300000]]
const franceExtras: [string, number][] = [['Attestation de virement irrévocable (AVI)', 650000], ['Preuve d’hébergement', 200000]]
const holidayPlan = (name: string, total: number): Plan => ({ name, total, stages: [['Première tranche (50 %)', total / 2], ['Seconde tranche (50 %)', total / 2]] })

const priceFormatter = new Intl.NumberFormat('fr-FR')
export const money = (value: number) => `${priceFormatter.format(value)} FCFA`

const studyQuote = (id: string, name: string): Offer => ({
  id, name, category: 'etudes', location: 'Devis personnalisé', plans: [], notes: [],
  summary: 'Contactez directement VISASGOV1 pour un devis personnalisé. Les coûts et les conditions varient selon votre profil, la destination et l’établissement ; une étude préalable est nécessaire.',
  formDetails: { documents: 'Contactez VISASGOV1 pour connaître les pièces nécessaires à l’étude de votre projet.' },
})

const touristOffer = (destination: string, plan?: Plan): Offer => ({
  id: `tourisme-${destination.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')}`,
  name: destination, category: 'tourisme', location: 'Visa touristique',
  summary: 'Préparation et vérification de votre dossier de court séjour, selon la destination et votre éligibilité.',
  plans: plan ? [plan] : [], notes: [],
  formDetails: { documents: 'Passeport valide, photo d’identité et justificatifs de voyage ou de séjour selon la destination.' },
})

export const offers: Offer[] = [
  {
    id: 'italie', category: 'etudes', name: 'Études en Italie', location: 'Italie · Licence & Master',
    summary: 'De l’ouverture du dossier à la préparation au départ : admission, inscription, visa long séjour de type D et démarches après l’arrivée, dont le titre de séjour étudiant.',
    plans: [
      { name: 'Licence', total: 2500000, stages: [['Ouverture du dossier', 350000], ['Admission, inscription et scolarité', 1700000], ['Documents complémentaires et visa', 450000]] },
      { name: 'Master', total: 3000000, stages: [['Ouverture du dossier', 450000], ['Admission, inscription et scolarité', 2150000], ['Documents complémentaires et visa', 400000]] },
    ],
    notes: [
      ['Justificatifs financiers', 'Repère indicatif de l’agence pour 2026–2027 : 10 179,85 € (environ 6 677 000 FCFA), hors forfait. Le candidat ou un garant proche (parent, frère, sœur ou conjoint) prépare les relevés des trois derniers mois, l’attestation bancaire, les preuves de revenus ou d’activité, le lien de parenté, une pièce d’identité et une lettre d’engagement signée.'],
      ['Budget global indicatif', '9 177 000 FCFA (Licence) ou 9 677 000 FCFA (Master), forfait et ressources à justifier compris. Frais personnels, billet, logement, formations ou examens de langue et frais supplémentaires d’établissement en sus.'],
      ['Langue, travail et pièces d’ouverture', 'Le niveau B2 est généralement demandé ou recommandé : CILS, CELI, PLIDA ou CERT.IT en italien ; IELTS, TOEFL ou équivalent selon le programme anglophone. Travail étudiant sous conditions (repère : 20 h/semaine et 1 040 h/an). Prévoir passeport, CNI, acte de naissance, CV, photo et diplôme requis (Baccalauréat ou Licence) avec relevés.'],
    ],
  },
  {
    id: 'espagne', category: 'etudes', name: 'Études en Espagne', location: 'Espagne · Licence & Master',
    summary: 'Priorité aux universités publiques : orientation, admission, inscription, légalisations et traductions, justificatifs, assurance, visa et carte TIE si nécessaire.',
    plans: [
      { name: 'Licence — université publique', total: 2530000, stages: [['Ouverture', 350000], ['Admission et inscription', 1500000], ['Documentation complémentaire', 400000], ['Visa et accompagnement après visa', 280000]] },
      { name: 'Master — université publique', total: 3700000, stages: [['Ouverture', 450000], ['Admission et inscription', 1900000], ['Documentation complémentaire', 950000], ['Visa et accompagnement après visa', 400000]] },
    ],
    notes: [
      ['Ressources financières hors forfait', 'Référence indicative fournie par l’agence : 100 % de l’IPREM, soit 600 €/mois (~394 000 FCFA) ; 6 mois : 3 600 € (~2 362 000 FCFA) ; 10 mois : 6 000 € (~3 936 000 FCFA) ; 12 mois : 7 200 € (~4 723 000 FCFA). Autofinancement ou garant familial proche. Selon ces repères, les fonds de microfinance et les sommes affectées aux études ne comptent pas comme frais de subsistance ; un logement intégralement payé d’avance peut réduire le montant à justifier sous conditions.'],
      ['Établissements, travail et famille', 'Établissements privés possibles avec scolarité en sus ; formations en espagnol, en anglais ou en langues co-officielles. Travail salarié ou indépendant jusqu’à 30 h/semaine sous conditions de compatibilité avec les études. Séjour lié à la durée des études, avec justificatifs annuels au-delà d’un an selon le cas. Conjoint, partenaire enregistré ou enfants mineurs peuvent, sous conditions, accompagner le candidat, sans droit au travail automatique.'],
      ['Pièces d’ouverture', 'Passeport valide, copie de la CNI, acte de naissance, photos, dernier diplôme, relevés et justificatif linguistique si demandé.'],
    ],
  },
  {
    id: 'canada-etudes', category: 'etudes', name: 'Études au Canada', location: 'Canada · Admission & permis d’études',
    summary: 'Évaluation du profil et des risques, CV canadien, admission (LOA), CAQ ou PAL/TAL selon le cas, projet d’études, justificatifs et demande auprès d’IRCC, avec suivi, biométrie et visite médicale si nécessaire.',
    plans: [{ name: 'Accompagnement complet', total: 2500000, stages: [['Signature et ouverture', 350000], ['Après validation de l’éligibilité et réception du CV canadien', 900000], ['Après réception et vérification de la LOA', 750000], ['Après validation des pièces, avant le dépôt du permis', 500000]] }],
    notes: [
      ['Dépôt et justificatifs', 'L’acompte de l’établissement n’est pas inclus. Prévoir les justificatifs de scolarité, de subsistance, de logement, de transport aller-retour, des accompagnants et des années suivantes. Repères communiqués par l’agence à titre indicatif à compter du 1er septembre 2026 : 23 448 CAD hors Québec (~9 871 608 FCFA) et 24 617 CAD au Québec (~10 363 757 FCFA), sur la base de 421 FCFA/CAD ; à confirmer auprès des autorités.'],
      ['Options selon le dossier', 'Si le dossier est complet : forfait et justificatifs de caution, garant et hébergement. Si des pièces manquent : prévoir en sus les avances de scolarité, preuves d’hébergement ou caution bancaire selon le cas. Garant ou AVI en option payante, tarif sur demande. Loyers, caution et installation restent à la charge du candidat.'],
    ],
  },
  {
    id: 'belgique', category: 'etudes', name: 'Études en Belgique', location: 'Belgique · Visa étudiant',
    summary: 'Accompagnement de l’inscription à la demande de visa étudiant : conformité, assurance, hébergement, Visa On Web, TLScontact, préparation à l’entretien, dépôt et suivi.',
    plans: [{ name: 'Forfait global', total: 2500000, stages: [['Ouverture du dossier', 350000], ['Frais d’inscription', 900000], ['Documentation et légalisation', 750000], ['Procédure préconsulaire et consulaire', 500000]] }],
    notes: [['Moyens financiers hors forfait', 'Repère indicatif à confirmer au dépôt : 1 062 € par mois sur 12 mois, soit 12 744 € (environ 8,36 millions FCFA). Compte bloqué, garant, AVI, bourse ou prise en charge conforme selon le dossier.']],
  },
  {
    id: 'france', category: 'etudes', name: 'Études en France', location: 'France · Admission, Campus France & visa',
    summary: 'Orientation, stratégie académique, admission et inscription, préparation documentaire, procédure Campus France et visa.',
    plans: [
      { name: 'Financement personnel + AVI et hébergement', total: 3250000, stages: [...franceStages, ...franceExtras] },
      { name: 'Garant seul', total: 2400000, stages: franceStages },
      { name: 'Garant + AVI et hébergement', total: 3250000, stages: [...franceStages, ...franceExtras] },
    ],
    notes: [
      ['Option 1 — Financement personnel', 'Caution bancaire indicative de 6 à 8 millions FCFA sur le compte personnel, hors forfait et selon le cycle.'],
      ['Option 2 — Garant seul', 'Un garant assurant séjour et hébergement fournit les pièces et sa lettre d’engagement ; l’acceptation de cette formule dépend du dossier.'],
      ['Option 3 — Garant et AVI', 'Prévoir le dossier complet du garant et la caution bancaire sur le compte, hors forfait. Des frais d’examen de français, de traduction ou d’équivalence peuvent s’ajouter selon le profil.'],
    ],
  },
  studyQuote('doctorat', 'Doctorat'),
  studyQuote('etudes-secondaires', 'Études secondaires'),
  {
    id: 'canada-residence', category: 'immigration', name: 'Résidence au Canada', location: 'Canada · Entrée express',
    summary: 'Accompagnement pour un voyageur : admissibilité, langue et équivalence des diplômes, profil Entrée express et demande de résidence si une invitation est reçue. Durée estimée : 12 à 24 mois selon le dossier et les autorités.',
    plans: [{ name: 'Accompagnement en quatre étapes', total: 2750000, stages: [['Ouverture et liste documentaire', 350000], ['TCF/IELTS, ECA, traductions, évaluation et compte IRCC', 800000], ['Justificatifs financiers, profil et inscription dans le bassin', 500000], ['Visite médicale, demande complète, frais IRCC et biométrie', 1100000]] }],
    notes: [['Budget à prévoir', 'Preuve de fonds indicative : environ 6 500 000 FCFA, si applicable au programme. Cours de langue à la charge du candidat ; deuxième tentative au test payante. L’invitation et la décision ne sont pas garanties.']],
  },
  {
    id: 'dubai-emploi', category: 'emploi', name: 'Dubaï — Accompagnement à l’emploi', location: 'Émirats arabes unis · Services, hôtellerie & commerce',
    summary: 'Package d’entrée touristique et de recherche d’emploi. Le visa visiteur ne donne pas le droit de travailler. Une résidence de travail renouvelable peut être demandée après un contrat et les autorisations requises.',
    plans: [{ name: 'Visa touristique et accompagnement', total: 1700000, stages: [['Inscription', 700000], ['Solde après obtention du visa', 1000000]] }],
    notes: [
      ['Prestations incluses', 'Visa touristique d’entrée prévu pour deux mois, billet aller-retour, assurance voyage, premier mois de logement, accueil aéroport, carte SIM et carte de transport, visite découverte, guide d’insertion, entretiens et mentorat.'],
      ['Selon le contrat de travail', 'Fourchette indicative : 250 000 à 1 000 000 FCFA nets par mois. Logement, assurance santé, transport professionnel, billet annuel et congés sont à confirmer dans le contrat. Résidence de deux ans renouvelable selon autorisation.'],
      ['Prérequis et délai', 'Prévoir 550 000 FCFA de réserve personnelle à l’arrivée, un anglais de base, un passeport valide au moins six mois, une photo 4×4 fond blanc et un casier judiciaire légalisé selon les modalités de l’agence (ambassade des Émirats au Nigéria). Estimation : dix jours ouvrables après dossier complet. Extension payante de un à deux mois si possible.'],
    ],
  },
  {
    id: 'dubai-freelance', category: 'immigration', name: 'IMMIGRATION DUBAÏ', location: 'Émirats arabes unis · Résidence freelance & famille', familyRate: 1500000,
    summary: 'Pour indépendants, créateurs, télétravailleurs et professionnels qualifiés : accompagnement au permis et à la résidence, mise en relation et regroupement familial séparé.',
    plans: [
      { name: 'Résidence freelance', total: 2700000, stages: [['Ouverture', 1000000], ['Après obtention du visa', 1000000], ['À l’arrivée à Dubaï', 700000]] },
    ],
    notes: [
      ['Prestations et délais', 'Billet, accueil, logement un mois, assurance ou orientation, guide touristique, carte SIM et carte de transport, organisation d’entretiens et orientation entrepreneuriale. Résidence de deux ans renouvelable selon catégorie. Environ un mois, avec examens médicaux et biométrie sur place ; regroupement familial également estimé à un mois, sous conditions.'],
      ['Professions réglementées', 'Équivalence de diplôme, licence professionnelle (notamment santé ou enseignement) ou permis de conduire professionnel possibles sous conditions, avec frais séparés.'],
    ],
  },
  ...['Luxembourg', 'Canada', 'Australie', 'Allemagne', 'Suisse', 'Norvège', 'Suède'].map((destination): Offer => ({
    id: `visa-travail-${destination.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')}`, category: 'travail', name: `Visa de travail — ${destination}`, location: destination,
    summary: 'Constitution de dossier, recherche d’offre, accompagnement au contrat et à la demande de permis de travail ou de séjour, préparation à l’entretien et visa. Durée indicative : 5 à 7 mois.',
    plans: [{ name: 'Accompagnement visa de travail', total: 2500000, stages: [['Ouverture et démarches préliminaires (non remboursable en cas d’échec)', 500000], ['À l’obtention du visa', 2000000]] }],
    notes: [['Pièces et avantages éventuels', 'Copie du passeport, photos, CV, plus haut diplôme et anciens contrats si disponibles. Tests de langue, permis, attestations ou équivalences selon destination. Billet, logement temporaire et assurance selon l’employeur et le contrat.']],
  })),
  {
    id: 'visa-affaires', category: 'conferences', name: 'Visa d’affaires', location: 'Selon la destination', plans: [],
    summary: 'Accompagnement sur devis pour un déplacement professionnel de courte durée : rendez-vous, salon ou mission d’affaires.',
    notes: [['Pièces à préparer', 'Passeport et justificatifs du déplacement. Une invitation professionnelle peut être demandée selon la destination.']],
    customDestination: true,
  },
  {
    id: 'conferences', category: 'conferences', name: 'Conférences internationales', location: 'Espace Schengen',
    summary: 'Recherche d’événement en France, Allemagne, Espagne, Italie, Belgique, Pays-Bas, Suisse, Portugal, Autriche ou Suède, inscription, invitation, dossier et demande de visa Schengen.',
    plans: [{ name: 'Conférence & accompagnement visa', total: 1000000, stages: [['Inscription, confirmation et lettre d’invitation', 500000], ['Dossier, réservations justificatives, assurance et rendez-vous', 500000]] }],
    notes: [['Frais et ressources', 'Billet, hébergement et frais consulaires à la charge du candidat. Repère de l’agence pour le dossier : 2 000 000 FCFA disponibles sur le compte bancaire.']],
  },
  ...['Canada', 'Luxembourg', 'France', 'Belgique', 'Espagne', 'Suisse'].map((destination): Offer => ({
    ...touristOffer(destination, { name: 'Accompagnement visa touristique', total: 850000, stages: [['Ouverture du dossier (non remboursable en cas de refus)', 350000], ['À l’obtention du visa', 500000]] }),
    notes: [['Justificatifs à préparer', 'Passeport, photo récente de préférence sur fond blanc, plus haut diplôme si applicable, preuve d’activité ou d’emploi, CNI, relevés bancaires des six derniers mois et invitation. Repère de l’agence : 3 000 000 FCFA pour un séjour de 15 jours.']],
    formDetails: {
      documents: 'Passeport, photo d’identité, CNI, preuve d’activité, diplôme si applicable, relevés bancaires des six derniers mois et invitation.',
      finance: 'Repère de l’agence : 3 000 000 FCFA sur le compte pour un séjour de 15 jours.',
    },
  })),
  {
    ...touristOffer('Inde', { name: 'Accompagnement visa touristique', total: 250000 }),
    notes: [['Validité indicative', 'Validité annoncée : un an, séjours de trois mois par entrée.']],
  },
  ...['Maroc', 'Qatar', 'Bahreïn', 'Thaïlande', 'Malaisie', 'Vietnam'].map((destination) =>
    touristOffer(destination, { name: 'Accompagnement visa touristique', total: 350000 }),
  ),
  touristOffer('Chine', { name: 'Accompagnement visa touristique', total: 500000 }),
  {
    ...touristOffer('Dubaï'),
    summary: 'Contactez VISASGOV1 pour connaître les tarifs des visas touristiques d’un ou deux mois et des éventuelles extensions à Dubaï.',
  },
  ...['Seychelles', 'Singapour', 'Maldives'].map((destination): Offer => ({
    ...touristOffer(destination, { name: 'Accompagnement aux formalités', total: 250000 }),
    location: 'Carte d’arrivée / formalités d’entrée',
    summary: 'Accompagnement pour les formalités d’entrée selon la destination et l’éligibilité du voyageur.',
    formDetails: {
      documents: 'Passeport valide, informations de vol et de séjour, et pièces demandées pour la destination.',
      finance: 'Billet, hébergement et autres frais liés au séjour ne sont pas inclus.',
    },
  })),
  {
    ...touristOffer('Autre destination'), id: 'autre-destination', customDestination: true,
    summary: 'Indiquez la destination souhaitée dans votre demande. VISASGOV1 confirme les démarches et le tarif après étude de votre projet.',
  },
  {
    id: 'vacances', category: 'tourisme', name: 'Forfaits vacances — 8 jours', location: 'Seychelles, Dubaï & Zanzibar', requirePlanChoice: true,
    summary: 'Formules Normal ou VIP, payables en deux tranches de 50 %. Contactez l’agence pour confirmer les dates et le détail des prestations.',
    plans: [
      holidayPlan('Seychelles — Normal', 1950000), holidayPlan('Seychelles — VIP', 2500000),
      holidayPlan('Dubaï — Normal', 1500000), holidayPlan('Dubaï — VIP', 1900000),
      holidayPlan('Zanzibar — Normal', 1400000), holidayPlan('Zanzibar — VIP', 1800000),
    ],
    notes: [],
  },
]
