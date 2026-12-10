export const languages = [
  {
    code: 'fr',
    name: 'Français',
    locale: 'fr-FR',
    price: 30000,
    sample: 'Bonjour',
  },
  {
    code: 'en',
    name: 'Anglais',
    locale: 'en-GB',
    price: 30000,
    sample: 'Hello',
  },
  {
    code: 'de',
    name: 'Allemand',
    locale: 'de-DE',
    price: 50000,
    sample: 'Hallo',
  },
  {
    code: 'es',
    name: 'Espagnol',
    locale: 'es-ES',
    price: 50000,
    sample: 'Hola',
  },
  {
    code: 'it',
    name: 'Italien',
    locale: 'it-IT',
    price: 50000,
    sample: 'Ciao',
  },
  {
    code: 'zh',
    name: 'Chinois',
    locale: 'zh-CN',
    price: 50000,
    sample: '你好',
  },
] as const

export const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export const courseLevelLabel = (
  code: string,
  level: (typeof levels)[number],
) => (code === 'zh' ? `HSK ${levels.indexOf(level) + 1}` : level)
export const examPrice = 85000
export const weekdays = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
  'Dimanche',
] as const

export const tracks = languages.flatMap((language) =>
  [...levels, 'examen' as const].map((level) => ({
    id: `${language.code}-${level.toLowerCase()}`,
    language,
    level,
    label:
      level === 'examen'
        ? `${language.name} · Préparation aux examens`
        : `${language.name} · ${courseLevelLabel(language.code, level)}`,
    price: level === 'examen' ? examPrice : language.price,
  })),
)

export const findTrack = (id: unknown) =>
  tracks.find((track) => track.id === id)

export const courseOutlines = {
  A1: [
    'Saluer et se présenter',
    'Parler de ses habitudes',
    'Faire des achats et demander un prix',
    'Se repérer en ville et fixer un rendez-vous',
  ],
  A2: [
    'Raconter une sortie ou une expérience simple',
    'Organiser un déplacement',
    'Échanger à propos du travail et des loisirs',
    'Écrire pour inviter, remercier ou s’excuser',
  ],
  B1: [
    'Raconter des événements et expliquer leurs causes',
    'Résoudre un problème en voyage',
    'Présenter son avis et répondre aux objections simples',
    'Rédiger une réclamation ou un message formel',
  ],
  B2: [
    'Comparer des sources et synthétiser leurs idées',
    'Défendre une position dans un débat',
    'Comprendre et reformuler un entretien',
    'Rédiger un texte argumentatif structuré',
  ],
  C1: [
    'Interpréter les implicites et les registres',
    'Synthétiser un dossier complexe',
    'Conduire une discussion professionnelle nuancée',
    'Rédiger une note critique argumentée',
  ],
  C2: [
    'Analyser le style, l’ironie et les connotations',
    'Reformuler avec précision pour différents publics',
    'Improviser une intervention sur un sujet complexe',
    'Construire et nuancer une argumentation de haut niveau',
  ],
  examen: [
    'Diagnostic avec sujet blanc original et stratégies de lecture',
    'Entraînement chronométré en compréhension écrite et orale',
    'Simulations d’expression écrite et orale avec critères d’auto-évaluation',
    'Examen blanc original sur les quatre compétences et bilan',
  ],
} as const

export const skills = {
  productionEcrite: 'Expression écrite',
  productionOrale: 'Expression orale',
  comprehensionEcrite: 'Compréhension écrite',
  comprehensionOrale: 'Compréhension orale',
} as const

export type CourseModule = {
  title: string
  objective: string
  theory: string
  practice: string
  reading: string
  listening: string
  audioUrl: string
  writing: string
  speaking: string
  resourceUrl: string
  resourceLabel: string
  questions: {
    skill: 'comprehensionEcrite' | 'comprehensionOrale'
    prompt: string
    choices: [string, string, string]
    answer: number
    explanation: string
  }[]
}

export type PublicModule = Omit<CourseModule, 'questions'> & {
  id: string
  questions: Omit<CourseModule['questions'][number], 'answer' | 'explanation'>[]
  result?: { score: number; total: number }
}
