import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { io } from 'socket.io-client';
import api from '../services/api';
import RejectTaskModal from '../components/RejectTaskModal';
import TaskDetailsModal from '../components/TaskDetailsModal';
import { 
  CheckCircle, 
  Clock, 
  XOctagon, 
  Calendar, 
  TrendingUp, 
  ShieldAlert, 
  Lock, 
  User,
  AlertCircle,
  Bell,
  Briefcase,
  CheckSquare,
  AlertTriangle,
  Award,
  Sparkles,
  Zap,
  Activity,
  Layers,
  ChevronRight,
  Send,
  Eye,
  EyeOff,
  RefreshCw,
  Tag,
  X
} from 'lucide-react';

import { useToast } from '../context/ToastContext';

const EmployeeDashboard = () => {
  const { user, changePassword, sessionMessage, setSessionMessage } = useContext(AuthContext);
  const { showToast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('tasks'); // tasks, profile, history
  const [selectedTaskForReject, setSelectedTaskForReject] = useState(null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [taskProgressValues, setTaskProgressValues] = useState({}); // local state for slider values
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState('success');
  const [notifications, setNotifications] = useState([]);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);

  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [detailsTask, setDetailsTask] = useState(null);

  const [productivityMetrics, setProductivityMetrics] = useState(null);

  const fetchProductivityMetrics = async () => {
    try {
      const res = await api.get('/auth/productivity-metrics');
      setProductivityMetrics(res.data);
    } catch (err) {
      console.error("Failed to load productivity metrics:", err);
    }
  };

  useEffect(() => {
    fetchProductivityMetrics();
  }, []);

  // Profile password form state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  const triggerAlert = (msg, type = 'success', title = null) => {
    setAlertMsg(msg);
    setAlertType(type);
    showToast(msg, type, title);
    setTimeout(() => setAlertMsg(null), 5000);
  };

  useEffect(() => {
    if (sessionMessage) {
      triggerAlert(sessionMessage, 'error', 'Session Notification');
      if (setSessionMessage) setSessionMessage(null);
    }
  }, [sessionMessage, setSessionMessage]);

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const res = await api.get('/tasks');
      setTasks(res.data.tasks || []);
      const progressMap = {};
      (res.data.tasks || []).forEach(t => {
        progressMap[t.id] = t.progress || 0;
      });
      setTaskProgressValues(progressMap);
    } catch (err) {
      triggerAlert('Failed to fetch assigned tasks. Make sure backend server is running.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  // WebSockets for automatic real-time updates
  useEffect(() => {
    const getSocketUrl = () => {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      return apiUrl.replace(/\/api\/?$/, '');
    };
    const socket = io(getSocketUrl(), { transports: ['polling', 'websocket'] });

    socket.on('connect', () => {
      console.log('Employee Dashboard connected to SocketIO');
    });

    socket.on('system_update', (event) => {
      console.log('Received real-time update event:', event);
      fetchTasks();
    });

    socket.on('system_notification', (data) => {
      if (!data.user_id || data.user_id === 'all' || (user && data.user_id === user.id)) {
        triggerAlert(data.message, data.type || 'info', data.title);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

  // Compute Notifications from Tasks
  useEffect(() => {
    if (tasks.length > 0) {
      const list = [];
      const now = new Date();
      tasks.forEach(t => {
        if (t.status === 'pending') {
          list.push({
            id: `pending-${t.id}`,
            title: 'New Task Assignment',
            message: `Task "${t.title}" assigned to you. Action required.`,
            type: 'info',
            date: t.created_at ? new Date(t.created_at).toLocaleDateString() : 'Recent'
          });
        }
        if (t.status === 'accepted' && t.priority === 'high') {
          list.push({
            id: `high-${t.id}`,
            title: 'High Priority Deliverable',
            message: `Urgent: "${t.title}" is high priority. Keep progress updated.`,
            type: 'warning',
            date: t.deadline ? t.deadline.split('T')[0] : 'Soon'
          });
        }
        if (t.status !== 'completed' && t.deadline) {
          const deadlineDt = new Date(t.deadline);
          if (now > deadlineDt) {
            list.push({
              id: `overdue-${t.id}`,
              title: 'Overdue Deliverable Alert',
              message: `Task "${t.title}" deadline has passed (${t.deadline.split('T')[0]}).`,
              type: 'danger',
              date: t.deadline.split('T')[0]
            });
          }
        }
      });
      setNotifications(list);
    } else {
      setNotifications([]);
    }
  }, [tasks]);


  // Task Actions
  const handleAccept = async (taskId) => {
    try {
      await api.put(`/tasks/${taskId}/status`, { status: 'accepted' });
      triggerAlert('Task assignment accepted successfully.');
      fetchTasks();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to accept task.', 'error');
    }
  };

  const openRejectModal = (task) => {
    setSelectedTaskForReject(task);
    setRejectModalOpen(true);
  };

  const handleRejectConfirm = async (reason) => {
    if (!selectedTaskForReject) return;
    try {
      await api.put(`/tasks/${selectedTaskForReject.id}/status`, { 
        status: 'rejected', 
        rejection_reason: reason 
      });
      triggerAlert('Task assignment declined.', 'success');
      fetchTasks();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to reject task.', 'error');
    }
  };

  const handleUpdateProgress = async (taskId) => {
    const progress = taskProgressValues[taskId];
    try {
      await api.put(`/tasks/${taskId}/progress`, { progress });
      triggerAlert(`Task progress updated to ${progress}%.`);
      fetchTasks();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to update progress.', 'error');
    }
  };

  const handleComplete = async (taskId) => {
    try {
      await api.put(`/tasks/${taskId}/status`, { status: 'completed' });
      triggerAlert('Task marked as completed!');
      fetchTasks();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to complete task.', 'error');
    }
  };

  const handleSliderChange = (taskId, val) => {
    setTaskProgressValues({
      ...taskProgressValues,
      [taskId]: parseInt(val)
    });
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileLoading(true);
    if (newPassword !== confirmPassword) {
      triggerAlert('New passwords do not match.', 'error');
      setProfileLoading(false);
      return;
    }
    try {
      await changePassword(oldPassword, newPassword);
      triggerAlert('Password changed successfully!', 'success');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      triggerAlert(err.message || 'Failed to update password.', 'error');
    } finally {
      setProfileLoading(false);
    }
  };

  // Calculations for Stat Cards
  const totalAssigned = tasks.length;
  const completedTasks = tasks.filter(t => t.status === 'completed').length;
  const pendingTasks = tasks.filter(t => t.status === 'pending' || t.status === 'accepted').length;

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  const overdueTasks = tasks.filter(t => {
    if (t.status === 'completed') return false;
    if (!t.deadline) return false;
    const dDate = new Date(t.deadline);
    return now > dDate;
  }).length;

  const completionRatePct = totalAssigned > 0 ? Math.round((completedTasks / totalAssigned) * 100) : 100;
  
  // AI Performance Score & Classification
  const aiScoreRaw = user?.productivity_score ? Math.round(user.productivity_score * 100) : completionRatePct;
  const aiClassification = aiScoreRaw >= 80 ? 'Outstanding' : aiScoreRaw >= 60 ? 'Steady Execution' : 'Needs Improvement';

  // Today's Tasks & Upcoming Deadlines
  const todaysTasks = tasks.filter(t => t.deadline && t.deadline.split('T')[0] === todayStr);
  const upcomingDeadlines = tasks
    .filter(t => t.status !== 'completed' && t.deadline)
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));

  // Build Recent Activity Logs from Employee Tasks
  const recentActivities = tasks.slice(0, 10).map(t => {
    const title = t.title;
    const status = t.status;
    const updated = t.updated_at ? t.updated_at.split('T')[0] : (t.created_at ? t.created_at.split('T')[0] : 'Today');
    
    let desc = `Assigned task "${title}"`;
    if (status === 'completed') desc = `Completed task "${title}"`;
    else if (status === 'accepted') desc = `Updated task "${title}" progress to ${t.progress || 0}%`;
    else if (status === 'rejected') desc = `Declined task "${title}"`;

    return {
      title,
      desc,
      date: updated
    };
  });

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      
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

      {/* 1. Welcome Card Header & Notification Bell */}
      <div className="glass-panel" style={{
        padding: '28px',
        borderRadius: '24px',
        marginBottom: '24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '20px',
        background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.12), rgba(6, 182, 212, 0.08))',
        border: '1px solid var(--border-color)'
      }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(6, 182, 212, 0.15)', color: 'var(--secondary)', padding: '4px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 700, marginBottom: '8px' }}>
            <Zap size={12} /> EMPLOYEE WORKSPACE PORTAL
          </div>
          <h1 className="gradient-text glow-text-primary" style={{ fontSize: '2rem', margin: 0, fontWeight: 800 }}>
            Welcome back, {user?.fullname || user?.username}! 👋
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '6px', marginBottom: 0 }}>
            {user?.position || 'Staff Specialist'} • {user?.department || 'General'} Department | Today is {now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
          </p>
        </div>

        {/* Top Header Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          
          {/* Notification Bell */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setShowNotificationsDropdown(!showNotificationsDropdown)}
              className="btn btn-secondary"
              style={{ position: 'relative', padding: '10px 14px', borderRadius: '12px', height: '44px', display: 'flex', alignItems: 'center', gap: '8px' }}
              title="Notifications"
            >
              <Bell size={18} />
              <span style={{ fontWeight: 600, fontSize: '0.8125rem' }}>Alerts</span>
              {notifications.length > 0 && (
                <span style={{
                  background: 'var(--danger)',
                  color: '#fff',
                  borderRadius: '50%',
                  width: '18px',
                  height: '18px',
                  fontSize: '0.6875rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {notifications.length}
                </span>
              )}
            </button>

            {/* Notifications Dropdown */}
            {showNotificationsDropdown && (
              <div className="glass-panel" style={{
                position: 'absolute',
                right: 0,
                top: '52px',
                width: '340px',
                maxHeight: '380px',
                overflowY: 'auto',
                borderRadius: '16px',
                padding: '16px',
                zIndex: 10000,
                boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
                border: '1px solid var(--border-color)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                  <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700 }}>Notifications ({notifications.length})</h4>
                  <button onClick={() => setShowNotificationsDropdown(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.75rem' }}>Close</button>
                </div>
                {notifications.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem', textAlign: 'center', padding: '12px 0' }}>No notifications.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {notifications.map((n) => (
                      <div key={n.id} style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: n.type === 'danger' ? 'rgba(239, 68, 68, 0.1)' : n.type === 'warning' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(6, 182, 212, 0.1)',
                        borderLeft: `4px solid ${n.type === 'danger' ? 'var(--danger)' : n.type === 'warning' ? 'var(--warning)' : 'var(--secondary)'}`
                      }}>
                        <div style={{ fontWeight: 700, fontSize: '0.8125rem', marginBottom: '2px' }}>{n.title}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{n.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <button onClick={fetchTasks} className="btn btn-secondary" style={{ padding: '10px 14px', borderRadius: '12px', height: '44px' }} title="Sync Workspace">
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* 2. Employee Profile Card & 6 Stat Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', marginBottom: '24px' }}>
        
        {/* Employee Profile Quick Card */}
        <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 800,
                fontSize: '1.2rem',
                boxShadow: '0 0 15px rgba(99, 102, 241, 0.3)'
              }}>
                {user?.username ? user.username.charAt(0).toUpperCase() : 'E'}
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>{user?.fullname || user?.username}</h3>
                <span style={{ fontSize: '0.78125rem', color: 'var(--primary)', fontWeight: 700 }}>{user?.emp_id || user?.employee_id || 'EMP-1001'}</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
              <div><strong>Email:</strong> {user?.email}</div>
              <div><strong>Department:</strong> {user?.department || 'Operations'}</div>
              <div><strong>Designation:</strong> {user?.position || 'Staff Specialist'}</div>
              <div><strong>Mobile:</strong> {user?.phone || 'Not specified'}</div>
            </div>
          </div>

          {user?.skills && user.skills.length > 0 && (
            <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>SKILL BADGES</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {user.skills.map((skill, idx) => (
                  <span key={idx} style={{
                    background: 'rgba(99, 102, 241, 0.12)',
                    color: 'var(--primary)',
                    padding: '3px 8px',
                    borderRadius: '8px',
                    fontSize: '0.72rem',
                    fontWeight: 600
                  }}>
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 6 Real-Time Stat Cards Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '14px' }}>
          
          {/* 1. Total Assigned Tasks */}
          <div className="kpi-card-premium" style={{ '--card-accent': 'var(--primary)', '--card-glow': 'var(--primary-glow)', padding: '16px 18px', minHeight: '110px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>ASSIGNED</span>
              <Briefcase size={16} color="var(--primary)" />
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '8px', color: 'var(--text-primary)' }}>{totalAssigned}</div>
          </div>

          {/* 2. Completed Tasks */}
          <div className="kpi-card-premium" style={{ '--card-accent': 'var(--success)', '--card-glow': 'var(--success-glow)', padding: '16px 18px', minHeight: '110px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>COMPLETED</span>
              <CheckSquare size={16} color="var(--success)" />
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '8px', color: 'var(--success)' }}>{completedTasks}</div>
          </div>

          {/* 3. Pending Tasks */}
          <div className="kpi-card-premium" style={{ '--card-accent': '#f59e0b', '--card-glow': 'rgba(245, 158, 11, 0.25)', padding: '16px 18px', minHeight: '110px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>PENDING</span>
              <Clock size={16} color="#f59e0b" />
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '8px', color: '#f59e0b' }}>{pendingTasks}</div>
          </div>

          {/* 4. Overdue Tasks */}
          <div className="kpi-card-premium" style={{ '--card-accent': 'var(--danger)', '--card-glow': 'var(--danger-glow)', padding: '16px 18px', minHeight: '110px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>OVERDUE</span>
              <AlertTriangle size={16} color="var(--danger)" />
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '8px', color: 'var(--danger)' }}>{overdueTasks}</div>
          </div>

          {/* 5. Productivity Percentage */}
          <div className="kpi-card-premium" style={{ '--card-accent': 'var(--secondary)', '--card-glow': 'var(--secondary-glow)', padding: '16px 18px', minHeight: '110px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>COMPLETION</span>
              <TrendingUp size={16} color="var(--secondary)" />
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '8px', color: 'var(--secondary)' }}>{completionRatePct}%</div>
          </div>

          {/* 6. AI Performance Score */}
          <div className="kpi-card-premium" style={{ '--card-accent': '#8b5cf6', '--card-glow': 'rgba(139, 92, 246, 0.25)', padding: '16px 18px', minHeight: '110px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>AI RATING</span>
              <Sparkles size={16} color="#8b5cf6" />
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '8px', color: '#8b5cf6' }}>{aiScoreRaw}%</div>
            <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)' }}>{aiClassification}</div>
          </div>
        </div>
      </div>

      {/* AI Productivity Score Breakdown, Trend & Suggestions Section */}
      {productivityMetrics && (
        <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px', marginBottom: '24px', border: '1px solid rgba(99, 102, 241, 0.25)', background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.04), rgba(15, 23, 42, 0.4))' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ background: 'rgba(99, 102, 241, 0.2)', padding: '10px', borderRadius: '12px', color: 'var(--primary)' }}>
                <Sparkles size={22} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>AI Productivity Score & Analysis</h3>
                <span style={{ fontSize: '0.78125rem', color: 'var(--text-secondary)' }}>
                  Evaluated across 6 metrics: Completed Tasks, Pending Backlog, Overdue Tasks, Speed, Attendance, and Task Priority
                </span>
              </div>
            </div>

            {/* Score & Directional Trend Badge */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--primary)', lineHeight: 1 }}>
                  {productivityMetrics.score} <span style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>/ 100</span>
                </div>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--success)' }}>
                  {productivityMetrics.classification}
                </div>
              </div>

              {/* Trend Indicator */}
              <div style={{
                background: productivityMetrics.trend === 'Upward' ? 'rgba(34, 197, 94, 0.15)' : productivityMetrics.trend === 'Downward' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(99, 102, 241, 0.15)',
                color: productivityMetrics.trend === 'Upward' ? 'var(--success)' : productivityMetrics.trend === 'Downward' ? 'var(--danger)' : 'var(--primary)',
                border: `1px solid ${productivityMetrics.trend === 'Upward' ? 'rgba(34, 197, 94, 0.3)' : productivityMetrics.trend === 'Downward' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(99, 102, 241, 0.3)'}`,
                padding: '8px 14px',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 800,
                fontSize: '0.85rem'
              }}>
                <TrendingUp size={16} />
                {productivityMetrics.trend} ({productivityMetrics.trend_pct})
              </div>
            </div>
          </div>

          {/* 6 Factors Bar Breakdown */}
          {productivityMetrics.factors && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginBottom: '20px' }}>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>COMPLETED TASKS</span>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--success)', marginTop: '2px' }}>{productivityMetrics.factors.completed_score}%</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>PENDING BACKLOG</span>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#f59e0b', marginTop: '2px' }}>{productivityMetrics.factors.pending_score}%</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>LATE / OVERDUE</span>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--danger)', marginTop: '2px' }}>{productivityMetrics.factors.late_score}%</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>DELIVERY SPEED</span>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--secondary)', marginTop: '2px' }}>{productivityMetrics.factors.speed_score}%</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>ATTENDANCE</span>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--primary)', marginTop: '2px' }}>{productivityMetrics.factors.attendance_score}%</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>TASK PRIORITY</span>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#8b5cf6', marginTop: '2px' }}>{productivityMetrics.factors.priority_score}%</div>
              </div>
            </div>
          )}

          {/* AI Suggestions for Improvement Feed */}
          {productivityMetrics.suggestions && productivityMetrics.suggestions.length > 0 && (
            <div style={{ background: 'rgba(99, 102, 241, 0.08)', borderRadius: '14px', padding: '16px', border: '1px solid rgba(99, 102, 241, 0.15)' }}>
              <h4 style={{ margin: '0 0 10px 0', fontSize: '0.875rem', fontWeight: 800, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={16} /> AI Suggestions for Performance Improvement
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {productivityMetrics.suggestions.map((sug, idx) => (
                  <div key={idx} style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>•</span>
                    <span>{sug}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Tab Bar: Modern Segmented Control */}
      <div className="segmented-tabs-bar" style={{ marginBottom: '26px' }}>
        <button
          onClick={() => setActiveTab('tasks')}
          className={`segmented-tab-item ${activeTab === 'tasks' ? 'active' : ''}`}
        >
          <Briefcase size={16} /> Active Tasks ({tasks.filter(t => t.status !== 'completed').length})
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`segmented-tab-item ${activeTab === 'history' ? 'active' : ''}`}
        >
          <CheckSquare size={16} /> Completed History ({completedTasks})
        </button>

        <button
          onClick={() => setActiveTab('profile')}
          className={`segmented-tab-item ${activeTab === 'profile' ? 'active' : ''}`}
        >
          <User size={16} /> Account & Credentials
        </button>
      </div>

      {/* TAB 1: ACTIVE TASKS & DEADLINES & RECENT ACTIVITIES */}
      {activeTab === 'tasks' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px' }}>
          
          {/* Left Column: Tasks List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.1rem', margin: 0, fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={18} color="var(--primary)" /> Assigned Workload Tasks
              </h3>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                {tasks.filter(t => t.status !== 'completed').length} active
              </span>
            </div>

            {loading ? (
              <p style={{ color: 'var(--text-muted)' }}>Loading assigned tasks...</p>
            ) : tasks.filter(t => t.status !== 'completed').length === 0 ? (
              <div className="glass-panel" style={{ padding: '36px 24px', textAlign: 'center', borderRadius: '18px' }}>
                <div style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  background: 'rgba(16, 185, 129, 0.15)',
                  color: 'var(--success)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 14px'
                }}>
                  <CheckCircle size={28} />
                </div>
                <h4 style={{ margin: '0 0 6px 0', fontSize: '1.1rem', fontWeight: 800 }}>All Caught Up!</h4>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: 0 }}>You have no active pending tasks assigned.</p>
              </div>
            ) : (
              tasks.filter(t => t.status !== 'completed').map(task => {
                const isHigh = task.priority === 'high';
                const isOverdue = task.deadline && new Date(task.deadline) < new Date();
                const borderColor = isOverdue ? 'var(--danger)' : isHigh ? 'var(--danger)' : task.status === 'accepted' ? 'var(--secondary)' : 'var(--primary)';
                
                return (
                  <div
                    key={task.id}
                    className="employee-task-card"
                    style={{ '--task-border-color': borderColor }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px', gap: '10px' }}>
                      <h4 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {task.title}
                      </h4>
                      <span className={`priority-pill priority-pill-${task.priority || 'medium'}`}>
                        {task.priority || 'medium'}
                      </span>
                    </div>

                    {task.description && (
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', margin: '0 0 14px 0', lineHeight: 1.45 }}>
                        {task.description}
                      </p>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '5px', color: isOverdue ? 'var(--danger)' : undefined, fontWeight: isOverdue ? 700 : undefined }}>
                        <Clock size={13} /> Deadline: {task.deadline ? task.deadline.split('T')[0] : 'None'}
                      </span>
                      <span className={`status-pill ${
                        isOverdue
                          ? 'status-pill-overdue'
                          : task.status === 'accepted'
                          ? 'status-pill-accepted'
                          : 'status-pill-pending'
                      }`}>
                        {isOverdue ? 'Overdue' : task.status}
                      </span>
                    </div>

                    {/* Actions for Pending Tasks */}
                    {task.status === 'pending' && (
                      <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                        <button onClick={() => handleAccept(task.id)} className="btn btn-primary" style={{ flex: 1, padding: '9px 16px', fontSize: '0.8125rem', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                          <CheckSquare size={15} /> Accept Task
                        </button>
                        <button onClick={() => openRejectModal(task)} className="btn btn-secondary" style={{ padding: '9px 16px', fontSize: '0.8125rem', borderRadius: '10px', color: 'var(--danger)' }}>
                          Decline
                        </button>
                      </div>
                    )}

                    {/* Actions for Accepted Tasks (Slider & Complete) */}
                    {task.status === 'accepted' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '6px' }}>
                        <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '10px 14px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                            <span>PROGRESS UPDATE</span>
                            <span style={{ color: 'var(--primary)' }}>{taskProgressValues[task.id] || 0}%</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <input
                              type="range"
                              min="0"
                              max="100"
                              value={taskProgressValues[task.id] || 0}
                              onChange={(e) => handleSliderChange(task.id, e.target.value)}
                              style={{ flex: 1, accentColor: 'var(--primary)' }}
                            />
                            <button onClick={() => handleUpdateProgress(task.id)} className="btn btn-secondary" style={{ padding: '5px 10px', fontSize: '0.72rem', borderRadius: '8px' }}>
                              Save %
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                          <button onClick={() => { setDetailsTask(task); setDetailsModalOpen(true); }} className="btn btn-secondary" style={{ flex: 1, padding: '8px 12px', fontSize: '0.8rem', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                            <Eye size={14} /> Notes & Activity
                          </button>
                          <button onClick={() => handleComplete(task.id)} className="btn btn-primary" style={{ padding: '8px 14px', fontSize: '0.8rem', borderRadius: '10px', background: 'var(--success)', borderColor: 'var(--success)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <CheckSquare size={14} /> Mark Done
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Right Column: Upcoming Deadlines & Recent Activities Widgets */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
            {/* Upcoming Deadlines Widget */}
            <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px' }}>
              <h3 style={{ fontSize: '1rem', margin: '0 0 14px 0', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calendar size={16} color="#f59e0b" /> Upcoming Deliverable Deadlines
              </h3>

              {upcomingDeadlines.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>No upcoming deadlines.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {upcomingDeadlines.map(t => (
                    <div key={t.id} style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.8125rem' }}>{t.title}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Due: {t.deadline.split('T')[0]}</div>
                      </div>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: t.priority === 'high' ? 'var(--danger)' : 'var(--primary)' }}>
                        {t.priority.toUpperCase()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Activities Timeline Stream Widget */}
            <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px' }}>
              <h3 style={{ fontSize: '1rem', margin: '0 0 14px 0', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Activity size={16} color="var(--primary)" /> Recent Task Activity Feed
              </h3>

              {recentActivities.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>No task activities recorded yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '300px', overflowY: 'auto' }}>
                  {recentActivities.map((act, idx) => (
                    <div key={idx} style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-color)',
                      fontSize: '0.78125rem'
                    }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{act.desc}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>{act.date}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COMPLETED HISTORY */}
      {activeTab === 'history' && (
        <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '1.15rem', fontWeight: 800 }}>Completed Tasks History</h3>
          {tasks.filter(t => t.status === 'completed').length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No completed tasks recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {tasks.filter(t => t.status === 'completed').map(task => (
                <div key={task.id} style={{
                  padding: '16px',
                  borderRadius: '12px',
                  background: 'rgba(34, 197, 94, 0.05)',
                  border: '1px solid rgba(34, 197, 94, 0.2)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div>
                    <h4 style={{ margin: '0 0 4px 0', fontSize: '0.95rem', fontWeight: 700 }}>{task.title}</h4>
                    <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>{task.description}</p>
                  </div>
                  <span style={{ color: 'var(--success)', fontWeight: 700, fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <CheckCircle size={16} /> Completed 100%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ACCOUNT & PASSWORD CHANGE */}
      {activeTab === 'profile' && (
        <div className="glass-panel" style={{ padding: '28px', borderRadius: '20px', maxWidth: '500px' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '1.15rem', fontWeight: 800 }}>Change Password</h3>
          
          <form onSubmit={handleProfileSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            
            {/* Current Password */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Current Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showOldPassword ? 'text' : 'password'}
                  className="form-input"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  required
                />
                <button type="button" onClick={() => setShowOldPassword(!showOldPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  {showOldPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">New Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  className="form-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Confirm New Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  className="form-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ padding: '12px', marginTop: '8px' }} disabled={profileLoading}>
              {profileLoading ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </div>
      )}

      {/* Reject Task Modal */}
      {rejectModalOpen && (
        <RejectTaskModal
          isOpen={rejectModalOpen}
          onClose={() => setRejectModalOpen(false)}
          taskTitle={selectedTaskForReject?.title}
          onConfirm={handleRejectConfirm}
        />
      )}
      {/* Task Details, Comments & History Modal */}
      {detailsModalOpen && detailsTask && (
        <TaskDetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          task={detailsTask}
          onUpdate={fetchTasks}
        />
      )}
    </div>
  );
};

export default EmployeeDashboard;
