import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, Loader, User } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';

export default function LoginView({ onLogin, onBack }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Credentials Submission (Cloudflare D1 Auth)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!email) {
      setError('Por favor, ingresa tu correo electrónico.');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Por favor, ingresa un correo electrónico válido.');
      return;
    }
    if (!password) {
      setError('Por favor, ingresa tu contraseña.');
      return;
    }
    if (isSignUp && password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (isSignUp && !displayName.trim()) {
      setError('Por favor, ingresa tu nombre completo.');
      return;
    }

    setIsLoading(true);
    try {
      const endpoint = isSignUp ? '/api/auth/register' : '/api/auth/login';
      const payload = isSignUp
        ? { email: email.trim(), password, displayName: displayName.trim() }
        : { email: email.trim(), password };
      const data = await apiFetch(endpoint, { method: 'POST', body: payload });
      if (data?.user) {
        const pendingOAuthReturn = sessionStorage.getItem('ganancy_oauth_return');
        if (pendingOAuthReturn && pendingOAuthReturn.startsWith('/api/oauth/authorize?')) {
          sessionStorage.removeItem('ganancy_oauth_return');
          window.location.href = pendingOAuthReturn;
          return;
        }
        onLogin(data.user);
      } else {
        setError('No se pudo completar la autenticación. Intenta nuevamente.');
      }
    } catch (err) {
      console.error("Error de autenticación:", err);
      setError(err.message || 'Ocurrió un error inesperado al intentar iniciar sesión.');
    } finally {
      setIsLoading(false);
    }
  };

  // OAuth directo con Google desde Cloudflare Functions
  const startOauthFlow = (provider) => {
    if (provider === 'google') {
      setError('');
      setIsLoading(true);
      const pendingOAuthReturn = sessionStorage.getItem('ganancy_oauth_return');
      const target =
        pendingOAuthReturn && pendingOAuthReturn.startsWith('/api/oauth/authorize?')
          ? `/api/auth/google?return_to=${encodeURIComponent(pendingOAuthReturn)}`
          : '/api/auth/google';
      window.location.href = target;
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-background-elements">
        <div className="blob blob-1"></div>
        <div className="blob blob-2"></div>
      </div>
      
      <div className="login-card glass-panel">
        {onBack && (
          <button 
            type="button" 
            onClick={onBack}
            style={{
              alignSelf: 'flex-start',
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary, #94a3b8)',
              fontSize: '12.5px',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              marginBottom: '16px',
              padding: 0,
              transition: 'color 0.2s'
            }}
          >
            ← Volver al Inicio
          </button>
        )}
        <div className="login-header" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <img 
            src="/ganancy_logo_dark.png" 
            alt="GANANCY" 
            style={{ height: '36px', width: 'auto', display: 'block', marginBottom: '12px' }} 
          />
          <p className="login-subtitle">Dashboard Financiero — Un producto de LINKI GROUP SpA</p>
        </div>

        {error && (
          <div className="login-error-alert">
            <span className="error-message">{error}</span>
          </div>
        )}

        {successMessage && (
          <div style={{
            background: 'rgba(16, 185, 129, 0.15)',
            border: '1px solid rgb(16, 185, 129)',
            borderRadius: '12px',
            padding: '12px',
            fontSize: '13px',
            color: 'rgb(16, 185, 129)',
            marginBottom: '20px',
            textAlign: 'center'
          }}>
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          {isSignUp && (
            <div className="input-group">
              <label htmlFor="displayName">Nombre Completo</label>
              <div className="input-field-wrapper">
                <User size={18} className="input-icon" />
                <input
                  id="displayName"
                  type="text"
                  placeholder="Tu Nombre Completo"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  disabled={isLoading}
                  required
                />
              </div>
            </div>
          )}

          <div className="input-group">
            <label htmlFor="email">Correo Electrónico</label>
            <div className="input-field-wrapper">
              <Mail size={18} className="input-icon" />
              <input
                id="email"
                type="email"
                placeholder="nombre@ganancy.cl"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>
          </div>

          <div className="input-group">
            <div className="label-row">
              <label htmlFor="password">Contraseña</label>
            </div>
            <div className="input-field-wrapper">
              <Lock size={18} className="input-icon" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
                disabled={isLoading}
                tabIndex="-1"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="login-submit-btn"
            disabled={isLoading}
            style={{
              background: isSignUp ? 'var(--success, #34c759)' : 'var(--accent, #0071e3)',
              color: '#ffffff',
              marginTop: '12px'
            }}
          >
            {isLoading ? (
              <span className="spinner-flex">
                <Loader size={18} className="spin-icon" /> Procesando...
              </span>
            ) : (
              isSignUp ? 'Crear Cuenta Real' : 'Iniciar Sesión'
            )}
          </button>
        </form>

        <div style={{
          textAlign: 'center',
          marginTop: '16px',
          fontSize: '13px',
          color: 'var(--text-secondary)'
        }}>
          <span>{isSignUp ? '¿Ya tienes una cuenta?' : '¿No tienes una cuenta aún?'} </span>
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError('');
              setSuccessMessage('');
            }}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--accent)',
              fontWeight: '600',
              cursor: 'pointer',
              textDecoration: 'underline',
              padding: '0'
            }}
          >
            {isSignUp ? 'Inicia Sesión aquí' : 'Regístrate aquí'}
          </button>
        </div>

        <div className="divider-container">
          <div className="divider-line"></div>
          <span className="divider-text">o continuar con</span>
          <div className="divider-line"></div>
        </div>

        <div className="social-login-grid" style={{ gridTemplateColumns: '1fr' }}>
          <button
            type="button"
            className="social-btn google-btn"
            onClick={() => startOauthFlow('google')}
            disabled={isLoading}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
            </svg>
            Google
          </button>
        </div>
      </div>
    </div>
  );
}
