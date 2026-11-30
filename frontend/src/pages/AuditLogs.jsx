import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api';
import {
  ShieldAlert,
  Search,
  Filter,
  Calendar,
  Clock,
  User,
  Globe,
  ArrowLeft,
  Activity,
  Key,
  UserCheck,
  UserX,
  LogIn,
  CheckCircle,
  FileText
} from 'lucide-react';

const AuditLogs = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  useEffect(() => {
    fetchLogs();
  }, [actionFilter, dateFilter]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      let url = '/audit/logs?';
      if (actionFilter !== 'all') url += `action=${encodeURIComponent(actionFilter)}&`;
      if (dateFilter) url += `date=${encodeURIComponent(dateFilter)}&`;
      if (search) url += `search=${encodeURIComponent(search)}&`;

      const res = await api.get(url);
      setLogs(res.data.logs || []);
    } catch (err) {
      console.error("Failed to load audit logs:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchLogs();
  };

  const getActionBadgeColor = (action) => {
    if (action === 'Admin Login') return { bg: 'rgba(239, 68, 68, 0.15)', color: 'var(--danger)', icon: <LogIn size={13} /> };
    if (action === 'Employee Login') return { bg: 'rgba(99, 102, 241, 0.15)', color: 'var(--primary)', icon: <LogIn size={13} /> };
    if (action === 'Employee Created') return { bg: 'rgba(34, 197, 94, 0.15)', color: 'var(--success)', icon: <UserCheck size={13} /> };
    if (action === 'Employee Deleted') return { bg: 'rgba(239, 68, 68, 0.15)', color: 'var(--danger)', icon: <UserX size={13} /> };
    if (action === 'Password Changed') return { bg: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', icon: <Key size={13} /> };
    if (action === 'OTP Verification') return { bg: 'rgba(168, 85, 247, 0.15)', color: '#a855f7', icon: <CheckCircle size={13} /> };
    return { bg: 'rgba(255, 255, 255, 0.08)', color: 'var(--text-primary)', icon: <Activity size={13} /> };
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 24px 60px' }}>
      
      {/* Header */}
      <div style={{ margin: '30px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button onClick={() => navigate('/admin')} className="btn btn-secondary" style={{ padding: '8px 14px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ArrowLeft size={16} /> Back to Admin
          </button>
          <div>
            <h1 className="gradient-text glow-text-primary" style={{ fontSize: '1.85rem', margin: 0, fontWeight: 800, display: 'flex', alignItems: 'center', gap: '10px' }}>
              <ShieldAlert size={26} color="var(--primary)" /> System Audit Logs
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', margin: 0 }}>
              Security activity tracking, user sign-in logs, IP addresses, and operational audit trail
            </p>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div className="glass-panel" style={{ padding: '18px', borderRadius: '16px', borderLeft: '4px solid var(--primary)' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>TOTAL AUDIT LOGS</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '4px' }}>{logs.length}</div>
        </div>
        <div className="glass-panel" style={{ padding: '18px', borderRadius: '16px', borderLeft: '4px solid var(--secondary)' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>SECURITY EVENT TYPES</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '4px', color: 'var(--secondary)' }}>8 Triggers</div>
        </div>
        <div className="glass-panel" style={{ padding: '18px', borderRadius: '16px', borderLeft: '4px solid var(--success)' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>ACCESS CONTROL</span>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, marginTop: '8px', color: 'var(--success)' }}>Admin Restricted</div>
        </div>
      </div>

      {/* Filter & Search Controls */}
      <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px', marginBottom: '24px' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
          
          {/* Search Box */}
          <div style={{ flex: 1, minWidth: '240px', position: 'relative' }}>
            <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="form-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, action, IP address, details..."
              style={{ paddingLeft: '36px' }}
            />
          </div>

          {/* Action Filter */}
          <div style={{ minWidth: '180px' }}>
            <select
              className="form-input"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              style={{ background: 'rgba(15, 23, 42, 0.9)' }}
            >
              <option value="all">All Actions</option>
              <option value="Admin Login">Admin Login</option>
              <option value="Employee Login">Employee Login</option>
              <option value="Employee Created">Employee Created</option>
              <option value="Employee Deleted">Employee Deleted</option>
              <option value="Task Created">Task Created</option>
              <option value="Task Updated">Task Updated</option>
              <option value="Password Changed">Password Changed</option>
              <option value="OTP Verification">OTP Verification</option>
            </select>
          </div>

          {/* Date Filter */}
          <div style={{ minWidth: '160px' }}>
            <input
              type="date"
              className="form-input"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ padding: '10px 18px', borderRadius: '10px', fontWeight: 600 }}>
            Filter Logs
          </button>
        </form>
      </div>

      {/* Logs Data Table */}
      <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
        {loading ? (
          <div style={{ display: 'flex', height: '200px', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{
              width: '30px',
              height: '30px',
              border: '3px solid rgba(255,255,255,0.1)',
              borderTopColor: 'var(--primary)',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite'
            }} />
          </div>
        ) : logs.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', textAlign: 'center', padding: '30px 0' }}>
            No audit log records match your filter criteria.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '12px' }}>Timestamp</th>
                  <th style={{ padding: '12px' }}>User</th>
                  <th style={{ padding: '12px' }}>Role</th>
                  <th style={{ padding: '12px' }}>Action</th>
                  <th style={{ padding: '12px' }}>Client IP</th>
                  <th style={{ padding: '12px' }}>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const badge = getActionBadgeColor(log.action);
                  return (
                    <tr key={log.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '12px', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 700 }}>{log.date}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{log.time}</div>
                      </td>
                      <td style={{ padding: '12px' }}>
                        <div style={{ fontWeight: 700 }}>{log.user_name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{log.user_email}</div>
                      </td>
                      <td style={{ padding: '12px' }}>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '8px',
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                          background: log.role === 'admin' ? 'rgba(99, 102, 241, 0.15)' : 'rgba(255,255,255,0.05)',
                          color: log.role === 'admin' ? 'var(--primary)' : 'var(--text-secondary)'
                        }}>
                          {log.role}
                        </span>
                      </td>
                      <td style={{ padding: '12px' }}>
                        <span style={{
                          padding: '4px 10px',
                          borderRadius: '10px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          background: badge.bg,
                          color: badge.color,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}>
                          {badge.icon} {log.action}
                        </span>
                      </td>
                      <td style={{ padding: '12px', fontFamily: 'monospace', fontSize: '0.8125rem', color: 'var(--secondary)' }}>
                        {log.ip_address}
                      </td>
                      <td style={{ padding: '12px', color: 'var(--text-secondary)', maxWidth: '300px' }}>
                        {log.details}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default AuditLogs;
