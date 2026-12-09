import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { request } from '../api';

const GREETING =
  'Sawubona! Ask me about school hours (06:00–17:00), Grade RR–7 registration, school fees, or uniforms.';
const SUGGESTIONS = ['School hours', 'School fees', 'Uniforms', 'How do I register?'];

export default function ChatWidget({ open, setOpen }) {
  const [history, setHistory] = useState([{ sender: 'ai', text: GREETING }]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [history, sending, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  async function ask(question) {
    const q = question.trim();
    if (!q || sending) return;
    setHistory((h) => [...h, { sender: 'user', text: q }]);
    setInput('');
    setSending(true);
    try {
      const data = await request('/ai-assistant', { method: 'POST', body: { message: q } });
      setHistory((h) => [...h, { sender: 'ai', text: data?.reply || 'Sorry, I do not have an answer for that.' }]);
    } catch {
      setHistory((h) => [
        ...h,
        {
          sender: 'ai',
          text: 'Sorry, I could not reach the school server just now. Please try again in a moment or contact the school office.'
        }
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    ask(input);
  }

  if (!open) {
    return (
      <div className="ai-widget">
        <button type="button" className="ai-fab" onClick={() => setOpen(true)}>
          <img src="/favicon.svg" alt="" width="24" height="24" /> Ask the school
        </button>
      </div>
    );
  }

  return (
    <div className="ai-widget">
      <section
        className="ai-panel"
        aria-label="Penguin Parent Assistant"
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      >
        <div className="ai-header">
          <div>
            <strong>Penguin Parent Assistant</strong>
            <div className="ai-sub">Hours, fees, uniforms &amp; Grade RR–7</div>
          </div>
          <button type="button" className="ai-close" aria-label="Close chat" onClick={() => setOpen(false)}>
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <div className="ai-messages" role="log" aria-live="polite">
          {history.map((m, i) => (
            <div key={i} className={`ai-bubble ${m.sender === 'user' ? 'ai-bubble-user' : 'ai-bubble-ai'}`}>
              {m.text}
            </div>
          ))}
          {sending && <div className="ai-bubble ai-bubble-ai ai-typing">Typing…</div>}
          <div ref={endRef} />
        </div>

        {history.length === 1 && (
          <div className="ai-suggestions">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" className="chip-btn" onClick={() => ask(s)}>
                {s}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="ai-form">
          <label className="sr-only" htmlFor="chat-input">Your question</label>
          <input
            id="chat-input"
            ref={inputRef}
            className="input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about fees, hours, uniform…"
            autoComplete="off"
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={sending || !input.trim()}>
            Send
          </button>
        </form>
      </section>
    </div>
  );
}
