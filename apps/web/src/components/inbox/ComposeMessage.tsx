'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { createTextMessage, uploadInboxFile } from '@/lib/api';

type Tab = 'text' | 'image' | 'voice';

export function ComposeMessage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('text');
  const [text, setText] = useState('');
  const [channel, setChannel] = useState<'text' | 'bank_sms' | 'email'>('text');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      let message;
      if (tab === 'text') {
        message = await createTextMessage({ text, channel });
      } else if (tab === 'image') {
        if (!file) throw new Error('Choose an image file');
        message = await uploadInboxFile('image', file);
      } else {
        if (!file) throw new Error('Choose an audio file');
        message = await uploadInboxFile('voice', file);
      }
      router.push(`/inbox/${message.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel compose-panel" aria-labelledby="compose-heading">
      <h2 id="compose-heading" className="section-heading" style={{ fontSize: '0.95rem' }}>
        Message content
      </h2>
      <div className="compose-tabs" role="tablist" aria-label="Message type">
        {(
          [
            ['text', 'Text / SMS / Email'],
            ['image', 'Image'],
            ['voice', 'Voice note'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={`compose-tab ${tab === value ? 'active' : ''}`}
            onClick={() => {
              setTab(value);
              setError(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <form onSubmit={onSubmit}>
        {tab === 'text' ? (
          <>
            <div className="field" style={{ marginBottom: '0.75rem' }}>
              <label htmlFor="channel">Source type</label>
              <select
                id="channel"
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'text' | 'bank_sms' | 'email')}
              >
                <option value="text">Text message</option>
                <option value="bank_sms">Bank SMS</option>
                <option value="email">Email</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="message-text">Message text</label>
              <textarea
                id="message-text"
                required
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste customer SMS, email, or Roman Urdu text…"
              />
            </div>
          </>
        ) : (
          <div className="field">
            <label htmlFor="file-upload">{tab === 'image' ? 'Image file' : 'Audio file'}</label>
            <input
              id="file-upload"
              type="file"
              accept={tab === 'image' ? 'image/*' : 'audio/*'}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
        )}
        {error ? <p className="error-text">{error}</p> : null}
        <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Submitting…' : 'Submit to inbox'}
          </button>
        </div>
      </form>
    </section>
  );
}