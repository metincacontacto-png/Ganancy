// Contenido legal compartido entre el modal de la landing (LandingPageView) y las
// páginas standalone (/terminos, /privacidad, /reembolsos) con marco normativo de Chile.
// Titularidad y operación legal: LINKI GROUP SpA.
// TODO: confirmar razón social y RUT; deben coincidir con Términos, Privacidad y boletas

export function TermsContent() {
  return (
    <>
      <p><strong>1. Aceptación y Titularidad</strong></p>
      <p>Al acceder y utilizar la plataforma <strong>Ganancy</strong>, usted acepta estar sujeto a estos Términos de Servicio. Ganancy es una plataforma de software desarrollada y operada por <strong>LINKI GROUP SpA</strong> (RUT 78.333.254-K), constituida bajo las leyes de la República de Chile.</p>
      
      <p><strong>2. Marco Legal Aplicable (Chile)</strong></p>
      <p>La relación entre el usuario y Ganancy se rige por la legislación chilena vigente, en especial por la <strong>Ley N° 19.496 sobre Protección de los Derechos de los Consumidores</strong> y la <strong>Ley N° 19.628 sobre Protección de la Vida Privada</strong>. Cualquier controversia será sometida a la jurisdicción de los tribunales ordinarios de justicia de la República de Chile.</p>
      
      <p><strong>3. Descripción del Servicio y Rol No Vinculante</strong></p>
      <p>Ganancy es una herramienta de software como servicio (SaaS) destinada a la organización, registro y control financiero interno para personas, profesionales y PYMEs. Incluye asistentes de Inteligencia Artificial para análisis y escaneo de comprobantes. <em>Ganancy no presta servicios de asesoría contable formal, auditoría legal ni representación tributaria ante el Servicio de Impuestos Internos (SII).</em></p>
      
      <p><strong>4. Cuentas y Responsabilidad de Datos</strong></p>
      <p>El usuario es responsable de la veracidad de los datos ingresados y de mantener la confidencialidad de sus credenciales. La Inteligencia Artificial asiste en la extracción de datos pero puede presentar imprecisiones; es deber del usuario revisar y validar montos, RUT e IVA antes de confirmar registros.</p>
      
      <p><strong>5. Facturación y Cobros</strong></p>
      <p>Los cobros y suscripciones son procesados de forma segura a través de pasarelas de pago y procesadores autorizados (Paddle / pasarelas locales). Los valores se informan de manera transparente en pesos chilenos (CLP) o su equivalente en dólares sin cobros ocultos.</p>

      {/* TODO: validar con abogado antes de publicar */}
      <p><strong>6. Precio de lanzamiento (Borrador)</strong></p>
      <p>Precio de lanzamiento. Los primeros 100 cupos totales registrados entre todos los planes mantienen el precio de lanzamiento durante 12 meses desde su registro. Vencido ese período, se aplica el precio de lista vigente, informado con anticipación.</p>
    </>
  );
}

export function PrivacyContent() {
  return (
    <>
      <p><strong>1. Cumplimiento Normativo (Ley N° 19.628)</strong></p>
      <p>En cumplimiento con la <strong>Ley N° 19.628 sobre Protección de la Vida Privada</strong> de la República de Chile, resguardamos la confidencialidad y seguridad de todos los datos personales y financieros que usted ingresa en Ganancy.</p>
      
      <p><strong>2. Arquitectura de Seguridad y Almacenamiento</strong></p>
      {/* TODO: confirmar con equipo técnico antes de publicar */}
      <p>Toda la información se transmite cifrada mediante protocolo <strong>TLS 1.3</strong> y se almacena en bases de datos PostgreSQL protegidas con <strong>encriptación en reposo AES-256</strong> en infraestructura de nube segura (Supabase / AWS). Cada usuario cuenta con aislamiento estricto de registros mediante políticas de seguridad a nivel de fila (<strong>Row Level Security - RLS</strong>), impidiendo el acceso cruzado entre cuentas.</p>
      
      <p><strong>3. Privacidad Absoluta de tus Datos</strong></p>
      <p>Sus datos financieros son de su exclusiva propiedad. <strong>Nunca comercializamos, cedemos ni compartimos su información con terceros</strong>, ni utilizamos sus datos privados para entrenar modelos públicos de Inteligencia Artificial.</p>
      
      <p><strong>4. Derechos ARCO</strong></p>
      <p>Usted puede ejercer en cualquier momento sus derechos de Acceso, Rectificación, Cancelación y Oposición escribiendo a <strong>contacto@ganancy.cl</strong>. Puede solicitar la exportación o eliminación total y permanente de su cuenta y registros cuando lo desee.</p>
    </>
  );
}

export function RefundsContent() {
  return (
    <>
      <p><strong>1. Garantía de Satisfacción de 14 Días</strong></p>
      <p>Queremos que use Ganancy con total tranquilidad. Conforme a las buenas prácticas y al derecho de retracto de la <strong>Ley N° 19.496</strong>, ofrecemos una <strong>garantía de satisfacción total de 14 días corridos</strong> contados desde la contratación de cualquier plan de pago.</p>
      
      <p><strong>2. Procedimiento Simple sin Fricción</strong></p>
      <p>Si la plataforma no cumple con sus expectativas, sólo debe enviar un correo a <strong>contacto@ganancy.cl</strong> dentro de los primeros 14 días indicando su correo de cuenta. No exigimos justificaciones engorrosas ni permanencias forzosas.</p>
      
      <p><strong>3. Devolución de Fondos</strong></p>
      <p>Una vez solicitada, la orden de reembolso se emite en un plazo máximo de 24 a 48 horas hábiles hacia el mismo medio de pago original (tarjeta de débito/crédito bancaria chilena o procesador de pago). El abono efectivo dependerá de los tiempos interbancarios de su emisor (habitualmente entre 3 y 7 días hábiles).</p>
    </>
  );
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
