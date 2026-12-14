const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { Pool } = require('pg');
const { createApp } = require('../app');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-uploads-'));

let server;
let baseUrl;

// 1x1 transparent PNG in base64
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

const created = {
  admissionIds: [],
  userIds: [],
  learnerIds: [],
  homeworkIds: []
};

async function api(route, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, data: json };
}

test.before(async () => {
  const app = createApp({
    pool,
    jwtSecret: process.env.JWT_SECRET || 'test_secret',
    uploadsDir
  });
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api`;
      resolve();
    });
  });
});

test.after(async () => {
  // Clean up records created during test run
  for (const hwId of created.homeworkIds) {
    await pool.query('DELETE FROM homework WHERE id = $1', [hwId]).catch(() => {});
  }
  for (const admId of created.admissionIds) {
    await pool.query('DELETE FROM admissions WHERE id = $1', [admId]).catch(() => {});
  }
  for (const learnerId of created.learnerIds) {
    await pool.query('DELETE FROM learners WHERE id = $1', [learnerId]).catch(() => {});
  }
  for (const userId of created.userIds) {
    await pool.query('DELETE FROM users WHERE id = $1', [userId]).catch(() => {});
  }

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await pool.end();
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

test('health endpoint reports connected database', async () => {
  const res = await api('/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.ok, true);
  assert.equal(res.data.db, 'connected');
});

test('authentication, role guards, and full portal workflows', async () => {
  // 1. Login validation & demo logins
  const badLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'parent@demo.co.za', password: 'wrong' }
  });
  assert.equal(badLogin.status, 401);

  const parentLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'parent@demo.co.za', password: 'Demo1234!' }
  });
  assert.equal(parentLogin.status, 200);
  const parentToken = parentLogin.data.token;

  const teacherLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'grade1@tumblewing.example', password: 'Demo1234!' }
  });
  assert.equal(teacherLogin.status, 200);
  const teacherToken = teacherLogin.data.token;

  const teacherRLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'grader@tumblewing.example', password: 'Demo1234!' }
  });
  assert.equal(teacherRLogin.status, 200);
  const teacherRToken = teacherRLogin.data.token;

  const adminLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'admin@tumblewing.example', password: 'Demo1234!' }
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  // 2. RBAC enforcement for parents
  const parentAdmList = await api('/admissions', { token: parentToken });
  assert.equal(parentAdmList.status, 403);

  const parentPostHw = await api('/homework', {
    method: 'POST',
    token: parentToken,
    body: {
      grade: 'Grade 1',
      subject: 'Math',
      title: 'Unauthorized',
      instructions: 'Test',
      due_date: '2027-02-01'
    }
  });
  assert.equal(parentPostHw.status, 403);

  const parentCreateFee = await api('/fees', {
    method: 'POST',
    token: parentToken,
    body: { learner_id: 'all', billing_month: 'Test Month' }
  });
  assert.equal(parentCreateFee.status, 403);

  // Teachers should not see fees
  const teacherOverview = await api('/portal-overview', { token: teacherToken });
  assert.equal(teacherOverview.status, 200);
  assert.deepEqual(teacherOverview.data.fees, []);

  // 3. File upload validation & authenticated retrieval
  const badUpload = await api('/uploads', {
    method: 'POST',
    token: parentToken,
    body: { fileName: 'script.exe', mimeType: 'application/x-msdownload', dataBase64: TINY_PNG_BASE64 }
  });
  assert.equal(badUpload.status, 400);

  const goodUpload = await api('/uploads', {
    method: 'POST',
    token: parentToken,
    body: { fileName: 'worksheet.png', mimeType: 'image/png', dataBase64: TINY_PNG_BASE64 }
  });
  assert.equal(goodUpload.status, 201);
  assert.match(goodUpload.data.url, /^\/api\/uploads\/[a-f0-9-]+\.png$/);

  const storedName = goodUpload.data.storedName;
  const unauthFile = await api(`/uploads/${storedName}`);
  assert.equal(unauthFile.status, 401);

  const authFile = await api(`/uploads/${storedName}`, { token: teacherToken });
  assert.equal(authFile.status, 200);
  assert.equal(authFile.headers.get('content-type'), 'image/png');

  const traversal = await api('/uploads/..%2Findex.js', { token: adminToken });
  assert.equal(traversal.status, 404);

  // 4. Admissions validation + Approve & Enroll transaction
  const invalidAdm = await api('/admissions', {
    method: 'POST',
    body: {
      learner_first_name: 'Thabo',
      learner_last_name: 'Mokoena',
      date_of_birth: '2020-02-10',
      applying_grade: 'Grade 1',
      parent_full_name: 'Mrs. Mokoena',
      parent_id_number: '1234',
      parent_phone: '082 111 2222',
      residential_address: 'Exampleville',
      popia_consent: true
    }
  });
  assert.equal(invalidAdm.status, 400);

  const uniqueEmail = `test.parent.${Date.now()}@example.com`;
  const validAdm = await api('/admissions', {
    method: 'POST',
    body: {
      learner_first_name: 'Thabo',
      learner_last_name: 'TestLearner',
      date_of_birth: '2020-02-10',
      applying_grade: 'Grade 1',
      requires_aftercare: true,
      parent_full_name: 'Mrs. Test Parent',
      parent_id_number: '8902105432081',
      parent_phone: '082 111 2222',
      parent_email: uniqueEmail,
      residential_address: '99 Sample Street, Exampleville',
      popia_consent: true
    }
  });
  assert.equal(validAdm.status, 201);
  const admId = validAdm.data.application.id;
  created.admissionIds.push(admId);

  const enrollRes = await api(`/admissions/${admId}/enroll`, {
    method: 'POST',
    token: adminToken
  });
  assert.equal(enrollRes.status, 201);
  const newLearner = enrollRes.data.learner;
  created.learnerIds.push(newLearner.id);
  assert.match(newLearner.student_number, /^PP-2027-\d+$/);
  assert.ok(enrollRes.data.parentAccount.temporaryPassword);

  // Log in as newly enrolled parent
  const newParentLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: uniqueEmail, password: enrollRes.data.parentAccount.temporaryPassword }
  });
  assert.equal(newParentLogin.status, 200);
  const newParentToken = newParentLogin.data.token;
  created.userIds.push(newParentLogin.data.user.id);

  // Verify ownership isolation: demo parent CANNOT see new parent's fee or submit for newLearner
  const demoParentOverview = await api('/portal-overview', { token: parentToken });
  assert.equal(demoParentOverview.status, 200);
  assert.equal(demoParentOverview.data.fees.some((f) => f.learner_id === newLearner.id), false);

  // 5. Homework publish -> parent submit -> teacher review -> ownership delete check
  const hwRes = await api('/homework', {
    method: 'POST',
    token: teacherToken,
    body: {
      grade: 'Grade 1',
      subject: 'English',
      title: 'Test Reading Sheet',
      instructions: 'Read aloud and upload photo.',
      due_date: '2027-02-15'
    }
  });
  assert.equal(hwRes.status, 201);
  const hwId = hwRes.data.id;
  created.homeworkIds.push(hwId);

  // Demo parent cannot submit for newLearner (not their child)
  const crossSubmit = await api(`/homework/${hwId}/submit`, {
    method: 'POST',
    token: parentToken,
    body: {
      learner_id: newLearner.id,
      parent_notes: 'Sneaky',
      submission_file_url: goodUpload.data.url
    }
  });
  assert.equal(crossSubmit.status, 403);

  // New parent submits for their own child
  const ownSubmit = await api(`/homework/${hwId}/submit`, {
    method: 'POST',
    token: newParentToken,
    body: {
      learner_id: newLearner.id,
      parent_notes: 'Done neatly!',
      submission_file_url: goodUpload.data.url
    }
  });
  assert.equal(ownSubmit.status, 201);
  const subId = ownSubmit.data.id;

  // Teacher reviews submission
  const reviewRes = await api(`/homework/submissions/${subId}/review`, {
    method: 'PATCH',
    token: teacherToken,
    body: { teacher_feedback: 'Great reading work!' }
  });
  assert.equal(reviewRes.status, 200);
  assert.equal(reviewRes.data.status, 'reviewed');
  assert.equal(reviewRes.data.teacher_feedback, 'Great reading work!');

  // Different teacher cannot delete Grade 1 teacher's homework
  const wrongDelete = await api(`/homework/${hwId}`, { method: 'DELETE', token: teacherRToken });
  assert.equal(wrongDelete.status, 403);

  // Creator teacher can delete it
  const rightDelete = await api(`/homework/${hwId}`, { method: 'DELETE', token: teacherToken });
  assert.equal(rightDelete.status, 200);

  // 6. Fees: generate monthly statement, upload POP, reject, re-upload, verify
  const feeCreate = await api('/fees', {
    method: 'POST',
    token: adminToken,
    body: { learner_id: newLearner.id, billing_month: 'January 2027' }
  });
  assert.equal(feeCreate.status, 201);
  // Grade 1 (1050) + Aftercare (100) = 1150
  assert.equal(Number(feeCreate.data.amount_due), 1150);
  const feeId = feeCreate.data.id;

  // Demo parent cannot upload POP for newLearner's fee
  const crossPop = await api(`/fees/${feeId}/upload-pop`, {
    method: 'POST',
    token: parentToken,
    body: { pop_file_url: goodUpload.data.url }
  });
  assert.equal(crossPop.status, 403);

  // New parent uploads POP
  const popUpload = await api(`/fees/${feeId}/upload-pop`, {
    method: 'POST',
    token: newParentToken,
    body: { pop_file_url: goodUpload.data.url, payment_reference: `${newLearner.student_number}-JAN` }
  });
  assert.equal(popUpload.status, 200);
  assert.equal(popUpload.data.status, 'pending_verification');

  // Parent cannot verify their own POP
  const selfVerify = await api(`/fees/${feeId}/verify`, {
    method: 'PATCH',
    token: newParentToken,
    body: { action: 'approve' }
  });
  assert.equal(selfVerify.status, 403);

  // Admin rejects blurry POP with note
  const rejectPop = await api(`/fees/${feeId}/verify`, {
    method: 'PATCH',
    token: adminToken,
    body: { action: 'reject', note: 'Blurry image' }
  });
  assert.equal(rejectPop.status, 200);
  assert.equal(rejectPop.data.status, 'unpaid');
  assert.equal(rejectPop.data.verification_note, 'Blurry image');

  // Re-upload and approve
  await api(`/fees/${feeId}/upload-pop`, {
    method: 'POST',
    token: newParentToken,
    body: { pop_file_url: goodUpload.data.url }
  });
  const approvePop = await api(`/fees/${feeId}/verify`, {
    method: 'PATCH',
    token: adminToken,
    body: { action: 'approve' }
  });
  assert.equal(approvePop.status, 200);
  assert.equal(approvePop.data.status, 'paid');
  assert.equal(Number(approvePop.data.amount_paid), 1150);

  // 7. Messages: parent -> teacher + mark as read
  const sendMsg = await api('/messages', {
    method: 'POST',
    token: newParentToken,
    body: {
      receiver_id: teacherLogin.data.user.id,
      learner_id: newLearner.id,
      subject: 'Uniform question',
      body: 'Where can we collect the golf shirt?'
    }
  });
  assert.equal(sendMsg.status, 201);
  const msgId = sendMsg.data.id;

  const markRead = await api(`/messages/${msgId}/read`, {
    method: 'PATCH',
    token: teacherToken
  });
  assert.equal(markRead.status, 200);
  assert.equal(markRead.data.is_read, true);

  // 8. AI Assistant returns updated 2027 fee answer
  const aiRes = await api('/ai-assistant', {
    method: 'POST',
    body: { message: 'How much are school fees?' }
  });
  assert.equal(aiRes.status, 200);
  assert.match(aiRes.data.reply, /R950\/month/);
});
