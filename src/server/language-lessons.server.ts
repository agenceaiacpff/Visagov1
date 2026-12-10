import type { CourseModule } from '../data/language-courses'

export const pilot: CourseModule = {
  title: 'Premiers échanges : dire bonjour et se présenter',
  objective: 'Saluer, dire son prénom et demander celui d’une autre personne.',
  theory:
    'Use “Hello” at any time. “Good morning” is used in the morning. “I’m” is the short form of “I am”. To ask for a name, say “What’s your name?” A simple reply is “I’m Lina”.',
  practice:
    'Transformez « I am Lina » en une forme courte. Puis inventez un dialogue de trois répliques avec « Hello », « I’m » et « Nice to meet you ».',
  reading:
    'Hello! I’m Sam. This is my friend Mei. We are in the English class.',
  listening:
    'Good morning! I’m Lina. What’s your name? Hello, Lina. I’m Daniel. Nice to meet you!',
  audioUrl: '',
  writing:
    'Écrivez deux phrases pour saluer un nouveau camarade et lui dire votre prénom.',
  speaking:
    'Présentez-vous à voix haute, puis jouez les deux rôles d’un dialogue. Réécoutez le modèle et répétez si nécessaire.',
  resourceUrl: '',
  resourceLabel: '',
  questions: [
    {
      skill: 'comprehensionEcrite',
      prompt: 'Qui est l’amie de Sam ?',
      choices: ['Lina', 'Mei', 'Daniel'],
      answer: 1,
      explanation: 'Sam dit « This is my friend Mei ».',
    },
    {
      skill: 'comprehensionEcrite',
      prompt: 'Quel cours suivent Sam et Mei ?',
      choices: [
        'Un cours d’anglais',
        'Un cours de chinois',
        'Un cours de français',
      ],
      answer: 0,
      explanation:
        '« We are in the English class » signifie qu’ils suivent un cours d’anglais.',
    },
    {
      skill: 'comprehensionOrale',
      prompt: 'Quel prénom entendez-vous après « Hello, Lina » ?',
      choices: ['Sam', 'Mei', 'Daniel'],
      answer: 2,
      explanation: 'On entend ensuite « I’m Daniel ».',
    },
    {
      skill: 'comprehensionOrale',
      prompt: 'Quelle salutation ouvre le dialogue ?',
      choices: ['Good evening', 'Good morning', 'Good night'],
      answer: 1,
      explanation: 'Le dialogue commence par « Good morning! ».',
    },
  ],
}

export function correctQuiz(module: CourseModule, answers: number[]) {
  if (answers.length !== module.questions.length) return null
  const feedback = module.questions.map((question, index) => ({
    correct: question.answer === answers[index],
    answer: question.choices[question.answer],
    explanation: question.explanation,
  }))
  return {
    score: feedback.filter((item) => item.correct).length,
    total: feedback.length,
    feedback,
  }
}
