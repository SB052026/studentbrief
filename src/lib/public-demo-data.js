export const demoExamCategories = [
  { slug: 'ssc', name: 'SSC', icon: '🏛️', description: 'CGL, CHSL, MTS, GD, CPO, JHT, JE and Stenographer' },
  { slug: 'upsc', name: 'UPSC', icon: '🇮🇳', description: 'NDA & NA, CSE, IFoS and CAPF' },
  { slug: 'up-police', name: 'UP Police', icon: '👮', description: 'Sub-Inspector, Constable and Radio Operator' },
  { slug: 'indian-army', name: 'Indian Army', icon: '🎖️', description: 'Agniveer, TA and TES' },
  { slug: 'indian-navy', name: 'Indian Navy', icon: '⚓', description: 'Agniveer SSR & MR and INET' },
  { slug: 'iaf', name: 'IAF', icon: '✈️', description: 'AFCAT and Agniveer Vayu' },
  { slug: 'bihar-police', name: 'Bihar Police', icon: '🛡️', description: 'SI, Constable and Radio Operator' },
  { slug: 'uppsc', name: 'UPPSC', icon: '📚', description: 'UPPCS, RO / ARO and APO' },
]

export const demoSscExams = [
  ['cgl', 'CGL', 'Combined Graduate Level'],
  ['chsl', 'CHSL', 'LDC, JSA and DEO'],
  ['mts', 'MTS', 'Multi Tasking Staff'],
  ['gd', 'General Duty', 'Constable recruitment'],
  ['cpo', 'CPO', 'Central Police Organisation'],
  ['jht', 'JHT', 'Junior Hindi Translator'],
  ['je', 'SSC JE', 'Junior Engineer'],
  ['stenographer', 'Stenographer', 'Grade C and D'],
].map(([slug, name, description]) => ({ slug, name, description }))

export const demoExamFeatures = [
  { slug: 'jobs', name: 'Latest Vacancy', icon: '💼', href: '/jobs-explorer' },
  { slug: 'results', name: 'Latest Result', icon: '📊', href: '/results-explorer' },
  { slug: 'admit-cards', name: 'Latest Admit Card', icon: '🎫', href: '/admitcard-explorer' },
  { slug: 'answer-keys', name: 'Latest Answer Key', icon: '📝', href: '/answerkey-explorer' },
  { slug: 'syllabus', name: 'Syllabus', icon: '📚', href: '/syllabus' },
  { slug: 'exam-pattern', name: 'Exam Pattern', icon: '📋', href: '/syllabus' },
  { slug: 'mock-test', name: 'Mock Test', icon: '🧪', href: '/mock-test' },
  { slug: 'pyqs', name: 'PYQs', icon: '📄', href: '/pyqs' },
]

export const demoSubjects = [
  'Hindi', 'English Language & Comprehension', 'General Awareness',
  'Quantitative Aptitude', 'General Intelligence & Reasoning',
  'Static General Knowledge', 'Current Affairs',
]
export const demoTopics = [
  'Number System', 'HCF & LCM', 'Algebra', 'Simplification & Surds/Indices',
  'Mixture & Alligation', 'Geometry: Lines & Angles', 'Percentage',
]
export const demoPaperYears = [2025, 2024, 2023, 2022, 2021]
