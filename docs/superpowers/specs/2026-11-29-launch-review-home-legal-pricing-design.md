# Especificación de Diseño: Ajustes Críticos Pre-Lanzamiento (Home, Legal, Precios)

**Fecha:** 2026-11-29  
**Proyecto:** GANANCY (Web Landing & Home)  
**Objetivo:** Corregir riesgos legales tributarios, reordenar la jerarquía de la página de inicio priorizando la propuesta de valor sobre el miedo punitivo al SII, clarificar condiciones de precios de lanzamiento y actualizar la titularidad corporativa en el pie de página.

---

## 1. Contexto y Diagnóstico

En la auditoría previa al lanzamiento se identificaron cuatro riesgos críticos:
1. **Jerarquía invertida:** La home abre con el miedo a multas del SII (*"Mezclar tus finanzas te puede salir caro"*), relegando las funciones de valor (Dashboard, Asesor IA, Flujo proyectado, Deudas) al segundo plano.
2. **Afirmaciones legales excesivas:** El footer promete *"Cumple con la normativa tributaria del Servicio de Impuestos Internos (SII)"*, y la FAQ afirma taxativamente que los archivos *"demuestran que los gastos están debidamente justificados ante el SII"*. Esto expone al producto a contingencias legales frente a usuarios fiscalizados.
3. **Falta de aviso sobre IA:** No existe disclaimer informando que el OCR / IA puede fallar en RUT, montos o IVA.
4. **Precios y Footer desactualizados:** Los descuentos de lanzamiento no especifican vigencia ni condiciones, y la titularidad legal debe reflejar la sociedad matriz (**LINKI GROUP SpA**).

---

## 2. Decisiones de Diseño

### 2.1 Reordenamiento y Tono de la Home
- **Propuesta de valor primero:** Inmediatamente tras el Hero y los 3 pasos, la sección principal es **Características y Propuesta de Valor** (`#features`), destacando:
  - Dashboard interactivo consolidado en tiempo real.
  - Asesor IA y CFO conversacional.
  - Escáner inteligente de boletas/facturas.
  - Control de deudas y flujo proyectado.
- **Aislamiento Contable (ex "Por qué existe Ganancy"):** Se traslada hacia el final (antes de Precios). Se reformula el copy para cambiar la intimidación por tranquilidad: en lugar de asustar con *"El desorden que preocupa al SII"*, se presenta como *"Separación inteligente: Negocio y Personal en orden"*, explicando que mantener cuentas separadas evita contingencias tributarias y facilita la contabilidad.

### 2.2 Blindaje Legal y Disclaimers
- **Eliminación en Footer:** Se remueve cualquier afirmación de cumplimiento tributario normativo oficial.
- **Reescritura de la FAQ del Escáner:**
  - Se aclara que Ganancy es una herramienta de organización interna y respaldo digital, sin reemplazar la contabilidad formal ni constituir certificación ante el SII.
- **Aviso sobre IA:** Se incorpora en la FAQ y en el flujo del escáner la advertencia explícita de que la IA puede tener imprecisiones en lectura de datos y el usuario debe validar montos, RUT e IVA antes de confirmar.

### 2.3 Precios de Lanzamiento
- Subtítulo de precios actualizado con condiciones claras:
  - *"Tarifa especial de lanzamiento para los primeros 100 usuarios activos. El precio promocional se mantiene durante toda la vigencia de tu suscripción."*

### 2.4 Identidad y Footer Legal
- Actualización de copyright y marca en `landingPageDefaults.js`:
  ```text
  © 2026 AgendaLink. Todos los derechos reservados.
  Un producto de LINKI GROUP SpA
  ```

---

## 3. Plan de Modificaciones de Archivos

1. **`src/data/landingPageDefaults.js`**:
   - Actualizar textos de FAQs (quitar afirmación de justificación fiscal + agregar advertencia de IA).
   - Actualizar `pricingHeader.subtitle` con vigencia y condiciones.
   - Actualizar `footer.brandText` y `footer.copyright`.
2. **`src/sections/LandingPageView.jsx`**:
   - Mover el bloque de split/aislamiento contable posterior a las features principales.
   - Suavizar el copy de la sección de contraste (menos punitivo hacia el SII, más centrado en orden y control).
   - Añadir nota de condiciones al pie de las tarjetas de precios.

---

## 4. Criterios de Aceptación y Verificación
- [x] La propuesta de valor y herramientas (Dashboard, IA, Escáner) aparecen antes del bloque de separación contable.
- [x] No figura ninguna promesa de validación tributaria oficial o garantía ante el SII.
- [x] La FAQ advierte explícitamente sobre posibles errores de la IA al leer RUT, montos e IVA.
- [x] La sección de precios especifica la condición del descuento de lanzamiento.
- [x] El footer indica textualmente `© 2026 AgendaLink. Todos los derechos reservados. Un producto de LINKI GROUP SpA`.
- [x] Build de producción (`npm run build` o `npx vite build`) compila sin errores de sintaxis o tipos.
