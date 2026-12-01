import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  CalendarDays,
  FileCheck2,
  Users,
  Building2,
  Sliders,
  TrendingUp,
  History,
  CalendarCheck,
  AlertTriangle,
  X
} from 'lucide-react';

const Sidebar = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const role = user?.role || 'employee';

  const navItems = [
    // Employee Items
    {
      label: 'My Dashboard',
      path: '/employee',
      icon: LayoutDashboard,
      roles: ['employee'],
    },
    {
      label: 'My Leave Requests',
      path: '/employee/leaves',
      icon: CalendarDays,
      roles: ['employee'],
    },

    // Manager Items
    {
      label: 'Manager Dashboard',
      path: '/manager',
      icon: LayoutDashboard,
      roles: ['manager'],
    },
    {
      label: 'Leave Approvals',
      path: '/manager/approvals',
      icon: FileCheck2,
      roles: ['manager', 'admin'],
    },
    {
      label: 'Team Availability',
      path: '/availability',
      icon: CalendarCheck,
      roles: ['employee', 'manager', 'admin'],
    },
    {
      label: 'Escalations Center',
      path: '/escalations',
      icon: AlertTriangle,
      roles: ['manager', 'admin'],
    },

    // Analytics (Manager & Admin)
    {
      label: 'Leave Analytics',
      path: '/analytics',
      icon: TrendingUp,
      roles: ['manager', 'admin'],
    },

    // Admin Items
    {
      label: 'Admin Overview',
      path: '/admin',
      icon: LayoutDashboard,
      roles: ['admin'],
    },
    {
      label: 'Employee Directory',
      path: '/admin/employees',
      icon: Users,
      roles: ['admin'],
    },
    {
      label: 'Departments',
      path: '/admin/departments',
      icon: Building2,
      roles: ['admin'],
    },
    {
      label: 'Policies & Holidays',
      path: '/admin/policies',
      icon: Sliders,
      roles: ['admin'],
    },
    {
      label: 'Audit Trail',
      path: '/admin/audit',
      icon: History,
      roles: ['admin'],
    },
  ];

  const filteredItems = navItems.filter((item) => item.roles.includes(role));

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.4)',
            zIndex: 40,
            display: 'block'
          }}
        />
      )}

      <aside style={{
        width: '260px',
        backgroundColor: '#FFFFFF',
        borderRight: '1px solid var(--color-border-light)',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        zIndex: 50,
        position: isOpen ? 'fixed' : 'relative',
        top: 0,
        bottom: 0,
        left: 0,
        transition: 'transform 0.2s ease',
        transform: isOpen || window.innerWidth > 768 ? 'translateX(0)' : 'translateX(-100%)'
      }}>
        {/* Brand Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--color-border-light)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF'
            }}>
              <CalendarCheck size={22} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--color-primary)', letterSpacing: '-0.02em' }}>
                Attend<span style={{ color: 'var(--color-accent)' }}>Flow</span>
              </div>
              <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)', fontWeight: 500 }}>
                Workforce Intelligence
              </div>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="mobile-close-btn"
            style={{
              display: 'none',
              background: 'none',
              border: 'none',
              color: 'var(--color-text-muted)',
              cursor: 'pointer'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Current Role Tag */}
        <div style={{ padding: '0.75rem 1.5rem 0.25rem' }}>
          <div style={{
            fontSize: '0.6875rem',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: 'var(--color-text-muted)',
            fontWeight: 700
          }}>
            {role.toUpperCase()} PORTAL
          </div>
        </div>

        {/* Nav Links */}
        <nav style={{ flex: 1, padding: '0.5rem 0.75rem', overflowY: 'auto' }}>
          {filteredItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/employee' || item.path === '/manager' || item.path === '/admin'}
                onClick={() => onClose && onClose()}
                style={({ isActive }) => ({
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.85rem',
                  padding: '0.75rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.875rem',
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? '#FFFFFF' : 'var(--color-text)',
                  backgroundColor: isActive ? 'var(--color-primary)' : 'transparent',
                  marginBottom: '0.25rem',
                  transition: 'all 0.15s ease'
                })}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* User Card at bottom */}
        <div style={{
          padding: '1rem',
          borderTop: '1px solid var(--color-border-light)',
          backgroundColor: '#fafbfd'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              backgroundColor: 'var(--color-accent-light)',
              color: 'var(--color-accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '0.875rem',
              flexShrink: 0
            }}>
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: 'var(--color-text)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}>
                {user?.name || 'User'}
              </div>
              <div style={{
                fontSize: '0.75rem',
                color: 'var(--color-text-muted)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}>
                {user?.designation || user?.department_name || role}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
