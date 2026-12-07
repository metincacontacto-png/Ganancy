import React, { useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import {
  Check, ShieldCheck, AlertCircle, X, Loader,
  Sparkles, Briefcase, Building, Lock, CheckCircle2, ChevronRight,
  User, Users, TrendingUp, LineChart, Cpu, Camera
} from 'lucide-react';
import { formatCLP } from '../data/financialData';

export default function SubscriptionView({ currentUser, onUpdateSubscription, onUpdateProfile, onNavigateBack, initialSubTab = "perfil" }) {
  const [activeSubTab, setActiveSubTab] = useState(initialSubTab); // "perfil" o "plan"
  
  React.useEffect(() => {
    setActiveSubTab(initialSubTab);
  }, [initialSubTab]);

  const [editName, setEditName] = useState(currentUser?.displayName || "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [selectedPlan, setSelectedPlan] = useState(null); // { id, name, price, yearlyPrice }
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [billingCycle, setBillingCycle] = useState('monthly'); // 'monthly' | 'yearly'

  // Mercado Pago Checkout & Cancelación
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState("");
  const [cancelError, setCancelError] = useState("");

  // Escucha actualizaciones de suscripción vía Supabase Realtime (webhook Mercado Pago)
  React.useEffect(() => {
    if (!currentUser?.id || currentUser?.provider !== 'supabase') return;

    const channel = supabase
      .channel(`profile-subscription-${currentUser.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${currentUser.id}`,
        },
        (payload) => {
          const nextStatus = payload.new?.subscription_status;
          if (nextStatus && nextStatus !== currentUser.subscription_status) {
            if (onUpdateSubscription) onUpdateSubscription(nextStatus);
            if (checkoutOpen) {
              setPaymentSuccess(true);
              setTimeout(() => setCheckoutOpen(false), 2500);
            }
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser?.id, currentUser?.provider, currentUser?.subscription_status, checkoutOpen, onUpdateSubscription]);

  const formatMoney = (val) => val === null ? "Cotizar" : (formatCLP ? formatCLP(val) : '$' + Math.round(val).toLocaleString('es-CL'));
  const plans = [
    {
      id: "plan_personal",
      name: "Plan Personal",
      price: 7000,
      originalPrice: 14000,
      yearlyPrice: 70000,
      originalYearlyPrice: 140000,
      icon: User,
      color: "#0071e3",
      target: "Uso Personal",
      desc: "Controla tus gastos, ingresos y deudas personales con IA. Ideal si todavía no necesitas separar tu negocio.",
      features: [
        "Panel financiero personal en tiempo real",
        "Escáner IA de boletas y facturas",
        "Flujo mensual y proyecciones de gasto",
        "Control de deudas y tarjetas",
        "Asesor IA básico de finanzas personales"
      ],
      popular: false
    },
    {
      id: "plan_completo",
      name: "Plan Completo (Empresa + Personal)",
      price: 10000,
      originalPrice: 20000,
      yearlyPrice: 100000,
      originalYearlyPrice: 200000,
      icon: Briefcase,
      color: "#0a84ff",
      target: "Todo en Uno",
      desc: "La solución total para separar de verdad tu vida de tu negocio. Controla tu caja, IA y auditoría en vivo.",
      features: [
        "Control de ingresos y egresos personales",
        "Gestión de deudas y cuotas individuales",
        "Separación Contable 1-Click (Vistas Negocio/Personal)",
        "Vista Consolidada Unificada en Tiempo Real",
        "Escáner Inteligente OCR de boletas y facturas",
        "Visor y almacenamiento digital de respaldos",
        "Gestor de activos y categorías con arrastrar y soltar",
        "Asesor contable y CFO con IA",
        "Simulador de punto de equilibrio y márgenes"
      ],
      popular: true
    },
    {
      id: "plan_familiar",
      name: "Plan Familiar (2 Usuarios)",
      price: 15000,
      originalPrice: 30000,
      yearlyPrice: 150000,
      originalYearlyPrice: 300000,
      icon: Users,
      color: "#ff9500",
      target: "Parejas y Familias",
      desc: "Dos personas gestionando las finanzas de un mismo panel. Ideal para parejas o socios del hogar.",
      features: [
        "Todo lo del Plan Personal",
        "Acceso para 2 personas al mismo panel",
        "Control colaborativo de ingresos y gastos",
        "Presupuesto y flujo mensual compartido",
        "Visión unificada de las cuentas del hogar"
      ],
      popular: false
    }
  ];


  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsSavingProfile(true);
    setProfileError("");
    setProfileSuccess(false);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 128;
        canvas.height = 128;
        ctx.drawImage(img, 0, 0, 128, 128);

        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7);

        if (onUpdateProfile) {
          onUpdateProfile({ photoURL: compressedBase64 })
            .then(() => {
              setIsSavingProfile(false);
              setProfileSuccess(true);
              setTimeout(() => setProfileSuccess(false), 2000);
            })
            .catch(err => {
              console.error(err);
              setIsSavingProfile(false);
              setProfileError("Error al guardar la foto en la base de datos.");
            });
        } else {
          setIsSavingProfile(false);
        }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleNameSave = async (e) => {
    e.preventDefault();
    if (!editName.trim()) {
      setProfileError("El nombre no puede estar vacío.");
      return;
    }

    setIsSavingProfile(true);
    setProfileError("");
    setProfileSuccess(false);

    try {
      if (onUpdateProfile) {
        await onUpdateProfile({ displayName: editName.trim() });
      }
      setProfileSuccess(true);
      setTimeout(() => setProfileSuccess(false), 2000);
    } catch (err) {
      console.error(err);
      setProfileError("Error al guardar el nombre en la base de datos.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const openCheckout = (plan) => {
    setSelectedPlan(plan);
    setCheckoutOpen(true);
    setIsProcessing(false);
    setPaymentSuccess(false);
    setErrorMessage("");
  };

  const handleMercadoPagoCheckout = async (plan) => {
    setErrorMessage("");
    if (currentUser?.provider !== 'supabase') {
      setErrorMessage("Debes crear una cuenta o iniciar sesión para contratar un plan con Mercado Pago.");
      return;
    }

    setIsProcessing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setErrorMessage("Tu sesión expiró. Por favor vuelve a iniciar sesión.");
        setIsProcessing(false);
        return;
      }

      const res = await fetch('/api/mp-create-subscription', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          planId: plan.id,
          billingCycle,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.init_point) {
        setErrorMessage(
          data.error || "No pudimos conectar con Mercado Pago. Intenta nuevamente o escribe a contacto@ganancy.cl."
        );
        setIsProcessing(false);
        return;
      }

      window.location.href = data.init_point;
    } catch (err) {
      console.error("Error al iniciar pago en Mercado Pago:", err);
      setErrorMessage("Error de conexión con Mercado Pago. Intenta nuevamente.");
      setIsProcessing(false);
    }
  };

  const handleCancelSubscription = async () => {
    const confirmed = window.confirm(
      "¿Seguro que deseas cancelar tu suscripción? Se detendrán los cobros futuros y mantendrás tu acceso hasta el fin del período ya pagado."
    );
    if (!confirmed) return;

    setCancelError("");
    setCancelSuccess("");
    setIsCancelling(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setCancelError("Tu sesión expiró. Vuelve a iniciar sesión para cancelar.");
        setIsCancelling(false);
        return;
      }

      const res = await fetch('/api/mp-cancel-subscription', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${session.access_token}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCancelError(data.error || "No pudimos cancelar la suscripción. Escríbenos a contacto@ganancy.cl.");
        setIsCancelling(false);
        return;
      }

      setCancelSuccess("Suscripción cancelada: no tendrás cobros futuros y mantienes tu acceso hasta el fin del período ya pagado.");
    } catch (err) {
      console.error("Error al cancelar suscripción en Mercado Pago:", err);
      setCancelError("Error de conexión al cancelar. Escríbenos a contacto@ganancy.cl.");
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div style={{
      maxWidth: '1200px',
      margin: '0 auto',
      padding: '40px 24px',
      fontFamily: 'system-ui, sans-serif',
      color: 'var(--text-primary)'
    }}>
      {/* Tab Switcher Segmented Control */}
      <div style={{ 
        display: 'inline-flex', 
        background: 'rgba(255, 255, 255, 0.04)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '16px',
        padding: '3px',
        gap: '4px',
        margin: '0 auto 48px auto',
        left: '50%',
        transform: 'translateX(-50%)',
        position: 'relative',
        boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.2)'
      }}>
        <button 
          onClick={() => setActiveSubTab("perfil")}
          style={{
            background: activeSubTab === "perfil" ? 'var(--accent, #0a84ff)' : 'transparent',
            color: activeSubTab === "perfil" ? '#ffffff' : 'var(--text-secondary, #94a3b8)',
            border: 'none',
            padding: '8px 20px',
            borderRadius: '12px',
            fontSize: '13.5px',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: activeSubTab === "perfil" ? '0 4px 10px rgba(10, 132, 255, 0.25)' : 'none'
          }}
        >
          <User size={15} /> Mi Perfil
        </button>
        <button 
          onClick={() => setActiveSubTab("plan")}
          style={{
            background: activeSubTab === "plan" ? 'var(--accent, #0a84ff)' : 'transparent',
            color: activeSubTab === "plan" ? '#ffffff' : 'var(--text-secondary, #94a3b8)',
            border: 'none',
            padding: '8px 20px',
            borderRadius: '12px',
            fontSize: '13.5px',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: activeSubTab === "plan" ? '0 4px 10px rgba(10, 132, 255, 0.25)' : 'none'
          }}
        >
          <ShieldCheck size={15} /> Mi Plan de Suscripción
        </button>
      </div>

      {activeSubTab === "perfil" ? (
        /* ========================================================
            TAB 1: USER PROFILE MANAGEMENT (NEW FUNCTIONALITY)
           ======================================================== */
        <div className="card glass-panel animate-fade-in" style={{
          maxWidth: '560px',
          margin: '0 auto',
          padding: '40px 32px',
          borderRadius: '24px',
          background: 'var(--bg-secondary, #1e293b)',
          border: '1px solid var(--border-color, rgba(255, 255, 255, 0.08))',
          boxShadow: 'var(--shadow-lg)'
        }}>
          {/* Header Info with Photo Upload */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '32px' }}>
            
            {/* Interactive Photo Avatar */}
            <div style={{ position: 'relative', width: '108px', height: '108px', marginBottom: '18px' }}>
              <div style={{
                width: '108px',
                height: '108px',
                borderRadius: '50%',
                overflow: 'hidden',
                background: 'linear-gradient(135deg, var(--accent, #0a84ff) 0%, #38bdf8 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '36px',
                fontWeight: 'bold',
                color: 'white',
                border: '3px solid rgba(255, 255, 255, 0.1)',
                boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                position: 'relative'
              }}>
                {currentUser.photoURL ? (
                  <img src={currentUser.photoURL} alt={currentUser.displayName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  currentUser.avatarInitials
                )}
              </div>
              
              {/* Photo Input Badge */}
              <label 
                htmlFor="profile-photo-upload" 
                style={{
                  position: 'absolute',
                  bottom: '2px',
                  right: '2px',
                  background: 'var(--accent, #0a84ff)',
                  color: 'white',
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                  transition: 'transform 0.2s',
                  border: '2px solid var(--bg-secondary, #1e293b)'
                }}
                title="Subir Foto de Perfil"
                className="photo-upload-badge"
              >
                <Camera size={14} />
              </label>
              <input 
                type="file" 
                id="profile-photo-upload" 
                accept="image/*" 
                onChange={handlePhotoChange} 
                style={{ display: 'none' }} 
                disabled={isSavingProfile}
              />
            </div>

            <h3 style={{ fontSize: '22px', fontWeight: '700', margin: '0 0 6px 0', color: 'var(--text-primary)' }}>{currentUser.displayName}</h3>
            <span style={{ fontSize: '13.5px', color: 'var(--text-secondary, #94a3b8)' }}>{currentUser.email}</span>
          </div>

          {/* Form */}
          <form onSubmit={handleNameSave} style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary, #94a3b8)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Nombre de Pantalla
              </label>
              <input 
                type="text" 
                value={editName}
                onChange={e => setEditName(e.target.value)}
                style={{
                  background: 'var(--bg-primary, #0f172a)',
                  border: '1px solid var(--border-color, rgba(255, 255, 255, 0.08))',
                  color: 'var(--text-primary, #f8fafc)',
                  padding: '12px 16px',
                  borderRadius: '12px',
                  fontSize: '14.5px',
                  outline: 'none',
                  transition: 'border-color 0.2s'
                }}
                placeholder="Nombre Completo"
                disabled={isSavingProfile}
              />
            </div>

            {/* Read-Only Meta Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '4px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '14px', background: 'rgba(255,255,255,0.02)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.04)' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-tertiary, #64748b)', textTransform: 'uppercase', fontWeight: 600 }}>Plan Actual</span>
                <span style={{ fontSize: '13.5px', color: 'var(--accent, #0a84ff)', fontWeight: 700 }}>
                  {currentUser.subscription_status === 'plan_personal' 
                    ? 'Plan Personal' 
                    : currentUser.subscription_status === 'plan_completo' 
                    ? 'Plan Completo (Empresa + Personal)' 
                    : currentUser.subscription_status === 'plan_familiar'
                    ? 'Plan Familiar (2 Usuarios)'
                    : currentUser.subscription_status === 'trial' 
                    ? 'Periodo de Prueba' 
                    : 'Demo Local'}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '14px', background: 'rgba(255,255,255,0.02)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.04)' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-tertiary, #64748b)', textTransform: 'uppercase', fontWeight: 600 }}>Servidor Cloud</span>
                <span style={{ fontSize: '13.5px', color: 'var(--text-secondary, #94a3b8)', fontWeight: 500 }}>
                  {currentUser.provider === 'supabase' ? 'Supabase Secure' : 'Local Sandbox'}
                </span>
              </div>
            </div>

            {profileError && (
              <div style={{ color: 'var(--error, #ff453a)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertCircle size={15} /> {profileError}
              </div>
            )}

            {profileSuccess && (
              <div style={{ color: 'var(--success, #34c759)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={15} /> ¡Perfil guardado con éxito!
              </div>
            )}

            <button 
              type="submit"
              disabled={isSavingProfile}
              style={{
                background: 'linear-gradient(135deg, var(--accent, #0a84ff) 0%, #0056b3 100%)',
                color: 'white',
                border: 'none',
                padding: '14px 24px',
                borderRadius: '12px',
                fontSize: '14.5px',
                fontWeight: '600',
                cursor: isSavingProfile ? 'not-allowed' : 'pointer',
                opacity: isSavingProfile ? 0.6 : 1,
                transition: 'all 0.2s',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                marginTop: '12px',
                boxShadow: '0 4px 12px rgba(10, 132, 255, 0.2)'
              }}
            >
              {isSavingProfile ? (
                <>
                  <Loader size={16} className="spin-icon" /> Guardando cambios...
                </>
              ) : (
                'Guardar Cambios'
              )}
            </button>
          </form>
        </div>
      ) : (
        /* ========================================================
            TAB 2: ORIGINAL SUBSCRIPTION PLANS & CHECKOUT
           ======================================================== */
        <>
          {currentUser?.mp_status === 'paused' && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '14px 18px',
              marginBottom: '24px',
              background: 'rgba(255, 159, 10, 0.1)',
              border: '1px solid rgba(255, 159, 10, 0.25)',
              borderRadius: '14px',
              color: '#ff9f0a',
              fontSize: '13px'
            }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>Tu suscripción en Mercado Pago está pausada. Revisa tu medio de pago o elige un plan para reactivarla.</span>
            </div>
          )}

          {/* Intro Header */}
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <span style={{
              background: 'rgba(var(--accent-rgb), 0.1)',
              color: 'var(--accent)',
              padding: '6px 14px',
              borderRadius: '20px',
              fontSize: '12px',
              fontWeight: '600',
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              display: 'inline-block',
              marginBottom: '16px'
            }}>
              Suscripciones en Pesos Chilenos (CLP) · Mercado Pago
            </span>
            <h2 style={{ fontSize: '34px', fontWeight: '800', margin: '0 0 12px 0', letterSpacing: '-0.02em', background: 'linear-gradient(135deg, var(--text-primary) 0%, var(--text-secondary) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Elige tu Plan en Ganancy
            </h2>
            <p style={{ fontSize: '15.5px', color: 'var(--text-secondary)', maxWidth: '640px', margin: '0 auto 24px', lineHeight: '1.6' }}>
              Paga en pesos chilenos con tarjetas de débito, crédito o Mercado Pago. Cancela cuando quieras sin permanencias forzosas.
            </p>

            {/* Toggle Mensual / Anual */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px', borderRadius: '999px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                style={{
                  padding: '8px 20px',
                  borderRadius: '999px',
                  border: 'none',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: billingCycle === 'monthly' ? 'var(--accent, #0a84ff)' : 'transparent',
                  color: billingCycle === 'monthly' ? '#ffffff' : 'var(--text-secondary)',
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
                  border: 'none',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: billingCycle === 'yearly' ? 'var(--accent, #0a84ff)' : 'transparent',
                  color: billingCycle === 'yearly' ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                <span>Anual</span>
                <span style={{ fontSize: '11px', background: '#10b981', color: '#ffffff', padding: '2px 8px', borderRadius: '999px', fontWeight: 700 }}>
                  2 meses gratis
                </span>
              </button>
            </div>
          </div>

          {/* Gestión de suscripción activa en Mercado Pago */}
          {currentUser?.mp_preapproval_id && (
            <div style={{
              maxWidth: '760px',
              margin: '0 auto 32px',
              padding: '18px 22px',
              borderRadius: '16px',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '14px'
            }}>
              <div style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--text-primary)' }}>Suscripción Mercado Pago:</strong>{' '}
                {cancelSuccess || currentUser.mp_status === 'cancelled'
                  ? 'Cancelada (sin cobros futuros; acceso vigente hasta fin de período).'
                  : 'Activa con renovación automática.'}
                {cancelSuccess && <div style={{ color: 'var(--success)', marginTop: '4px', fontSize: '12.5px' }}>{cancelSuccess}</div>}
                {cancelError && <div style={{ color: 'var(--error, #ff453a)', marginTop: '4px', fontSize: '12.5px' }}>{cancelError}</div>}
              </div>
              {currentUser.mp_status !== 'cancelled' && !cancelSuccess && (
                <button
                  type="button"
                  onClick={handleCancelSubscription}
                  disabled={isCancelling}
                  style={{
                    background: 'rgba(255, 69, 58, 0.1)',
                    color: '#ff453a',
                    border: '1px solid rgba(255, 69, 58, 0.35)',
                    borderRadius: '10px',
                    padding: '8px 14px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: isCancelling ? 'not-allowed' : 'pointer',
                    opacity: isCancelling ? 0.6 : 1
                  }}
                >
                  {isCancelling ? 'Cancelando...' : 'Cancelar suscripción'}
                </button>
              )}
            </div>
          )}

          {/* Pricing Table Grid */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', 
            gap: '32px',
            alignItems: 'stretch',
            marginBottom: '64px'
          }}>
            {plans.map((plan) => {
              const PlanIcon = plan.icon;
              const isYearly = billingCycle === 'yearly';
              const activePrice = isYearly ? plan.yearlyPrice : plan.price;
              const activeOriginalPrice = isYearly ? plan.originalYearlyPrice : plan.originalPrice;
              const activePeriod = isYearly ? 'anual' : 'mensual';
              const isCurrentPlan = currentUser?.subscription_status === plan.id && (currentUser?.mp_billing_cycle || 'monthly') === billingCycle && currentUser?.mp_status === 'authorized';
              return (
                <div 
                  key={plan.id}
                  className={`card glass-panel ${plan.popular ? 'active-border' : ''}`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: '24px',
                    padding: '32px',
                    background: 'var(--bg-secondary)',
                    border: plan.popular ? '2px solid var(--accent)' : '1px solid var(--border-color)',
                    boxShadow: plan.popular ? '0 20px 40px -15px rgba(var(--accent-rgb), 0.25)' : 'var(--shadow-md)',
                    transform: 'translateY(0px)',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  {/* Popular Badge */}
                  {plan.popular && (
                    <div style={{
                      position: 'absolute',
                      top: '18px',
                      right: '18px',
                      background: 'var(--accent)',
                      color: 'white',
                      fontSize: '10px',
                      fontWeight: '700',
                      textTransform: 'uppercase',
                      padding: '4px 10px',
                      borderRadius: '20px',
                      letterSpacing: '0.05em'
                    }}>
                      Recomendado
                    </div>
                  )}

                  {/* Plan Info */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
                    <div style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '14px',
                      backgroundColor: plan.popular ? 'rgba(var(--accent-rgb), 0.15)' : 'var(--border-color)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: plan.color
                    }}>
                      <PlanIcon size={24} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '20px', fontWeight: '700', margin: 0, color: 'var(--text-primary)' }}>{plan.name}</h3>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{plan.target}</span>
                    </div>
                  </div>

                  {/* Price Tag */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '20px' }}>
                    {activeOriginalPrice && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '13px', color: 'var(--text-tertiary)', textDecoration: 'line-through', fontWeight: '500' }}>
                          {formatMoney(activeOriginalPrice)}
                        </span>
                        <span style={{ 
                          fontSize: '9px', 
                          background: 'rgba(52, 199, 89, 0.15)', 
                          color: 'var(--success)', 
                          padding: '2px 6px', 
                          borderRadius: '4px', 
                          fontWeight: '700',
                          textTransform: 'uppercase',
                          letterSpacing: '0.02em'
                        }}>
                          Lanzamiento
                        </span>
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                      <span style={{ fontSize: '32px', fontWeight: '800', color: 'var(--text-primary)' }}>
                        {formatMoney(activePrice)}
                      </span>
                      <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: '500' }}>CLP / {activePeriod}</span>
                    </div>
                  </div>

                  <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: '1.5', margin: '0 0 24px 0', flexShrink: 0 }}>
                    {plan.desc}
                  </p>

                  <div style={{ borderBottom: '1px solid var(--border-color)', margin: '0 0 24px 0' }}></div>

                  {/* Features List */}
                  <ul style={{ 
                    listStyle: 'none', 
                    padding: 0, 
                    margin: '0 0 32px 0', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    gap: '14px',
                    flex: 1
                  }}>
                    {plan.features.map((feature, idx) => (
                      <li key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                        <Check size={16} color={plan.color} style={{ marginTop: '2px', flexShrink: 0 }} />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Checkout Trigger Button */}
                  <button 
                    onClick={() => openCheckout(plan)}
                    disabled={isCurrentPlan}
                    style={{
                      background: isCurrentPlan 
                        ? 'transparent' 
                        : plan.popular 
                        ? 'linear-gradient(135deg, var(--accent) 0%, #0056b3 100%)' 
                        : 'var(--bg-primary)',
                      border: isCurrentPlan 
                        ? '2px solid var(--border-color)' 
                        : plan.popular 
                        ? 'none' 
                        : '1px solid var(--border-color)',
                      color: isCurrentPlan ? 'var(--text-tertiary)' : '#ffffff',
                      padding: '14px 24px',
                      borderRadius: '14px',
                      fontSize: '14.5px',
                      fontWeight: '600',
                      cursor: isCurrentPlan ? 'default' : 'pointer',
                      width: '100%',
                      transition: 'all 0.2s',
                      boxShadow: plan.popular && !isCurrentPlan ? '0 8px 20px rgba(var(--accent-rgb), 0.25)' : 'none',
                      marginTop: 'auto'
                    }}
                  >
                    {isCurrentPlan 
                      ? 'Plan Activo' 
                      : currentUser?.mp_status === 'authorized'
                      ? 'Cambiar a este Plan'
                      : 'Suscribirme con Mercado Pago'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Security details info */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            padding: '20px 24px',
            background: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            borderRadius: '16px',
            maxWidth: '680px',
            margin: '0 auto',
            textAlign: 'center'
          }}>
            <ShieldCheck size={20} color="var(--success)" style={{ flexShrink: 0 }} />
            <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              Tus pagos son procesados directamente por <strong>Mercado Pago Chile</strong> en pesos chilenos (CLP). Ganancy nunca almacena los datos de tu tarjeta. Garantía de satisfacción de 14 días corridos escribiendo a contacto@ganancy.cl.
            </div>
          </div>
        </>
      )}

      {/* BACK NAVIGATION (ONLY FOR ACTIVE TRIAL USERS GESTIONING ACCOUNT) */}
      {onNavigateBack && (
        <div style={{ textAlign: 'center', marginTop: '32px' }}>
          <button 
            onClick={onNavigateBack}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: '13.5px',
              fontWeight: 500,
              cursor: 'pointer',
              textDecoration: 'underline'
            }}
          >
            Volver al Panel Financiero
          </button>
        </div>
      )}

      {/* ========================================================
          3D INTERACTIVE CREDIT CARD CHECKOUT MODAL (WOW FACTOR)
         ======================================================== */}
      {checkoutOpen && selectedPlan && (
        <div 
          className="modal-overlay" 
          style={{ zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => !isProcessing && setCheckoutOpen(false)}
        >
          <div 
            className="modal-content"
            onClick={e => e.stopPropagation()} 
            style={{ 
              maxWidth: '520px', 
              padding: '32px',
              background: 'var(--bg-secondary, #1e293b)',
              borderRadius: '24px',
              position: 'relative'
            }}
          >
            {/* Close Button */}
            {!isProcessing && (
              <button 
                className="close-btn" 
                onClick={() => setCheckoutOpen(false)}
                style={{ top: '20px', right: '20px' }}
              >
                <X size={18} />
              </button>
            )}

            {/* Step: SUCCESS PANEL */}
            {paymentSuccess ? (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: '40px 10px',
                animation: 'scaleIn 0.3s cubic-bezier(0.1, 0.8, 0.2, 1)'
              }}>
                <div style={{
                  width: '72px',
                  height: '72px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(52, 199, 89, 0.1)',
                  color: 'var(--success)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '24px'
                }}>
                  <CheckCircle2 size={48} strokeWidth={2.5} />
                </div>
                <h3 style={{ fontSize: '22px', fontWeight: '700', color: 'var(--text-primary)', margin: '0 0 10px 0' }}>
                  ¡Suscripción Activada!
                </h3>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', maxWidth: '340px', lineHeight: '1.5', margin: '0 0 20px 0' }}>
                  Tu plan <strong>{selectedPlan.name}</strong> ya está activo.
                </p>
                <div style={{
                  fontSize: '12px',
                  background: 'var(--bg-primary)',
                  padding: '8px 16px',
                  borderRadius: '20px',
                  color: 'var(--accent)',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <Loader className="spin-icon" size={12} /> Redireccionando al Panel...
                </div>
              </div>
            ) : isProcessing ? (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: '50px 10px'
              }}>
                <Loader className="spin-icon" size={48} style={{ color: 'var(--accent)', marginBottom: '24px' }} />
                <h3 style={{ fontSize: '18px', fontWeight: '600', color: 'var(--text-primary)', margin: '0 0 8px 0' }}>
                  Redirigiendo a Mercado Pago...
                </h3>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Te llevaremos a la pasarela oficial de Mercado Pago Chile para completar tu suscripción en CLP.
                </p>
              </div>
            ) : (
              <div>
                <div style={{ marginBottom: '20px' }}>
                  <h3 style={{ fontSize: '20px', fontWeight: '700', margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Lock size={18} color="var(--accent)" />
                    Confirmar Suscripción
                  </h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    Estás contratando <strong>{selectedPlan.name}</strong> por{' '}
                    <strong>{formatMoney(billingCycle === 'yearly' ? selectedPlan.yearlyPrice : selectedPlan.price)} CLP / {billingCycle === 'yearly' ? 'año' : 'mes'}</strong>.
                    Serás redirigido a Mercado Pago Chile para autorizar tu medio de pago.
                  </p>
                </div>

                {errorMessage && (
                  <div style={{
                    backgroundColor: 'rgba(255, 69, 58, 0.1)',
                    border: '1px solid rgba(255, 69, 58, 0.2)',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    color: 'var(--danger)',
                    fontSize: '12.5px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '16px'
                  }}>
                    <AlertCircle size={16} style={{ flexShrink: 0 }} />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleMercadoPagoCheckout(selectedPlan)}
                  style={{
                    background: 'linear-gradient(135deg, #009ee3 0%, #0071e3 100%)',
                    color: 'white',
                    border: 'none',
                    padding: '14px',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    fontSize: '14.5px',
                    fontWeight: '600',
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 12px rgba(0, 158, 227, 0.25)'
                  }}
                >
                  <Lock size={16} /> Continuar a Mercado Pago
                </button>
              </div>
            )}

          </div>
        </div>
      )}

    </div>
  );
}
