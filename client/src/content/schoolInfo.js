// ============================================================================
// SCHOOL INFORMATION
// Everything on the Times, Fees, Stationery, Policies and Contact pages comes
// from this one file. All of it is PLACEHOLDER text: replace it with the real
// details, then set SHOW_PLACEHOLDER_NOTICE to false to hide the yellow
// "placeholder" banner on those pages.
// ============================================================================

export const SHOW_PLACEHOLDER_NOTICE = true;

export const SCHOOL = {
  name: 'Tumblewing Primary School',
  addressLine: '1 Learning Lane, Exampleville, South Africa',
  mapsUrl: 'https://maps.google.com/?q=Exampleville%2C+South+Africa',
  phone: '000 000 0000',
  phoneHref: 'tel:+27000000000',
  whatsapp: '000 000 0000',
  whatsappNumber: '27000000000', // international format, no + or spaces
  email: 'office@tumblewing.example',
  officeHours: 'Monday to Friday, 07:00 – 16:30'
};

// ---------- School times ----------
export const CARE = { opens: '06:00', closes: '17:00' };

export const SCHOOL_DAY = [
  { phase: 'Grade RR – Grade R', start: '07:30', end: '13:00' },
  { phase: 'Grade 1 – Grade 3', start: '07:30', end: '13:30' },
  { phase: 'Grade 4 – Grade 7', start: '07:30', end: '14:30' }
];

export const DAILY_ROUTINE = [
  ['06:00', 'Early care opens. Drop-off at the main gate.'],
  ['07:15', 'Learners go to their classrooms.'],
  ['07:30', 'School day begins.'],
  ['10:00', 'Break and snack time.'],
  ['13:00 – 14:30', 'Teaching ends (depends on grade).'],
  ['14:30 – 17:00', 'Afternoon care: lunch, homework time and play.'],
  ['17:00', 'Care closes. Late collection fees apply after this time.']
];

export const TERMS = [
  { term: 'Term 1', dates: 'January – March 2027' },
  { term: 'Term 2', dates: 'April – June 2027' },
  { term: 'Term 3', dates: 'July – September 2027' },
  { term: 'Term 4', dates: 'October – December 2027' }
];
export const TERMS_NOTE = 'Exact opening and closing dates will be confirmed and shared with parents.';

// ---------- Fees ----------
export const FEES = {
  year: 2027,
  tuition: [
    { phase: 'Grade RR – Grade R', monthly: 950, note: 'Includes morning snack' },
    { phase: 'Grade 1 – Grade 3', monthly: 1050, note: '' },
    { phase: 'Grade 4 – Grade 7', monthly: 1150, note: '' }
  ],
  extras: [
    { item: 'Registration fee (once-off)', amount: 'R 500', note: 'Due when your application is approved' },
    { item: 'Afternoon care until 17:00', amount: 'R 100 per month', note: 'Optional' },
    { item: 'Late collection after 17:00', amount: 'R 50 per 15 minutes', note: '' }
  ],
  paymentNotes: [
    'Fees are payable monthly by EFT, on or before the 7th of each month.',
    'Use your child’s student number as the payment reference.',
    'Upload your proof of payment in the parent portal under “Fees & POP”.',
    'Please speak to the school office early if you need to arrange a payment plan.'
  ],
  banking: [
    ['Account name', 'Tumblewing Primary School'],
    ['Bank', 'To be confirmed'],
    ['Account number', '000 000 0000'],
    ['Branch code', '000 000']
  ]
};

// ---------- Stationery ----------
export const STATIONERY = [
  {
    phase: 'Grade RR – Grade R',
    items: [
      '1 × small school bag (no wheels)',
      '1 × box of 12 jumbo crayons',
      '1 × box of 12 colour pencils',
      '2 × HB pencils',
      '2 × glue sticks',
      '1 × pair of blunt-nose scissors',
      '1 × A4 plastic folder',
      '1 × change of clothes in a named bag',
      '1 × named lunch box and water bottle'
    ]
  },
  {
    phase: 'Grade 1 – Grade 3',
    items: [
      '1 × school bag',
      '10 × 72-page exercise books',
      '1 × box of 12 colour pencils',
      '4 × HB pencils and 1 × eraser',
      '1 × 30 cm ruler',
      '1 × pencil sharpener',
      '2 × glue sticks',
      '1 × pair of scissors',
      '1 × A4 hardcover scrapbook',
      '1 × named lunch box and water bottle'
    ]
  },
  {
    phase: 'Grade 4 – Grade 7',
    items: [
      '1 × school bag',
      '12 × 72-page exercise books',
      '2 × A4 lever-arch files',
      '2 × blue pens and 1 × red pen',
      '4 × HB pencils and 1 × eraser',
      '1 × 30 cm ruler and 1 × geometry set',
      '1 × box of 12 colour pencils',
      '1 × school dictionary',
      '1 × scientific calculator (Grade 7)',
      '1 × named lunch box and water bottle'
    ]
  }
];
export const STATIONERY_NOTE = 'Please write your child’s name on every item, including clothing and lunch boxes.';

// ---------- Policies ----------
export const POLICIES = [
  {
    id: 'admissions',
    title: 'Admissions policy',
    summary: 'How we place learners and process applications.',
    points: [
      'Applications are open for Grade RR to Grade 7, subject to space in each class.',
      'We ask for the learner’s birth certificate, clinic or immunisation card, and a copy of the parent’s ID.',
      'Learners from Grade 1 up may be asked for their most recent school report.',
      'The Principal reviews every application and we contact you on the cellphone number you gave us.'
    ]
  },
  {
    id: 'conduct',
    title: 'Code of conduct',
    summary: 'What we expect from learners, parents and staff.',
    points: [
      'We treat everyone with respect, kindness and patience.',
      'Bullying, violence and foul language are not tolerated.',
      'Learners take care of school property and their classmates’ belongings.',
      'Parents are asked to speak to the class teacher first if they have a concern.'
    ]
  },
  {
    id: 'uniform',
    title: 'Uniform policy',
    summary: 'Wearing the school uniform each day.',
    points: [
      'Learners wear the full school uniform every school day.',
      'All items must be clearly labelled with the learner’s name.',
      'Black school shoes must be clean and in good condition.',
      'Casual-clothes days are announced in advance.'
    ]
  },
  {
    id: 'fees',
    title: 'Fees and payment policy',
    summary: 'When and how school fees are paid.',
    points: [
      'Fees are payable monthly, on or before the 7th of each month.',
      'Payment is by EFT using the learner’s student number as the reference.',
      'Proof of payment is uploaded in the parent portal.',
      'Accounts that are more than two months overdue may affect the learner’s place.'
    ]
  },
  {
    id: 'health',
    title: 'Health, illness and medication',
    summary: 'Keeping every child safe and well.',
    points: [
      'Please keep your child at home if they are unwell or have a fever.',
      'Tell us about allergies and medical conditions on the registration form.',
      'Medication is only given when a parent has provided written instructions.',
      'In an emergency, we call the parent first and the nearest clinic or hospital if needed.'
    ]
  },
  {
    id: 'collection',
    title: 'Collection and child safety',
    summary: 'Who may collect your child and when.',
    points: [
      'Learners are only released to adults named on the registration form.',
      'A new person collecting a child must be approved by a parent in advance.',
      'Please bring ID the first time someone new collects.',
      'Late collection fees apply after 17:00.'
    ]
  },
  {
    id: 'privacy',
    title: 'Privacy and POPIA',
    summary: 'How we look after your personal information.',
    points: [
      'We store contact and learner details only for admissions, academic records and school communication.',
      'We do not share your information with anyone outside the school without your consent.',
      'You may ask to see, correct or delete your information by contacting the school office.',
      'Our systems are password protected and only authorised staff can see learner records.'
    ]
  }
];
