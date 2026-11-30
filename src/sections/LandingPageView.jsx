import React, { useState, useRef, useEffect } from 'react';
import * as Icons from 'lucide-react';
import { LANDING_PAGE_DEFAULTS } from '../data/landingPageDefaults';
import { ContactContent } from './LegalContent';
import '../landing.css';

function Reveal({ children, className = '', as: Tag = 'div', delay = 0, ...rest }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={`gy-reveal ${visible ? 'is-visible' : ''} ${className}`}
      style={{ transitionDelay: visible ? `${delay}ms` : '0ms' }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

const PLAN_FEATURE_ICON_RULES = [
  [/escáner|ocr/i, 'Camera'],
  [/flujo|vista consolidada/i, 'BarChart3'],
  [/deudas|tarjetas/i, 'CreditCard'],
  [/asesor|cfo/i, 'Bot'],
  [/visor tributario/i, 'Package'],
  [/gestor de activos/i, 'Wrench'],
  [/perfiles familiares/i, 'Users'],
  [/switcher|selector/i, 'RefreshCw'],
  [/privacidad/i, 'Lock']
];

const getPlanFeatureIcon = (text) => {
  const match = PLAN_FEATURE_ICON_RULES.find(([pattern]) => pattern.test(text));
  return match ? match[1] : null;
};

const STEPS = [
  {
    num: '01',
    iconName: 'ScanLine',
    title: 'Registra en segundos',
    desc: 'Escanea una boleta con la IA o importa tu cartola y Excel. Ganancy hace el trabajo pesado por ti.'
  },
  {
    num: '02',
    iconName: 'Layers',
    title: 'Ganancy lo organiza',
    desc: 'Separa automáticamente lo personal de lo del negocio, calcula IVA y categoriza cada movimiento.'
  },
  {
    num: '03',
    iconName: 'LineChart',
    title: 'Decide con datos reales',
    desc: 'Consulta a tu asesor de IA, revisa tu flujo proyectado y toma decisiones con claridad.'
  }
];

function HeroPlatformPreview() {
  return (
    <div className="gy-mockup-inner">
      {/* Top App Bar inside Mockup */}
      <div className="gy-mockup-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img src="/ganancy_logo_light.png" alt="Ganancy" style={{ height: '22px', width: 'auto', display: 'block' }} />
          <div className="gy-mockup-pill-badge">
            <span className="gy-mockup-dot-green" />
            <span>Perfil Negocio · SpA</span>
          </div>
        </div>
        <div className="gy-mockup-top-nav">
          <span className="is-active">Panel Principal</span>
          <span>Flujo Mensual</span>
          <span>Comprobantes</span>
          <span className="gy-mockup-ai-tab">
            <Icons.Bot size={13} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} />
            Asesor IA Activo
          </span>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="gy-mockup-kpi-grid">
        <div className="gy-mockup-kpi-card">
          <div className="gy-kpi-label">Disponible en Caja</div>
          <div className="gy-kpi-value">$18.450.000 <span className="gy-kpi-unit">CLP</span></div>
          <div className="gy-kpi-delta positive">▲ +12.4% vs mes anterior</div>
        </div>
        <div className="gy-mockup-kpi-card">
          <div className="gy-kpi-label">Ingresos Registrados</div>
          <div className="gy-kpi-value">$12.800.000 <span className="gy-kpi-unit">CLP</span></div>
          <div className="gy-kpi-sub">Boletas y facturas al día</div>
        </div>
        <div className="gy-mockup-kpi-card">
          <div className="gy-kpi-label">Gastos Empresa</div>
          <div className="gy-kpi-value">$4.350.000 <span className="gy-kpi-unit">CLP</span></div>
          <div className="gy-kpi-sub">100% clasificado contable</div>
        </div>
      </div>

      {/* Chart & Insights Row */}
      <div className="gy-mockup-body-grid">
        <div className="gy-mockup-chart-card">
          <div className="gy-chart-head">
            <div>
              <div className="gy-chart-title">Flujo de Caja Proyectado</div>
              <div className="gy-chart-subtitle">Proyección automática a 6 meses con Inteligencia Artificial</div>
            </div>
            <span className="gy-chart-tag">En tiempo real</span>
          </div>
          <div className="gy-chart-svg-wrap">
            <svg viewBox="0 0 540 140" className="gy-chart-svg" preserveAspectRatio="none">
              <defs>
                <linearGradient id="gyCashGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00c8ff" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#0071e3" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path
                d="M 0,115 C 90,105 130,85 210,95 C 290,105 340,55 420,35 C 470,25 510,15 540,10 L 540,140 L 0,140 Z"
                fill="url(#gyCashGrad)"
              />
              <path
                d="M 0,115 C 90,105 130,85 210,95 C 290,105 340,55 420,35 C 470,25 510,15 540,10"
                fill="none"
                stroke="#00c8ff"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <circle cx="420" cy="35" r="5" fill="#ffffff" stroke="#0071e3" strokeWidth="3" />
            </svg>
            <div className="gy-chart-x-axis">
              <span>Ene</span>
              <span>Feb</span>
              <span>Mar</span>
              <span>Abr</span>
              <span>May</span>
              <span>Jun (Proy.)</span>
            </div>
          </div>
        </div>

        <div className="gy-mockup-ai-card">
          <div className="gy-ai-badge">
            <Icons.Bot size={15} />
            <span>Asesor Financiero IA</span>
          </div>
          <div className="gy-ai-message">
            &quot;Tu flujo proyectado cubre holgadamente el IVA y las remuneraciones del mes. Margen de reinversión: 22%.&quot;
          </div>
          <div className="gy-ai-task-list">
            <div className="gy-ai-task-item">
              <Icons.CheckCircle2 size={13} color="#12b76a" />
              <span>18 comprobantes registrados hoy</span>
            </div>
            <div className="gy-ai-task-item">
              <Icons.ShieldCheck size={13} color="#00c8ff" />
              <span>Separación contable verificada</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPageView({ onEnterLogin, landingPageData }) {
  const [activeFaq, setActiveFaq] = useState(null);
  const [activeLegalModal, setActiveLegalModal] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadSubmitted, setLeadSubmitted] = useState(false);

  const handleLeadSubmit = (e) => {
    e.preventDefault();
    if (!leadEmail) return;
    setLeadSubmitted(true);
    try {
      const link = document.createElement('a');
      link.href = '/ganancy_plantilla_modelo.xlsx';
      link.download = 'ganancy_plantilla_flujo_caja.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Error al iniciar la descarga:', err);
    }
  };

  const getFeatureCta = (id) => {
    switch (id) {
      case 'feat_1': return 'Ver mi panel';
      case 'feat_2': return 'Escanear comprobante';
      case 'feat_3': return 'Proyectar mi flujo';
      case 'feat_4': return 'Importar cartola';
      case 'feat_5': return 'Organizar mis deudas';
      case 'feat_6': return 'Separar mis finanzas';
      default: return 'Comenzar gratis';
    }
  };

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // PWA Install Prompt States
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallBtn, setShowInstallBtn] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isMacSafari, setIsMacSafari] = useState(false);
  const [showIosTip, setShowIosTip] = useState(false);

  React.useEffect(() => {
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent) || (navigator.maxTouchPoints > 1 && userAgent.includes('macintosh'));
    setIsIOS(isIosDevice);

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    
    const isSafariMac = userAgent.includes('safari') && !userAgent.includes('chrome') && !userAgent.includes('chromium') && !userAgent.includes('android') && !isIosDevice;
    setIsMacSafari(isSafariMac);

    if ((isIosDevice || isSafariMac) && !isStandalone) {
      setShowInstallBtn(true);
    }

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBtn(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstallClick = () => {
    if (isIOS || isMacSafari) {
      setShowIosTip(!showIosTip);
      return;
    }
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then((choiceResult) => {
      if (choiceResult.outcome === 'accepted') {
        console.log('El usuario aceptó instalar la PWA');
      }
      setDeferredPrompt(null);
      setShowInstallBtn(false);
    });
  };

  const data = {
    logoUrl: landingPageData?.logoUrl || LANDING_PAGE_DEFAULTS.logoUrl || null,
    hero: { ...LANDING_PAGE_DEFAULTS.hero, ...(landingPageData?.hero || {}) },
    featuresHeader: { ...LANDING_PAGE_DEFAULTS.featuresHeader, ...(landingPageData?.featuresHeader || {}) },
    features: landingPageData?.features || LANDING_PAGE_DEFAULTS.features,
    pricingHeader: { ...LANDING_PAGE_DEFAULTS.pricingHeader, ...(landingPageData?.pricingHeader || {}) },
    plans: landingPageData?.plans || LANDING_PAGE_DEFAULTS.plans,
    faqsHeader: { ...LANDING_PAGE_DEFAULTS.faqsHeader, ...(landingPageData?.faqsHeader || {}) },
    faqs: landingPageData?.faqs || LANDING_PAGE_DEFAULTS.faqs,
    footer: { ...LANDING_PAGE_DEFAULTS.footer, ...(landingPageData?.footer || {}) },
  };

  const { logoUrl, hero, featuresHeader, features, pricingHeader, plans, faqsHeader, faqs, footer } = data;

  const getIcon = (name, size = 20, color = 'currentColor', extraProps = {}) => {
    const IconComponent = Icons[name] || Icons.HelpCircle;
    return <IconComponent size={size} color={color} {...extraProps} />;
  };

  const formatMoney = (val) => {
    if (val === null || val === undefined) return 'Cotizar';
    const num = Number(val);
    const amount = (num > 0 && num < 100) ? num * 1000 : num;
    return '$' + new Intl.NumberFormat('es-CL', {
      maximumFractionDigits: 0
    }).format(amount) + ' CLP';
  };

  // Forzar precios estrictos en pesos chilenos ($7.000, $10.000, $15.000)
  const normalizedPlans = (plans || []).map((plan) => {
    let price = plan.price;
    let originalPrice = plan.originalPrice;
    let yearlyPrice = plan.yearlyPrice;

    if (plan.id === 'plan_personal' || plan.name?.toLowerCase().includes('personal')) {
      price = 7000;
      originalPrice = 14000;
      yearlyPrice = 70000;
    } else if (plan.id === 'plan_completo' || plan.name?.toLowerCase().includes('completo') || plan.name?.toLowerCase().includes('empresa')) {
      price = 10000;
      originalPrice = 20000;
      yearlyPrice = 100000;
    } else if (plan.id === 'plan_familiar' || plan.name?.toLowerCase().includes('familiar')) {
      price = 15000;
      originalPrice = 30000;
      yearlyPrice = 150000;
    } else {
      if (price && price < 100) price = price * 1000;
      if (originalPrice && originalPrice < 100) originalPrice = originalPrice * 1000;
      if (yearlyPrice && yearlyPrice < 1000) yearlyPrice = yearlyPrice * 1000;
    }

    return {
      ...plan,
      price,
      originalPrice,
      yearlyPrice: yearlyPrice || (price ? price * 10 : null)
    };
  });

  const footerBrand = 'Ganancy es un producto de LINKI GROUP SpA — El software de control de caja y finanzas para PYMEs y profesionales.';
  const footerCopyright = '© 2026 Ganancy. Todos los derechos reservados. Un producto de LINKI GROUP SpA';

  const closeMenuAnd = (fn) => (...args) => {
    setMenuOpen(false);
    if (fn) fn(...args);
  };

  const bentoSpan = (idx) => ([0, 5].includes(idx) ? '' : 'gy-span-1');

  const bentoVariant = (idx) => {
    if (idx === 0) return 'gy-bento-featured-blue';
    if (idx === 5) return 'gy-bento-featured-dark';
    if (idx === 2) return 'gy-bento-featured-amber';
    return '';
  };

  const bentoIconColor = (idx) => {
    if (idx === 2) return 'var(--gy-ink)';
    if (idx === 0 || idx === 5) return '#fff';
    return 'var(--gy-blue)';
  };

  // Envuelve una frase dentro de un texto en <em> serif itálica para el
  // acento editorial del hero. Si la frase no aparece (ej. copy editado
  // desde el admin), devuelve el texto plano sin romper nada.
  const emphasize = (text, phrase) => {
    if (!text || !phrase) return text;
    const idx = text.toLowerCase().indexOf(phrase.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <em className="gy-em">{text.slice(idx, idx + phrase.length)}</em>
        {text.slice(idx + phrase.length)}
      </>
    );
  };

  return (
    <div className="gy-landing">
      {/* HEADER */}
      <header className={`gy-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="gy-container gy-header-row">
          <img src={logoUrl || (scrolled ? '/ganancy_logo_light.png' : '/ganancy_logo_dark.png')} alt="GANANCY" className="gy-logo" />

          <div className="gy-header-right">
            <nav className="gy-nav">
              <a href="#features" className="gy-nav-link">Características</a>
              <a href="#pricing" className="gy-nav-link">Planes de Precios</a>
              <a href="#faqs" className="gy-nav-link">Preguntas Frecuentes</a>
              <button
                type="button"
                onClick={() => setActiveLegalModal('contact')}
                className="gy-nav-link"
                style={{ background: 'none', border: 'none', cursor: 'pointer', font: 'inherit', padding: 0 }}
              >
                Contacto
              </button>
            </nav>

            {showInstallBtn && (
              <div style={{ position: 'relative' }}>
                <button onClick={handleInstallClick} className="gy-btn gy-btn-md gy-btn-ghost-dark gy-install-btn">
                  <Icons.Download size={14} />
                  <span className="gy-install-text">Instalar app</span>
                </button>
                {showIosTip && (
                  <div className="gy-modal" style={{ position: 'absolute', top: '48px', right: 0, width: '260px', maxHeight: 'none', padding: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <strong style={{ fontSize: '13px' }}>
                        {isMacSafari ? 'Instalar en Mac' : 'Instalar en iPhone'}
                      </strong>
                      <button onClick={() => setShowIosTip(false)} className="gy-modal-close" style={{ position: 'static', width: '24px', height: '24px' }}>
                        <Icons.X size={13} />
                      </button>
                    </div>
                    <p style={{ margin: 0, fontSize: '11.5px', lineHeight: '1.4', color: 'var(--gy-text-soft)' }}>
                      {isMacSafari ? (
                        <>
                          1. En el menú superior de Safari, haz clic en <strong>Archivo</strong> (File).<br />
                          2. Selecciona <strong>&quot;Añadir al Dock...&quot;</strong> (Add to Dock...).
                        </>
                      ) : (
                        <>
                          1. Presiona el botón de <strong>Compartir</strong> <Icons.Share2 size={12} style={{ display: 'inline', verticalAlign: 'middle' }} /> en Safari.<br />
                          2. Selecciona <strong>&quot;Añadir a la pantalla de inicio&quot;</strong>.
                        </>
                      )}
                    </p>
                  </div>
                )}
              </div>
            )}

            <button onClick={onEnterLogin} className="gy-btn gy-btn-md gy-btn-dark-pill gy-header-desktop-cta">
              <span>Acceso Cliente</span>
              {getIcon('ArrowRight', 14)}
            </button>

            <button
              className="gy-menu-toggle"
              aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <Icons.X size={18} /> : <Icons.Menu size={18} />}
            </button>
          </div>
        </div>

        <div className={`gy-mobile-panel ${menuOpen ? 'is-open' : ''}`}>
          <a href="#features" onClick={closeMenuAnd()}>Características</a>
          <a href="#pricing" onClick={closeMenuAnd()}>Planes de Precios</a>
          <a href="#faqs" onClick={closeMenuAnd()}>Preguntas Frecuentes</a>
          <button
            type="button"
            onClick={closeMenuAnd(() => setActiveLegalModal('contact'))}
            style={{ textAlign: 'left', background: 'none', border: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer', padding: '8px 0' }}
          >
            Contacto
          </button>
          <button onClick={closeMenuAnd(onEnterLogin)} style={{ color: '#6fb4ff', fontWeight: 700 }}>
            Acceso Cliente
          </button>
        </div>
      </header>

      {/* HERO */}
      <section className="gy-hero">
        <div className="gy-aurora" />
        <div className="gy-sheen" />
        <div className="gy-hero-scrim" />
        <div className="gy-noise" />

        <div className="gy-hero-inner">
          {hero.badge && (
            <div className="gy-badge">
              {getIcon('Sparkles', 13, 'var(--gy-amber-light)')}
              <span>{hero.badge}</span>
            </div>
          )}

          <h1>{emphasize(hero.title, 'asesor de IA')}</h1>

          <p className="gy-hero-desc">{hero.desc}</p>

          <div className="gy-hero-actions">
            <button onClick={onEnterLogin} className="gy-btn gy-btn-lg gy-btn-primary">
              <span>{hero.ctaPrimary}</span>
              {getIcon('ArrowRight', 18)}
            </button>
            <a href="#pricing" className="gy-btn gy-btn-lg gy-btn-secondary">
              {hero.ctaSecondary}
            </a>
          </div>

          <div className="gy-trust-strip">
            <span>{getIcon('ShieldCheck', 14)} Encriptación TLS 1.3 / AES-256 (Supabase RLS)</span>
            <span>{getIcon('RefreshCw', 13)} Cancela cuando quieras</span>
            <span>{getIcon('MapPin', 13)} Hecho para PYMEs y profesionales en Chile</span>
          </div>
        </div>

        {/* HERO DEVICE VISUAL WITH BULLETS & OFFICIAL LOGO */}
        <div className="gy-hero-visual-wrap">
          <Reveal className="gy-device-frame" as="div">
            {/* Floating feature chips (bullets) */}
            <div className="gy-float-chip gy-chip-1">
              <span className="gy-chip-icon" style={{ background: 'rgba(18, 183, 106, 0.2)', color: '#12b76a' }}>
                <Icons.CheckCircle2 size={15} />
              </span>
              <span>Boleta procesada: <strong>$45.990</strong></span>
            </div>
            <div className="gy-float-chip gy-chip-2">
              <span className="gy-chip-icon" style={{ background: 'rgba(0, 113, 227, 0.2)', color: '#0071e3' }}>
                <Icons.Bot size={15} />
              </span>
              <span>Asesor IA: <strong>Flujo proyectado al día</strong></span>
            </div>
            <div className="gy-float-chip gy-chip-3">
              <span className="gy-chip-icon" style={{ background: 'rgba(255, 149, 0, 0.2)', color: '#ff9500' }}>
                <Icons.Layers size={15} />
              </span>
              <span>Separación: <strong>Personal vs Negocio</strong></span>
            </div>

            <div className="gy-device-chrome">
              <span />
              <span />
              <span />
              <div className="gy-chrome-url">
                <Icons.Lock size={11} style={{ opacity: 0.6 }} />
                <span>ganancy.cl/dashboard</span>
              </div>
            </div>

            <div className="gy-device-media">
              <HeroPlatformPreview />
            </div>
          </Reveal>
        </div>
      </section>

      {/* STEPS */}
      <section className="gy-steps-section">
        <div className="gy-container">
          <div className="gy-steps-grid">
            {STEPS.map((step, idx) => (
              <Reveal key={step.num} delay={idx * 90} className="gy-step-card" as="div">
                <div className="gy-step-icon">{getIcon(step.iconName, 24)}</div>
                <div className="gy-step-num">PASO {step.num}</div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES — BENTO */}
      <section id="features" className="gy-section gy-section-alt">
        <div className="gy-container">
          <Reveal className="gy-section-head">
            <span className="gy-eyebrow">{getIcon('Sparkles', 12, 'var(--gy-amber)')} Características</span>
            <h2>{featuresHeader.title}</h2>
            <p>{featuresHeader.subtitle}</p>
          </Reveal>

          <div className="gy-bento">
            {features.map((feat, idx) => (
              <Reveal
                key={feat.id}
                delay={(idx % 3) * 80}
                className={`gy-bento-card ${bentoSpan(idx)} ${bentoVariant(idx)}`}
                as="div"
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
                }}
              >
                <div className="gy-bento-icon">{getIcon(feat.iconName, 21, bentoIconColor(idx))}</div>
                <h3>{feat.title}</h3>
                <p>{feat.desc}</p>
                <button onClick={onEnterLogin} className="gy-bento-link">
                  {getFeatureCta(feat.id)} {getIcon('ArrowRight', 14)}
                </button>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* PROBLEM / SOLUTION */}
      <section className="gy-section gy-section-tight">
        <div className="gy-container">
          <Reveal className="gy-section-head">
            <span className="gy-eyebrow">{getIcon('Sparkles', 12, 'var(--gy-amber)')} Separación Inteligente</span>
            <h2>Mantén tus finanzas en orden desde el primer día</h2>
            <p>Aislar los gastos de tu negocio de tus cuentas personales te da claridad absoluta y previene desorden contable.</p>
          </Reveal>

          <div className="gy-split">
            <Reveal className="gy-split-card gy-bad">
              <div className="gy-split-icon">{getIcon('AlertTriangle', 22)}</div>
              <span className="gy-split-tag">Sin separar tus finanzas</span>
              <h3>El riesgo del desorden financiero</h3>
              <p>Pagar compras del negocio con cuentas personales o viceversa dificulta saber tu rentabilidad real y complica la gestión contable de tu empresa.</p>
              <ul className="gy-split-list">
                <li><span className="gy-split-check">{getIcon('X', 14)}</span> Falta de claridad en márgenes y ganancias</li>
                <li><span className="gy-split-check">{getIcon('X', 14)}</span> Comprobantes sueltos y difíciles de conciliar</li>
                <li><span className="gy-split-check">{getIcon('X', 14)}</span> Pérdida de tiempo en hojas de cálculo desactualizadas</li>
              </ul>
            </Reveal>

            <Reveal delay={100} className="gy-split-card gy-good">
              <div className="gy-split-icon">{getIcon('ShieldCheck', 22)}</div>
              <span className="gy-split-tag">Con Ganancy</span>
              <h3>Control y tranquilidad en 1 clic</h3>
              <p>Etiqueta y aísla tus cuentas contables al instante, respalda digitalmente cada boleta y consulta tu asesor IA antes de tomar decisiones.</p>
              <ul className="gy-split-list">
                <li><span className="gy-split-check">{getIcon('CheckCircle2', 14)}</span> Aislamiento contable en 1 clic (Negocio / Personal)</li>
                <li><span className="gy-split-check">{getIcon('CheckCircle2', 14)}</span> Respaldo digital organizado para tu contador</li>
                <li><span className="gy-split-check">{getIcon('CheckCircle2', 14)}</span> Asistencia IA para lectura de datos y control de flujo</li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* HISTORIA DE ORIGEN & CASOS BETA */}
      <section id="historia" className="gy-section" style={{ background: 'rgba(255,255,255,0.015)' }}>
        <div className="gy-container">
          <Reveal className="gy-section-head">
            <span className="gy-eyebrow">{getIcon('HeartHandshake', 12, 'var(--gy-amber)')} Por qué creamos Ganancy</span>
            <h2>Nacido de la frustración real de emprender en Chile</h2>
            <p style={{ maxWidth: '680px', margin: '0 auto' }}>
              Vimos a decenas de fundadores y profesionales perder fines de semana enteros cuadrando boletas en Excel,
              mezclando la tarjeta del negocio con la de la casa y llegando a ciegas a fin de mes. Creamos Ganancy para
              que ordenar tu dinero tome segundos, con un asesor de IA que te habla en simple y con datos reales de tu caja.
            </p>
          </Reveal>

          {/* CASOS DE LA BETA */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '20px',
            marginTop: '40px'
          }}>
            <Reveal delay={0} className="gy-card" style={{
              padding: '28px 24px',
              borderRadius: '16px',
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between'
            }}>
              <div>
                <div style={{ color: 'var(--gy-amber, #ffb340)', fontSize: '15px', marginBottom: '12px' }}>
                  ★★★★★
                </div>
                <p style={{ fontSize: '14.5px', color: 'var(--gy-text)', lineHeight: '1.6', fontStyle: 'italic', margin: '0 0 20px' }}>
                  &ldquo;Dejé de mezclar los gastos del negocio con los de mi casa. El escáner de boletas y la vista separada me ahorran unas 4 horas al mes antes de mandarle todo a mi contador.&rdquo;
                </p>
              </div>
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(0,113,227,0.2)', color: '#6fb4ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '13px' }}>
                  MV
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--gy-text)' }}>Matías V.</div>
                  <div style={{ fontSize: '12px', color: 'var(--gy-text-soft)' }}>Agencia de Servicios · Santiago</div>
                </div>
              </div>
            </Reveal>

            <Reveal delay={100} className="gy-card" style={{
              padding: '28px 24px',
              borderRadius: '16px',
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between'
            }}>
              <div>
                <div style={{ color: 'var(--gy-amber, #ffb340)', fontSize: '15px', marginBottom: '12px' }}>
                  ★★★★★
                </div>
                <p style={{ fontSize: '14.5px', color: 'var(--gy-text)', lineHeight: '1.6', fontStyle: 'italic', margin: '0 0 20px' }}>
                  &ldquo;Por fin sé exactamente cuánto dinero tendré disponible el próximo mes. El asesor de IA me ayudó a entender mi flujo sin tener que lidiar con fórmulas de Excel complicadas.&rdquo;
                </p>
              </div>
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(16,185,129,0.2)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '13px' }}>
                  CR
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--gy-text)' }}>Camila R.</div>
                  <div style={{ fontSize: '12px', color: 'var(--gy-text-soft)' }}>Consultora Independiente · Viña del Mar</div>
                </div>
              </div>
            </Reveal>

            <Reveal delay={200} className="gy-card" style={{
              padding: '28px 24px',
              borderRadius: '16px',
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between'
            }}>
              <div>
                <div style={{ color: 'var(--gy-amber, #ffb340)', fontSize: '15px', marginBottom: '12px' }}>
                  ★★★★★
                </div>
                <p style={{ fontSize: '14.5px', color: 'var(--gy-text)', lineHeight: '1.6', fontStyle: 'italic', margin: '0 0 20px' }}>
                  &ldquo;Subir una boleta sacándole una foto con el teléfono y que registre el monto e IVA al instante resolvió el 90% del desorden que siempre postergaba en mi local.&rdquo;
                </p>
              </div>
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(255,149,0,0.2)', color: '#ffb340', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '13px' }}>
                  FT
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--gy-text)' }}>Felipe T.</div>
                  <div style={{ fontSize: '12px', color: 'var(--gy-text-soft)' }}>Comercio & PYME · Puerto Varas</div>
                </div>
              </div>
            </Reveal>
          </div>

          {/* RESPALDO FUNDADOR / EQUIPO */}
          <Reveal delay={150} style={{
            marginTop: '32px',
            padding: '16px 20px',
            borderRadius: '12px',
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.06)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            fontSize: '13px',
            color: 'var(--gy-text-soft)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#6fb4ff' }}>{getIcon('ShieldCheck', 16)}</span>
              <span>Desarrollado y respaldado en Chile por <strong>LINKI GROUP SpA</strong> · RUT 78.333.254-K</span>
            </div>
            <div>
              Atención directa de fundadores: <a href="mailto:contacto@ganancy.cl" style={{ color: 'var(--gy-text)', fontWeight: 600, textDecoration: 'underline' }}>contacto@ganancy.cl</a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="gy-section gy-section-alt">
        <div className="gy-container">
          <Reveal className="gy-section-head">
            <span className="gy-eyebrow">{getIcon('Sparkles', 12, 'var(--gy-amber)')} Precios</span>
            <h2>{pricingHeader.title}</h2>
            <p>{pricingHeader.subtitle}</p>
          </Reveal>

          {/* TOGGLE MENSUAL / ANUAL */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '36px' }}>
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              style={{
                padding: '8px 20px',
                borderRadius: '999px',
                fontWeight: 600,
                fontSize: '14px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                background: billingCycle === 'monthly' ? '#0071e3' : 'rgba(255,255,255,0.06)',
                color: billingCycle === 'monthly' ? '#ffffff' : 'var(--gy-text-soft)',
                border: '1px solid ' + (billingCycle === 'monthly' ? '#0071e3' : 'rgba(255,255,255,0.12)'),
              }}
            >
              Mensual
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              style={{
                padding: '8px 20px',
                borderRadius: '999px',
                fontWeight: 600,
                fontSize: '14px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.2s',
                background: billingCycle === 'yearly' ? '#0071e3' : 'rgba(255,255,255,0.06)',
                color: billingCycle === 'yearly' ? '#ffffff' : 'var(--gy-text-soft)',
                border: '1px solid ' + (billingCycle === 'yearly' ? '#0071e3' : 'rgba(255,255,255,0.12)'),
              }}
            >
              <span>Anual</span>
              <span style={{ fontSize: '11px', background: '#10b981', color: '#ffffff', padding: '2px 8px', borderRadius: '999px', fontWeight: 700 }}>
                2 meses gratis
              </span>
            </button>
          </div>

          <div className="gy-pricing-grid">
            {normalizedPlans.map((plan, idx) => {
              const isYearly = billingCycle === 'yearly';
              const activePrice = isYearly ? (plan.yearlyPrice || plan.price * 10) : plan.price;
              const activePeriod = isYearly ? 'año' : plan.period;
              const activeOriginalPrice = isYearly ? (plan.originalPrice ? plan.originalPrice * 10 : null) : plan.originalPrice;

              return (
                <Reveal key={plan.id} delay={idx * 100} className={`gy-plan-card ${plan.popular ? 'gy-popular' : ''}`}>
                  {plan.tag && <div className="gy-plan-tag">{plan.tag}</div>}

                  <div className="gy-plan-head">
                    <div className="gy-plan-icon">{getIcon(plan.iconName || 'User', 19)}</div>
                    <h3>{plan.name}</h3>
                  </div>

                  <div>
                    {activeOriginalPrice && (
                      <div className="gy-price-row" style={{ marginBottom: '2px' }}>
                        <span className="gy-price-old">{formatMoney(activeOriginalPrice)}</span>
                        <span className="gy-price-badge">Lanzamiento · 100 cupos</span>
                      </div>
                    )}
                    <div className="gy-price-row">
                      <span className="gy-price-now">{formatMoney(activePrice)}</span>
                      {activePrice !== null && <span className="gy-price-period">/ {activePeriod}</span>}
                    </div>
                  </div>

                  <p className="gy-plan-desc">{plan.desc}</p>

                  <div className="gy-plan-divider" />

                  <ul className="gy-plan-features">
                    {(plan.features || []).map((feat, i) => {
                      const featIcon = getPlanFeatureIcon(feat);
                      return (
                        <li key={i}>
                          <span className="gy-plan-check">{getIcon('Check', 15, 'var(--gy-amber)')}</span>
                          {featIcon && (
                            <span className="gy-plan-feat-icon">{getIcon(featIcon, 14, 'var(--gy-amber)')}</span>
                          )}
                          <span>{feat}</span>
                        </li>
                      );
                    })}
                  </ul>

                  <button onClick={onEnterLogin} className={`gy-btn ${plan.popular ? 'gy-btn-primary' : 'gy-btn-secondary'}`} style={{ width: '100%', marginTop: '4px' }}>
                    {plan.price === null ? 'Contactar Ventas' : 'Comenzar con este Plan'}
                  </button>
                </Reveal>
              );
            })}
          </div>

          <div className="gy-guarantee-row">
            {getIcon('ShieldCheck', 16, 'var(--gy-blue)')}
            Garantía de devolución de 14 días · Cancela cuando quieras, sin contratos forzosos
          </div>

          <div style={{ marginTop: '28px', textAlign: 'center' }}>
            <p style={{ margin: '0 0 10px', fontSize: '13px', fontWeight: 600, color: 'var(--gy-text)' }}>
              Medios de pago locales aceptados en Chile
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px', alignItems: 'center' }}>
              <span style={{ background: 'rgba(255,255,255,0.06)', padding: '5px 12px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.1)', fontSize: '12px', color: 'var(--gy-text-soft)' }}>
                💳 Webpay Plus / Redcompra
              </span>
              <span style={{ background: 'rgba(255,255,255,0.06)', padding: '5px 12px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.1)', fontSize: '12px', color: 'var(--gy-text-soft)' }}>
                💳 Tarjetas de Débito y Crédito
              </span>
              <span style={{ background: 'rgba(255,255,255,0.06)', padding: '5px 12px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.1)', fontSize: '12px', color: 'var(--gy-text-soft)' }}>
                ⚡ Mercado Pago & MACH
              </span>
            </div>
            <p style={{ marginTop: '12px', fontSize: '12px', color: 'var(--gy-text-faint)', maxWidth: '640px', margin: '12px auto 0' }}>
              * Precios promocionales de lanzamiento garantizados durante los primeros 12 meses para los primeros 100 cupos registrados. Posterior a ese período, aplica precio de lista regular.
            </p>
          </div>
        </div>
      </section>

      {/* LEAD MAGNET */}
      <section className="gy-section" style={{ paddingTop: '20px', paddingBottom: '60px' }}>
        <div className="gy-container" style={{ maxWidth: '780px' }}>
          <Reveal className="gy-lead-card" style={{
            padding: '40px 32px',
            borderRadius: '20px',
            border: '1.5px solid rgba(0, 113, 227, 0.18)',
            background: 'linear-gradient(145deg, #ffffff 0%, #f8faff 100%)',
            boxShadow: '0 20px 48px rgba(0, 113, 227, 0.08), 0 4px 14px rgba(10, 13, 20, 0.03)',
            textAlign: 'center'
          }}>
            <div style={{ display: 'inline-flex', padding: '12px', borderRadius: '50%', background: 'rgba(0,113,227,0.1)', color: '#0071e3', marginBottom: '16px' }}>
              {getIcon('FileSpreadsheet', 26)}
            </div>
            <h3 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '10px', color: '#0a0d14', letterSpacing: '-0.4px' }}>
              ¿Aún no estás listo para contratar?
            </h3>
            <p style={{ fontSize: '15px', color: '#4b5563', marginBottom: '24px', lineHeight: '1.6', maxWidth: '540px', margin: '0 auto 24px' }}>
              Descarga gratis nuestra <strong style={{ color: '#0a0d14' }}>Plantilla de Flujo de Caja y Separación de Cuentas</strong> en Excel para comenzar a ordenar tus finanzas hoy mismo.
            </p>
            {leadSubmitted ? (
              <div style={{ padding: '16px 22px', borderRadius: '12px', background: 'rgba(16,185,129,0.12)', border: '1.5px solid rgba(16,185,129,0.35)', color: '#065f46', fontSize: '14.5px', fontWeight: 600, textAlign: 'center', maxWidth: '520px', margin: '0 auto' }}>
                <div style={{ marginBottom: '6px', fontWeight: 700, color: '#047857' }}>✓ ¡Descarga iniciada con éxito!</div>
                <div style={{ fontSize: '13px', color: '#374151', fontWeight: 400 }}>
                  Si la descarga no comenzó automáticamente,{' '}
                  <a href="/ganancy_plantilla_modelo.xlsx" download="ganancy_plantilla_flujo_caja.xlsx" style={{ color: '#0071e3', textDecoration: 'underline', fontWeight: 700 }}>
                    haz clic aquí para descargar el Excel
                  </a>.
                </div>
              </div>
            ) : (
              <form onSubmit={handleLeadSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', maxWidth: '480px', margin: '0 auto' }}>
                <input
                  type="email"
                  required
                  placeholder="Ingresa tu correo electrónico"
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  style={{
                    flex: '1 1 240px',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    border: '1.5px solid #d1d5db',
                    background: '#ffffff',
                    color: '#0f172a',
                    fontSize: '14.5px',
                    outline: 'none',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.03)'
                  }}
                />
                <button
                  type="submit"
                  className="gy-btn gy-btn-primary"
                  style={{ padding: '12px 22px', fontSize: '14.5px', fontWeight: 700, borderRadius: '10px' }}
                >
                  Descargar Plantilla Gratis
                </button>
              </form>
            )}
          </Reveal>
        </div>
      </section>

      {/* FAQS */}
      <section id="faqs" className="gy-section">
        <div className="gy-container">
          <Reveal className="gy-section-head">
            <span className="gy-eyebrow">{getIcon('Sparkles', 12, 'var(--gy-amber)')} Dudas frecuentes</span>
            <h2>{faqsHeader.title}</h2>
            <p>{faqsHeader.subtitle}</p>
          </Reveal>

          <div className="gy-faq-list">
            {faqs.map((faq, index) => (
              <Reveal key={index} delay={index * 60} className={`gy-faq-item ${activeFaq === index ? 'is-open' : ''}`}>
                <button
                  className="gy-faq-trigger"
                  onClick={() => setActiveFaq(activeFaq === index ? null : index)}
                  aria-expanded={activeFaq === index}
                >
                  <h4>{faq.q}</h4>
                  {getIcon('ChevronDown', 18)}
                </button>
                <div className="gy-faq-answer-wrap">
                  <div className="gy-faq-answer-inner">
                    <p>{faq.a}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="gy-final-cta">
        <div className="gy-aurora" style={{ opacity: 0.7 }} />
        <div className="gy-sheen" />
        <div className="gy-container">
          <h2>Tu dinero, finalmente <em className="gy-em">bajo control</em></h2>
          <p>Prueba Ganancy gratis y separa tus finanzas personales de tu negocio hoy mismo.</p>
          <div className="gy-hero-actions">
            <button onClick={onEnterLogin} className="gy-btn gy-btn-lg gy-btn-primary">
              <span>{hero.ctaPrimary}</span>
              {getIcon('ArrowRight', 18)}
            </button>
            <a href="#pricing" className="gy-btn gy-btn-lg gy-btn-ghost-dark">
              {hero.ctaSecondary}
            </a>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="gy-footer">
        <div className="gy-container gy-footer-inner">
          <div className="gy-footer-brand">{footerBrand}</div>
          <div className="gy-footer-copy">{footerCopyright}</div>
          <div className="gy-footer-links">
            <a href="/terminos">Términos de Servicio</a>
            <a href="/privacidad">Política de Privacidad</a>
            <a href="/reembolsos">Política de Reembolsos</a>
            <button onClick={() => setActiveLegalModal('contact')}>Contacto y Soporte</button>
          </div>
        </div>
      </footer>

      {/* LEGAL MODALS */}
      {activeLegalModal && (
        <div className="gy-modal-overlay" onClick={() => setActiveLegalModal(null)}>
          <div className="gy-modal" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setActiveLegalModal(null)} className="gy-modal-close">
              <Icons.X size={16} />
            </button>

            <h3>Contacto y Soporte</h3>

            <div className="gy-modal-body">
              <ContactContent />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
