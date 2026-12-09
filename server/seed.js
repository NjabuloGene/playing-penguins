require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const FAQS = [
  [
    'Hours & Aftercare',
    'time,hours,open,close,aftercare,afternoon,care,pickup,drop,when',
    'What are the school and aftercare operating hours?',
    'Playing Penguins Primary School is open Monday to Friday from 06:00 to 17:00. Morning drop-off starts at 06:00, formal classes begin at 07:30 and end at 13:00 (Grade RR–R), 13:30 (Grade 1–3), and 14:30 (Grade 4–7). Optional afternoon care runs until 17:00 sharp.'
  ],
  [
    'Admissions',
    'register,admission,admissions,apply,application,documents,birth,clinic,grade,enrol,enroll',
    'What documents are required for registration?',
    'To apply for Grade RR to Grade 7, submit the Online Registration form and prepare: (1) Certified copy of the child’s Birth Certificate, (2) Road to Health Clinic / immunisation card, (3) Certified copies of parent/guardian IDs, and (4) Latest school report (for Grades 1–7).'
  ],
  [
    'Fees',
    'fee,fees,cost,pay,bank,aftercare,price,how much,tuition,eft,pop,registration',
    'How much are school fees and how do I pay?',
    'Monthly tuition for 2027 is R950/month (Grade RR–R, includes morning snack), R1,050/month (Grade 1–3), and R1,150/month (Grade 4–7). Optional afternoon care until 17:00 is R100/month, and there is a R500 once-off registration fee on approval. Payments are due by the 7th via EFT using your child’s Student Number (e.g., PP-2026-104) as reference, and Proof of Payment can be uploaded in the Parent Portal.'
  ],
  [
    'Uniform',
    'uniform,clothes,civvies,wear,badge,tracksuit,shoes',
    'What is the school uniform policy?',
    'Learners wear the full school uniform every school day (navy golf shirt, grey shorts/skort, and clean black school shoes), with all items clearly labelled. Casual-clothes (civvies) days are announced in advance.'
  ],
  [
    'Location & Contact',
    'where,location,address,phola,mshadza,hazyview,phone,contact,office,whatsapp,email',
    'Where is the school located?',
    'We are located in Mshadza Trust, Phola (Hazyview area), Mpumalanga. Office hours are Monday to Friday, 07:00 – 16:30. You can message teachers directly through the Parent Portal or reach us via the Contact page.'
  ]
];

async function seed() {
  try {
    const hash = await bcrypt.hash('Demo1234!', 10);

    await pool.query(
      `
      INSERT INTO users (full_name, email, phone, password_hash, role, assigned_grade)
      VALUES
        ('Mrs. Thandi Nkosi (Principal)', 'admin@playingpenguins.co.za', '072 410 8821', $1, 'admin', NULL),
        ('Miss Lerato Mokoena', 'grade1@playingpenguins.co.za', '076 332 1904', $1, 'teacher', 'Grade 1'),
        ('Mr. Sipho Dlamini', 'grader@playingpenguins.co.za', '082 554 7710', $1, 'teacher', 'Grade R'),
        ('Mrs. Zanele Khumalo', 'parent@demo.co.za', '079 881 2234', $1, 'parent', NULL)
      ON CONFLICT (email) DO NOTHING;
      `,
      [hash]
    );

    const { rows: users } = await pool.query(
      `SELECT id, role, email FROM users WHERE email IN (
        'admin@playingpenguins.co.za',
        'grade1@playingpenguins.co.za',
        'grader@playingpenguins.co.za',
        'parent@demo.co.za'
      )`
    );

    const parent = users.find((u) => u.email === 'parent@demo.co.za');
    const grade1Teacher = users.find((u) => u.email === 'grade1@playingpenguins.co.za');
    const gradeRTeacher = users.find((u) => u.email === 'grader@playingpenguins.co.za');

    if (parent && grade1Teacher) {
      await pool.query(
        `
        INSERT INTO learners (student_number, full_name, grade, aftercare_enrolled, parent_id)
        VALUES
          ('PP-2026-104', 'Buhle Khumalo', 'Grade 1', TRUE, $1),
          ('PP-2026-105', 'Kabelo Khumalo', 'Grade R', TRUE, $1)
        ON CONFLICT (student_number) DO NOTHING;
        `,
        [parent.id]
      );

      const { rows: learners } = await pool.query(
        `SELECT id, student_number, grade FROM learners WHERE student_number IN ('PP-2026-104', 'PP-2026-105')`
      );
      const buhle = learners.find((l) => l.student_number === 'PP-2026-104');
      const kabelo = learners.find((l) => l.student_number === 'PP-2026-105');

      const { rows: existingHw } = await pool.query('SELECT COUNT(*)::int AS count FROM homework');
      if (existingHw[0].count === 0) {
        await pool.query(
          `
          INSERT INTO homework (grade, subject, title, instructions, due_date, teacher_id)
          VALUES
            ('Grade 1', 'Mathematics', 'Counting in 2s and 5s (Worksheet 4)', 'Help your child count objects at home in groups of 2 and 5 up to 50. Take a clear photo of the completed page and upload it here.', CURRENT_DATE + INTERVAL '3 days', $1),
            ('Grade 1', 'English Home Language', 'Phonics: "sh" and "ch" Words', 'Practice reading the 10 phonics words in the flip-file aloud for 10 minutes each evening.', CURRENT_DATE + INTERVAL '5 days', $1),
            ('Grade R', 'Life Skills', 'My Family Drawing', 'Draw and colour a picture of your family on A4 paper. Bring it to class or upload a photo.', CURRENT_DATE + INTERVAL '4 days', $2);
          `,
          [grade1Teacher.id, gradeRTeacher ? gradeRTeacher.id : grade1Teacher.id]
        );
      }

      if (buhle) {
        const { rows: existingBuhleFees } = await pool.query(
          'SELECT COUNT(*)::int AS count FROM fee_records WHERE learner_id = $1',
          [buhle.id]
        );
        if (existingBuhleFees[0].count === 0) {
          await pool.query(
            `
            INSERT INTO fee_records (learner_id, billing_month, amount_due, amount_paid, payment_reference, status)
            VALUES
              ($1, 'November 2026', 1150.00, 1150.00, 'PP-2026-104-NOV', 'paid'),
              ($1, 'December 2026', 1150.00, 0.00, 'PP-2026-104-DEC', 'unpaid');
            `,
            [buhle.id]
          );
        }
      }

      if (kabelo) {
        const { rows: existingKabeloFees } = await pool.query(
          'SELECT COUNT(*)::int AS count FROM fee_records WHERE learner_id = $1',
          [kabelo.id]
        );
        if (existingKabeloFees[0].count === 0) {
          await pool.query(
            `
            INSERT INTO fee_records (learner_id, billing_month, amount_due, amount_paid, payment_reference, status)
            VALUES
              ($1, 'December 2026', 1050.00, 0.00, 'PP-2026-105-DEC', 'unpaid');
            `,
            [kabelo.id]
          );
        }
      }

      if (buhle) {
        const { rows: existingMsgs } = await pool.query('SELECT COUNT(*)::int AS count FROM messages');
        if (existingMsgs[0].count === 0) {
          await pool.query(
            `
            INSERT INTO messages (sender_id, receiver_id, learner_id, subject, body)
            VALUES ($1, $2, $3, 'Welcome to Term 4 & Reading Progress', 'Good day Mrs. Khumalo! Buhle is doing wonderfully with phonics this week. Please remember Friday is Civvies Day (R10 contribution).');
            `,
            [grade1Teacher.id, parent.id, buhle.id]
          );
        }
      }
    }

    const { rows: existingAdmissions } = await pool.query('SELECT COUNT(*)::int AS count FROM admissions');
    if (existingAdmissions[0].count === 0) {
      await pool.query(`
        INSERT INTO admissions (
          learner_first_name, learner_last_name, date_of_birth, applying_grade,
          requires_aftercare, parent_full_name, parent_id_number, parent_phone,
          parent_email, residential_address, medical_notes, popia_consent
        )
        VALUES (
          'Amahle', 'Mahlangu', '2020-05-14', 'Grade 1', TRUE,
          'Mr. Mandla Mahlangu', '8805145432081', '073 901 4412',
          'mandla.m@gmail.com', 'Stand 412, Mshadza Trust, Phola, Hazyview', 'No known allergies', TRUE
        );
      `);
    }

    for (const [category, keywords, question, answer] of FAQS) {
      await pool.query(
        `
        INSERT INTO school_faq (category, keywords, question, answer)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (question) DO UPDATE SET
          category = EXCLUDED.category,
          keywords = EXCLUDED.keywords,
          answer = EXCLUDED.answer;
        `,
        [category, keywords, question, answer]
      );
    }

    console.log('Demo database seeded successfully!');
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seed();
