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
      <p>Los cobros y suscripciones son procesados de forma segura a través de pasarelas de pago y procesadores autorizados ([TODO: confirmar procesador real desde el código; dejar sólo el que cobra efectivamente]). Los valores se informan de manera transparente en pesos chilenos (CLP) o su equivalente en dólares sin cobros ocultos.</p>

      {/* TODO: validar con abogado antes de publicar */}
      <p><strong>6. Precio de lanzamiento</strong></p>
      <p>[TODO: validar con abogado antes de publicar] Precio de lanzamiento. Los primeros 100 cupos totales registrados entre todos los planes mantienen el precio de lanzamiento durante 12 meses desde su registro. Vencido ese período, se aplica el precio de lista vigente, informado con [TODO: definir anticipación, ej. 30 días] de anticipación.</p>

      {/* TODO: validar con abogado antes de publicar (secciones 7 a 13 en borrador) */}
      <p><strong>7. Suscripción y renovación</strong></p>
      <p>Los planes se renuevan automáticamente según el período elegido (mensual o anual) hasta que usted los cancele. [TODO: definir cómo se informa la renovación y el monto antes del cobro.]</p>

      <p><strong>8. Cancelación</strong></p>
      <p>Puede cancelar en cualquier momento desde &lsquo;Mi Suscripción&rsquo;. [TODO: definir si la cancelación toma efecto al final del período pagado.] Las condiciones de reembolso están en la Política de Reembolsos.</p>

      <p><strong>9. Cambios de precio</strong></p>
      <p>[TODO: definir cómo y con cuánta anticipación se informan cambios de precio, separando precios de lanzamiento y precios de lista.]</p>

      <p><strong>10. Disponibilidad del servicio</strong></p>
      <p>Ganancy procura mantener la plataforma disponible, pero no garantiza operación ininterrumpida. [TODO: validar.]</p>

      <p><strong>11. Propiedad intelectual</strong></p>
      <p>La plataforma, su código y marcas son propiedad de LINKI GROUP SpA. Sus datos son de su propiedad.</p>

      <p><strong>12. Limitación de responsabilidad</strong></p>
      <p>[TODO: validar con abogado; no puede excluir responsabilidad que la Ley 19.496 no permita excluir.]</p>

      <p><strong>13. Modificaciones de los Términos</strong></p>
      <p>[TODO: definir método de notificación.]</p>
    </>
  );
}

export function PrivacyContent() {
  return (
    <>
      <p style={{ fontSize: '13px', opacity: 0.8, marginBottom: '16px' }}>Última actualización: [TODO: fecha de publicación]</p>

      <p><strong>1. Cumplimiento Normativo (Ley N° 19.628)</strong></p>
      <p>[TODO: validar con abogado si la Ley N° 21.719 sobre protección de datos personales ya es aplicable y si esta política debe actualizarse.]</p>
      <p>En cumplimiento con la <strong>Ley N° 19.628 sobre Protección de la Vida Privada</strong> de la República de Chile, resguardamos la confidencialidad y seguridad de todos los datos personales y financieros que usted ingresa en Ganancy.</p>
      
      <p><strong>2. Arquitectura de Seguridad y Almacenamiento</strong></p>
      {/* TODO: confirmar técnicamente TLS 1.3, AES-256 en reposo y RLS antes de publicar */}
      <p>Toda la información se transmite cifrada mediante protocolo <strong>TLS 1.3</strong> y se almacena en bases de datos PostgreSQL protegidas con <strong>encriptación en reposo AES-256</strong> en infraestructura de nube segura (Supabase / AWS). Cada usuario cuenta con aislamiento estricto de registros mediante políticas de seguridad a nivel de fila (<strong>Row Level Security - RLS</strong>), impidiendo el acceso cruzado entre cuentas.</p>
      
      <p><strong>3. Privacidad de tus Datos y Proveedores</strong></p>
      <p>Sus datos financieros son de su exclusiva propiedad. No comercializamos ni cedemos sus datos. Los compartimos sólo con proveedores que los tratan por cuenta nuestra para prestar el servicio (alojamiento, procesamiento de pagos y servicios de Inteligencia Artificial), bajo obligaciones de confidencialidad. [TODO: listar proveedores reales desde el código: alojamiento, pagos, IA].</p>
      <p>[TODO: confirmar por escrito con el proveedor de IA que los datos enviados por la API no se usan para entrenar sus modelos. Si no se confirma, eliminar esta frase.]</p>
      
      <p><strong>4. Derechos ARCO</strong></p>
      <p>Usted puede ejercer en cualquier momento sus derechos de Acceso, Rectificación, Cancelación y Oposición escribiendo a <strong>contacto@ganancy.cl</strong>. Puede solicitar la exportación o eliminación total y permanente de su cuenta y registros cuando lo desee. Responderemos su solicitud en un plazo de [TODO: definir plazo, ej. 10 días hábiles], sin costo para usted. Para ejercer sus derechos, escriba a contacto@ganancy.cl indicando su correo de cuenta.</p>

      <p><strong>5. Responsable, plazos de conservación y transferencias</strong></p>
      <p>Responsable del tratamiento: LINKI GROUP SpA (RUT 78.333.254-K). Conservamos sus datos mientras mantenga su cuenta activa y, tras su eliminación, [TODO: definir plazo de retención]. [TODO: indicar región de almacenamiento de la base de datos y si hay transferencia internacional de datos.]</p>

      <p><strong>6. Cambios a esta política</strong></p>
      <p>[TODO: definir cómo se notificarán cambios, ej. correo con X días de anticipación.]</p>
    </>
  );
}

export function RefundsContent() {
  return (
    <>
      <p><strong>1. Garantía de Satisfacción de 14 Días</strong></p>
      <p>Queremos que use Ganancy con total tranquilidad. [TODO: validar con abogado. El derecho de retracto en compras a distancia está regulado por el artículo 3 bis de la Ley N° 19.496; esta garantía es voluntaria y de 14 días]. Ofrecemos una <strong>garantía de satisfacción total de 14 días corridos</strong> contados desde la contratación de cualquier plan de pago.</p>
      
      <p><strong>2. Procedimiento Simple sin Fricción</strong></p>
      <p>Si la plataforma no cumple con sus expectativas, sólo debe enviar un correo a <strong>contacto@ganancy.cl</strong> dentro de los primeros 14 días indicando su correo de cuenta. No exigimos justificaciones engorrosas ni permanencias forzosas.</p>
      
      <p><strong>3. Devolución de Fondos</strong></p>
      <p>Una vez solicitada, la orden de reembolso se emite en un plazo máximo de 24 a 48 horas hábiles al mismo medio de pago original [TODO: confirmar que el procesador real soporta reembolso al medio original] (tarjeta de débito/crédito bancaria chilena o procesador de pago). El abono efectivo dependerá de los tiempos interbancarios de su emisor (habitualmente entre 3 y 7 días hábiles).</p>

      <p><strong>4. Planes anuales</strong></p>
      <p>[TODO: definir si el reembolso del plan anual es total o prorrateado dentro de los 14 días, y cómo se calcula el monto.]</p>

      <p><strong>5. Cancelación a mitad de período</strong></p>
      <p>Si cancela después de los 14 días, [TODO: definir si el servicio continúa hasta el fin del período pagado y no hay reembolso prorrateado].</p>

      <p><strong>6. Precios de lanzamiento</strong></p>
      <p>[TODO: definir si el reembolso aplica al precio de lanzamiento y si el monto corresponde al precio efectivamente pagado.]</p>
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
