import React, { useState, useEffect } from 'react';
import './styles.css';

const API = 'http://localhost:5000/api';

const GRADES = [
  'Grade RR', 'Grade R', 'Grade 1', 'Grade 2',
  'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7'
];

export default function App() {
  const [view, setView] = useState('home');
  const [token, setToken] = useState(localStorage.getItem('pp_token') || '');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('pp_user') || 'null'));
  const [portalTab, setPortalTab] = useState('homework');

  const [overview, setOverview] = useState({ learners: [], fees: [] });
  const [lms, setLms] = useState({ homework: [], submissions: [] });
  const [comms, setComms] = useState({ messages: [], contacts: [] });
  const [admissions, setAdmissions] = useState([]);

  const [applyForm, setApplyForm] = useState({
    learner_first_name: '',
    learner_last_name: '',
    date_of_birth: '',
    applying_grade: 'Grade R',
    requires_aftercare: true,
    parent_full_name: '',
    parent_id_number: '',
    parent_phone: '',
    parent_email: '',
    residential_address: '',
    medical_notes: '',
    popia_consent: false
  });
  const [applySuccess, setApplySuccess] = useState('');

  const [hwForm, setHwForm] = useState({
    grade: 'Grade 1',
    subject: 'Mathematics',
    title: '',
    instructions: '',
    due_date: ''
  });

  const [msgForm, setMsgForm] = useState({ receiver_id: '', subject: '', body: '' });

  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([
    {
      sender: 'ai',
      text: 'Sawubona! Ask me about school hours (06:00–17:00), Grade RR–7 registration, school fees, or uniforms.'
    }
  ]);

  async function demoLogin(email) {
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Demo1234!' })
    });
    const data = await res.json();
    if (data.token) {
      localStorage.setItem('pp_token', data.token);
      localStorage.setItem('pp_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      setView('portal');
    }
  }

  function logout() {
    localStorage.removeItem('pp_token');
    localStorage.removeItem('pp_user');
    setToken('');
    setUser(null);
    setView('home');
  }

  async function loadPortalData() {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    const [ovRes, hwRes, msgRes, admRes] = await Promise.all([
      fetch(`${API}/portal-overview`, { headers }),
      fetch(`${API}/homework`, { headers }),
      fetch(`${API}/messages`, { headers }),
      fetch(`${API}/admissions`, { headers })
    ]);
    setOverview(await ovRes.json());
    setLms(await hwRes.json());
    const msgData = await msgRes.json();
    setComms(msgData);
    if (msgData.contacts?.length && !msgForm.receiver_id) {
      setMsgForm((prev) => ({ ...prev, receiver_id: msgData.contacts[0].id }));
    }
    setAdmissions(await admRes.json());
  }

  useEffect(() => {
    if (token && view === 'portal') loadPortalData();
  }, [token, view]);

  async function handleApplySubmit(e) {
    e.preventDefault();
    const res = await fetch(`${API}/admissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(applyForm)
    });
    const data = await res.json();
    if (res.ok) {
      setApplySuccess('Application received! The Principal can now view and approve it inside the Admin Portal.');
    } else {
      alert(data.error);
    }
  }

  async function handleCreateHomework(e) {
    e.preventDefault();
    await fetch(`${API}/homework`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(hwForm)
    });
    setHwForm({ grade: 'Grade 1', subject: 'Mathematics', title: '', instructions: '', due_date: '' });
    loadPortalData();
  }

  async function handleParentSubmitHomework(homeworkId) {
    const learnerId = overview.learners?.[0]?.id;
    if (!learnerId) return alert('No learner linked to this demo parent.');
    const note = prompt('Add a short note for the teacher:');
    if (note === null) return;
    await fetch(`${API}/homework/${homeworkId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        learner_id: learnerId,
        parent_notes: note || 'Homework photo uploaded via Parent Portal',
        submission_file_url: 'completed_worksheet_photo.jpg'
      })
    });
    loadPortalData();
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    if (!msgForm.body.trim()) return;
    await fetch(`${API}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(msgForm)
    });
    setMsgForm((prev) => ({ ...prev, subject: '', body: '' }));
    loadPortalData();
  }

  async function handlePopAction(feeId, isAdmin) {
    const endpoint = isAdmin ? `${API}/fees/${feeId}/verify` : `${API}/fees/${feeId}/upload-pop`;
    const method = isAdmin ? 'PATCH' : 'POST';
    await fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ pop_file_url: 'FNB_EFT_POP_Receipt.pdf' })
    });
    loadPortalData();
  }

  async function handleAdmissionDecision(id, status) {
    await fetch(`${API}/admissions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status })
    });
    loadPortalData();
  }

  async function handleAskAi(e) {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const question = chatInput;
    setChatHistory((prev) => [...prev, { sender: 'user', text: question }]);
    setChatInput('');

    const res = await fetch(`${API}/ai-assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: question })
    });
    const data = await res.json();
    setChatHistory((prev) => [...prev, { sender: 'ai', text: data.reply }]);
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="container header-inner">
          <div className="brand" onClick={() => setView('home')}>
            <span className="brand-icon">🐧</span>
            <div>
              <h1 className="brand-title">Playing Penguins Primary School</h1>
              <p className="brand-subtitle">Mshadza Trust, Phola • Grade RR – Grade 7</p>
            </div>
          </div>

          <nav className="nav-group">
            <button
              className={`btn btn-sm ${view === 'home' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setView('home')}
            >
              Home
            </button>
            <button
              className={`btn btn-sm ${view === 'apply' ? 'btn-teal' : 'btn-primary'}`}
              onClick={() => setView('apply')}
            >
              Online Signup
            </button>
            {user ? (
              <>
                <button
                  className={`btn btn-sm ${view === 'portal' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setView('portal')}
                >
                  Portal ({user.role})
                </button>
                <button className="btn btn-sm btn-secondary" onClick={logout}>
                  Logout
                </button>
              </>
            ) : (
              <button className="btn btn-sm btn-teal" onClick={() => demoLogin('parent@demo.co.za')}>
                Parent Portal
              </button>
            )}
          </nav>
        </div>

        <div className="demo-bar">
          <div className="container demo-bar-inner">
            <span><strong>Demo Switcher:</strong> Test any role immediately</span>
            <div className="demo-links">
              <button className="link-btn" onClick={() => demoLogin('parent@demo.co.za')}>
                Parent (Mrs. Khumalo)
              </button>
              <span>•</span>
              <button className="link-btn" onClick={() => demoLogin('grade1@playingpenguins.co.za')}>
                Teacher (Miss Mokoena)
              </button>
              <span>•</span>
              <button className="link-btn" onClick={() => demoLogin('admin@playingpenguins.co.za')}>
                Principal (Mrs. Nkosi)
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="container">
          {view === 'home' && (
            <div>
              <section className="hero-card">
                <span className="hero-badge">2027 Admissions Open • Phola, Hazyview</span>
                <h2 className="hero-title">Nurturing Bright Young Minds from Grade RR to Grade 7.</h2>
                <p className="hero-text">
                  Safe primary and early-learning education in Mshadza Trust with full-day care from <strong>06:00 to 17:00</strong>, homework tracking, fee statements, and direct teacher messages.
                </p>
                <div className="hero-actions">
                  <button className="btn btn-teal" onClick={() => setView('apply')}>
                    Apply Online for 2027
                  </button>
                  <button className="btn btn-secondary" onClick={() => setChatOpen(true)}>
                    Ask Parent Assistant
                  </button>
                </div>
              </section>

              <section className="grid-3">
                <div className="card">
                  <h3>06:00 – 17:00 Care</h3>
                  <p className="muted">
                    Early morning drop-off and afternoon care suited to working parents commuting around Hazyview and Mbombela.
                  </p>
                </div>
                <div className="card">
                  <h3>Grade RR – Grade 7</h3>
                  <p className="muted">
                    Structured foundation and intermediate phase learning in a disciplined, supportive school environment.
                  </p>
                </div>
                <div className="card">
                  <h3>Parent Portal & LMS</h3>
                  <p className="muted">
                    Check homework tasks, upload completed sheets, track fee balances, and message teachers from your phone.
                  </p>
                </div>
              </section>
            </div>
          )}

          {view === 'apply' && (
            <div className="card card-narrow">
              <h2>Learner Online Registration Form</h2>
              <p className="muted">Complete this form to apply for Grade RR – Grade 7.</p>

              {applySuccess ? (
                <div className="success-box">
                  <p><strong>{applySuccess}</strong></p>
                  <button className="btn btn-sm btn-teal" onClick={() => demoLogin('admin@playingpenguins.co.za')}>
                    Open Principal Admissions View
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplySubmit} className="stack-sm">
                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Learner First Name *</label>
                      <input
                        required
                        className="input"
                        value={applyForm.learner_first_name}
                        onChange={(e) => setApplyForm({ ...applyForm, learner_first_name: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Learner Surname *</label>
                      <input
                        required
                        className="input"
                        value={applyForm.learner_last_name}
                        onChange={(e) => setApplyForm({ ...applyForm, learner_last_name: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Date of Birth *</label>
                      <input
                        required
                        type="date"
                        className="input"
                        value={applyForm.date_of_birth}
                        onChange={(e) => setApplyForm({ ...applyForm, date_of_birth: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Applying for Grade *</label>
                      <select
                        className="select"
                        value={applyForm.applying_grade}
                        onChange={(e) => setApplyForm({ ...applyForm, applying_grade: e.target.value })}
                      >
                        {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </div>
                  </div>

                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={applyForm.requires_aftercare}
                      onChange={(e) => setApplyForm({ ...applyForm, requires_aftercare: e.target.checked })}
                    />
                    <span>Include Afternoon Care until 17:00 (+R100/month)</span>
                  </label>

                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Parent / Guardian Full Name *</label>
                      <input
                        required
                        className="input"
                        value={applyForm.parent_full_name}
                        onChange={(e) => setApplyForm({ ...applyForm, parent_full_name: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Parent SA ID Number *</label>
                      <input
                        required
                        maxLength={13}
                        className="input"
                        value={applyForm.parent_id_number}
                        onChange={(e) => setApplyForm({ ...applyForm, parent_id_number: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Cellphone / WhatsApp *</label>
                      <input
                        required
                        className="input"
                        value={applyForm.parent_phone}
                        onChange={(e) => setApplyForm({ ...applyForm, parent_phone: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Email Address</label>
                      <input
                        type="email"
                        className="input"
                        value={applyForm.parent_email}
                        onChange={(e) => setApplyForm({ ...applyForm, parent_email: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Residential Address (Phola / Hazyview) *</label>
                    <input
                      required
                      className="input"
                      value={applyForm.residential_address}
                      onChange={(e) => setApplyForm({ ...applyForm, residential_address: e.target.value })}
                    />
                  </div>

                  <label className="checkbox-row">
                    <input
                      required
                      type="checkbox"
                      checked={applyForm.popia_consent}
                      onChange={(e) => setApplyForm({ ...applyForm, popia_consent: e.target.checked })}
                    />
                    <span>
                      <strong>POPIA Consent:</strong> I consent to Playing Penguins Primary School storing my child’s and my contact details for admissions, academic records, and school communication.
                    </span>
                  </label>

                  <button type="submit" className="btn btn-primary btn-full">
                    Submit Registration Application
                  </button>
                </form>
              )}
            </div>
          )}

          {view === 'portal' && user && (
            <div className="stack-md">
              <div className="card row-between">
                <div>
                  <span className="badge badge-blue">{user.role}</span>
                  <h2>Welcome, {user.full_name}</h2>
                  {overview.learners?.length > 0 && (
                    <p className="muted">
                      Learners: {overview.learners.map((l) => `${l.full_name} (${l.grade} • ${l.student_number})`).join(' | ')}
                    </p>
                  )}
                </div>

                <div className="nav-group">
                  <button
                    className={`btn btn-sm ${portalTab === 'homework' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPortalTab('homework')}
                  >
                    Homework & LMS
                  </button>
                  <button
                    className={`btn btn-sm ${portalTab === 'messages' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPortalTab('messages')}
                  >
                    Messages
                  </button>
                  <button
                    className={`btn btn-sm ${portalTab === 'fees' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPortalTab('fees')}
                  >
                    Fees & POP
                  </button>
                  {user.role === 'admin' && (
                    <button
                      className={`btn btn-sm ${portalTab === 'admissions' ? 'btn-teal' : 'btn-secondary'}`}
                      onClick={() => setPortalTab('admissions')}
                    >
                      Admissions ({admissions.filter((a) => a.status === 'pending').length})
                    </button>
                  )}
                </div>
              </div>

              {portalTab === 'homework' && (
                <div className="grid-main-side">
                  <div className="stack-sm">
                    <h3>Assigned Homework</h3>
                    {lms.homework?.map((item) => (
                      <div key={item.id} className="card">
                        <div className="row-between">
                          <span className="badge badge-blue">{item.grade} • {item.subject}</span>
                          <span className="muted">Due: {new Date(item.due_date).toLocaleDateString()}</span>
                        </div>
                        <h4>{item.title}</h4>
                        <p className="muted">{item.instructions}</p>
                        <div className="row-between">
                          <span className="muted">Teacher: {item.teacher_name}</span>
                          {user.role === 'parent' && (
                            <button className="btn btn-sm btn-teal" onClick={() => handleParentSubmitHomework(item.id)}>
                              Upload Completed Work
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="stack-md">
                    {(user.role === 'teacher' || user.role === 'admin') && (
                      <form onSubmit={handleCreateHomework} className="card">
                        <h4>Post New Homework</h4>
                        <div className="form-group">
                          <select
                            className="select"
                            value={hwForm.grade}
                            onChange={(e) => setHwForm({ ...hwForm, grade: e.target.value })}
                          >
                            {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                          </select>
                        </div>
                        <div className="form-group">
                          <input
                            required
                            placeholder="Subject (e.g., Mathematics)"
                            className="input"
                            value={hwForm.subject}
                            onChange={(e) => setHwForm({ ...hwForm, subject: e.target.value })}
                          />
                        </div>
                        <div className="form-group">
                          <input
                            required
                            placeholder="Homework title"
                            className="input"
                            value={hwForm.title}
                            onChange={(e) => setHwForm({ ...hwForm, title: e.target.value })}
                          />
                        </div>
                        <div className="form-group">
                          <textarea
                            required
                            rows={3}
                            placeholder="Instructions for parents..."
                            className="textarea"
                            value={hwForm.instructions}
                            onChange={(e) => setHwForm({ ...hwForm, instructions: e.target.value })}
                          />
                        </div>
                        <div className="form-group">
                          <input
                            required
                            type="date"
                            className="input"
                            value={hwForm.due_date}
                            onChange={(e) => setHwForm({ ...hwForm, due_date: e.target.value })}
                          />
                        </div>
                        <button type="submit" className="btn btn-primary btn-full">Publish Homework</button>
                      </form>
                    )}

                    <div className="card">
                      <h4>Parent Uploads ({lms.submissions?.length || 0})</h4>
                      {lms.submissions?.length === 0 ? (
                        <p className="muted">No homework uploads yet.</p>
                      ) : (
                        <div className="stack-sm">
                          {lms.submissions.map((s) => (
                            <div key={s.id} className="notice-box">
                              <strong>{s.learner_name} ({s.grade})</strong>
                              <p>{s.parent_notes}</p>
                              <span>File: {s.submission_file_url}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {portalTab === 'messages' && (
                <div className="grid-main-side">
                  <form onSubmit={handleSendMessage} className="card">
                    <h3>New Direct Message</h3>
                    <p className="notice-box">
                      Quiet hours apply after 17:00. Teachers reply during school hours (07:00–16:30).
                    </p>
                    <div className="form-group">
                      <label className="form-label">Recipient</label>
                      <select
                        className="select"
                        value={msgForm.receiver_id}
                        onChange={(e) => setMsgForm({ ...msgForm, receiver_id: e.target.value })}
                      >
                        {comms.contacts?.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.full_name} ({c.assigned_grade || c.role})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <input
                        placeholder="Subject"
                        className="input"
                        value={msgForm.subject}
                        onChange={(e) => setMsgForm({ ...msgForm, subject: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <textarea
                        required
                        rows={4}
                        placeholder="Write your message..."
                        className="textarea"
                        value={msgForm.body}
                        onChange={(e) => setMsgForm({ ...msgForm, body: e.target.value })}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary btn-full">Send Message</button>
                  </form>

                  <div className="stack-sm">
                    <h3>Message History</h3>
                    {comms.messages?.map((m) => (
                      <div key={m.id} className="card">
                        <div className="row-between">
                          <span className="muted"><strong>{m.sender_name}</strong> to {m.receiver_name}</span>
                          <span className="muted">{new Date(m.sent_at).toLocaleString()}</span>
                        </div>
                        <h4>{m.subject}</h4>
                        <p>{m.body}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {portalTab === 'fees' && (
                <div className="card">
                  <h3>School Fee Statements & Proof of Payment</h3>
                  <p className="muted">Use your learner’s Student Number as EFT reference.</p>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Learner</th>
                          <th>Month</th>
                          <th>Reference</th>
                          <th>Amount Due</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.fees?.map((f) => (
                          <tr key={f.id}>
                            <td>{f.learner_name} ({f.grade})</td>
                            <td>{f.billing_month}</td>
                            <td><code>{f.payment_reference}</code></td>
                            <td>R {f.amount_due}</td>
                            <td>
                              <span className={`badge ${
                                f.status === 'paid' ? 'badge-paid' :
                                f.status === 'pending_verification' ? 'badge-pending' :
                                'badge-unpaid'
                              }`}>
                                {f.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td>
                              {f.status === 'unpaid' && user.role === 'parent' && (
                                <button className="btn btn-sm btn-primary" onClick={() => handlePopAction(f.id, false)}>
                                  Upload POP
                                </button>
                              )}
                              {f.status === 'pending_verification' && user.role === 'admin' && (
                                <button className="btn btn-sm btn-teal" onClick={() => handlePopAction(f.id, true)}>
                                  Verify Receipt
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {portalTab === 'admissions' && user.role === 'admin' && (
                <div className="stack-sm">
                  <h3>Online Registration Applications</h3>
                  {admissions.map((a) => (
                    <div key={a.id} className="card row-between">
                      <div>
                        <h4>{a.learner_first_name} {a.learner_last_name} — {a.applying_grade}</h4>
                        <p className="muted">
                          Parent: {a.parent_full_name} ({a.parent_phone}) • Address: {a.residential_address}
                        </p>
                        <p className="muted">
                          Aftercare: {a.requires_aftercare ? 'Yes (until 17:00)' : 'No'} • POPIA Signed: Yes
                        </p>
                      </div>
                      <div className="nav-group">
                        <span className="badge badge-pending">{a.status}</span>
                        {a.status === 'pending' && (
                          <>
                            <button className="btn btn-sm btn-teal" onClick={() => handleAdmissionDecision(a.id, 'approved')}>
                              Approve
                            </button>
                            <button className="btn btn-sm btn-danger" onClick={() => handleAdmissionDecision(a.id, 'declined')}>
                              Decline
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <div className="ai-widget">
        {chatOpen ? (
          <div className="ai-panel">
            <div className="ai-header">
              <div>
                <strong>Penguin Parent Assistant</strong>
                <div className="brand-subtitle">Hours, fees, uniforms & Grade RR–7</div>
              </div>
              <button className="btn-ghost" onClick={() => setChatOpen(false)}>✕</button>
            </div>

            <div className="ai-messages">
              {chatHistory.map((m, idx) => (
                <div key={idx} className={`ai-bubble ${m.sender === 'user' ? 'ai-bubble-user' : 'ai-bubble-ai'}`}>
                  {m.text}
                </div>
              ))}
            </div>

            <form onSubmit={handleAskAi} className="ai-form">
              <input
                className="input"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask about fees, hours, uniform..."
              />
              <button type="submit" className="btn btn-sm btn-primary">Send</button>
            </form>
          </div>
        ) : (
          <button className="ai-fab" onClick={() => setChatOpen(true)}>
            <span>🐧</span> Ask School AI
          </button>
        )}
      </div>
    </div>
  );
}