// Default Template Data for GANANCY Landing Page
export const LANDING_PAGE_DEFAULTS = {
  hero: {
    badge: "Plataforma Financiera · Negocio + Personal",
    title: "Registra y ordena tu dinero con un asesor de IA",
    desc: "Ganancy es la plataforma financiera que te permite registrar y ordenar tu dinero — personal y de tu negocio — en un solo lugar, con un asesor de IA que te ayuda a tomar mejores decisiones.",
    ctaPrimary: "Probar Demo Gratis",
    ctaSecondary: "Ver Planes",
    imageUrl: "/ganancy_og.jpg"
  },
  featuresHeader: {
    title: "Todo lo que necesitas para tomar mejores decisiones",
    subtitle: "Desde registrar una boleta hasta proyectar tu flujo, Ganancy lo hace simple."
  },
  features: [
    {
      id: "feat_1",
      title: "Panel en tiempo real",
      desc: "Ve tus activos, pasivos, ingresos y egresos actualizados en un solo lugar.",
      iconName: "LayoutDashboard"
    },
    {
      id: "feat_2",
      title: "Escáner IA de boletas y facturas",
      desc: "Sube una foto de tu comprobante y la IA lo registra automáticamente. La IA extrae montos, RUT e IVA automáticamente. Revisa los datos antes de confirmar.",
      iconName: "ScanLine"
    },
    {
      id: "feat_3",
      title: "Flujo mensual y proyecciones",
      desc: "Anticipa cuánto dinero tendrás disponible antes de gastar.",
      iconName: "TrendingUp"
    },
    {
      id: "feat_4",
      title: "Importación de cartolas y planillas",
      desc: "Sube tus estados de cuenta o archivos Excel y Ganancy los procesa.",
      iconName: "FileSpreadsheet"
    },
    {
      id: "feat_5",
      title: "Control de deudas",
      desc: "Registra cuotas, tasas e instituciones. Sabe con exactitud cuánto debes y a quién.",
      iconName: "CreditCard"
    },
    {
      id: "feat_6",
      title: "Negocio y personal separados",
      desc: "Mantén tus finanzas laborales y personales en vistas distintas pero conectadas.",
      iconName: "Layers"
    }
  ],
  pricingHeader: {
    title: "Planes de Suscripción Flexibles",
    // TODO: confirmar si 100 cupos son totales o por plan, y fecha de cierre
    subtitle: "Precios de lanzamiento en pesos chilenos (CLP) para los primeros 100 cupos. Cancela cuando quieras sin permanencia."
  },
  plans: [
    {
      id: "plan_personal",
      name: "Plan Personal",
      price: 7000,
      originalPrice: 14000,
      yearlyPrice: 70000,
      period: "mes",
      iconName: "User",
      color: "#0071e3",
      desc: "Registra tus gastos, ingresos y deudas personales con el apoyo de un asesor de IA.",
      features: [
        "Asesor de IA para ordenar tus finanzas personales",
        "Panel financiero personal en tiempo real",
        "Escáner IA de boletas y facturas",
        "Flujo mensual y proyecciones de gasto",
        "Control de deudas y tarjetas de crédito"
      ]
    },
    {
      id: "plan_completo",
      name: "Plan Completo (Empresa + Personal)",
      price: 10000,
      originalPrice: 20000,
      yearlyPrice: 100000,
      period: "mes",
      iconName: "Briefcase",
      color: "#0a84ff",
      desc: "La solución total para separar de verdad tu vida de tu negocio. Organiza tu caja, clasifica tus gastos y consulta a tu asesor de IA.",
      features: [
        "Asesor de IA financiero y contable para tu negocio",
        "Separación contable en 1 clic: aísla los gastos de tu empresa para tu contador",
        "Vista consolidada unificada: visualiza el total de tu patrimonio uniendo negocio y cuentas personales",
        "Escáner inteligente de boletas y facturas",
        "Visor y almacenamiento digital de respaldos",
        "Gestión visual de activos y categorías",
        "Simulador de punto de equilibrio y márgenes"
      ],
      popular: true,
      tag: "Más Recomendado"
    },
    {
      id: "plan_familiar",
      name: "Plan Familiar (Multi-Perfil)",
      price: 15000,
      originalPrice: 30000,
      yearlyPrice: 150000,
      period: "mes",
      iconName: "Users",
      color: "#ff9500",
      desc: "Administra las finanzas de tu hogar de forma colaborativa. Crea perfiles independientes para cada miembro y visualiza el presupuesto familiar consolidado.",
      features: [
        "Todo lo del Plan Personal",
        "Hasta 4 perfiles independientes",
        "Selector rápido de perfiles",
        "Vista consolidada familiar en tiempo real",
        "Privacidad y separación de cuentas entre miembros"
      ],
      popular: false,
      tag: "Parejas y Familias"
    }
  ],
  faqsHeader: {
    title: "Preguntas Frecuentes",
    subtitle: "Entiende cómo Ganancy te ayuda a mantener tus finanzas bajo control"
  },
  faqs: [
    {
      q: "¿Por qué es peligroso mezclar finanzas personales con las de la empresa?",
      a: "Mezclar cuentas (ej: pagar la mercadería del negocio con tu cuenta personal, o comprar el supermercado de tu casa a nombre de la empresa) es catalogado como retiro encubierto o gasto rechazado. En una fiscalización puede ser observado como retiro encubierto o gasto rechazado, con posibles multas y rechazo de créditos de IVA."
    },
    {
      q: "¿Cómo funciona el Aislamiento Contable en 1-Click?",
      a: "Nuestra plataforma te permite ingresar tus transacciones y etiquetarlas al instante como 'Negocio' o 'Personal'. Con el selector superior de contexto, puedes aislar por completo tus balances de empresa para revisarlos con tu contador, o bien activar la 'Vista Consolidada'."
    },
    {
      q: "¿El Escáner IA y Visor SII cumplen con la normativa fiscal?",
      a: "Ganancy digitaliza y respalda tus boletas y facturas para que las tengas ordenadas y disponibles. Ganancy no reemplaza a tu contador ni garantiza que el SII acepte tus gastos. La responsabilidad tributaria sigue siendo tuya y de tu asesor."
    },
    {
      q: "¿La Inteligencia Artificial puede cometer errores en la lectura de comprobantes?",
      a: "Sí. Los modelos de Inteligencia Artificial leen automáticamente los documentos, pero pueden presentarse imprecisiones en la detección de RUT, montos o IVA según la calidad de la imagen. Por seguridad, siempre debes revisar y confirmar los datos antes de guardarlos."
    },
    {
      q: "¿Cómo puedo cambiar de plan de suscripción en el futuro?",
      a: "Puedes subir de categoría, bajar de plan o cancelar tu suscripción en cualquier momento y de forma inmediata desde la pestaña 'Mi Suscripción' en tu panel de control, sin contratos forzosos ni cargos ocultos."
    }
  ],
  footer: {
    // TODO: confirmar razón social y RUT; deben coincidir con Términos, Privacidad y boletas
    brandText: "Ganancy es un producto de LINKI GROUP SpA — El software de control de caja y finanzas para PYMEs y profesionales.",
    copyright: "© 2026 Ganancy. Todos los derechos reservados. Un producto de LINKI GROUP SpA"
  }
};
