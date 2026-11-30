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
  ChevronRight,
  ChevronDown,
  Settings as SettingsIcon
} from 'lucide-react';
import GlobalSearchModal from './GlobalSearchModal';
import { useToast } from '../context/ToastContext';

const Navbar = ({ onToggleAdminSidebar }) => {
  const { user, logout } = useContext(AuthContext);
  const { settings } = useContext(SettingsContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotificationsDropdown(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfileDropdown(false);
      }
    };
    if (showNotificationsDropdown || showProfileDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showNotificationsDropdown, showProfileDropdown]);

  // Close mobile menu & profile dropdown on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setShowProfileDropdown(false);
  }, [location.pathname, location.search]);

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
      const res = await api.get('/auth/notifications');
      setNotifications(res.data.notifications || []);
      const countRes = await api.get('/auth/notifications/unread-count');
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
      transports: ['polling', 'websocket']
    });

    socket.on('connect', () => {
      setSocketConnected(true);
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('system_notification', (data) => {
      if (!data.user_id || data.user_id === 'all' || data.user_id === user.id) {
        setNotifications(prev => [data, ...prev]);
        setUnreadCount(prev => prev + 1);
        if (settings?.notifications?.socket_alerts !== false) {
          showToast(data.message, data.type || 'info', data.title);
        }
      }
    });

    socket.on('system_update', () => {
      fetchNotifications();
    });

    return () => {
      socket.disconnect();
    };
  }, [user, settings?.notifications?.socket_alerts]);

  const handleMarkAllRead = async () => {
    try {
      await api.post('/auth/notifications/mark-read');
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
          gap: '16px',
          borderRadius: '16px',
          border: '1px solid var(--border-color)',
          background: 'var(--bg-card)'
        }}>
          {/* Left: Mobile Sidebar Toggle (Admin/Employee) + Brand Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
            {user && (
              <button
                onClick={() => {
                  if (user.role === 'admin' && onToggleAdminSidebar) {
                    onToggleAdminSidebar();
                  } else {
                    setMobileMenuOpen(!mobileMenuOpen);
                  }
                }}
                className="mobile-hamburger-btn"
                style={{
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  padding: '8px',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  display: 'none',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
                title="Open Menu"
              >
                <Menu size={18} />
              </button>
            )}

            <div 
              style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }} 
              onClick={() => navigate(user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/')}
            >
              {settings.company_logo ? (
                <img
                  src={settings.company_logo}
                  alt="Logo"
                  style={{ width: '34px', height: '34px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0 }}
                />
              ) : (
                <div style={{
                  background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                  padding: '7px',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 0 14px var(--primary-glow)',
                  flexShrink: 0
                }}>
                  <Activity size={19} color="#fff" />
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span className="gradient-text glow-text-primary" style={{ fontWeight: 800, fontSize: '1.02rem', letterSpacing: '-0.02em', lineHeight: 1.1, whiteSpace: 'nowrap' }}>
                  {settings.company_name || 'PROD-ADAPT'}
                </span>
                <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  Enterprise Suite
                </span>
              </div>
            </div>
          </div>

          {/* Center: Clean Search Bar (+ Employee Links for non-admin only) */}
          {user && (
            <div className="navbar-center-area" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
              <button
                onClick={() => setIsSearchOpen(true)}
                className="desktop-search-bar"
                style={{
                  width: '100%',
                  maxWidth: user.role === 'admin' ? '420px' : '260px',
                  padding: '8px 14px',
                  borderRadius: '11px',
                  border: '1px solid var(--border-color)',
                  background: 'rgba(255, 255, 255, 0.04)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                  transition: 'var(--transition-fast)'
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  <Search size={15} color="var(--primary)" style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    Search tasks, staff...
                  </span>
                </span>
                <span style={{ fontSize: '0.68rem', background: 'var(--primary-light)', color: 'var(--primary)', padding: '2px 7px', borderRadius: '6px', fontWeight: 800, flexShrink: 0 }}>
                  Ctrl K
                </span>
              </button>

              {user.role !== 'admin' && (
                <div className="desktop-nav-links" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  {employeeNavLinks.map((link) => {
                    const active = isActive(link.to);
                    return (
                      <Link
                        key={link.to}
                        to={link.to}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '7px',
                          padding: '8px 13px',
                          borderRadius: '10px',
                          textDecoration: 'none',
                          fontSize: '0.83rem',
                          fontWeight: active ? 700 : 500,
                          whiteSpace: 'nowrap',
                          color: active ? '#fff' : 'var(--text-secondary)',
                          background: active ? 'linear-gradient(135deg, rgba(99, 102, 241, 0.25), rgba(14, 165, 233, 0.15))' : 'transparent',
                          border: active ? '1px solid rgba(99, 102, 241, 0.4)' : '1px solid transparent',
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
            </div>
          )}

          {/* Right: Live Sync Badge, Notification Bell, Profile Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
            {user ? (
              <>
                {/* Live Sync Badge */}
                <div className="nav-live-indicator desktop-only-btn" title={socketConnected ? "Real-Time Socket Connected" : "Connecting Real-Time Socket..."}>
                  <span className="pulse-dot" style={{ width: '6px', height: '6px', background: socketConnected ? 'var(--success)' : 'var(--warning)' }} />
                  <span>{socketConnected ? 'Live Sync' : 'Syncing...'}</span>
                </div>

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

                {/* Profile Dropdown */}
                <div style={{ position: 'relative' }} ref={profileRef}>
                  <button
                    type="button"
                    onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '9px',
                      padding: '5px 10px 5px 6px',
                      borderRadius: '12px',
                      background: showProfileDropdown ? 'var(--primary-light)' : 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      transition: 'var(--transition-fast)'
                    }}
                  >
                    {user.profile_pic ? (
                      <img
                        src={user.profile_pic}
                        alt="Avatar"
                        style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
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
                        fontWeight: 800,
                        flexShrink: 0
                      }}>
                        {(user.fullname || user.username || 'U')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="user-name-block" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.15 }}>
                      <span className="user-name-label" style={{ fontSize: '0.8rem', fontWeight: 700, maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {user.fullname || user.username}
                      </span>
                      <span style={{ fontSize: '0.62rem', color: user.role === 'admin' ? '#a5b4fc' : '#7dd3fc', fontWeight: 700, textTransform: 'uppercase' }}>
                        {user.role === 'admin' ? 'Admin' : 'Staff'}
                      </span>
                    </div>
                    <ChevronDown size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                  </button>

                  {showProfileDropdown && (
                    <div className="glass-panel" style={{
                      position: 'absolute',
                      right: 0,
                      top: '48px',
                      width: '220px',
                      borderRadius: '14px',
                      padding: '8px',
                      zIndex: 99999,
                      boxShadow: '0 20px 50px rgba(0,0,0,0.85)',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}>
                      <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-color)', marginBottom: '4px' }}>
                        <div style={{ fontSize: '0.82rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {user.fullname || user.username}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {user.email}
                        </div>
                      </div>

                      <Link
                        to="/profile"
                        onClick={() => setShowProfileDropdown(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '8px 10px', borderRadius: '9px', textDecoration: 'none', color: 'var(--text-primary)', fontSize: '0.82rem', fontWeight: 600 }}
                      >
                        <User size={15} color="var(--primary)" /> My Profile
                      </Link>

                      <Link
                        to="/change-password"
                        onClick={() => setShowProfileDropdown(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '8px 10px', borderRadius: '9px', textDecoration: 'none', color: 'var(--text-primary)', fontSize: '0.82rem', fontWeight: 600 }}
                      >
                        <Lock size={15} color="var(--secondary)" /> Change Password
                      </Link>

                      {user.role === 'admin' && (
                        <Link
                          to="/settings"
                          onClick={() => setShowProfileDropdown(false)}
                          style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '8px 10px', borderRadius: '9px', textDecoration: 'none', color: 'var(--text-primary)', fontSize: '0.82rem', fontWeight: 600 }}
                        >
                          <SettingsIcon size={15} color="var(--text-secondary)" /> System Settings
                        </Link>
                      )}

                      <div style={{ borderTop: '1px solid var(--border-color)', marginTop: '4px', paddingTop: '4px' }}>
                        <button
                          type="button"
                          onClick={handleLogout}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '9px',
                            padding: '8px 10px',
                            borderRadius: '9px',
                            border: 'none',
                            background: 'rgba(239, 68, 68, 0.1)',
                            color: 'var(--danger)',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          <LogOut size={15} /> Sign Out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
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
        }
        @media (max-width: 640px) {
          .desktop-search-bar {
            display: none !important;
          }
          .mobile-search-btn {
            display: flex !important;
          }
          .user-name-block {
            display: none !important;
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
