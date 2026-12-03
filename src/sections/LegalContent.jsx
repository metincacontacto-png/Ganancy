// Contenido legal público para páginas standalone (/terminos, /privacidad, /reembolsos).
// Los borradores en validación legal viven únicamente en docs/legal-drafts.md
// para no exponer texto interno ni placeholders TODO en el HTML público.

function UnderReviewNotice({ documentName }) {
  return (
    <div
      style={{
        padding: '24px',
        borderRadius: '14px',
        background: 'rgba(255, 255, 255, 0.04)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
      }}
    >
      <p style={{ marginTop: 0, fontWeight: 700, color: '#f8fafc', fontSize: '16px' }}>
        Documento en revisión
      </p>
      <p>
        El texto definitivo de <strong>{documentName}</strong> de <strong>Ganancy</strong> (operado
        por <strong>LINKI GROUP SpA</strong>) se encuentra actualmente en proceso de revisión legal
        previo a su publicación final.
      </p>
      <p style={{ marginBottom: 0 }}>
        Si necesitas información o tienes alguna consulta antes de contratar, escríbenos directamente a{' '}
        <a
          href="mailto:contacto@ganancy.cl"
          style={{ color: 'var(--gy-blue, #38bdf8)', fontWeight: 600 }}
        >
          contacto@ganancy.cl
        </a>
        .
      </p>
    </div>
  );
}

export function TermsContent() {
  return <UnderReviewNotice documentName="Términos de Servicio" />;
}

export function PrivacyContent() {
  return <UnderReviewNotice documentName="Política de Privacidad" />;
}

export function RefundsContent() {
  return <UnderReviewNotice documentName="Política de Reembolsos" />;
}

export function ContactContent() {
  return (
    <>
      <p>Estamos a tu disposición para soporte técnico, dudas comerciales, consultas sobre facturación o solicitudes de reembolso:</p>
      <p style={{ marginTop: '12px' }}><strong>Correo Electrónico Directo:</strong></p>
      <p><a href="mailto:contacto@ganancy.cl" style={{ color: 'var(--gy-blue, #0071e3)', fontWeight: 600 }}>contacto@ganancy.cl</a></p>
      
      <p style={{ marginTop: '12px' }}><strong>Razón Social y Representación Legal:</strong></p>
      <p><strong>LINKI GROUP SpA</strong></p>
      <p>RUT: 78.333.254-K</p>
      <p>Domicilio: Volcán Tupungato 4010, Puerto Varas, Región de Los Lagos / Santiago, Chile</p>
      
      <p style={{ marginTop: '12px' }}><strong>Horario de Atención:</strong></p>
      <p>Lunes a Viernes de 09:00 a 18:30 hrs (Hora de Chile continental).</p>
    </>
  );
}

export const LEGAL_PAGES = {
  terminos: { title: 'Términos de Servicio', Content: TermsContent },
  privacidad: { title: 'Política de Privacidad', Content: PrivacyContent },
  reembolsos: { title: 'Política de Reembolsos', Content: RefundsContent },
};
