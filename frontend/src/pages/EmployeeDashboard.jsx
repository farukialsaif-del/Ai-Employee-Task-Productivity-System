import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api';
import RejectTaskModal from '../components/RejectTaskModal';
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
  Bell
} from 'lucide-react';

const EmployeeDashboard = () => {
  const { user, changePassword } = useContext(AuthContext);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('active'); // active, history, profile
  const [selectedTaskForReject, setSelectedTaskForReject] = useState(null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [taskProgressValues, setTaskProgressValues] = useState({}); // local state for slider values
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState('success'); // success, error
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);

  // Profile forms state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const res = await api.get('/tasks');
      setTasks(res.data.tasks);
      // Initialize progress slider values
      const progressMap = {};
      res.data.tasks.forEach(t => {
        progressMap[t.id] = t.progress || 0;
      });
      setTaskProgressValues(progressMap);
    } catch (err) {
      triggerAlert('Failed to fetch tasks. Make sure server is running.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  useEffect(() => {
    if (tasks.length > 0) {
      const list = [];
      tasks.forEach(t => {
        if (t.status === 'pending') {
          list.push({
            id: `pending-${t.id}`,
            text: `New task assigned: "${t.title}". Please accept or reject it.`,
            type: 'info',
            date: t.created_at ? new Date(t.created_at).toLocaleDateString() : 'Recent'
          });
        }
        if (t.status === 'accepted' && t.priority === 'high') {
          list.push({
            id: `high-${t.id}`,
            text: `Urgent: "${t.title}" is high priority. Keep progress updated.`,
            type: 'warning',
            date: t.deadline || 'Soon'
          });
        }
      });
      setNotifications(list);
    } else {
      setNotifications([]);
    }
  }, [tasks]);

  const triggerAlert = (msg, type = 'success') => {
    setAlertMsg(msg);
    setAlertType(type);
    setTimeout(() => setAlertMsg(null), 5000);
  };

  const handleAccept = async (taskId) => {
    try {
      await api.put(`/tasks/${taskId}/status`, { status: 'accepted' });
      triggerAlert('Task assignment accepted.');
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
      triggerAlert('Task marked as completed.');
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

  // Filter lists
  const activeTasks = tasks.filter(t => t.status === 'pending' || t.status === 'accepted');
  const historyTasks = tasks.filter(t => t.status === 'completed' || t.status === 'rejected');

  const pendingCount = activeTasks.filter(t => t.status === 'pending').length;
  const inProgressCount = activeTasks.filter(t => t.status === 'accepted').length;
  const completedCount = historyTasks.filter(t => t.status === 'completed').length;

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 24px 60px' }}>
      
      {/* Title */}
      <div style={{ margin: '30px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative' }}>
        <div>
          <h1 className="gradient-text glow-text-primary" style={{ fontSize: '2rem' }}>
            Employee Workspace
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9375rem' }}>
            Monitor assignments, adjust progress parameters, and maintain logs.
          </p>
        </div>
        
        {/* Notification Bell Icon */}
        <div style={{ position: 'relative' }}>
          <button 
            onClick={() => setShowNotifications(!showNotifications)} 
            className="btn btn-secondary" 
            style={{ 
              borderRadius: '50%', 
              width: '40px', 
              height: '40px', 
              padding: '0', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              position: 'relative'
            }}
          >
            <Bell size={18} />
            {notifications.length > 0 && (
              <span style={{
                position: 'absolute',
                top: '-2px',
                right: '-2px',
                background: 'var(--danger)',
                color: '#fff',
                borderRadius: '50%',
                width: '18px',
                height: '18px',
                fontSize: '0.65rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                border: '2px solid var(--bg-main)',
                boxShadow: '0 0 10px var(--danger)'
              }}>
                {notifications.length}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {showNotifications && (
            <div className="glass-panel" style={{
              position: 'absolute',
              top: '50px',
              right: '0',
              width: '320px',
              maxHeight: '400px',
              overflowY: 'auto',
              zIndex: 1000,
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              animation: 'slideUp 0.2s ease-out'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                <h4 style={{ fontSize: '0.875rem', fontWeight: 600 }}>Notifications</h4>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{notifications.length} Unread</span>
              </div>
              
              {notifications.length === 0 ? (
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textAlign: 'center', padding: '12px' }}>
                  No new notifications.
                </p>
              ) : (
                notifications.map(n => (
                  <div key={n.id} style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    padding: '10px',
                    borderRadius: '8px',
                    background: n.type === 'warning' ? 'rgba(234, 179, 8, 0.05)' : 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid var(--border-color)'
                  }}>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-primary)', margin: 0, textAlign: 'left' }}>
                      {n.text}
                    </p>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', textAlign: 'left' }}>
                      {n.date}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Floating Alert Alert */}
      {alertMsg && (
        <div className="glass-panel" style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          background: alertType === 'success' ? 'rgba(34, 197, 94, 0.9)' : 'rgba(239, 68, 68, 0.9)',
          color: '#fff',
          padding: '12px 20px',
          borderRadius: '12px',
          zIndex: 2000,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
          border: '1px solid rgba(255,255,255,0.15)',
          animation: 'slideUp 0.2s ease-out'
        }}>
          <AlertCircle size={16} />
          <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>{alertMsg}</span>
        </div>
      )}

      {/* Stats Dashboard Grid */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <div className="glass-panel stat-card">
          <div className="stat-header">
            <span>Pending Acceptance</span>
            <Clock size={16} color="var(--warning)" />
          </div>
          <div className="stat-value" style={{ color: 'var(--warning)' }}>{pendingCount}</div>
          <div className="stat-desc">Awaiting your approval</div>
        </div>

        <div className="glass-panel stat-card">
          <div className="stat-header">
            <span>Tasks In Progress</span>
            <TrendingUp size={16} color="var(--secondary)" />
          </div>
          <div className="stat-value" style={{ color: 'var(--secondary)' }}>{inProgressCount}</div>
          <div className="stat-desc">Currently working on</div>
        </div>

        <div className="glass-panel stat-card">
          <div className="stat-header">
            <span>Completed Projects</span>
            <CheckCircle size={16} color="var(--success)" />
          </div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>{completedCount}</div>
          <div className="stat-desc">Total tasks finished</div>
        </div>

        <div className="glass-panel stat-card">
          <div className="stat-header">
            <span>Productivity Rating</span>
            <TrendingUp size={16} color="var(--primary)" />
          </div>
          <div className="stat-value" style={{ color: 'var(--primary)', textShadow: '0 0 10px var(--primary-glow)' }}>
            {user && user.productivity_score ? Math.round(user.productivity_score * 100) : 70}%
          </div>
          <div className="stat-desc">AI-calculated rating</div>
        </div>
      </div>

      {/* Tabs Layout */}
      <div className="tabs-container">
        <button 
          className={`tab-btn ${activeTab === 'active' ? 'active' : ''}`}
          onClick={() => setActiveTab('active')}
        >
          Active Tasks ({activeTasks.length})
        </button>
        <button 
          className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Task History ({historyTasks.length})
        </button>
        <button 
          className={`tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          My Profile & Settings
        </button>
      </div>

      {/* Tab Panels */}
      {loading && activeTab !== 'profile' ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '60px' }}>
          <div style={{
            width: '30px',
            height: '30px',
            border: '3px solid rgba(255,255,255,0.1)',
            borderTopColor: 'var(--primary)',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
        </div>
      ) : (
        <div>
          {/* ACTIVE TASKS TAB */}
          {activeTab === 'active' && (
            <div>
              {activeTasks.length === 0 ? (
                <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  No active task assignments found. Enjoy your downtime!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {activeTasks.map(task => (
                    <div key={task.id} className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '6px' }}>
                            <h3 style={{ fontSize: '1.15rem' }}>{task.title}</h3>
                            <span className={`badge badge-priority-${task.priority}`}>{task.priority} Priority</span>
                          </div>
                          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', whiteSpace: 'pre-wrap' }}>
                            {task.description || 'No description provided.'}
                          </p>
                        </div>
                        
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                          <span className={`badge badge-${task.status}`}>{task.status === 'accepted' ? 'In Progress' : 'Pending'}</span>
                          {task.deadline && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              <Calendar size={12} />
                              Due: {task.deadline}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Task Action Controllers */}
                      <div style={{ 
                        borderTop: '1px solid var(--border-color)', 
                        paddingTop: '16px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '16px'
                      }}>
                        {task.status === 'pending' ? (
                          <div style={{ display: 'flex', gap: '12px', width: '100%', justifyContent: 'flex-end' }}>
                            <button onClick={() => openRejectModal(task)} className="btn btn-secondary" style={{ borderColor: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)' }}>
                              <XOctagon size={16} /> Reject
                            </button>
                            <button onClick={() => handleAccept(task.id)} className="btn btn-primary">
                              <CheckCircle size={16} /> Accept & Start
                            </button>
                          </div>
                        ) : (
                          <>
                            {/* Progress update section */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1, minWidth: '280px' }}>
                              <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', minWidth: '100px' }}>
                                Progress: {taskProgressValues[task.id]}%
                              </span>
                              <input 
                                type="range" 
                                className="progress-slider" 
                                min="0" 
                                max="100" 
                                value={taskProgressValues[task.id] || 0}
                                onChange={(e) => handleSliderChange(task.id, e.target.value)}
                              />
                              <button onClick={() => handleUpdateProgress(task.id)} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.75rem' }}>
                                Save
                              </button>
                            </div>

                            <button onClick={() => handleComplete(task.id)} className="btn btn-success">
                              <CheckCircle size={16} /> Mark Completed
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TASK HISTORY TAB */}
          {activeTab === 'history' && (
            <div>
              {historyTasks.length === 0 ? (
                <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  No historical entries.
                </div>
              ) : (
                <div className="glass-panel table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Task Name</th>
                        <th>Priority</th>
                        <th>Deadline</th>
                        <th>Final Progress</th>
                        <th>Status</th>
                        <th>Notes / Rejection Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyTasks.map(task => (
                        <tr key={task.id}>
                          <td style={{ fontWeight: 600 }}>{task.title}</td>
                          <td>
                            <span className={`badge badge-priority-${task.priority}`} style={{ padding: '2px 8px', fontSize: '0.7rem' }}>
                              {task.priority}
                            </span>
                          </td>
                          <td style={{ color: 'var(--text-secondary)' }}>{task.deadline || 'None'}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <div style={{ flex: 1, background: 'rgba(255,255,255,0.05)', height: '6px', borderRadius: '3px', width: '60px' }}>
                                <div style={{ 
                                  background: task.status === 'completed' ? 'var(--success)' : 'var(--danger)', 
                                  height: '100%', 
                                  width: `${task.progress}%`,
                                  borderRadius: '3px'
                                }} />
                              </div>
                              <span>{task.progress}%</span>
                            </div>
                          </td>
                          <td>
                            <span className={`badge badge-${task.status}`}>{task.status}</span>
                          </td>
                          <td style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', maxWidth: '220px' }}>
                            {task.status === 'rejected' && (
                              <span style={{ color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <ShieldAlert size={14} />
                                {task.rejection_reason || 'No reason specified'}
                              </span>
                            )}
                            {task.status === 'completed' && 'Approved & Logged'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* PROFILE & SETTINGS TAB */}
          {activeTab === 'profile' && user && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
              
              {/* Profile Details Panel */}
              <div className="glass-panel" style={{ padding: '28px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
                  <div style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, var(--secondary), var(--primary))',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 0 20px rgba(6,182,212,0.3)'
                  }}>
                    <User size={28} color="#fff" />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.25rem' }}>{user.username}</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {user.role} Account
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '0.9rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Email Address</span>
                    <span style={{ fontWeight: 500 }}>{user.email}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Department</span>
                    <span style={{ fontWeight: 500 }}>{user.department || 'General'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Position</span>
                    <span style={{ fontWeight: 500 }}>{user.position || 'Staff'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '10px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Productivity Rating</span>
                    <span style={{ fontWeight: 600, color: 'var(--primary)', textShadow: '0 0 10px var(--primary-glow)' }}>
                      {user.productivity_score ? Math.round(user.productivity_score * 100) : 70}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Password Panel */}
              <div className="glass-panel" style={{ padding: '28px' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
                  <Lock size={18} color="var(--primary)" />
                  Security Controls
                </h3>
                
                <form onSubmit={handleProfileSubmit}>
                  <div className="form-group">
                    <label className="form-label">Current Password</label>
                    <input 
                      type="password" 
                      className="form-input" 
                      value={oldPassword} 
                      onChange={(e) => setOldPassword(e.target.value)} 
                      placeholder="••••••••"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">New Password</label>
                    <input 
                      type="password" 
                      className="form-input" 
                      value={newPassword} 
                      onChange={(e) => setNewPassword(e.target.value)} 
                      placeholder="Min 6 characters"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Confirm New Password</label>
                    <input 
                      type="password" 
                      className="form-input" 
                      value={confirmPassword} 
                      onChange={(e) => setConfirmPassword(e.target.value)} 
                      placeholder="Repeat new password"
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '10px' }} disabled={profileLoading}>
                    {profileLoading ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              </div>

            </div>
          )}
        </div>
      )}

      {/* Reject Reason dialog modal */}
      <RejectTaskModal
        isOpen={rejectModalOpen}
        onClose={() => {
          setRejectModalOpen(false);
          setSelectedTaskForReject(null);
        }}
        onConfirm={handleRejectConfirm}
      />
    </div>
  );
};

export default EmployeeDashboard;
