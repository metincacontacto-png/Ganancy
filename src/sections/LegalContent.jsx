// Contenido legal público para páginas standalone (/terminos, /privacidad, /reembolsos).
// Titularidad y operación legal: LINKI GROUP SpA.

const LAST_UPDATED = '6 de diciembre de 2026';

export function TermsContent() {
  return (
    <>
      <p style={{ fontSize: '13px', opacity: 0.8, marginBottom: '20px' }}>
        Última actualización: {LAST_UPDATED}
      </p>

      <p><strong>1. Quiénes somos</strong></p>
      <p>Ganancy es operada por LINKI GROUP SpA, RUT 78.333.254-K. Puedes escribirnos a contacto@ganancy.cl.</p>

      <p><strong>2. Qué es Ganancy</strong></p>
      <p>Ganancy es un software para registrar, ordenar y seguir tus finanzas personales y de tu negocio. Incluye un asistente de inteligencia artificial que lee comprobantes y responde preguntas sobre tu flujo de dinero.</p>
      <p>Ganancy no es un servicio de contabilidad, asesoría tributaria ni representación ante el Servicio de Impuestos Internos. Lo que muestra la plataforma es una herramienta de apoyo. Las decisiones contables y tributarias deben revisarse con tu contador.</p>

      <p><strong>3. Tu cuenta y tus datos</strong></p>
      <p>Eres responsable de la información que ingresas, de mantener segura tu contraseña y de avisarnos si alguien accede a tu cuenta sin autorización.</p>
      <p>Los comprobantes que escanea la inteligencia artificial pueden tener errores en montos, RUT o IVA. Revisa los datos antes de confirmarlos.</p>

      <p><strong>4. Precios y pagos</strong></p>
      <p>Los precios se muestran en pesos chilenos antes de contratar, con sus condiciones. No hay cobros ocultos.</p>
      <p>Los pagos se procesan a través de los medios que aparecen en la página de precios.</p>

      <p><strong>5. Precio de lanzamiento</strong></p>
      <p>Los primeros 100 cupos registrados, entre todos los planes, obtienen el precio de lanzamiento de su plan durante 12 meses desde que se registran, siempre que mantengan la suscripción activa.</p>
      <p>Cuando termine ese período, se aplicará el precio vigente del plan, que te avisaremos por correo con al menos 30 días de anticipación.</p>

      <p><strong>6. Renovación y cancelación</strong></p>
      <p>Los planes se renuevan automáticamente según el período que elegiste (mensual o anual), hasta que los canceles.</p>
      <p>Te avisaremos por correo antes de cada cobro. Puedes cancelar en cualquier momento escribiendo a contacto@ganancy.cl. La cancelación evita cobros futuros; mantienes el acceso hasta el fin del período ya pagado.</p>

      <p><strong>7. Cambios de precio y de estos términos</strong></p>
      <p>Si cambiamos un precio o una condición importante, te lo avisaremos por correo con al menos 30 días de anticipación. Si el cambio te afecta, puedes cancelar sin costo.</p>

      <p><strong>8. Garantía de satisfacción</strong></p>
      <p>La garantía de satisfacción de 14 días está en la Política de Reembolsos.</p>

      <p><strong>9. Disponibilidad</strong></p>
      <p>Trabajamos para que Ganancy funcione de forma continua y segura. Podemos tener interrupciones por mantenciones o fallas, y avisaremos cuando sea posible.</p>

      <p><strong>10. Propiedad</strong></p>
      <p>El software, su diseño y sus marcas pertenecen a LINKI GROUP SpA. Tus datos siguen siendo tuyos.</p>

      <p><strong>11. Responsabilidad</strong></p>
      <p>Respondemos por los daños que nos sean imputables según la ley. Nada de estos términos limita tus derechos como consumidor bajo la Ley N° 19.496.</p>

      <p><strong>12. Ley aplicable</strong></p>
      <p>Estos términos se rigen por la ley chilena. Si hay una controversia, puedes acudir a los tribunales competentes de Chile o al SERNAC.</p>
    </>
  );
}

export function PrivacyContent() {
  return (
    <>
      <p style={{ fontSize: '13px', opacity: 0.8, marginBottom: '20px' }}>
        Última actualización: {LAST_UPDATED}
      </p>

      <p><strong>1. Quién trata tus datos</strong></p>
      <p>LINKI GROUP SpA, RUT 78.333.254-K, es responsable de los datos de tu cuenta. Contacto: contacto@ganancy.cl.</p>

      <p><strong>2. Qué datos tratamos</strong></p>
      <ul>
        <li>Datos de tu cuenta: nombre, correo y datos de facturación.</li>
        <li>Datos financieros que ingresas: boletas, facturas, movimientos, deudas, activos y las planillas o cartolas que subes.</li>
        <li>Datos técnicos necesarios para operar y proteger la plataforma.</li>
      </ul>

      <p><strong>3. Para qué los usamos</strong></p>
      <p>Para prestarte el servicio, procesar pagos, enviarte comunicaciones de tu cuenta, atender tus consultas y cumplir la ley. No usamos tus datos para otros fines sin tu autorización.</p>

      <p><strong>4. Quién más los trata</strong></p>
      <p>Algunos proveedores procesan datos por nuestra cuenta, solo para prestar el servicio: alojamiento, pagos y servicios de inteligencia artificial. Esos proveedores están obligados a tratar tus datos con confidencialidad.</p>
      <p>No vendemos tus datos ni los cedemos a terceros para su propio uso.</p>

      <p><strong>5. Seguridad</strong></p>
      <p>Aplicamos medidas técnicas y organizativas razonables para proteger tus datos, incluido el control de acceso a cada cuenta.</p>

      <p><strong>6. Inteligencia artificial</strong></p>
      <p>Cuando usas el escáner o el asistente, los documentos y datos necesarios se envían a los proveedores de IA solo para entregarte ese resultado. Los resultados pueden tener errores y debes revisarlos.</p>

      <p><strong>7. Cuánto los guardamos</strong></p>
      <p>Guardamos tus datos mientras tu cuenta esté activa. Si la eliminas, los borramos o anonimizamos en un plazo de 30 días, salvo que la ley obligue a conservar algo por más tiempo.</p>

      <p><strong>8. Tus derechos</strong></p>
      <p>Puedes pedirnos acceso, corrección, eliminación, oposición o exportación de tus datos escribiendo a contacto@ganancy.cl desde tu correo de cuenta. Respondemos en un plazo de 10 días hábiles, sin costo para ti.</p>

      <p><strong>9. Cambios a esta política</strong></p>
      <p>Si cambiamos esta política, te avisaremos por correo antes de que entre en vigencia.</p>
    </>
  );
}

export function RefundsContent() {
  return (
    <>
      <p style={{ fontSize: '13px', opacity: 0.8, marginBottom: '20px' }}>
        Última actualización: {LAST_UPDATED}
      </p>

      <p><strong>1. Garantía de satisfacción de 14 días</strong></p>
      <p>Si contratas un plan de pago y no te convence, puedes pedir la devolución dentro de los 14 días corridos desde tu contratación. No necesitas dar razones.</p>
      <p>Esta garantía es voluntaria. No reemplaza tus derechos como consumidor según la Ley N° 19.496.</p>

      <p><strong>2. Cómo pedirla</strong></p>
      <p>Escribe a contacto@ganancy.cl desde el correo de tu cuenta, dentro de los 14 días. Confirmaremos la recepción y cancelaremos los cobros futuros de ese plan.</p>

      <p><strong>3. Cuánto y cómo te devolvemos</strong></p>
      <p>Devolvemos el monto que pagaste, incluidos los impuestos. Emitimos la devolución dentro de los 2 días hábiles siguientes a tu solicitud, al mismo medio de pago. El abono final depende de tu banco o emisor.</p>

      <p><strong>4. Planes anuales</strong></p>
      <p>Si tu plan es anual y lo pides dentro de los 14 días, te devolvemos el 100% de lo pagado.</p>

      <p><strong>5. Después de los 14 días</strong></p>
      <p>Si cancelas después de los 14 días, no tienes cobros futuros, pero no hay devolución proporcional del período pagado. Mantienes el acceso hasta el fin de ese período.</p>

      <p><strong>6. Precios de lanzamiento</strong></p>
      <p>La garantía aplica también a los planes de lanzamiento, y te devolvemos lo que efectivamente pagaste, no el precio de lista.</p>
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
