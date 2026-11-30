import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api';
import {
  Calendar as CalendarIcon,
  Plus,
  X,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  ArrowLeft,
  FileText,
  User,
  Check,
  Ban,
  MessageSquare,
  Sparkles,
  Filter
} from 'lucide-react';

import { useToast } from '../context/ToastContext';

const LeaveManagement = () => {
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  const [activeTab, setActiveTab] = useState('history'); // history, calendar
  const [leaves, setLeaves] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState('success');

  // Apply Leave Modal State
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState('Casual');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Admin Reject Modal State
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedLeaveId, setSelectedLeaveId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Admin filter
  const [statusFilter, setStatusFilter] = useState('all');

  const triggerAlert = (msg, type = 'success') => {
    setAlertMsg(msg);
    setAlertType(type);
    showToast(msg, type);
    setTimeout(() => setAlertMsg(null), 4000);
  };

  useEffect(() => {
    fetchLeaves();
    fetchCalendar();
  }, [statusFilter]);

  const fetchLeaves = async () => {
    setLoading(true);
    try {
      const url = statusFilter !== 'all' ? `/leaves?status=${statusFilter}` : '/leaves';
      const res = await api.get(url);
      setLeaves(res.data.leaves || []);
    } catch (err) {
      console.error("Failed to load leave history:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCalendar = async () => {
    try {
      const res = await api.get('/leaves/calendar');
      setCalendarEvents(res.data.calendar_events || []);
    } catch (err) {
      console.error("Failed to load leave calendar:", err);
    }
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason.trim()) {
      triggerAlert('Please complete all required fields.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/leaves/apply', {
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        reason: reason.trim()
      });
      triggerAlert('Leave request submitted successfully! Email notification dispatched.');
      setApplyModalOpen(false);
      setStartDate('');
      setEndDate('');
      setReason('');
      fetchLeaves();
      fetchCalendar();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to submit leave application.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelLeave = async (leaveId) => {
    try {
      await api.post(`/leaves/${leaveId}/cancel`);
      triggerAlert('Leave request cancelled successfully.');
      fetchLeaves();
      fetchCalendar();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to cancel leave request.', 'error');
    }
  };

  const handleApproveLeave = async (leaveId) => {
    try {
      await api.post(`/leaves/${leaveId}/approve`);
      triggerAlert('Leave request APPROVED successfully! Email notification sent to employee.');
      fetchLeaves();
      fetchCalendar();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to approve leave request.', 'error');
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!selectedLeaveId) return;

    try {
      await api.post(`/leaves/${selectedLeaveId}/reject`, { rejection_reason: rejectionReason.trim() });
      triggerAlert('Leave request REJECTED. Feedback email sent to employee.');
      setRejectModalOpen(false);
      setSelectedLeaveId(null);
      setRejectionReason('');
      fetchLeaves();
      fetchCalendar();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to reject leave request.', 'error');
    }
  };

  // Leave Balances (Mock / Computed)
  const pendingCount = leaves.filter(l => l.status === 'Pending').length;
  const approvedCount = leaves.filter(l => l.status === 'Approved').length;

  return (
    <div style={{ maxWidth: '1150px', margin: '0 auto', padding: '0 24px 60px' }}>
      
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

      {/* Header Bar */}
      <div style={{ margin: '30px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')} className="btn btn-secondary" style={{ padding: '8px 14px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
          <div>
            <h1 className="gradient-text glow-text-primary" style={{ fontSize: '1.85rem', margin: 0, fontWeight: 800 }}>
              {isAdmin ? 'Employee Leave Management' : 'My Leave Workspace'}
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', margin: 0 }}>
              Apply for leave, track request statuses, view leave calendar, and manage approvals
            </p>
          </div>
        </div>

        {!isAdmin && (
          <button onClick={() => setApplyModalOpen(true)} className="btn btn-primary" style={{ padding: '10px 18px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Plus size={16} /> Apply for Leave
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div className="glass-panel" style={{ padding: '18px', borderRadius: '16px', borderLeft: '4px solid var(--primary)' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>CASUAL LEAVE BALANCE</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '4px' }}>12 Days</div>
        </div>
        <div className="glass-panel" style={{ padding: '18px', borderRadius: '16px', borderLeft: '4px solid var(--secondary)' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>SICK LEAVE BALANCE</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '4px', color: 'var(--secondary)' }}>10 Days</div>
        </div>
        <div className="glass-panel" style={{ padding: '18px', borderRadius: '16px', borderLeft: '4px solid #f59e0b' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>PENDING REQUESTS</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '4px', color: '#f59e0b' }}>{pendingCount}</div>
        </div>
        <div className="glass-panel" style={{ padding: '18px', borderRadius: '16px', borderLeft: '4px solid var(--success)' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>APPROVED LEAVES</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '4px', color: 'var(--success)' }}>{approvedCount}</div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-color)', marginBottom: '24px' }}>
        <button
          onClick={() => setActiveTab('history')}
          style={{
            padding: '10px 20px',
            background: activeTab === 'history' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
            color: activeTab === 'history' ? 'var(--primary)' : 'var(--text-secondary)',
            border: 'none',
            borderBottom: activeTab === 'history' ? '2px solid var(--primary)' : '2px solid transparent',
            fontWeight: 700,
            fontSize: '0.875rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <FileText size={16} /> Leave History & Requests
        </button>

        <button
          onClick={() => setActiveTab('calendar')}
          style={{
            padding: '10px 20px',
            background: activeTab === 'calendar' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
            color: activeTab === 'calendar' ? 'var(--primary)' : 'var(--text-secondary)',
            border: 'none',
            borderBottom: activeTab === 'calendar' ? '2px solid var(--primary)' : '2px solid transparent',
            fontWeight: 700,
            fontSize: '0.875rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <CalendarIcon size={16} /> Leave Calendar Overview
        </button>
      </div>

      {/* TAB 1: LEAVE HISTORY & REQUESTS */}
      {activeTab === 'history' && (
        <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>Leave Requests Log</h3>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Filter size={14} color="var(--text-muted)" />
              <select
                className="form-input"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ padding: '6px 12px', fontSize: '0.8125rem', background: 'rgba(15, 23, 42, 0.9)' }}
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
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
          ) : leaves.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', textAlign: 'center', padding: '30px 0' }}>
              No leave records found.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                    {isAdmin && <th style={{ padding: '12px' }}>Employee</th>}
                    <th style={{ padding: '12px' }}>Leave Type</th>
                    <th style={{ padding: '12px' }}>Start Date</th>
                    <th style={{ padding: '12px' }}>End Date</th>
                    <th style={{ padding: '12px' }}>Total Days</th>
                    <th style={{ padding: '12px' }}>Reason</th>
                    <th style={{ padding: '12px' }}>Status</th>
                    <th style={{ padding: '12px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leaves.map((l) => (
                    <tr key={l.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      {isAdmin && <td style={{ padding: '12px', fontWeight: 700 }}>{l.user_name} ({l.department})</td>}
                      <td style={{ padding: '12px', fontWeight: 600 }}>{l.leave_type} Leave</td>
                      <td style={{ padding: '12px' }}>{l.start_date}</td>
                      <td style={{ padding: '12px' }}>{l.end_date}</td>
                      <td style={{ padding: '12px', fontWeight: 700 }}>{l.total_days} day(s)</td>
                      <td style={{ padding: '12px', color: 'var(--text-secondary)', maxWidth: '220px' }}>
                        {l.reason}
                        {l.rejection_reason && (
                          <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--danger)', marginTop: '2px' }}>
                            Feedback: {l.rejection_reason}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '12px' }}>
                        <span style={{
                          padding: '4px 10px',
                          borderRadius: '10px',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          background: l.status === 'Approved' ? 'rgba(34, 197, 94, 0.15)' :
                                      l.status === 'Rejected' ? 'rgba(239, 68, 68, 0.15)' :
                                      l.status === 'Cancelled' ? 'rgba(148, 163, 184, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                          color: l.status === 'Approved' ? 'var(--success)' :
                                 l.status === 'Rejected' ? 'var(--danger)' :
                                 l.status === 'Cancelled' ? 'var(--text-muted)' : '#f59e0b'
                        }}>
                          {l.status}
                        </span>
                      </td>
                      <td style={{ padding: '12px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          {/* Admin Approve & Reject */}
                          {isAdmin && l.status === 'Pending' && (
                            <>
                              <button onClick={() => handleApproveLeave(l.id)} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem', color: 'var(--success)' }} title="Approve Leave">
                                <Check size={14} /> Approve
                              </button>
                              <button onClick={() => { setSelectedLeaveId(l.id); setRejectModalOpen(true); }} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem', color: 'var(--danger)' }} title="Reject Leave">
                                <X size={14} /> Reject
                              </button>
                            </>
                          )}
                          {/* Employee Cancel */}
                          {!isAdmin && l.status === 'Pending' && (
                            <button onClick={() => handleCancelLeave(l.id)} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem', color: 'var(--danger)' }}>
                              Cancel Request
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: LEAVE CALENDAR OVERVIEW */}
      {activeTab === 'calendar' && (
        <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '1.15rem', fontWeight: 800 }}>Employee Leave Calendar Schedule</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            {calendarEvents.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No scheduled leaves on the calendar.</p>
            ) : (
              calendarEvents.map((evt) => (
                <div key={evt.id} style={{ padding: '16px', borderRadius: '14px', background: 'rgba(255,255,255,0.03)', borderLeft: `4px solid ${evt.status === 'Approved' ? 'var(--success)' : '#f59e0b'}`, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '4px' }}>{evt.title}</div>
                  <div style={{ fontSize: '0.78125rem', color: 'var(--text-secondary)' }}>
                    Dates: {evt.start_date} to {evt.end_date} ({evt.total_days} days)
                  </div>
                  <span style={{ fontSize: '0.7rem', fontWeight: 800, color: evt.status === 'Approved' ? 'var(--success)' : '#f59e0b', marginTop: '6px', display: 'block' }}>
                    Status: {evt.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* APPLY LEAVE MODAL */}
      {applyModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ border: '1px solid var(--border-color)', maxWidth: '500px', padding: '28px', borderRadius: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0, fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CalendarIcon size={18} color="var(--primary)" /> Apply for Leave
              </h3>
              <button onClick={() => setApplyModalOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleApplySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: 600 }}>Leave Type</label>
                <select
                  className="form-input"
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  style={{ background: 'rgba(15, 23, 42, 0.9)' }}
                >
                  <option value="Casual">Casual Leave</option>
                  <option value="Sick">Sick Leave</option>
                  <option value="Earned">Earned Leave</option>
                  <option value="Unpaid">Unpaid Leave</option>
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>Start Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>End Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: 600 }}>Reason for Leave</label>
                <textarea
                  className="form-input"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain reason for leave request..."
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '10px' }}>
                <button type="button" onClick={() => setApplyModalOpen(false)} className="btn btn-secondary" disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Leave Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADMIN REJECT MODAL */}
      {rejectModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ border: '1px solid var(--border-color)', maxWidth: '440px', padding: '24px', borderRadius: '20px' }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '1.1rem', fontWeight: 800, color: 'var(--danger)' }}>Reject Leave Request</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '16px' }}>
              Please provide rejection feedback for the employee. An automated email notification will be sent.
            </p>

            <form onSubmit={handleRejectSubmit}>
              <textarea
                className="form-input"
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Reason for rejecting leave request..."
                required
                style={{ marginBottom: '16px' }}
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setRejectModalOpen(false)} className="btn btn-secondary">Cancel</button>
                <button type="submit" className="btn btn-danger">Confirm Rejection</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default LeaveManagement;
