import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api';
import {
  Clock,
  Calendar,
  CheckCircle,
  AlertTriangle,
  Coffee,
  LogOut,
  LogIn,
  ArrowLeft,
  User,
  History,
  ShieldCheck,
  Filter,
  AlertCircle,
  X
} from 'lucide-react';

import { useToast } from '../context/ToastContext';

const Attendance = () => {
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());
  const [todayStatus, setTodayStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState('success');

  // Admin filter
  const [employees, setEmployees] = useState([]);
  const [selectedEmpFilter, setSelectedEmpFilter] = useState('all');

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetchTodayStatus();
    fetchHistory();
    if (isAdmin) {
      fetchEmployees();
    }
  }, [selectedEmpFilter]);

  const triggerAlert = (msg, type = 'success') => {
    setAlertMsg(msg);
    setAlertType(type);
    showToast(msg, type);
    setTimeout(() => setAlertMsg(null), 4000);
  };

  const fetchTodayStatus = async () => {
    try {
      const res = await api.get('/attendance/today');
      setTodayStatus(res.data);
    } catch (err) {
      console.error("Failed to load today's attendance status:", err);
    }
  };

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const url = isAdmin && selectedEmpFilter !== 'all' 
        ? `/attendance/history?employee_id=${selectedEmpFilter}`
        : '/attendance/history';
      const res = await api.get(url);
      setHistory(res.data.history || []);
    } catch (err) {
      console.error("Failed to load attendance history:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const res = await api.get('/admin/employees');
      setEmployees(res.data.employees || []);
    } catch (err) {
      console.error("Failed to load employee list:", err);
    }
  };

  const handleAction = async (endpoint, successMessage) => {
    setActionLoading(true);
    try {
      const res = await api.post(`/attendance/${endpoint}`);
      triggerAlert(res.data.message || successMessage);
      fetchTodayStatus();
      fetchHistory();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Attendance action failed.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const rec = todayStatus?.record;

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 24px 60px' }}>
      
      {/* Toast Alert Banner */}
      {alertMsg && (
        <div className="glass-panel toast-notification-banner" style={{
          background: alertType === 'success' 
            ? 'rgba(34, 197, 94, 0.95)' 
            : alertType === 'warning' 
            ? 'rgba(234, 179, 8, 0.95)' 
            : alertType === 'info' 
            ? 'rgba(59, 130, 246, 0.95)' 
            : 'rgba(239, 68, 68, 0.95)',
          borderLeft: `4px solid ${
            alertType === 'success' ? '#22c55e' : alertType === 'warning' ? '#eab308' : alertType === 'info' ? '#3b82f6' : '#ef4444'
          }`
        }}>
          {alertType === 'success' ? <CheckCircle size={20} style={{ flexShrink: 0 }} /> : <AlertCircle size={20} style={{ flexShrink: 0 }} />}
          <span style={{ fontSize: '0.875rem', flex: 1, wordBreak: 'break-word' }}>{alertMsg}</span>
          <button
            onClick={() => setAlertMsg(null)}
            style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', opacity: 0.9, flexShrink: 0 }}
            title="Close"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Top Header */}
      <div style={{ margin: '30px 0', display: 'flex', alignItems: 'center', gap: '16px' }}>
        <button onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')} className="btn btn-secondary" style={{ padding: '8px 14px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <ArrowLeft size={16} /> Back to Dashboard
        </button>
        <div>
          <h1 className="gradient-text glow-text-primary" style={{ fontSize: '1.85rem', margin: 0, fontWeight: 800 }}>
            {isAdmin ? 'Employee Attendance Management' : 'My Daily Attendance & Time Tracker'}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', margin: 0 }}>
            Clock check-in, check-out, break intervals, working hours, and attendance logs
          </p>
        </div>
      </div>

      {/* Check In / Out Control Card */}
      <div className="glass-panel" style={{ padding: '30px', borderRadius: '24px', marginBottom: '30px', border: '1px solid var(--border-color)', background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.05), rgba(15, 23, 42, 0.4))' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          
          {/* Live Clock & Status */}
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              TODAY'S LIVE TIME TRACKER
            </div>
            <div style={{ fontSize: '2.5rem', fontWeight: 900, margin: '4px 0 2px', fontFamily: 'monospace' }}>
              {currentTime}
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
          </div>

          {/* Status Badges */}
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ padding: '10px 16px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>STATUS</div>
              <div style={{
                fontWeight: 800,
                fontSize: '0.9rem',
                marginTop: '2px',
                color: rec?.late_arrival ? 'var(--danger)' : rec?.check_in ? 'var(--success)' : 'var(--text-muted)'
              }}>
                {rec?.late_arrival ? '⚠️ LATE ARRIVAL' : rec?.check_in ? '✓ ON TIME' : 'NOT CHECKED IN'}
              </div>
            </div>

            <div style={{ padding: '10px 16px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>WORKING HOURS</div>
              <div style={{ fontWeight: 800, fontSize: '0.9rem', marginTop: '2px', color: 'var(--secondary)' }}>
                {rec?.working_hours || 0.0} hrs
              </div>
            </div>
          </div>

        </div>

        {/* Attendance Control Action Buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-color)' }}>
          
          {/* Check In Button */}
          <button
            onClick={() => handleAction('check-in', 'Checked in successfully!')}
            className="btn btn-primary"
            disabled={actionLoading || todayStatus?.checked_in}
            style={{ padding: '12px', borderRadius: '12px', fontWeight: 700, opacity: todayStatus?.checked_in ? 0.5 : 1 }}
          >
            <LogIn size={16} /> Check In
          </button>

          {/* Start Break Button */}
          <button
            onClick={() => handleAction('break-start', 'Break started.')}
            className="btn btn-secondary"
            disabled={actionLoading || !todayStatus?.checked_in || todayStatus?.checked_out || todayStatus?.on_break}
            style={{ padding: '12px', borderRadius: '12px', fontWeight: 700 }}
          >
            <Coffee size={16} color="var(--warning)" /> Start Break
          </button>

          {/* End Break Button */}
          <button
            onClick={() => handleAction('break-end', 'Break ended.')}
            className="btn btn-secondary"
            disabled={actionLoading || !todayStatus?.on_break}
            style={{ padding: '12px', borderRadius: '12px', fontWeight: 700, borderColor: todayStatus?.on_break ? 'var(--primary)' : undefined }}
          >
            <CheckCircle size={16} color="var(--success)" /> End Break
          </button>

          {/* Check Out Button */}
          <button
            onClick={() => handleAction('check-out', 'Checked out successfully!')}
            className="btn btn-secondary"
            disabled={actionLoading || !todayStatus?.checked_in || todayStatus?.checked_out}
            style={{ padding: '12px', borderRadius: '12px', fontWeight: 700, color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.3)' }}
          >
            <LogOut size={16} /> Check Out
          </button>

        </div>
      </div>

      {/* History Log Table Card */}
      <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <History size={18} color="var(--primary)" /> Attendance History Logs
          </h3>

          {/* Admin Employee Filter */}
          {isAdmin && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Filter size={14} color="var(--text-muted)" />
              <select
                className="form-input"
                value={selectedEmpFilter}
                onChange={(e) => setSelectedEmpFilter(e.target.value)}
                style={{ padding: '6px 12px', fontSize: '0.8125rem', background: 'rgba(15, 23, 42, 0.9)' }}
              >
                <option value="all">All Employees</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.fullname || emp.username}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {loading ? (
          <div style={{ display: 'flex', height: '180px', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{
              width: '30px',
              height: '30px',
              border: '3px solid rgba(255,255,255,0.1)',
              borderTopColor: 'var(--primary)',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite'
            }} />
          </div>
        ) : history.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', textAlign: 'center', padding: '30px 0' }}>
            No attendance records found.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '12px' }}>Date</th>
                  {isAdmin && <th style={{ padding: '12px' }}>Employee</th>}
                  {isAdmin && <th style={{ padding: '12px' }}>Department</th>}
                  <th style={{ padding: '12px' }}>Check In</th>
                  <th style={{ padding: '12px' }}>Check Out</th>
                  <th style={{ padding: '12px' }}>Break Duration</th>
                  <th style={{ padding: '12px' }}>Working Hours</th>
                  <th style={{ padding: '12px' }}>Punctuality</th>
                </tr>
              </thead>
              <tbody>
                {history.map((log) => {
                  const checkInTime = log.check_in ? log.check_in.split('T')[1]?.substring(0, 5) : '-';
                  const checkOutTime = log.check_out ? log.check_out.split('T')[1]?.substring(0, 5) : '-';
                  const breakMins = log.total_break_seconds ? Math.round(log.total_break_seconds / 60) : 0;

                  return (
                    <tr key={log.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '12px', fontWeight: 700 }}>{log.date}</td>
                      {isAdmin && <td style={{ padding: '12px', fontWeight: 600 }}>{log.user_name}</td>}
                      {isAdmin && <td style={{ padding: '12px' }}>{log.department || 'General'}</td>}
                      <td style={{ padding: '12px' }}>{checkInTime}</td>
                      <td style={{ padding: '12px' }}>{checkOutTime}</td>
                      <td style={{ padding: '12px' }}>{breakMins} mins</td>
                      <td style={{ padding: '12px', fontWeight: 700, color: 'var(--secondary)' }}>{log.working_hours || 0.0} hrs</td>
                      <td style={{ padding: '12px' }}>
                        <span style={{
                          padding: '3px 10px',
                          borderRadius: '10px',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          background: log.late_arrival ? 'rgba(239, 68, 68, 0.15)' : 'rgba(34, 197, 94, 0.15)',
                          color: log.late_arrival ? 'var(--danger)' : 'var(--success)'
                        }}>
                          {log.late_arrival ? 'LATE' : 'ON TIME'}
                        </span>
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

export default Attendance;
