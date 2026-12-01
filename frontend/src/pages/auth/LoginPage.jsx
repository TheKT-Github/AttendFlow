import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getPostLoginRedirect } from '../../utils/routeUtils';
import {
  CalendarCheck,
  Lock,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { toast } from 'react-toastify';

const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  // Destination intended by user before redirect to login
  const fromPath = location.state?.from?.pathname;

  const validate = () => {
    const errors = {};
    if (!email.trim()) {
      errors.email = 'Corporate email address is required';
    } else if (!/\S+@\S+\.\S+/.test(email.trim())) {
      errors.email = 'Please enter a valid email format';
    }

    if (!password) {
      errors.password = 'Password is required';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!validate()) {
      return;
    }

    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.name}!`);

      // Safe post-login redirection based on authorized role
      const destination = getPostLoginRedirect(fromPath, user.role);
      navigate(destination, { replace: true });
    } catch (err) {
      const status = err.response?.status;
      if (status === 403) {
        setErrorMessage(err.response?.data?.message || 'Your account has been deactivated. Please contact an Administrator.');
      } else {
        // Generic credentials error to prevent account enumeration
        setErrorMessage('Invalid email or password. Please check your credentials and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'var(--color-bg)',
      padding: '1.5rem'
    }}>
      {/* Brand Header */}
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <div style={{
          width: '56px',
          height: '56px',
          borderRadius: '16px',
          backgroundColor: 'var(--color-primary)',
          color: '#FFFFFF',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 1rem',
          boxShadow: 'var(--shadow-md)'
        }}>
          <CalendarCheck size={32} />
        </div>
        <h1 style={{ fontSize: '1.875rem', fontWeight: 800, color: 'var(--color-primary)', letterSpacing: '-0.03em' }}>
          Attend<span style={{ color: 'var(--color-accent)' }}>Flow</span>
        </h1>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9375rem', marginTop: '0.25rem' }}>
          Intelligent Leave & Workforce Operations Platform
        </p>
      </div>

      {/* Main Login Card */}
      <div className="card" style={{ width: '100%', maxWidth: '440px', padding: '2.25rem', boxShadow: 'var(--shadow-lg)' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-text)', marginBottom: '0.35rem' }}>
          Enterprise Sign In
        </h2>
        <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>
          Enter your authorized organization credentials to access your portal.
        </p>

        {/* Inline Error Message */}
        {errorMessage && (
          <div style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.65rem',
            padding: '0.75rem 1rem',
            backgroundColor: '#FEE2E2',
            border: '1px solid #FCA5A5',
            borderRadius: 'var(--radius-md)',
            color: '#B91C1C',
            fontSize: '0.8125rem',
            marginBottom: '1.25rem',
            lineHeight: 1.4
          }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <div>{errorMessage}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {/* Corporate Email Field */}
          <div className="form-group" style={{ marginBottom: '1.15rem' }}>
            <label className="form-label" htmlFor="corporate-email">
              Corporate Email Address <span style={{ color: 'var(--color-danger)' }}>*</span>
            </label>
            <div style={{ position: 'relative' }}>
              <Mail
                size={16}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: fieldErrors.email ? 'var(--color-danger)' : 'var(--color-text-muted)',
                  pointerEvents: 'none'
                }}
              />
              <input
                id="corporate-email"
                type="email"
                disabled={loading}
                className="form-input"
                style={{
                  paddingLeft: '2.3rem',
                  borderColor: fieldErrors.email ? 'var(--color-danger)' : undefined
                }}
                placeholder="name@attendflow.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: null });
                  if (errorMessage) setErrorMessage('');
                }}
                autoComplete="email"
                required
              />
            </div>
            {fieldErrors.email && (
              <div style={{ fontSize: '0.75rem', color: 'var(--color-danger)', marginTop: '0.35rem' }}>
                {fieldErrors.email}
              </div>
            )}
          </div>

          {/* Password Field with Show/Hide toggle */}
          <div className="form-group" style={{ marginBottom: '1.5rem' }}>
            <label className="form-label" htmlFor="user-password">
              Password <span style={{ color: 'var(--color-danger)' }}>*</span>
            </label>
            <div style={{ position: 'relative' }}>
              <Lock
                size={16}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: fieldErrors.password ? 'var(--color-danger)' : 'var(--color-text-muted)',
                  pointerEvents: 'none'
                }}
              />
              <input
                id="user-password"
                type={showPassword ? 'text' : 'password'}
                disabled={loading}
                className="form-input"
                style={{
                  paddingLeft: '2.3rem',
                  paddingRight: '2.5rem',
                  borderColor: fieldErrors.password ? 'var(--color-danger)' : undefined
                }}
                placeholder="Enter your corporate password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: null });
                  if (errorMessage) setErrorMessage('');
                }}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--color-text-muted)',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {fieldErrors.password && (
              <div style={{ fontSize: '0.75rem', color: 'var(--color-danger)', marginTop: '0.35rem' }}>
                {fieldErrors.password}
              </div>
            )}
          </div>

          {/* Submit Button with Loading State */}
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{
              width: '100%',
              padding: '0.75rem',
              fontSize: '0.9375rem',
              justifyContent: 'center',
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
                Authenticating...
              </>
            ) : (
              <>
                Sign In <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <div style={{
          marginTop: '1.75rem',
          paddingTop: '1.25rem',
          borderTop: '1px solid var(--color-border-light)',
          fontSize: '0.75rem',
          color: 'var(--color-text-muted)',
          textAlign: 'center',
          lineHeight: 1.5
        }}>
          Protected workforce portal. Role-based access and activity are audited in compliance with organization security policy.
        </div>
      </div>

      {/* Footer Branding */}
      <div style={{ marginTop: '2rem', fontSize: '0.75rem', color: 'var(--color-text-muted)', textAlign: 'center' }}>
        AttendFlow • Intelligent Leave & Workforce Operations Platform
      </div>
    </div>
  );
};

export default LoginPage;
