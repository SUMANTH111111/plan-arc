import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { supabase } from '../lib/supabase';

export function ChatHelper({ role }) {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text:
        lang === 'te'
          ? 'నమస్కారం! ప్లాన్ ఆర్క్‌లో మీకు ఏ సహాయం కావాలి?'
          : lang === 'ta'
            ? 'வணக்கம்! பிளான் ஆர்க்கில் உங்களுக்கு என்ன உதவி வேண்டும்?'
            : 'Hi! Ask me anything or say where you want to go (Design, Fix, Studio, Architects, Plumbers).',
      action: null,
    },
  ]);

  if (role === 'admin') return null;

  async function handleSend(event) {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: trimmed, action: null }]);
    setInput('');
    setLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('chat-helper', {
        body: { message: trimmed, language: lang },
      });

      if (error || data?.error) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: data?.error || error?.message || 'Helper unavailable right now.',
            action: null,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply || 'Here you go.',
          action: data.action || null,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="chat-helper-root no-print">
      {open && (
        <div className="chat-panel" role="dialog" aria-label="PLAN ARC Helper">
          <div className="chat-panel-head">
            <strong>PLAN ARC Helper</strong>
            <button
              type="button"
              className="chat-close-btn"
              onClick={() => setOpen(false)}
              aria-label="Close helper"
            >
              ×
            </button>
          </div>
          <div className="chat-messages">
            {messages.map((m, idx) => (
              <div key={idx} className={`chat-bubble is-${m.role}`}>
                <p>{m.text}</p>
                {m.action && (
                  <button
                    type="button"
                    className="btn btn-primary fp-pdf-btn chat-action-btn"
                    onClick={() => {
                      navigate(m.action.path);
                      setOpen(false);
                    }}
                  >
                    Confirm: {m.action.label}
                  </button>
                )}
              </div>
            ))}
          </div>
          <form className="chat-input-row" onSubmit={handleSend}>
            <input
              type="text"
              maxLength={400}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === 'te' ? 'సందేశం రాయండి...' : lang === 'ta' ? 'செய்தி தட்டச்சு...' : 'Ask helper...'
              }
              disabled={loading}
            />
            <button type="submit" className="btn btn-primary fp-pdf-btn" disabled={loading}>
              {loading ? '...' : 'Send'}
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        className="chat-fab"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open PLAN ARC Helper"
      >
        {open ? '×' : 'Help'}
      </button>
    </div>
  );
}
