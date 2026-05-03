import { useState, useRef, useEffect } from 'react';
import { chatWithData } from '../api/client';
import toast from 'react-hot-toast';

const QUICK_Q = [
  'Which column has the most nulls?',
  'Are there any class imbalance issues?',
  'Summarize the data quality',
  'What columns have outliers?',
];

export default function ChatPanel({ sessionId }) {
  const [messages, setMessages] = useState([{ role: 'assistant', text: 'Hi! Ask me anything about your dataset.' }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef();

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = async (q) => {
    const question = q || input.trim();
    if (!question) return;
    setMessages(m => [...m, { role: 'user', text: question }]);
    setInput('');
    setLoading(true);
    try {
      const res = await chatWithData(sessionId, question);
      setMessages(m => [...m, { role: 'assistant', text: res.data.answer }]);
    } catch (e) {
      setMessages(m => [...m, { role: 'assistant', text: '⚠️ ' + (e?.response?.data?.error || 'Error getting response') }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
        {QUICK_Q.map(q => (
          <button key={q} className="btn btn-secondary btn-sm" style={{ fontSize: 11 }} onClick={() => send(q)}>{q}</button>
        ))}
      </div>
      <div className="chat-messages">
        {messages.map((m, i) => (
          <div key={i} className={`chat-msg ${m.role}`}>{m.text}</div>
        ))}
        {loading && <div className="chat-msg assistant"><span className="spinner" /></div>}
        <div ref={bottomRef} />
      </div>
      <div className="chat-input-row">
        <textarea
          className="chat-input"
          rows={2}
          placeholder="Ask about your dataset..."
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
        />
        <button className="btn btn-primary" style={{ alignSelf: 'flex-end' }} onClick={() => send()} disabled={loading || !input.trim()}>
          Send
        </button>
      </div>
    </div>
  );
}
