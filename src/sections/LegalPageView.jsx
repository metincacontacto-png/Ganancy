import { useEffect } from 'react';
import { LEGAL_PAGES } from './LegalContent';

// Página standalone con URL propia (/terminos, /privacidad, /reembolsos).
// Mientras los textos legales están en revisión, bloquea la indexación con noindex, nofollow
// (complementado con X-Robots-Tag en functions/_middleware.js).
export default function LegalPageView({ page }) {
  const entry = LEGAL_PAGES[page];

  useEffect(() => {
    let robotsMeta = document.querySelector('meta[name="robots"]');
    const previousContent = robotsMeta ? robotsMeta.getAttribute('content') : null;

    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.setAttribute('name', 'robots');
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute('content', 'noindex, nofollow');

    return () => {
      if (previousContent !== null) {
        robotsMeta.setAttribute('content', previousContent);
      } else {
        robotsMeta.remove();
      }
    };
  }, [page]);

  if (!entry) return null;
  const { title, Content } = entry;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--gy-ink, #0b1220)',
        color: 'var(--gy-text, #f8fafc)',
        fontFamily: "'Outfit', system-ui, sans-serif",
        padding: '48px 24px',
      }}
    >
      <div style={{ maxWidth: '680px', margin: '0 auto' }}>
        <a
          href="/"
          style={{
            color: 'var(--gy-amber, #ff9500)',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: '14px',
          }}
        >
          ← Volver a Ganancy
        </a>
        <div style={{ marginTop: '20px', marginBottom: '12px' }}>
          <span
            style={{
              display: 'inline-block',
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: '#fbbf24',
              background: 'rgba(251, 191, 36, 0.12)',
              border: '1px solid rgba(251, 191, 36, 0.35)',
              padding: '4px 10px',
              borderRadius: '999px',
            }}
          >
            En revisión
          </span>
        </div>
        <h1 style={{ fontSize: 'clamp(28px, 5vw, 40px)', margin: '0 0 28px', lineHeight: 1.15 }}>
          {title}
        </h1>
        <div
          style={{
            fontSize: '15px',
            lineHeight: 1.6,
            color: 'var(--gy-text-muted, #cbd5e1)',
          }}
        >
          <Content />
        </div>
      </div>
    </div>
  );
}
