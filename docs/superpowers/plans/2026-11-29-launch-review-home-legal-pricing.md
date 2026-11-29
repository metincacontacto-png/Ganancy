# Plan de Implementación: Ajustes Críticos Pre-Lanzamiento (Home, Legal, Precios)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reordenar la página de inicio para priorizar la propuesta de valor, eliminar promesas tributarias vinculantes del SII, incorporar advertencias de precisión sobre la IA, transparentar los precios eliminando precios tachados/ofertas temporales (precios definitivos directos) y actualizar la titularidad corporativa a LINKI GROUP SpA.

**Architecture:** Modificación de `src/data/landingPageDefaults.js` para datos de plantilla por defecto y `src/sections/LandingPageView.jsx` para la estructura y orden de renderizado de la landing page.

**Tech Stack:** React 18 / Vite / Tailwind CSS / Vanilla JS.

---

### Task 1: Actualizar Datos de Plantilla (`src/data/landingPageDefaults.js`)

**Files:**
- Modify: `src/data/landingPageDefaults.js`

- [ ] **Step 1: Eliminar precios tachados (`originalPrice`) y fijar precios definitivos transparentes**
Quitar `originalPrice` de los planes y ajustar el subtítulo de precios a un mensaje claro y definitivo sin concepto de oferta temporal ni urgencia artificial:
`subtitle: "Precios transparentes y sin sorpresas. Cancela cuando quieras sin contratos ni permanencia."`

- [ ] **Step 2: Modificar FAQs con disclaimers legales y advertencia sobre IA**
Reemplazar la respuesta que garantiza justificación ante el SII por la advertencia organizativa y agregar la FAQ sobre posibles imprecisiones de la IA.

- [ ] **Step 3: Actualizar Footer con razón social LINKI GROUP SpA**
Actualizar `footer.brandText` y `footer.copyright` para reflejar la titularidad legal requerida:
```javascript
footer: {
  brandText: "GANANCY es un producto de LINKI GROUP SpA — El software de control de caja y finanzas definitivo para PYMEs y profesionales.",
  copyright: "© 2026 AgendaLink. Todos los derechos reservados. Un producto de LINKI GROUP SpA"
}
```

- [ ] **Step 4: Verificar sintaxis del archivo JS**
Comprobar mediante `node -c src/data/landingPageDefaults.js` que el archivo no tiene errores sintácticos.

- [ ] **Step 5: Commit de Task 1**
```bash
git add src/data/landingPageDefaults.js
git commit -m "feat(legal): update defaults with transparent pricing, IA disclaimer and LINKI GROUP SpA footer"
```

---

### Task 2: Reordenar Secciones y Refinar Copy en `src/sections/LandingPageView.jsx`

**Files:**
- Modify: `src/sections/LandingPageView.jsx`

- [ ] **Step 1: Invertir el orden de las secciones en el JSX**
Mover la sección `<section id="features" className="gy-section gy-section-alt">` (Propuesta de valor y herramientas principales) para que se renderice ANTES del bloque de aislamiento contable (`gy-section-tight`).

- [ ] **Step 2: Suavizar el copy del bloque de Aislamiento Contable**
Cambiar el tono de miedo al SII por orden financiero constructivo:
  - Eyebrow: `Aislamiento Contable Inteligente`
  - Título: `Separa tus finanzas para tomar el control de tu negocio`
  - Subtítulo: `Mantener las cuentas de tu empresa aisladas de tus gastos personales te da claridad absoluta y previene contingencias tributarias.`
  - Tarjeta negativa: `Sin separar tus finanzas` / `El riesgo del desorden financiero`.
  - Tarjeta positiva: `Con Ganancy` / `Control y tranquilidad en 1 clic`.

- [ ] **Step 3: Asegurar que las tarjetas de precios no muestren tachados si no hay `originalPrice`**
Validar que `plan.originalPrice` se oculte limpiamente cuando sea nulo o no esté definido.

- [ ] **Step 4: Commit de Task 2**
```bash
git add src/sections/LandingPageView.jsx
git commit -m "feat(home): prioritize value proposition over SII fear and simplify pricing cards"
```

---

### Task 3: Verificación y Compilación

**Files:**
- Test: Build de producción con Vite

- [ ] **Step 1: Ejecutar build de prueba**
Correr `npm run build` para asegurar que no hay errores de compilación ni dependencias rotas.

- [ ] **Step 2: Validar visualmente y mediante inspección los textos modificados**
Comprobar en el bundle y código que los textos coinciden exactamente con lo acordado.
