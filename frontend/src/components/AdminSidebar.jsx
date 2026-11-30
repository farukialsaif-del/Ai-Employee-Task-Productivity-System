import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Users,
  Briefcase,
  BarChart2,
  Sparkles,
  FileText,
  Clock,
  Calendar,
  ShieldCheck,
  Settings,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  X
} from 'lucide-react';

const AdminSidebar = ({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = new URLSearchParams(location.search);
  const currentTab = searchParams.get('tab') || 'overview';
  const isAdminDashboard = location.pathname === '/admin';

  const dashboardLinks = [
    { id: 'overview', label: 'Overview', icon: <Activity size={18} />, tab: 'overview' },
    { id: 'employees', label: 'Staff Directory', icon: <Users size={18} />, tab: 'employees' },
    { id: 'tasks', label: 'Task Routing', icon: <Briefcase size={18} />, tab: 'tasks' },
    { id: 'analytics', label: 'Task Analytics', icon: <BarChart2 size={18} />, tab: 'analytics' },
    { id: 'predictive', label: 'AI Predictive Insights', icon: <Sparkles size={18} />, tab: 'predictive' },
  ];

  const moduleLinks = [
    { to: '/reports', label: 'Reports', icon: <FileText size={18} /> },
    { to: '/attendance', label: 'Attendance', icon: <Clock size={18} /> },
    { to: '/leaves', label: 'Leaves', icon: <Calendar size={18} /> },
    { to: '/audit-logs', label: 'Audit Logs', icon: <ShieldCheck size={18} /> },
    { to: '/settings', label: 'Settings', icon: <Settings size={18} /> },
    { to: '/backups', label: 'Backups', icon: <Database size={18} /> },
  ];

  const handleDashboardNav = (tab) => {
    navigate(`/admin?tab=${tab}`);
    if (setMobileOpen) setMobileOpen(false);
  };

  const handleModuleNav = (to) => {
    navigate(to);
    if (setMobileOpen) setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`admin-sidebar glass-panel ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
        aria-label="Admin Navigation Sidebar"
      >
        {/* Sidebar Header / Collapse Toggle */}
        <div className="admin-sidebar-header">
          {!collapsed && (
            <span className="admin-sidebar-section-label" style={{ margin: 0 }}>
              Operations Menu
            </span>
          )}
          <button
            type="button"
            className="sidebar-collapse-btn desktop-only-collapse"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>

          <button
            type="button"
            className="sidebar-collapse-btn mobile-only-close"
            onClick={() => setMobileOpen(false)}
            title="Close Menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Section 1: Dashboard Views */}
        <div className="admin-sidebar-group">
          {!collapsed && (
            <div className="admin-sidebar-section-label">Dashboard</div>
          )}
          {dashboardLinks.map((item) => {
            const active = isAdminDashboard && currentTab === item.tab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleDashboardNav(item.tab)}
                className={`sidebar-nav-item ${active ? 'active' : ''}`}
                title={collapsed ? item.label : undefined}
              >
                <span className="sidebar-nav-icon">{item.icon}</span>
                {!collapsed && <span className="sidebar-nav-label">{item.label}</span>}
              </button>
            );
          })}
        </div>

        <div className="admin-sidebar-divider" />

        {/* Section 2: System Modules */}
        <div className="admin-sidebar-group">
          {!collapsed && (
            <div className="admin-sidebar-section-label">Management Modules</div>
          )}
          {moduleLinks.map((item) => {
            const active = location.pathname.startsWith(item.to);
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => handleModuleNav(item.to)}
                className={`sidebar-nav-item ${active ? 'active' : ''}`}
                title={collapsed ? item.label : undefined}
              >
                <span className="sidebar-nav-icon">{item.icon}</span>
                {!collapsed && <span className="sidebar-nav-label">{item.label}</span>}
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
};

export default AdminSidebar;
