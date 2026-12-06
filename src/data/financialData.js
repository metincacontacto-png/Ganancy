// Datos ficticios de demostración para GANANCY (sin información real de clientes ni personas)

export const ACTIVOS_DATA = {
  total: 4250000,
  categories: [
    {
      id: "equipos",
      name: "Equipos tecnológicos",
      total: 2450000,
      items: [
        { name: "Notebook Oficina (Ejemplo)", value: 1450000 },
        { name: "Monitor y Periféricos (Ejemplo)", value: 450000 },
        { name: "Teléfono Corporativo (Ejemplo)", value: 550000 }
      ]
    },
    {
      id: "muebles",
      name: "Mobiliario y Oficina",
      total: 800000,
      items: [
        { name: "Escritorios y Sillas (Ejemplo)", value: 800000 }
      ]
    },
    {
      id: "liquidez",
      name: "Cuentas y Caja",
      total: 1000000,
      items: [
        { name: "Saldo Cuenta Empresa (Ejemplo)", value: 650000 },
        { name: "Fondo de Reserva Personal (Ejemplo)", value: 350000 }
      ]
    }
  ]
};

export const PASIVOS_DATA = [
  {
    id: "credito_be",
    name: "Crédito Capital de Trabajo (Ejemplo)",
    total: 2400000,
    cuotaActual: 6,
    cuotasTotales: 24,
    montoMensual: 100000,
    prepago: 1800000,
    completed: false,
    details: "Crédito PYME de ejemplo en 24 cuotas mensuales."
  },
  {
    id: "tdc_ejemplo",
    name: "Tarjeta de Crédito Empresarial (Ejemplo)",
    total: 720000,
    cuotaActual: 4,
    cuotasTotales: 12,
    montoMensual: 60000,
    prepago: 0,
    completed: false,
    details: "Compras de equipamiento en 12 cuotas sin interés (ejemplo)."
  },
  {
    id: "demo_pago_unico_1",
    name: "Saldo Proveedor Insumos (Ejemplo)",
    total: 350000,
    cuotaActual: 0,
    cuotasTotales: 1,
    montoMensual: 0,
    prepago: 0,
    completed: false,
    details: "Factura pendiente de pago único a proveedor (ejemplo)."
  },
  {
    id: "demo_pago_unico_2",
    name: "Impuesto Anual Pendiente (Ejemplo)",
    total: 240000,
    cuotaActual: 0,
    cuotasTotales: 1,
    montoMensual: 0,
    prepago: 0,
    completed: false,
    details: "Compromiso tributario anual de demostración."
  }
];

export const INGRESOS_FIJOS = [
  { id: "cliente_a", name: "Servicios Cliente A (Ejemplo)", value: 1850000 },
  { id: "cliente_b", name: "Servicios Cliente B (Ejemplo)", value: 1250000 },
  { id: "retiro_personal", name: "Sueldo / Retiro Personal (Ejemplo)", value: 1000000 }
];

export const EGRESOS_FIJOS = [
  { id: "arriendo_oficina", name: "Arriendo Oficina (Ejemplo)", value: 550000 },
  { id: "arriendo_hogar", name: "Arriendo Hogar (Ejemplo)", value: 620000 },
  { id: "cuotas_creditos", name: "Cuotas Créditos y Tarjetas (Ejemplo)", value: 160000 },
  { id: "servicios_basicos", name: "Servicios Básicos e Internet (Ejemplo)", value: 130000 },
  { id: "honorarios_contador", name: "Honorarios Contador (Ejemplo)", value: 90000 },
  { id: "herramientas_software", name: "Suscripciones y Software (Ejemplo)", value: 85000 }
];

export const HISTORICAL_FLOWS = [
  { month: "Ene 2026", q: "Q1 2026", ingresos: 3100000, egresos: 2150000, balance: 950000 },
  { month: "Feb 2026", q: "Q1 2026", ingresos: 3450000, egresos: 2280000, balance: 1170000 },
  { month: "Mar 2026", q: "Q1 2026", ingresos: 3820000, egresos: 2410000, balance: 1410000 },
  { month: "Abr 2026", q: "Q2 2026", ingresos: 4100000, egresos: 2590000, balance: 1510000 }
];

export const MONTH_DETAILS = {
  "Abr 2026": {
    ingresos: [
      { name: "Servicios Cliente A (Ejemplo)", value: 1850000, paid: true },
      { name: "Servicios Cliente B (Ejemplo)", value: 1250000, paid: true },
      { name: "Sueldo / Retiro Personal (Ejemplo)", value: 1000000, paid: false }
    ],
    egresos: [
      { name: "Arriendo Oficina (Ejemplo)", value: 550000, paid: true },
      { name: "Proveedores e Insumos (Ejemplo)", value: 640000, paid: true },
      { name: "Honorarios Contador (Ejemplo)", value: 90000, paid: true },
      { name: "Arriendo Hogar (Ejemplo)", value: 620000, paid: true },
      { name: "Supermercado y Servicios (Ejemplo)", value: 390000, paid: false }
    ]
  }
};

export const formatCLP = (value) => {
  return '$' + Math.round(value).toLocaleString('es-CL');
};
