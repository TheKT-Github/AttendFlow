import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLE_HOMES } from '../../utils/routeUtils';
import { ShieldAlert, ArrowLeft, LogOut, Home } from 'lucide-react';

const AccessDeniedPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleReturnHome = () => {
    const homePath = user?.role ? (ROLE_HOMES[user.role] || '/login') : '/login';
    navigate(homePath, { replace: true });
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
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
      <div className="card" style={{
        maxWidth: '480px',
        width: '100%',
        padding: '2.5rem 2rem',
        textAlign: 'center',
        boxShadow: 'var(--shadow-lg)'
      }}>
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '16px',
          backgroundColor: '#FEE2E2',
          color: 'var(--color-danger)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 1.25rem'
        }}>
          <ShieldAlert size={34} />
        </div>

        <h1 style={{
          fontSize: '1.5rem',
          fontWeight: 800,
          color: 'var(--color-primary)',
          marginBottom: '0.5rem',
          letterSpacing: '-0.02em'
        }}>
          403 - Access Denied
        </h1>

        <p style={{
          color: 'var(--color-text-muted)',
          fontSize: '0.875rem',
          lineHeight: 1.5,
          marginBottom: '1.5rem'
        }}>
          You do not have permission to view or manage this section of AttendFlow.
          Access to this resource requires higher administrative privileges.
        </p>

        {user && (
          <div style={{
            backgroundColor: '#F8FAFC',
            border: '1px solid var(--color-border-light)',
            borderRadius: 'var(--radius-md)',
            padding: '0.75rem 1rem',
            marginBottom: '1.75rem',
            fontSize: '0.8125rem',
            textAlign: 'left'
          }}>
            <div style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem' }}>Current Session</div>
            <div style={{ fontWeight: 600, color: 'var(--color-text)', marginTop: '0.15rem' }}>
              {user.name} ({user.email})
            </div>
            <div style={{
              display: 'inline-block',
              marginTop: '0.4rem',
              fontSize: '0.6875rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              padding: '0.15rem 0.5rem',
              borderRadius: '4px',
              backgroundColor: 'var(--color-primary-light)',
              color: 'var(--color-primary)'
            }}>
              Role: {user.role}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <button
            onClick={handleReturnHome}
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', gap: '0.5rem', padding: '0.75rem' }}
          >
            <Home size={16} /> Return to Your Dashboard
          </button>

          <button
            onClick={handleLogout}
            className="btn btn-outline"
            style={{ width: '100%', justifyContent: 'center', gap: '0.5rem', padding: '0.75rem', color: 'var(--color-text-muted)' }}
          >
            <LogOut size={16} /> Switch Account / Sign Out
          </button>
        </div>
      </div>

      <div style={{ marginTop: '1.5rem', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
        AttendFlow Security • Role-Based Access Control Enforced
      </div>
    </div>
  );
};

export default AccessDeniedPage;
