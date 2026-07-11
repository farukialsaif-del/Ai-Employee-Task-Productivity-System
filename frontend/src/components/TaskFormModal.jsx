import React, { useState, useEffect } from 'react';
import { X, Briefcase, Save, Sparkles, Loader } from 'lucide-react';
import api from '../services/api';

const TaskFormModal = ({ isOpen, onClose, task, employees, onSave }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState('medium');
  const [status, setStatus] = useState('pending');
  const [requiredSkills, setRequiredSkills] = useState('');
  
  // AI Engine states
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (task) {
      setTitle(task.title || '');
      setDescription(task.description || '');
      setAssignedTo(task.assigned_to || '');
      setDeadline(task.deadline ? task.deadline.split('T')[0] : '');
      setPriority(task.priority || 'medium');
      setStatus(task.status || 'pending');
      setRequiredSkills(task.required_skills ? task.required_skills.join(', ') : '');
    } else {
      setTitle('');
      setDescription('');
      setAssignedTo('');
      setDeadline('');
      setPriority('medium');
      setStatus('pending');
      setRequiredSkills('');
    }
    setAiResult(null);
    setError(null);
  }, [task, isOpen]);

  if (!isOpen) return null;

  const handleAiAutoAssign = async () => {
    setAiLoading(true);
    setAiResult(null);
    setError(null);

    // Prepare hypothetical task details
    const payload = {
      required_skills: requiredSkills,
      priority,
      deadline: deadline || null
    };

    try {
      const res = await api.post('/tasks/recommend', payload);
      const recs = res.data.recommendations;
      
      if (recs && recs.length > 0) {
        const topCandidate = recs[0];
        // Automatically select the best candidate
        setAssignedTo(topCandidate.employee_id);
        setAiResult({
          username: topCandidate.username,
          score: topCandidate.score,
          reason: topCandidate.reason
        });
      } else {
        setError('AI Engine: No eligible employee candidates found to assign.');
      }
    } catch (err) {
      setError('AI Engine: Failed to calculate task recommendation scores.');
    } finally {
      setAiLoading(false);
    }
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

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel" style={{ border: '1px solid var(--border-color)', maxWidth: '520px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
            borderRadius: '8px',
            fontSize: '0.8125rem',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            marginBottom: '16px'
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Task Title</label>
            <input
              type="text"
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Implement REST Endpoints"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Task Description</label>
            <textarea
              className="form-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe scope, context, or expected results..."
              rows={2}
              style={{ resize: 'vertical' }}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Required Skills (Comma Separated)</label>
            <input
              type="text"
              className="form-input"
              value={requiredSkills}
              onChange={(e) => setRequiredSkills(e.target.value)}
              placeholder="e.g. python, flask, react"
            />
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Deadline</label>
              <input
                type="date"
                className="form-input"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Priority</label>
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

          <div className="form-group" style={{ position: 'relative' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <label className="form-label">Assign Employee</label>
              <button 
                type="button" 
                onClick={handleAiAutoAssign} 
                className="btn btn-secondary" 
                style={{ 
                  padding: '4px 10px', 
                  fontSize: '0.75rem', 
                  borderColor: 'rgba(99, 102, 241, 0.3)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  borderRadius: '6px'
                }}
                disabled={aiLoading}
              >
                {aiLoading ? <Loader size={12} className="animate-spin" /> : <Sparkles size={12} />}
                {aiLoading ? 'Analyzing...' : 'AI Auto-Assign'}
              </button>
            </div>
            
            <select
              className="form-input"
              value={assignedTo}
              onChange={(e) => {
                setAssignedTo(e.target.value);
                setAiResult(null); // Clear recommendation status if manual select
              }}
              style={{ background: 'rgba(15, 23, 42, 0.9)' }}
            >
              <option value="">-- Unassigned --</option>
              {employees
                .filter((emp) => emp.role === 'employee')
                .map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.username} ({emp.department} - {emp.position})
                  </option>
                ))}
            </select>

            {/* AI Recommendation Feedback */}
            {aiResult && (
              <div style={{
                marginTop: '8px',
                background: 'rgba(6, 182, 212, 0.1)',
                border: '1px solid rgba(6, 182, 212, 0.2)',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '0.75rem',
                color: 'var(--secondary)'
              }}>
                <strong>⚡ Selected Best Candidate: {aiResult.username} ({aiResult.score}% match)</strong>
                <p style={{ color: 'var(--text-secondary)', marginTop: '2px', fontSize: '0.7rem' }}>
                  Reason: {aiResult.reason}
                </p>
              </div>
            )}
          </div>

          {task && (
            <div className="form-group">
              <label className="form-label">Task Status</label>
              <select
                className="form-input"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                style={{ background: 'rgba(15, 23, 42, 0.9)' }}
              >
                <option value="pending">Pending Acceptance</option>
                <option value="accepted">Accepted / In Progress</option>
                <option value="rejected">Rejected</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Save size={16} />
              {loading ? 'Saving...' : 'Save Task'}
            </button>
          </div>
        </form>
      </div>
      <style>{`
        .animate-spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default TaskFormModal;
