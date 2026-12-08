require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function seed() {
  try {
    const hash = await bcrypt.hash('Demo1234!', 10);

    const usersRes = await pool.query(`
      INSERT INTO users (full_name, email, phone, password_hash, role, assigned_grade)
      VALUES 
        ('Mrs. Thandi Nkosi (Principal)', 'admin@playingpenguins.co.za', '072 410 8821', $1, 'admin', NULL),
        ('Miss Lerato Mokoena', 'grade1@playingpenguins.co.za', '076 332 1904', $1, 'teacher', 'Grade 1'),
        ('Mr. Sipho Dlamini', 'grader@playingpenguins.co.za', '082 554 7710', $1, 'teacher', 'Grade R'),
        ('Mrs. Zanele Khumalo', 'parent@demo.co.za', '079 881 2234', $1, 'parent', NULL)
      ON CONFLICT (email) DO NOTHING
      RETURNING id, role, email;
    `, [hash]);

    const parent = usersRes.rows.find((u) => u.role === 'parent');
    const grade1Teacher = usersRes.rows.find((u) => u.email === 'grade1@playingpenguins.co.za');

    if (parent && grade1Teacher) {
      const learnerRes = await pool.query(`
        INSERT INTO learners (student_number, full_name, grade, aftercare_enrolled, parent_id)
        VALUES 
          ('PP-2026-104', 'Buhle Khumalo', 'Grade 1', TRUE, $1),
          ('PP-2026-105', 'Kabelo Khumalo', 'Grade R', TRUE, $1)
        ON CONFLICT (student_number) DO NOTHING
        RETURNING id, full_name, grade;
      `, [parent.id]);

      const buhle = learnerRes.rows.find((l) => l.grade === 'Grade 1');

      if (buhle) {
        await pool.query(`
          INSERT INTO homework (grade, subject, title, instructions, due_date, teacher_id)
          VALUES 
            ('Grade 1', 'Mathematics', 'Counting in 2s and 5s (Worksheet 4)', 'Help your child count objects at home in groups of 2 and 5 up to 50. Take a clear photo of the completed page and upload it here.', CURRENT_DATE + INTERVAL '3 days', $1),
            ('Grade 1', 'English Home Language', 'Phonics: "sh" and "ch" Words', 'Practice reading the 10 phonics words in the flip-file aloud for 10 minutes each evening.', CURRENT_DATE + INTERVAL '5 days', $1),
            ('Grade R', 'Life Skills', 'My Family Drawing', 'Draw and colour a picture of your family on A4 paper. Bring it to class or upload a photo.', CURRENT_DATE + INTERVAL '4 days', $1);
        `, [grade1Teacher.id]);

        await pool.query(`
          INSERT INTO fee_records (learner_id, billing_month, amount_due, amount_paid, payment_reference, status)
          VALUES 
            ($1, 'November 2026', 950.00, 950.00, 'PP-2026-104-NOV', 'paid'),
            ($1, 'December 2026', 950.00, 0.00, 'PP-2026-104-DEC', 'unpaid');
        `, [buhle.id]);

        await pool.query(`
          INSERT INTO messages (sender_id, receiver_id, learner_id, subject, body)
          VALUES ($1, $2, $3, 'Welcome to Term 4 & Reading Progress', 'Good day Mrs. Khumalo! Buhle is doing wonderfully with phonics this week. Please remember Friday is Civvies Day (R10 contribution).');
        `, [grade1Teacher.id, parent.id, buhle.id]);
      }
    }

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

    await pool.query(`
      INSERT INTO school_faq (category, keywords, question, answer)
      VALUES 
        ('Hours & Aftercare', 'time,hours,open,close,aftercare,pickup,drop', 'What are the school and aftercare operating hours?', 'Playing Penguins Primary School is open Monday to Friday from 06:00 to 17:00. Morning drop-off starts at 06:00, formal classes run from 07:30 to 13:30 (Grade RR–R) and 14:00 (Grade 1–7), and supervised aftercare runs until 17:00 sharp.'),
        ('Admissions', 'register,admission,apply,documents,birth,clinic,grade', 'What documents are required for registration?', 'To register a learner for Grade RR to Grade 7, please submit the online Signup Form and bring: (1) Certified copy of the child’s Birth Certificate, (2) Road to Health Clinic Card, (3) Certified copies of both parents’/guardians’ IDs, and (4) Latest school report (for Grades 1–7).'),
        ('Fees', 'fee,fees,cost,pay,bank,aftercare,price,how much', 'How much are school fees and how do I pay?', 'Monthly tuition is R750/month (Grade RR–R) and R850/month (Grade 1–7), plus R100/month optional aftercare until 17:00. Payments are made via EFT using your child’s Student Number (e.g., PP-2026-104) as reference, and Proof of Payment can be uploaded directly in the Parent Portal.'),
        ('Uniform', 'uniform,clothes,civvies,wear,badge,tracksuit', 'What is the school uniform policy?', 'Learners wear the navy blue Playing Penguins golf shirt with grey shorts/skort and black school shoes. Navy tracksuits are worn in winter. Fridays are optional Civvies Days at R10 per learner.'),
        ('Location & Contact', 'where,location,address,phola,mshadza,phone,contact', 'Where is the school located?', 'We are located in Mshadza Trust, Phola (Hazyview area), Mpumalanga. You can message teachers directly through this portal or visit the admin office between 07:00 and 16:30.');
    `);

    console.log('Demo database seeded successfully!');
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seed();