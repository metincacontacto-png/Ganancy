# Borradores de Documentos Legales — Ganancy (USO INTERNO)

> **IMPORTANTE:** Este archivo es exclusivamente un borrador de trabajo interno para revisión de Dek, abogado y equipo técnico. **No debe publicarse ni importarse en el frontend hasta resolver y eliminar todos los `[TODO]`.**

---

## 1. Términos de Servicio (`/terminos`)

1. **Aceptación y Titularidad**
   Al acceder y utilizar la plataforma **Ganancy**, usted acepta estar sujeto a estos Términos de Servicio. Ganancy es una plataforma de software desarrollada y operada por **LINKI GROUP SpA** (RUT 78.333.254-K), constituida bajo las leyes de la República de Chile.
   - `[TODO: confirmar razón social y RUT; deben coincidir con Términos, Privacidad y boletas]`

2. **Marco Legal Aplicable (Chile)**
   La relación entre el usuario y Ganancy se rige por la legislación chilena vigente, en especial por la **Ley N° 19.496 sobre Protección de los Derechos de los Consumidores** y la **Ley N° 19.628 sobre Protección de la Vida Privada**. Cualquier controversia será sometida a la jurisdicción de los tribunales ordinarios de justicia de la República de Chile.

3. **Descripción del Servicio y Rol No Vinculante**
   Ganancy es una herramienta de software como servicio (SaaS) destinada a la organización, registro y control financiero interno para personas, profesionales y PYMEs. Incluye asistentes de Inteligencia Artificial para análisis y escaneo de comprobantes. *Ganancy no presta servicios de asesoría contable formal, auditoría legal ni representación tributaria ante el Servicio de Impuestos Internos (SII).*

4. **Cuentas y Responsabilidad de Datos**
   El usuario es responsable de la veracidad de los datos ingresados y de mantener la confidencialidad de sus credenciales. La Inteligencia Artificial asiste en la extracción de datos pero puede presentar imprecisiones; es deber del usuario revisar y validar montos, RUT e IVA antes de confirmar registros.

5. **Facturación y Cobros**
   Los cobros y suscripciones son procesados de forma segura a través de pasarelas de pago y procesadores autorizados (`[TODO: confirmar procesador real desde el código; dejar sólo el que cobra efectivamente — en el código solo existe Paddle]`). Los valores se informan de manera transparente en pesos chilenos (CLP) o su equivalente en dólares sin cobros ocultos.

6. **Precio de lanzamiento**
   `[TODO: validar con abogado antes de publicar]`
   Precio de lanzamiento. Los primeros 100 cupos totales registrados entre todos los planes mantienen el precio de lanzamiento durante 12 meses desde su registro. Vencido ese período, se aplica el precio de lista vigente, informado con `[TODO: definir anticipación, ej. 30 días]` de anticipación.

7. **Suscripción y renovación**
   Los planes se renuevan automáticamente según el período elegido (mensual o anual) hasta que usted los cancele. `[TODO: definir cómo se informa la renovación y el monto antes del cobro.]`

8. **Cancelación**
   Puede cancelar en cualquier momento desde 'Mi Suscripción'. `[TODO: definir si la cancelación toma efecto al final del período pagado.]` `[TODO: confirmar que la pestaña/flujo de cancelación existe antes de publicar.]` Las condiciones de reembolso están en la Política de Reembolsos.

9. **Cambios de precio**
   `[TODO: definir cómo y con cuánta anticipación se informan cambios de precio, separando precios de lanzamiento y precios de lista.]`

10. **Disponibilidad del servicio**
    Ganancy procura mantener la plataforma disponible, pero no garantiza operación ininterrumpida. `[TODO: validar con abogado.]`

11. **Propiedad intelectual**
    La plataforma, su código y marcas son propiedad de LINKI GROUP SpA. Sus datos son de su propiedad.

12. **Limitación de responsabilidad**
    `[TODO: validar con abogado; no puede excluir responsabilidad que la Ley 19.496 no permita excluir.]`

13. **Modificaciones de los Términos**
    `[TODO: definir método de notificación.]`

---

## 2. Política de Privacidad (`/privacidad`)

Última actualización: `[TODO: fecha de publicación]`

1. **Cumplimiento Normativo (Ley N° 19.628)**
   `[TODO: validar con abogado si la Ley N° 21.719 sobre protección de datos personales ya es aplicable y si esta política debe actualizarse.]`
   En cumplimiento con la **Ley N° 19.628 sobre Protección de la Vida Privada** de la República de Chile, resguardamos la confidencialidad y seguridad de todos los datos personales y financieros que usted ingresa en Ganancy.

2. **Arquitectura de Seguridad y Almacenamiento**
   `[TODO: confirmar técnicamente TLS 1.3, AES-256 en reposo y RLS antes de publicar]`
   Toda la información se transmite cifrada mediante protocolo **TLS 1.3** y se almacena en bases de datos PostgreSQL protegidas con **encriptación en reposo AES-256** en infraestructura de nube segura (Supabase / AWS). Cada usuario cuenta con aislamiento estricto de registros mediante políticas de seguridad a nivel de fila (**Row Level Security - RLS**), impidiendo el acceso cruzado entre cuentas.

3. **Privacidad de tus Datos y Proveedores**
   Sus datos financieros son de su exclusiva propiedad. No comercializamos ni cedemos sus datos. Los compartimos sólo con proveedores que los tratan por cuenta nuestra para prestar el servicio (alojamiento, procesamiento de pagos y servicios de Inteligencia Artificial), bajo obligaciones de confidencialidad. `[TODO: listar proveedores reales desde el código: alojamiento (Cloudflare Pages), base de datos (Supabase), pagos (Paddle), IA (sin API externa actualmente; OCR local tesseract.js).]`.
   `[TODO: confirmar por escrito con el proveedor de IA que los datos enviados por la API no se usan para entrenar sus modelos. Si no se confirma, eliminar esta frase.]`

4. **Derechos ARCO**
   Usted puede ejercer en cualquier momento sus derechos de Acceso, Rectificación, Cancelación y Oposición escribiendo a **contacto@ganancy.cl**. Puede solicitar la exportación o eliminación total y permanente de su cuenta y registros cuando lo desee. Responderemos su solicitud en un plazo de `[TODO: definir plazo, ej. 10 días hábiles]`, sin costo para usted. Para ejercer sus derechos, escriba a contacto@ganancy.cl indicando su correo de cuenta.

5. **Responsable, plazos de conservación y transferencias**
   Responsable del tratamiento: LINKI GROUP SpA (RUT 78.333.254-K). Conservamos sus datos mientras mantenga su cuenta activa y, tras su eliminación, `[TODO: definir plazo de retención]`. `[TODO: indicar región de almacenamiento de la base de datos y si hay transferencia internacional de datos.]`

6. **Cambios a esta política**
   `[TODO: definir cómo se notificarán cambios, ej. correo con X días de anticipación.]`

---

## 3. Política de Reembolsos (`/reembolsos`)

1. **Garantía de Satisfacción de 14 Días**
   Queremos que use Ganancy con total tranquilidad. `[TODO: validar con abogado. El derecho de retracto en compras a distancia está regulado por el artículo 3 bis de la Ley N° 19.496; esta garantía es voluntaria y de 14 días]`. Ofrecemos una **garantía de satisfacción total de 14 días corridos** contados desde la contratación de cualquier plan de pago.

2. **Procedimiento Simple sin Fricción**
   Si la plataforma no cumple con sus expectativas, sólo debe enviar un correo a **contacto@ganancy.cl** dentro de los primeros 14 días indicando su correo de cuenta. No exigimos justificaciones engorrosas ni permanencias forzosas.

3. **Devolución de Fondos**
   Una vez solicitada, la orden de reembolso se emite en un plazo máximo de 24 a 48 horas hábiles al mismo medio de pago original `[TODO: confirmar que el procesador real soporta reembolso al medio original]` (tarjeta de débito/crédito bancaria chilena o procesador de pago). El abono efectivo dependerá de los tiempos interbancarios de su emisor (habitualmente entre 3 y 7 días hábiles).

4. **Planes anuales**
   `[TODO: definir si el reembolso del plan anual es total o prorrateado dentro de los 14 días, y cómo se calcula el monto.]`

5. **Cancelación a mitad de período**
   Si cancela después de los 14 días, `[TODO: definir si el servicio continúa hasta el fin del período pagado y no hay reembolso prorrateado]`.

6. **Precios de lanzamiento**
   `[TODO: definir si el reembolso aplica al precio de lanzamiento y si el monto corresponde al precio efectivamente pagado.]`
