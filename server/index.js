require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

app.use(cors());
app.use(express.json({ limit: '5mb' }));

function authenticate(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// 1. AUTHENTICATION
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];
    if (!user) return res.status(401).json({ error: 'Account not found' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Incorrect password' });

    const token = jwt.sign(
      { id: user.id, role: user.role, full_name: user.full_name, assigned_grade: user.assigned_grade },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        assigned_grade: user.assigned_grade
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. ONLINE ADMISSIONS
app.post('/api/admissions', async (req, res) => {
  const {
    learner_first_name, learner_last_name, date_of_birth, applying_grade,
    requires_aftercare, parent_full_name, parent_id_number, parent_phone,
    parent_email, residential_address, medical_notes, popia_consent
  } = req.body;

  if (!popia_consent) {
    return res.status(400).json({ error: 'POPIA consent is required to process learner registration.' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO admissions (
        learner_first_name, learner_last_name, date_of_birth, applying_grade,
        requires_aftercare, parent_full_name, parent_id_number, parent_phone,
        parent_email, residential_address, medical_notes, popia_consent
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        learner_first_name, learner_last_name, date_of_birth, applying_grade,
        Boolean(requires_aftercare), parent_full_name, parent_id_number, parent_phone,
        parent_email, residential_address, medical_notes, true
      ]
    );
    res.status(201).json({ message: 'Application submitted!', application: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admissions', authenticate, async (req, res) => {
  const result = await pool.query('SELECT * FROM admissions ORDER BY submitted_at DESC');
  res.json(result.rows);
});

app.patch('/api/admissions/:id', authenticate, async (req, res) => {
  const { status } = req.body;
  const result = await pool.query(
    'UPDATE admissions SET status = $1 WHERE id = $2 RETURNING *',
    [status, req.params.id]
  );
  res.json(result.rows[0]);
});

// 3. LMS: HOMEWORK & SUBMISSIONS
app.get('/api/homework', authenticate, async (req, res) => {
  try {
    const hw = await pool.query(`
      SELECT h.*, u.full_name AS teacher_name 
      FROM homework h 
      LEFT JOIN users u ON h.teacher_id = u.id 
      ORDER BY h.due_date ASC
    `);
    const subs = await pool.query(`
      SELECT s.*, l.full_name AS learner_name, l.grade 
      FROM homework_submissions s 
      JOIN learners l ON s.learner_id = l.id
      ORDER BY s.submitted_at DESC
    `);
    res.json({ homework: hw.rows, submissions: subs.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/homework', authenticate, async (req, res) => {
  const { grade, subject, title, instructions, due_date } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO homework (grade, subject, title, instructions, due_date, teacher_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [grade, subject, title, instructions, due_date, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/homework/:id/submit', authenticate, async (req, res) => {
  const { learner_id, parent_notes, submission_file_url } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO homework_submissions (homework_id, learner_id, parent_notes, submission_file_url)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.params.id, learner_id, parent_notes, submission_file_url || 'photo_uploaded_demo.jpg']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. PARENT - TEACHER MESSAGING
app.get('/api/messages', authenticate, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT m.*, 
             s.full_name AS sender_name, s.role AS sender_role,
             r.full_name AS receiver_name,
             l.full_name AS learner_name
      FROM messages m
      JOIN users s ON m.sender_id = s.id
      JOIN users r ON m.receiver_id = r.id
      LEFT JOIN learners l ON m.learner_id = l.id
      WHERE m.sender_id = $1 OR m.receiver_id = $1 OR $2 = 'admin'
      ORDER BY m.sent_at DESC
    `, [req.user.id, req.user.role]);

    const contacts = await pool.query(
      'SELECT id, full_name, role, assigned_grade FROM users WHERE id != $1',
      [req.user.id]
    );
    res.json({ messages: result.rows, contacts: contacts.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/messages', authenticate, async (req, res) => {
  const { receiver_id, learner_id, subject, body } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO messages (sender_id, receiver_id, learner_id, subject, body)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.id, receiver_id, learner_id || null, subject || 'Portal Message', body]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. LEARNERS & FEE STATEMENTS + POP
app.get('/api/portal-overview', authenticate, async (req, res) => {
  try {
    const learnersQuery = req.user.role === 'parent'
      ? await pool.query('SELECT * FROM learners WHERE parent_id = $1', [req.user.id])
      : await pool.query('SELECT l.*, u.full_name AS parent_name FROM learners l JOIN users u ON l.parent_id = u.id');

    const fees = await pool.query(`
      SELECT f.*, l.full_name AS learner_name, l.student_number, l.grade
      FROM fee_records f
      JOIN learners l ON f.learner_id = l.id
      ORDER BY f.updated_at DESC
    `);

    res.json({ learners: learnersQuery.rows, fees: fees.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/fees/:id/upload-pop', authenticate, async (req, res) => {
  const { pop_file_url } = req.body;
  try {
    const result = await pool.query(
      `UPDATE fee_records 
       SET status = 'pending_verification', pop_file_url = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 RETURNING *`,
      [pop_file_url || 'EFT_POP_Receipt.pdf', req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/fees/:id/verify', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE fee_records 
       SET status = 'paid', amount_paid = amount_due, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 RETURNING *`,
      [req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. SIMULATED AI PARENT ASSISTANT (With Optional Free Gemini API Upgrade)
app.post('/api/ai-assistant', async (req, res) => {
  const { message } = req.body;
  const query = (message || '').toLowerCase();

  try {
    const faqs = await pool.query('SELECT * FROM school_faq');

    if (process.env.GEMINI_API_KEY) {
      const context = faqs.rows.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join('\n\n');
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text: `You are the friendly Parent Assistant for Playing Penguins Primary School (Grades RR to 7, open 06:00–17:00 in Mshadza Trust, Phola, Hazyview). Answer briefly and warmly using ONLY this school info:\n\n${context}\n\nParent question: ${message}`
              }]
            }]
          })
        }
      );
      const data = await geminiRes.json();
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (reply) return res.json({ reply, mode: 'gemini-live' });
    }

    let bestMatch = null;
    let highestScore = 0;

    for (const item of faqs.rows) {
      const keywords = item.keywords.split(',').map((k) => k.trim().toLowerCase());
      let score = 0;
      for (const kw of keywords) {
        if (query.includes(kw)) score += 1;
      }
      if (score > highestScore) {
        highestScore = score;
        bestMatch = item;
      }
    }

    if (bestMatch && highestScore > 0) {
      return res.json({ reply: bestMatch.answer, category: bestMatch.category, mode: 'simulation' });
    }

    return res.json({
      reply: "Sawubona / Hello! I'm the Playing Penguins Parent Assistant. I can help with school & aftercare hours (06:00–17:00), Grade RR–7 registration requirements, school fees, uniforms, or homework help. What would you like to check?",
      mode: 'simulation'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Playing Penguins Server running on port ${PORT}`));