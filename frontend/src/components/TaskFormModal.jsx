import React, { useState, useEffect } from 'react';
import { X, Briefcase, Save, Sparkles, Loader, Check, CheckCircle2, UserCheck, RefreshCw } from 'lucide-react';
import api from '../services/api';

const TaskFormModal = ({ isOpen, onClose, task, employees, onSave }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState('medium');
  const [complexity, setComplexity] = useState('medium');
  const [predictedPriority, setPredictedPriority] = useState(null);
  const [status, setStatus] = useState('pending');
  const [requiredSkills, setRequiredSkills] = useState('');
  
  // AI Engine states
  const [aiLoading, setAiLoading] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [aiAccepted, setAiAccepted] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (task) {
      setTitle(task.title || '');
      setDescription(task.description || '');
      setAssignedTo(task.assigned_to || '');
      setDeadline(task.deadline ? task.deadline.split('T')[0] : '');
      setPriority(task.priority || 'medium');
      setComplexity(task.complexity || 'medium');
      setStatus(task.status || 'pending');
      setRequiredSkills(task.required_skills ? task.required_skills.join(', ') : '');
    } else {
      setTitle('');
      setDescription('');
      setAssignedTo('');
      setDeadline('');
      setPriority('medium');
      setComplexity('medium');
      setStatus('pending');
      setRequiredSkills('');
    }
    setRecommendations([]);
    setAiAccepted(false);
    setError(null);
  }, [task, isOpen]);

  // Real-Time AI Recommendation Calculation
  const fetchAiRecommendations = async () => {
    setAiLoading(true);
    setError(null);
    try {
      const res = await api.post('/tasks/recommend', {
        required_skills: requiredSkills,
        priority,
        deadline: deadline || null
      });
      const recs = res.data.recommendations || [];
      setRecommendations(recs);
      
      // Automatically highlight top recommendation if unassigned
      if (recs.length > 0 && !assignedTo) {
        setAssignedTo(recs[0].employee_id);
        setAiAccepted(true);
      }
    } catch (err) {
      console.error("Failed to load AI recommendations:", err);
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && !task) {
      fetchAiRecommendations();
    }
  }, [isOpen, priority, deadline, requiredSkills]);

  if (!isOpen) return null;

  const handleAcceptRecommendation = (candidateId) => {
    setAssignedTo(candidateId);
    setAiAccepted(true);
  };

  const handleRejectRecommendation = () => {
    setAssignedTo('');
    setAiAccepted(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const skillsArray = requiredSkills
      ? requiredSkills.split(',').map(s => s.trim()).filter(Boolean)
      : [];

    const payload = {
      title,
      description,
      assigned_to: assignedTo || null,
      deadline: deadline || null,
      priority,
      complexity,
      required_skills: skillsArray
    };

    if (task) {
      payload.status = status;
    }

    try {
      if (task) {
        const res = await api.put(`/tasks/${task.id}`, payload);
        onSave(res.data.task, 'edit');
      } else {
        const res = await api.post('/tasks', payload);
        onSave(res.data.task, 'add');
      }
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save task.');
    } finally {
      setLoading(false);
    }
  };

  const topCandidate = recommendations.length > 0 ? recommendations[0] : null;

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel" style={{ border: '1px solid var(--border-color)', maxWidth: '540px', padding: '28px', borderRadius: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontWeight: 800 }}>
            <Briefcase size={20} color="var(--primary)" />
            {task ? 'Edit Task Settings' : 'Create & Assign Task'}
          </h3>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>

        {error && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.1)',
            color: 'var(--danger)',
            padding: '10px 14px',
            borderRadius: '10px',
            fontSize: '0.8125rem',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            marginBottom: '16px'
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          
          {/* Task Title */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600 }}>Task Title</label>
            <input
              type="text"
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Implement Multi-Factor Auth Engine"
              required
            />
          </div>

          {/* Description */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600 }}>Task Description</label>
            <textarea
              className="form-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe deliverables, requirements, or scope..."
              rows={2}
              style={{ resize: 'vertical' }}
            />
          </div>

          {/* Skills & Deadline & Priority */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600 }}>Required Skills (Comma-separated)</label>
            <input
              type="text"
              className="form-input"
              value={requiredSkills}
              onChange={(e) => setRequiredSkills(e.target.value)}
              placeholder="e.g. python, flask, react"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontWeight: 600 }}>Deadline Date</label>
              <input
                type="date"
                className="form-input"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontWeight: 600 }}>Task Priority</label>
              <select
                className="form-input"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                style={{ background: 'rgba(15, 23, 42, 0.9)' }}
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
            </div>
          </div>

          {/* Top AI Candidate Recommendation Card */}
          {topCandidate && (
            <div style={{
              background: 'rgba(99, 102, 241, 0.08)',
              border: '1px solid rgba(99, 102, 241, 0.25)',
              borderRadius: '16px',
              padding: '16px',
              marginBottom: '18px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Sparkles size={14} color="var(--primary)" /> Top AI Candidate Recommendation
                </span>
                <span style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  background: 'rgba(34, 197, 94, 0.15)',
                  color: 'var(--success)',
                  padding: '3px 8px',
                  borderRadius: '10px'
                }}>
                  {topCandidate.score}% Match Score
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <UserCheck size={18} color="var(--secondary)" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{topCandidate.username}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {topCandidate.department} • Workload: {topCandidate.workload} active tasks • Completed: {topCandidate.completed_tasks_count} tasks • Score: {topCandidate.productivity_score}%
                  </div>
                </div>
              </div>

              {/* Accept / Reject Buttons for AI Recommendation */}
              <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => handleAcceptRecommendation(topCandidate.employee_id)}
                  className={`btn ${assignedTo === topCandidate.employee_id ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ flex: 1, padding: '6px 12px', fontSize: '0.75rem', borderRadius: '8px', fontWeight: 700 }}
                >
                  <Check size={12} /> {assignedTo === topCandidate.employee_id ? '✓ AI Candidate Accepted' : 'Accept AI Candidate'}
                </button>
                <button
                  type="button"
                  onClick={handleRejectRecommendation}
                  className="btn btn-secondary"
                  style={{ padding: '6px 12px', fontSize: '0.75rem', borderRadius: '8px', color: 'var(--danger)' }}
                >
                  Reject & Pick Manually
                </button>
              </div>
            </div>
          )}

          {/* Manual Task Assignment (Dropdown Preserved) */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <label className="form-label" style={{ fontWeight: 600, marginBottom: 0 }}>Assign Employee (Manual Override)</label>
              <button
                type="button"
                onClick={fetchAiRecommendations}
                style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.72rem', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '3px' }}
              >
                <RefreshCw size={10} /> Recalculate AI Scores
              </button>
            </div>
            
            <select
              className="form-input"
              value={assignedTo}
              onChange={(e) => {
                setAssignedTo(e.target.value);
                setAiAccepted(false);
              }}
              style={{ background: 'rgba(15, 23, 42, 0.9)' }}
            >
              <option value="">-- Manual Select Employee --</option>
              {employees
                .filter((emp) => emp.role === 'employee')
                .map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullname || emp.username} ({emp.department} - {emp.position})
                  </option>
                ))}
            </select>
          </div>

          {task && (
            <div className="form-group">
              <label className="form-label" style={{ fontWeight: 600 }}>Task Status</label>
              <select
                className="form-input"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                style={{ background: 'rgba(15, 23, 42, 0.9)' }}
              >
                <option value="pending">Pending Acceptance</option>
                <option value="accepted">In Progress / Accepted</option>
                <option value="completed">Completed</option>
                <option value="rejected">Cancelled / Rejected</option>
              </select>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Save size={16} />
              {loading ? 'Saving Task...' : 'Save Task Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TaskFormModal;
