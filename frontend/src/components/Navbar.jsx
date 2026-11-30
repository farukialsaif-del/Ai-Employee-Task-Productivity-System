import React, { useContext, useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { SettingsContext } from '../context/SettingsContext';
import { io } from 'socket.io-client';
import api from '../services/api';
import { 
  LogOut, 
  User, 
  Activity, 
  LayoutDashboard, 
  ShieldCheck, 
  Bell, 
  Check, 
  X, 
  Briefcase, 
  AlertTriangle, 
  CheckCircle,
  Info,
  Lock,
  FileText,
  Clock,
  Calendar,
  Search,
  Menu,
  Sparkles,
  ChevronRight
} from 'lucide-react';
import GlobalSearchModal from './GlobalSearchModal';
import { useToast } from '../context/ToastContext';

const Navbar = () => {
  const { user, logout } = useContext(AuthContext);
  const { settings } = useContext(SettingsContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const notifRef = useRef(null);

  // Close notifications on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotificationsDropdown(false);
      }
    };
    if (showNotificationsDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showNotificationsDropdown]);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Global Ctrl+K shortcut
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.notifications || []);
      const countRes = await api.get('/notifications/unread-count');
      setUnreadCount(countRes.data.unread_count || 0);
    } catch (err) {
      console.error("Failed to load notifications:", err);
    }
  };

  useEffect(() => {
    fetchNotifications();

    if (!user) return;

    const socketUrl = api.defaults.baseURL ? api.defaults.baseURL.replace(/\/api\/?$/, '') : 'http://localhost:5000';
    const socket = io(socketUrl, {
      transports: ['websocket', 'polling']
    });

    socket.on('system_notification', (data) => {
      if (!data.user_id || data.user_id === 'all' || data.user_id === user.id) {
        setNotifications(prev => [data, ...prev]);
        setUnreadCount(prev => prev + 1);
        showToast(data.message, data.type || 'info', data.title);
      }
    });

    socket.on('system_update', () => {
      fetchNotifications();
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/mark-read');
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (err) {
      console.error("Failed to mark notifications read:", err);
    }
  };

  const getEventIcon = (eventType, type) => {
    if (eventType === 'task_completed' || type === 'success') return <CheckCircle size={14} color="var(--success)" />;
    if (eventType === 'task_deadline' || eventType === 'password_changed' || type === 'warning') return <AlertTriangle size={14} color="var(--warning)" />;
    if (eventType === 'task_assigned') return <Briefcase size={14} color="var(--primary)" />;
    if (eventType === 'admin_login' || eventType === 'employee_login') return <Lock size={14} color="var(--secondary)" />;
    return <Info size={14} color="var(--primary)" />;
  };

  const isActive = (path) => {
    if (path === '/admin' && location.pathname === '/admin') return true;
    if (path === '/dashboard' && location.pathname === '/dashboard') return true;
    if (path !== '/admin' && path !== '/dashboard' && location.pathname.startsWith(path)) return true;
    return false;
  };

  const adminNavLinks = [
    { to: '/admin', label: 'Admin', icon: <ShieldCheck size={16} /> },
    { to: '/reports', label: 'Reports', icon: <FileText size={16} /> },
    { to: '/attendance', label: 'Attendance', icon: <Clock size={16} /> },
    { to: '/leaves', label: 'Leaves', icon: <Calendar size={16} /> },
    { to: '/audit-logs', label: 'Audit Logs', icon: <Activity size={16} /> },
    { to: '/settings', label: 'Settings', icon: <Briefcase size={16} /> },
    { to: '/backups', label: 'Backups', icon: <Lock size={16} /> }
  ];

  const employeeNavLinks = [
    { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={16} /> },
    { to: '/attendance', label: 'Attendance', icon: <Clock size={16} /> },
    { to: '/leaves', label: 'Leaves', icon: <Calendar size={16} /> }
  ];

  const activeNavLinks = user?.role === 'admin' ? adminNavLinks : employeeNavLinks;

  return (
    <>
      <header style={{
        position: 'sticky',
        top: '12px',
        zIndex: 2000,
        width: '96%',
        maxWidth: '1380px',
        margin: '0 auto 20px auto'
      }}>
        <nav className="glass-panel" style={{
          padding: '10px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderRadius: '16px',
          border: '1px solid var(--border-color)',
          background: 'var(--bg-card)'
        }}>
          {/* Left: Brand + Quick Search */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div 
              style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }} 
              onClick={() => navigate(user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/')}
            >
              {settings.company_logo ? (
                <img
                  src={settings.company_logo}
                  alt="Logo"
                  style={{ width: '34px', height: '34px', borderRadius: '10px', objectFit: 'cover' }}
                />
              ) : (
                <div style={{
                  background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                  padding: '7px',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 0 14px var(--primary-glow)'
                }}>
                  <Activity size={19} color="#fff" />
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span className="gradient-text glow-text-primary" style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
                  {settings.company_name || 'PROD-ADAPT'}
                </span>
                <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>
                  Enterprise Suite
                </span>
              </div>
            </div>

            {/* Global Search Button & Live Sync Status */}
            {user && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  onClick={() => setIsSearchOpen(true)}
                  className="desktop-only-btn"
                  style={{
                    padding: '7px 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    background: 'rgba(255, 255, 255, 0.03)',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    transition: 'var(--transition-fast)'
                  }}
                >
                  <Search size={14} color="var(--primary)" />
                  <span style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    Search tasks, staff...
                  </span>
                  <span style={{ fontSize: '0.65rem', background: 'var(--primary-light)', color: 'var(--primary)', padding: '2px 5px', borderRadius: '5px', fontWeight: 800 }}>
                    Ctrl K
                  </span>
                </button>

                <div className="nav-live-indicator desktop-only-btn" title="Real-Time Socket Connected">
                  <span className="pulse-dot" style={{ width: '6px', height: '6px' }} />
                  <span>Live Sync</span>
                </div>
              </div>
            )}
          </div>

          {/* Center: Desktop Nav Links */}
          {user && (
            <div className="desktop-nav-links" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {activeNavLinks.map((link) => {
                const active = isActive(link.to);
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '8px 14px',
                      borderRadius: '10px',
                      textDecoration: 'none',
                      fontSize: '0.83rem',
                      fontWeight: active ? 700 : 500,
                      color: active ? '#fff' : 'var(--text-secondary)',
                      background: active ? 'linear-gradient(135deg, rgba(99, 102, 241, 0.25), rgba(14, 165, 233, 0.15))' : 'transparent',
                      border: active ? '1px solid rgba(99, 102, 241, 0.4)' : '1px solid transparent',
                      boxShadow: active ? '0 4px 12px rgba(99, 102, 241, 0.15)' : 'none',
                      transition: 'var(--transition-fast)'
                    }}
                  >
                    <span style={{ display: 'flex', color: active ? 'var(--primary)' : 'inherit' }}>
                      {link.icon}
                    </span>
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Right: Notification Bell, Profile, Logout, Mobile Hamburger */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {user ? (
              <>
                {/* Mobile Search Button */}
                <button
                  onClick={() => setIsSearchOpen(true)}
                  className="mobile-search-btn"
                  title="Search (Ctrl + K)"
                  style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-secondary)',
                    padding: '8px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    display: 'none',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Search size={16} />
                </button>

                {/* Notifications Dropdown */}
                <div style={{ position: 'relative' }} ref={notifRef}>
                  <button
                    onClick={() => setShowNotificationsDropdown(!showNotificationsDropdown)}
                    style={{
                      background: showNotificationsDropdown ? 'var(--primary-light)' : 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid var(--border-color)',
                      padding: '8px 10px',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      color: unreadCount > 0 ? 'var(--primary)' : 'var(--text-secondary)'
                    }}
                    title="Real-Time Notifications"
                  >
                    <Bell size={17} />
                    {unreadCount > 0 && (
                      <span style={{
                        background: 'var(--danger)',
                        color: '#fff',
                        borderRadius: '9999px',
                        padding: '1px 6px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        lineHeight: 1.2
                      }}>
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {/* Dropdown Panel */}
                  {showNotificationsDropdown && (
                    <div className="glass-panel" style={{
                      position: 'absolute',
                      right: 0,
                      top: '46px',
                      width: '340px',
                      maxWidth: '90vw',
                      maxHeight: '400px',
                      overflowY: 'auto',
                      borderRadius: '16px',
                      padding: '14px',
                      zIndex: 99999,
                      boxShadow: '0 20px 50px rgba(0,0,0,0.85)',
                      background: 'var(--bg-surface)'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                        <span style={{ fontWeight: 800, fontSize: '0.85rem' }}>
                          Notifications {unreadCount > 0 && `(${unreadCount} unread)`}
                        </span>
                        {unreadCount > 0 && (
                          <button onClick={handleMarkAllRead} style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 700 }}>
                            Mark all read
                          </button>
                        )}
                      </div>

                      {notifications.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', textAlign: 'center', padding: '16px 0' }}>
                          No notifications yet.
                        </p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {notifications.slice(0, 15).map((n, idx) => (
                            <div key={n.id || idx} style={{
                              padding: '9px 11px',
                              borderRadius: '10px',
                              background: !n.read ? 'var(--primary-light)' : 'rgba(255,255,255,0.02)',
                              borderLeft: `3px solid ${n.type === 'danger' ? 'var(--danger)' : n.type === 'warning' ? 'var(--warning)' : n.type === 'success' ? 'var(--success)' : 'var(--primary)'}`,
                              border: '1px solid var(--border-color)'
                            }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                                <span style={{ fontWeight: 700, fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                  {getEventIcon(n.event_type, n.type)} {n.title}
                                </span>
                                {!n.read && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--primary)' }} />}
                              </div>
                              <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                                {n.message}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Profile Pill */}
                <Link to="/profile" style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '9px', 
                  padding: '5px 12px 5px 6px',
                  borderRadius: '12px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid var(--border-color)',
                  textDecoration: 'none',
                  color: 'var(--text-primary)',
                  transition: 'var(--transition-fast)'
                }}>
                  {user.profile_pic ? (
                    <img 
                      src={user.profile_pic} 
                      alt="Avatar" 
                      style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      background: user.role === 'admin' ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'linear-gradient(135deg, #0ea5e9, #0284c7)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.78rem',
                      fontWeight: 800
                    }}>
                      {(user.fullname || user.username || 'U')[0].toUpperCase()}
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
                    <span className="user-name-label" style={{ fontSize: '0.8rem', fontWeight: 700, maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {user.fullname || user.username}
                    </span>
                    <span style={{ fontSize: '0.62rem', color: user.role === 'admin' ? '#a5b4fc' : '#7dd3fc', fontWeight: 700, textTransform: 'uppercase' }}>
                      {user.role === 'admin' ? 'Admin' : 'Staff'}
                    </span>
                  </div>
                </Link>

                {/* Logout Button */}
                <button 
                  onClick={handleLogout} 
                  className="btn btn-secondary desktop-only-btn" 
                  style={{ padding: '7px 11px', fontSize: '0.78rem', borderRadius: '9px' }}
                  title="Sign out"
                >
                  <LogOut size={14} />
                  <span>Logout</span>
                </button>

                {/* Mobile Menu Hamburger Button */}
                <button
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="mobile-hamburger-btn"
                  style={{
                    background: mobileMenuOpen ? 'var(--primary-light)' : 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid var(--border-color)',
                    color: mobileMenuOpen ? 'var(--primary)' : 'var(--text-primary)',
                    padding: '8px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    display: 'none',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  title="Menu"
                >
                  {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
                </button>
              </>
            ) : (
              <div style={{ display: 'flex', gap: '8px' }}>
                <Link to="/login" className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem', textDecoration: 'none' }}>
                  Employee Sign In
                </Link>
                <Link to="/admin-login" className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.8rem', textDecoration: 'none' }}>
                  Admin Sign In
                </Link>
              </div>
            )}
          </div>
        </nav>

        {/* Mobile Dropdown Navigation Drawer */}
        {user && mobileMenuOpen && (
          <div className="glass-panel" style={{
            marginTop: '8px',
            padding: '14px',
            borderRadius: '16px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.65)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            animation: 'slideUp 0.2s ease-out'
          }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '0 6px 4px 6px' }}>
              Navigation Menu
            </div>
            {activeNavLinks.map((link) => {
              const active = isActive(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    textDecoration: 'none',
                    fontSize: '0.875rem',
                    fontWeight: active ? 700 : 500,
                    color: active ? 'var(--primary)' : 'var(--text-primary)',
                    background: active ? 'var(--primary-light)' : 'rgba(255, 255, 255, 0.02)',
                    border: active ? '1px solid var(--border-focus)' : '1px solid transparent'
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {link.icon} {link.label}
                  </span>
                  <ChevronRight size={14} color="var(--text-muted)" />
                </Link>
              );
            })}
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '8px', marginTop: '4px' }}>
              <button
                onClick={handleLogout}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '9px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  background: 'rgba(239, 68, 68, 0.1)',
                  color: 'var(--danger)',
                  fontWeight: 700,
                  fontSize: '0.825rem',
                  cursor: 'pointer'
                }}
              >
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          </div>
        )}
      </header>

      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />

      <style>{`
        @media (max-width: 1024px) {
          .desktop-nav-links {
            display: none !important;
          }
          .mobile-hamburger-btn {
            display: flex !important;
          }
          .desktop-only-btn {
            display: none !important;
          }
          .mobile-search-btn {
            display: flex !important;
          }
        }
        @media (max-width: 640px) {
          .user-name-label {
            display: none !important;
          }
        }
      `}</style>
    </>
  );
};

export default Navbar;
