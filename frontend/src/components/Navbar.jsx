import React, { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { LogOut, User, Activity, LayoutDashboard, Shield } from 'lucide-react';

const Navbar = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="glass-panel" style={{
      margin: '20px auto',
      width: '95%',
      maxWidth: '1200px',
      padding: '12px 24px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderRadius: '16px',
      border: '1px solid var(--border-color)',
      boxShadow: '0 8px 32px 0 rgba(0,0,0,0.2)'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }} onClick={() => navigate('/')}>
        <div style={{
          background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
          padding: '8px',
          borderRadius: '10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 0 15px rgba(99, 102, 241, 0.4)'
        }}>
          <Activity size={20} color="#fff" />
        </div>
        <span className="gradient-text glow-text-primary" style={{ fontWeight: 800, fontSize: '1.15rem' }}>
          PROD-ADAPT
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
        {user ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingRight: '12px', borderRight: '1px solid var(--border-color)' }}>
              {user.role === 'admin' ? (
                <Shield size={14} color="var(--primary)" style={{ filter: 'drop-shadow(0 0 5px var(--primary-glow))' }} />
              ) : (
                <User size={14} color="var(--secondary)" />
              )}
              <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
                <span style={{ fontSize: '0.8125rem', fontWeight: 600 }}>{user.username}</span>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {user.role}
                </span>
              </div>
            </div>

            <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} style={{
              color: 'var(--text-primary)',
              textDecoration: 'none',
              fontSize: '0.875rem',
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'var(--transition-fast)'
            }} className="nav-link-hover">
              <LayoutDashboard size={16} />
              Dashboard
            </Link>

            <button onClick={handleLogout} className="btn btn-secondary" style={{
              padding: '6px 12px',
              fontSize: '0.8125rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              borderRadius: '8px'
            }}>
              <LogOut size={14} />
              Logout
            </button>
          </>
        ) : (
          <div style={{ display: 'flex', gap: '12px' }}>
            <Link to="/login" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '0.875rem', fontWeight: 600 }}>
              Sign In
            </Link>
            <Link to="/register" style={{ color: 'var(--primary)', textDecoration: 'none', fontSize: '0.875rem', fontWeight: 600 }}>
              Register
            </Link>
          </div>
        )}
      </div>

      <style>{`
        .nav-link-hover:hover {
          color: var(--primary) !important;
        }
      `}</style>
    </nav>
  );
};

export default Navbar;
