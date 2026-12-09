const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { createUploadStore } = require('./uploads');

const VALID_GRADES = [
  'Grade RR', 'Grade R', 'Grade 1', 'Grade 2',
  'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7'
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function tuitionForGrade(grade, aftercare = false) {
  let base = 1050;
  if (grade === 'Grade RR' || grade === 'Grade R') base = 950;
  else if (['Grade 4', 'Grade 5', 'Grade 6', 'Grade 7'].includes(grade)) base = 1150;
  return base + (aftercare ? 100 : 0);
}

function isNonEmpty(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

function createApp({ pool, jwtSecret, geminiApiKey, uploadsDir } = {}) {
  if (!pool) throw new Error('Database pool is required');
  if (!jwtSecret) throw new Error('JWT secret is required');

  const app = express();
  const uploadStore = createUploadStore(uploadsDir);

  app.use(cors());
  app.use(express.json({ limit: '6mb' }));

  // Handle malformed JSON payloads cleanly
  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    return next(err);
  });

  function authenticate(req, res, next) {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    try {
      req.user = jwt.verify(token, jwtSecret);
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
    }
  }

  function requireRole(...roles) {
    return (req, res, next) => {
      if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({ error: 'You do not have permission to perform this action.' });
      }
      return next();
    };
  }

  function validateUuidParam(paramName = 'id') {
    return (req, res, next) => {
      if (!UUID_RE.test(req.params[paramName] || '')) {
        return res.status(400).json({ error: 'Invalid record identifier.' });
      }
      return next();
    };
  }

  // Health check
  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      return res.json({ ok: true, db: 'connected' });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 1. AUTHENTICATION
  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body || {};
    if (!isNonEmpty(email) || !isNonEmpty(password)) {
      return res.status(400).json({ error: 'Please enter both email address and password.' });
    }

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const result = await pool.query('SELECT * FROM users WHERE LOWER(email) = $1', [normalizedEmail]);
      const user = result.rows[0];
      if (!user) return res.status(401).json({ error: 'Account not found' });

      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) return res.status(401).json({ error: 'Incorrect password' });

      const token = jwt.sign(
        { id: user.id, role: user.role, full_name: user.full_name, assigned_grade: user.assigned_grade },
        jwtSecret,
        { expiresIn: '12h' }
      );

      return res.json({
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
      return res.status(500).json({ error: err.message });
    }
  });

  // File uploads (authenticated)
  app.post('/api/uploads', authenticate, (req, res) => {
    try {
      const { fileName, mimeType, dataBase64 } = req.body || {};
      const saved = uploadStore.saveBase64File({ fileName, mimeType, dataBase64 });
      return res.status(201).json(saved);
    } catch (err) {
      return res.status(err.status || 400).json({ error: err.message });
    }
  });

  app.get('/api/uploads/:name', authenticate, (req, res) => {
    const resolved = uploadStore.resolveStoredFile(req.params.name);
    if (!resolved) {
      return res.status(404).json({ error: 'Uploaded file not found.' });
    }
    res.setHeader('Content-Type', resolved.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(resolved.fullPath);
  });

  // 2. ONLINE ADMISSIONS
  app.post('/api/admissions', async (req, res) => {
    const {
      learner_first_name, learner_last_name, date_of_birth, applying_grade,
      requires_aftercare, parent_full_name, parent_id_number, parent_phone,
      parent_email, residential_address, medical_notes, popia_consent
    } = req.body || {};

    if (!popia_consent) {
      return res.status(400).json({ error: 'POPIA consent is required to process learner registration.' });
    }
    if (
      !isNonEmpty(learner_first_name) ||
      !isNonEmpty(learner_last_name) ||
      !isNonEmpty(date_of_birth) ||
      !VALID_GRADES.includes(applying_grade) ||
      !isNonEmpty(parent_full_name) ||
      !isNonEmpty(parent_id_number) ||
      !isNonEmpty(parent_phone) ||
      !isNonEmpty(residential_address)
    ) {
      return res.status(400).json({ error: 'Please complete all required learner and parent details.' });
    }

    const dob = new Date(date_of_birth);
    if (Number.isNaN(dob.getTime()) || dob > new Date()) {
      return res.status(400).json({ error: 'Please enter a valid date of birth.' });
    }

    const idDigits = parent_id_number.replace(/\s+/g, '');
    if (!/^\d{13}$/.test(idDigits)) {
      return res.status(400).json({ error: 'Parent SA ID number must be 13 digits.' });
    }

    const phoneDigits = parent_phone.replace(/\D/g, '');
    if (phoneDigits.length < 9 || phoneDigits.length > 15) {
      return res.status(400).json({ error: 'Please provide a valid cellphone number.' });
    }

    try {
      const result = await pool.query(
        `INSERT INTO admissions (
          learner_first_name, learner_last_name, date_of_birth, applying_grade,
          requires_aftercare, parent_full_name, parent_id_number, parent_phone,
          parent_email, residential_address, medical_notes, popia_consent
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [
          learner_first_name.trim(),
          learner_last_name.trim(),
          date_of_birth,
          applying_grade,
          Boolean(requires_aftercare),
          parent_full_name.trim(),
          idDigits,
          parent_phone.trim(),
          isNonEmpty(parent_email) ? parent_email.trim().toLowerCase() : null,
          residential_address.trim(),
          isNonEmpty(medical_notes) ? medical_notes.trim() : null,
          true
        ]
      );
      return res.status(201).json({ message: 'Application submitted!', application: result.rows[0] });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/admissions', authenticate, requireRole('admin'), async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT a.*, l.student_number AS enrolled_student_number
        FROM admissions a
        LEFT JOIN learners l ON a.enrolled_learner_id = l.id
        ORDER BY a.submitted_at DESC
      `);
      return res.json(result.rows);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/admissions/:id', authenticate, requireRole('admin'), validateUuidParam('id'), async (req, res) => {
    const { status } = req.body || {};
    if (!['pending', 'approved', 'declined'].includes(status)) {
      return res.status(400).json({ error: 'Invalid application status.' });
    }
    try {
      const result = await pool.query(
        `UPDATE admissions
         SET status = $1, reviewed_by = $2, reviewed_at = CURRENT_TIMESTAMP
         WHERE id = $3 RETURNING *`,
        [status, req.user.id, req.params.id]
      );
      if (result.rowCount === 0) {
        return res.status(404).json({ error: 'Application not found.' });
      }
      return res.json(result.rows[0]);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/admissions/:id/enroll', authenticate, requireRole('admin'), validateUuidParam('id'), async (req, res) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const admRes = await client.query('SELECT * FROM admissions WHERE id = $1 FOR UPDATE', [req.params.id]);
      const admission = admRes.rows[0];
      if (!admission) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Application not found.' });
      }
      if (admission.enrolled_learner_id) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'This learner has already been enrolled.' });
      }
      if (admission.status === 'declined') {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Declined applications cannot be enrolled directly.' });
      }

      // Generate next student number e.g. PP-2027-101
      const year = new Date().getFullYear() + 1; // 2027 intake default, or current year if already >= 2027
      const intakeYear = Math.max(year, 2027);
      const countRes = await client.query('SELECT COUNT(*)::int AS cnt FROM learners');
      let seq = countRes.rows[0].cnt + 101;
      let studentNumber = `PP-${intakeYear}-${seq}`;
      // Ensure uniqueness even after deletions
      while (true) {
        const exists = await client.query('SELECT 1 FROM learners WHERE student_number = $1', [studentNumber]);
        if (exists.rowCount === 0) break;
        seq += 1;
        studentNumber = `PP-${intakeYear}-${seq}`;
      }

      // Find or create parent user account
      let parentUser = null;
      let temporaryPassword = null;
      const candidateEmail = isNonEmpty(admission.parent_email)
        ? admission.parent_email.trim().toLowerCase()
        : `parent.${studentNumber.toLowerCase()}@playingpenguins.local`;

      const existingUser = await client.query('SELECT id, full_name, email, role FROM users WHERE LOWER(email) = $1', [candidateEmail]);
      if (existingUser.rowCount > 0) {
        parentUser = existingUser.rows[0];
      } else {
        temporaryPassword = `Penguin-${crypto.randomBytes(3).toString('hex')}`;
        const passwordHash = await bcrypt.hash(temporaryPassword, 10);
        const createdUser = await client.query(
          `INSERT INTO users (full_name, email, phone, password_hash, role, assigned_grade)
           VALUES ($1, $2, $3, $4, 'parent', NULL)
           RETURNING id, full_name, email, role`,
          [admission.parent_full_name, candidateEmail, admission.parent_phone, passwordHash]
        );
        parentUser = createdUser.rows[0];
      }

      const learnerFullName = `${admission.learner_first_name} ${admission.learner_last_name}`.trim();
      const learnerRes = await client.query(
        `INSERT INTO learners (student_number, full_name, grade, aftercare_enrolled, parent_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [studentNumber, learnerFullName, admission.applying_grade, Boolean(admission.requires_aftercare), parentUser.id]
      );
      const learner = learnerRes.rows[0];

      // Create initial registration fee statement
      await client.query(
        `INSERT INTO fee_records (learner_id, billing_month, amount_due, amount_paid, payment_reference, status)
         VALUES ($1, $2, $3, 0.00, $4, 'unpaid')`,
        [learner.id, `Registration (${intakeYear})`, 500.0, `${studentNumber}-REG`]
      );

      const updatedAdm = await client.query(
        `UPDATE admissions
         SET status = 'approved', enrolled_learner_id = $1, reviewed_by = $2, reviewed_at = CURRENT_TIMESTAMP
         WHERE id = $3
         RETURNING *`,
        [learner.id, req.user.id, admission.id]
      );

      await client.query('COMMIT');
      return res.status(201).json({
        application: updatedAdm.rows[0],
        learner,
        parentAccount: {
          email: parentUser.email,
          temporaryPassword
        }
      });
    } catch (err) {
      await client.query('ROLLBACK');
      return res.status(500).json({ error: err.message });
    } finally {
      client.release();
    }
  });

  // 3. LMS: HOMEWORK & SUBMISSIONS
  app.get('/api/homework', authenticate, async (req, res) => {
    try {
      const hw = await pool.query(`
        SELECT h.*, u.full_name AS teacher_name
        FROM homework h
        LEFT JOIN users u ON h.teacher_id = u.id
        ORDER BY h.due_date ASC, h.created_at DESC
      `);

      const subsQuery = req.user.role === 'parent'
        ? await pool.query(
            `SELECT s.*, l.full_name AS learner_name, l.grade, h.title AS homework_title, h.grade AS homework_grade
             FROM homework_submissions s
             JOIN learners l ON s.learner_id = l.id
             JOIN homework h ON s.homework_id = h.id
             WHERE l.parent_id = $1
             ORDER BY s.submitted_at DESC`,
            [req.user.id]
          )
        : await pool.query(
            `SELECT s.*, l.full_name AS learner_name, l.grade, h.title AS homework_title, h.grade AS homework_grade
             FROM homework_submissions s
             JOIN learners l ON s.learner_id = l.id
             JOIN homework h ON s.homework_id = h.id
             ORDER BY s.submitted_at DESC`
          );

      return res.json({ homework: hw.rows, submissions: subsQuery.rows });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/homework', authenticate, requireRole('teacher', 'admin'), async (req, res) => {
    const { grade, subject, title, instructions, due_date, attachment_url } = req.body || {};
    if (!VALID_GRADES.includes(grade) || !isNonEmpty(subject) || !isNonEmpty(title) || !isNonEmpty(instructions) || !isNonEmpty(due_date)) {
      return res.status(400).json({ error: 'Please complete grade, subject, title, instructions and due date.' });
    }

    try {
      const result = await pool.query(
        `INSERT INTO homework (grade, subject, title, instructions, due_date, attachment_url, teacher_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [
          grade,
          subject.trim(),
          title.trim(),
          instructions.trim(),
          due_date,
          isNonEmpty(attachment_url) ? attachment_url.trim() : null,
          req.user.id
        ]
      );
      return res.status(201).json(result.rows[0]);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/homework/:id', authenticate, requireRole('teacher', 'admin'), validateUuidParam('id'), async (req, res) => {
    try {
      const existing = await pool.query('SELECT id, teacher_id FROM homework WHERE id = $1', [req.params.id]);
      if (existing.rowCount === 0) {
        return res.status(404).json({ error: 'Homework item not found.' });
      }
      if (req.user.role === 'teacher' && existing.rows[0].teacher_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only delete homework that you published.' });
      }
      await pool.query('DELETE FROM homework WHERE id = $1', [req.params.id]);
      return res.json({ deleted: true });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/homework/:id/submit', authenticate, requireRole('parent'), validateUuidParam('id'), async (req, res) => {
    const { learner_id, parent_notes, submission_file_url } = req.body || {};
    if (!UUID_RE.test(learner_id || '')) {
      return res.status(400).json({ error: 'Please select a valid learner.' });
    }
    if (!isNonEmpty(parent_notes) && !isNonEmpty(submission_file_url)) {
      return res.status(400).json({ error: 'Please attach a photo/PDF or add a short note for the teacher.' });
    }

    try {
      const hwExists = await pool.query('SELECT id FROM homework WHERE id = $1', [req.params.id]);
      if (hwExists.rowCount === 0) {
        return res.status(404).json({ error: 'Homework item not found.' });
      }

      const learnerCheck = await pool.query(
        'SELECT id FROM learners WHERE id = $1 AND parent_id = $2',
        [learner_id, req.user.id]
      );
      if (learnerCheck.rowCount === 0) {
        return res.status(403).json({ error: 'You can only submit work for your own linked learners.' });
      }

      const result = await pool.query(
        `INSERT INTO homework_submissions (homework_id, learner_id, parent_notes, submission_file_url)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [
          req.params.id,
          learner_id,
          isNonEmpty(parent_notes) ? parent_notes.trim() : 'Completed homework uploaded via Parent Portal',
          isNonEmpty(submission_file_url) ? submission_file_url.trim() : null
        ]
      );
      return res.status(201).json(result.rows[0]);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.patch(
    '/api/homework/submissions/:subId/review',
    authenticate,
    requireRole('teacher', 'admin'),
    validateUuidParam('subId'),
    async (req, res) => {
      const { teacher_feedback } = req.body || {};
      if (!isNonEmpty(teacher_feedback)) {
        return res.status(400).json({ error: 'Please enter feedback before marking as reviewed.' });
      }

      try {
        const result = await pool.query(
          `UPDATE homework_submissions
           SET teacher_feedback = $1, status = 'reviewed', reviewed_at = CURRENT_TIMESTAMP
           WHERE id = $2
           RETURNING *`,
          [teacher_feedback.trim(), req.params.subId]
        );
        if (result.rowCount === 0) {
          return res.status(404).json({ error: 'Submission not found.' });
        }
        return res.json(result.rows[0]);
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }
  );

  // 4. PARENT - TEACHER MESSAGING
  app.get('/api/messages', authenticate, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT m.*,
                s.full_name AS sender_name, s.role AS sender_role,
                r.full_name AS receiver_name,
                l.full_name AS learner_name
         FROM messages m
         JOIN users s ON m.sender_id = s.id
         JOIN users r ON m.receiver_id = r.id
         LEFT JOIN learners l ON m.learner_id = l.id
         WHERE m.sender_id = $1 OR m.receiver_id = $1 OR $2 = 'admin'
         ORDER BY m.sent_at DESC`,
        [req.user.id, req.user.role]
      );

      const contacts = req.user.role === 'parent'
        ? await pool.query(
            `SELECT id, full_name, role, assigned_grade
             FROM users
             WHERE id != $1 AND role IN ('teacher', 'admin')
             ORDER BY role ASC, full_name ASC`,
            [req.user.id]
          )
        : await pool.query(
            `SELECT id, full_name, role, assigned_grade
             FROM users
             WHERE id != $1
             ORDER BY role ASC, full_name ASC`,
            [req.user.id]
          );

      const unreadCount = result.rows.filter(
        (m) => m.receiver_id === req.user.id && !m.is_read
      ).length;

      return res.json({ messages: result.rows, contacts: contacts.rows, unreadCount });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/messages', authenticate, async (req, res) => {
    const { receiver_id, learner_id, subject, body } = req.body || {};
    if (!UUID_RE.test(receiver_id || '')) {
      return res.status(400).json({ error: 'Please select a valid recipient.' });
    }
    if (receiver_id === req.user.id) {
      return res.status(400).json({ error: 'You cannot send a message to yourself.' });
    }
    if (!isNonEmpty(body)) {
      return res.status(400).json({ error: 'Please enter a message before sending.' });
    }

    try {
      const receiverRes = await pool.query('SELECT id, role FROM users WHERE id = $1', [receiver_id]);
      if (receiverRes.rowCount === 0) {
        return res.status(404).json({ error: 'Recipient not found.' });
      }
      if (req.user.role === 'parent' && receiverRes.rows[0].role === 'parent') {
        return res.status(403).json({ error: 'Parents can only message teachers and the school office.' });
      }

      let verifiedLearnerId = null;
      if (isNonEmpty(learner_id)) {
        if (!UUID_RE.test(learner_id)) {
          return res.status(400).json({ error: 'Invalid learner selection.' });
        }
        if (req.user.role === 'parent') {
          const ownLearner = await pool.query(
            'SELECT id FROM learners WHERE id = $1 AND parent_id = $2',
            [learner_id, req.user.id]
          );
          if (ownLearner.rowCount === 0) {
            return res.status(403).json({ error: 'Invalid learner selection.' });
          }
        }
        verifiedLearnerId = learner_id;
      }

      const result = await pool.query(
        `INSERT INTO messages (sender_id, receiver_id, learner_id, subject, body)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [
          req.user.id,
          receiver_id,
          verifiedLearnerId,
          isNonEmpty(subject) ? subject.trim() : 'Portal Message',
          body.trim()
        ]
      );
      return res.status(201).json(result.rows[0]);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/messages/:id/read', authenticate, validateUuidParam('id'), async (req, res) => {
    try {
      const msgRes = await pool.query('SELECT id, receiver_id FROM messages WHERE id = $1', [req.params.id]);
      if (msgRes.rowCount === 0) {
        return res.status(404).json({ error: 'Message not found.' });
      }
      if (msgRes.rows[0].receiver_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'You cannot mark another user’s message as read.' });
      }
      const updated = await pool.query(
        'UPDATE messages SET is_read = TRUE WHERE id = $1 RETURNING *',
        [req.params.id]
      );
      return res.json(updated.rows[0]);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // 5. LEARNERS & FEE STATEMENTS + POP
  app.get('/api/portal-overview', authenticate, async (req, res) => {
    try {
      const learnersQuery = req.user.role === 'parent'
        ? await pool.query('SELECT * FROM learners WHERE parent_id = $1 ORDER BY created_at ASC', [req.user.id])
        : await pool.query(
            `SELECT l.*, u.full_name AS parent_name, u.phone AS parent_phone, u.email AS parent_email
             FROM learners l
             JOIN users u ON l.parent_id = u.id
             ORDER BY l.grade ASC, l.full_name ASC`
          );

      let feesRows = [];
      if (req.user.role === 'parent') {
        const fees = await pool.query(
          `SELECT f.*, l.full_name AS learner_name, l.student_number, l.grade
           FROM fee_records f
           JOIN learners l ON f.learner_id = l.id
           WHERE l.parent_id = $1
           ORDER BY f.updated_at DESC`,
          [req.user.id]
        );
        feesRows = fees.rows;
      } else if (req.user.role === 'admin') {
        const fees = await pool.query(
          `SELECT f.*, l.full_name AS learner_name, l.student_number, l.grade
           FROM fee_records f
           JOIN learners l ON f.learner_id = l.id
           ORDER BY f.updated_at DESC`
        );
        feesRows = fees.rows;
      }

      return res.json({ learners: learnersQuery.rows, fees: feesRows });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/fees', authenticate, requireRole('admin'), async (req, res) => {
    const { learner_id, billing_month, amount_due } = req.body || {};
    if (!isNonEmpty(billing_month)) {
      return res.status(400).json({ error: 'Please specify a billing month (e.g. January 2027).' });
    }

    const monthLabel = billing_month.trim();
    const monthCode = monthLabel.slice(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, '') || 'FEE';

    try {
      if (learner_id === 'all') {
        const learners = await pool.query('SELECT id, student_number, grade, aftercare_enrolled FROM learners');
        const created = [];
        for (const l of learners.rows) {
          const existing = await pool.query(
            'SELECT 1 FROM fee_records WHERE learner_id = $1 AND LOWER(billing_month) = LOWER($2)',
            [l.id, monthLabel]
          );
          if (existing.rowCount > 0) continue;
          const due = tuitionForGrade(l.grade, l.aftercare_enrolled);
          const ins = await pool.query(
            `INSERT INTO fee_records (learner_id, billing_month, amount_due, amount_paid, payment_reference, status)
             VALUES ($1, $2, $3, 0.00, $4, 'unpaid') RETURNING *`,
            [l.id, monthLabel, due, `${l.student_number}-${monthCode}`]
          );
          created.push(ins.rows[0]);
        }
        return res.status(201).json({ createdCount: created.length, records: created });
      }

      if (!UUID_RE.test(learner_id || '')) {
        return res.status(400).json({ error: 'Please select a valid learner.' });
      }
      const learnerRes = await pool.query(
        'SELECT id, student_number, grade, aftercare_enrolled FROM learners WHERE id = $1',
        [learner_id]
      );
      if (learnerRes.rowCount === 0) {
        return res.status(404).json({ error: 'Learner not found.' });
      }
      const learner = learnerRes.rows[0];

      const existing = await pool.query(
        'SELECT 1 FROM fee_records WHERE learner_id = $1 AND LOWER(billing_month) = LOWER($2)',
        [learner.id, monthLabel]
      );
      if (existing.rowCount > 0) {
        return res.status(409).json({ error: `A fee statement for ${monthLabel} already exists for this learner.` });
      }

      const parsedAmount = amount_due !== undefined && amount_due !== '' ? Number(amount_due) : tuitionForGrade(learner.grade, learner.aftercare_enrolled);
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        return res.status(400).json({ error: 'Amount due must be a positive number.' });
      }

      const result = await pool.query(
        `INSERT INTO fee_records (learner_id, billing_month, amount_due, amount_paid, payment_reference, status)
         VALUES ($1, $2, $3, 0.00, $4, 'unpaid') RETURNING *`,
        [learner.id, monthLabel, parsedAmount, `${learner.student_number}-${monthCode}`]
      );
      return res.status(201).json(result.rows[0]);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/fees/:id/upload-pop', authenticate, requireRole('parent', 'admin'), validateUuidParam('id'), async (req, res) => {
    const { pop_file_url, payment_reference } = req.body || {};
    if (!isNonEmpty(pop_file_url)) {
      return res.status(400).json({ error: 'Please upload a proof of payment file (PDF or photo).' });
    }

    try {
      const feeRes = await pool.query(
        `SELECT f.*, l.parent_id
         FROM fee_records f
         JOIN learners l ON f.learner_id = l.id
         WHERE f.id = $1`,
        [req.params.id]
      );
      if (feeRes.rowCount === 0) {
        return res.status(404).json({ error: 'Fee statement not found.' });
      }
      const fee = feeRes.rows[0];
      if (req.user.role === 'parent' && fee.parent_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only upload proof of payment for your own child’s fees.' });
      }
      if (fee.status === 'paid') {
        return res.status(400).json({ error: 'This fee statement is already marked as paid.' });
      }

      const result = await pool.query(
        `UPDATE fee_records
         SET status = 'pending_verification',
             pop_file_url = $1,
             payment_reference = COALESCE(NULLIF($2, ''), payment_reference),
             verification_note = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $3 RETURNING *`,
        [pop_file_url.trim(), isNonEmpty(payment_reference) ? payment_reference.trim() : '', req.params.id]
      );
      return res.json(result.rows[0]);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/fees/:id/verify', authenticate, requireRole('admin'), validateUuidParam('id'), async (req, res) => {
    const { action = 'approve', note } = req.body || {};
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'Invalid verification action.' });
    }

    try {
      const result = action === 'reject'
        ? await pool.query(
            `UPDATE fee_records
             SET status = 'unpaid',
                 amount_paid = 0.00,
                 verification_note = $1,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $2 RETURNING *`,
            [isNonEmpty(note) ? note.trim() : 'Receipt could not be verified. Please re-upload a clear POP.', req.params.id]
          )
        : await pool.query(
            `UPDATE fee_records
             SET status = 'paid',
                 amount_paid = amount_due,
                 verification_note = NULL,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 RETURNING *`,
            [req.params.id]
          );

      if (result.rowCount === 0) {
        return res.status(404).json({ error: 'Fee statement not found.' });
      }
      return res.json(result.rows[0]);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // 6. SIMULATED AI PARENT ASSISTANT (With Optional Free Gemini API Upgrade)
  app.post('/api/ai-assistant', async (req, res) => {
    const { message } = req.body || {};
    const query = (typeof message === 'string' ? message : '').toLowerCase().trim();

    try {
      const faqs = await pool.query('SELECT * FROM school_faq');

      if (geminiApiKey && query) {
        try {
          const context = faqs.rows.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join('\n\n');
          const geminiRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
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
        } catch {
          // Fall back seamlessly to local FAQ matching if Gemini call fails
        }
      }

      let bestMatch = null;
      let highestScore = 0;

      if (query) {
        const words = query.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
        for (const item of faqs.rows) {
          const keywords = item.keywords.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean);
          let score = 0;
          for (const kw of keywords) {
            if (query.includes(kw)) score += 2;
          }
          const questionLower = item.question.toLowerCase();
          for (const w of words) {
            if (questionLower.includes(w)) score += 1;
          }
          if (score > highestScore) {
            highestScore = score;
            bestMatch = item;
          }
        }
      }

      if (bestMatch && highestScore > 0) {
        return res.json({ reply: bestMatch.answer, category: bestMatch.category, mode: 'simulation' });
      }

      return res.json({
        reply: "Sawubona / Hello! I'm the Playing Penguins Parent Assistant. I can help with school & aftercare hours (06:00–17:00), Grade RR–7 registration requirements, 2027 school fees, uniforms, or location & contact details. What would you like to check?",
        mode: 'simulation'
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  return app;
}

module.exports = { createApp, VALID_GRADES, tuitionForGrade };
