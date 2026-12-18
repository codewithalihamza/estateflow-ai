import { DEPARTMENT_LABELS, departments } from '@estateflow/contracts';

import { env } from '@/env';

export default function HomePage() {
  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '3rem 1.5rem' }}>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 600, marginBottom: '0.5rem' }}>
        EstateFlow AI
      </h1>
      <p style={{ color: 'var(--muted)', marginBottom: '2rem' }}>
        Inbox for text, voice, images, bank SMS, and email — routed to six departments with
        structured extraction and approval drafts.
      </p>
      <section aria-labelledby="departments-heading">
        <h2 id="departments-heading" style={{ fontSize: '1.125rem', marginBottom: '1rem' }}>
          Departments
        </h2>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.5rem' }}>
          {departments.map((id) => (
            <li
              key={id}
              style={{
                padding: '0.75rem 1rem',
                background: 'var(--surface)',
                borderRadius: 8,
              }}
            >
              {DEPARTMENT_LABELS[id]}
            </li>
          ))}
        </ul>
      </section>
      <p style={{ marginTop: '2rem', fontSize: '0.875rem', color: 'var(--muted)' }}>
        API: {env.NEXT_PUBLIC_API_URL}
      </p>
    </main>
  );
}