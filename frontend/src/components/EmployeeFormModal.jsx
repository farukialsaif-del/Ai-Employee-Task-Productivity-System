import React, { useState, useEffect } from 'react';
import { X, UserPlus, Save } from 'lucide-react';
import api from '../services/api';

const EmployeeFormModal = ({ isOpen, onClose, employee, onSave }) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('employee');
  const [department, setDepartment] = useState('');
  const [position, setPosition] = useState('');
  const [skills, setSkills] = useState('');
  const [productivityScore, setProductivityScore] = useState(70); // Default 70%
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (employee) {
      setUsername(employee.username || '');
      setEmail(employee.email || '');
      setRole(employee.role || 'employee');
      setDepartment(employee.department || '');
      setPosition(employee.position || '');
      setSkills(employee.skills ? employee.skills.join(', ') : '');
      setProductivityScore(employee.productivity_score ? Math.round(employee.productivity_score * 100) : 70);
      setPassword(''); 
    } else {
      setUsername('');
      setEmail('');
      setPassword('');
      setRole('employee');
      setDepartment('');
      setPosition('');
      setSkills('');
      setProductivityScore(70);
    }
    setError(null);
  }, [employee, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const skillsArray = skills
      ? skills.split(',').map(s => s.trim()).filter(Boolean)
      : [];

    const payload = {
      username,
      email,
      role,
      department,
      position,
      skills: skillsArray,
      productivity_score: parseFloat(productivityScore / 100)
    };

    if (password) {
      payload.password = password;
    } else if (!employee) {
      setError('Password is required for new employees.');
      setLoading(false);
      return;
    }

    try {
      if (employee) {
        const res = await api.put(`/admin/employees/${employee.id}`, payload);
        onSave(res.data.employee, 'edit');
      } else {
        const res = await api.post('/admin/employees', payload);
        onSave(res.data.employee, 'add');
      }
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save employee.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel" style={{ border: '1px solid var(--border-color)', maxWidth: '520px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <UserPlus size={20} color="var(--primary)" />
            {employee ? 'Edit Employee Profile' : 'Add New Employee'}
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
            <label className="form-label">Username</label>
            <input
              type="text"
              className="form-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. johndoe"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. john@company.com"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              {employee ? 'Password (leave blank to keep current)' : 'Password'}
            </label>
            <input
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={employee ? '••••••••' : 'Password for registration'}
              required={!employee}
            />
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: 0 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Department</label>
              <input
                type="text"
                className="form-input"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Engineering"
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Position</label>
              <input
                type="text"
                className="form-input"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="e.g. Analyst"
              />
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '16px' }}>
            <label className="form-label">Skills (comma separated keywords)</label>
            <input
              type="text"
              className="form-input"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="e.g. python, flask, react, css"
            />
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="form-label">Base Productivity Rating: {productivityScore}%</label>
            </div>
            <input
              type="range"
              className="progress-slider"
              min="10"
              max="100"
              value={productivityScore}
              onChange={(e) => setProductivityScore(parseInt(e.target.value))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">System Role</label>
            <select
              className="form-input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              style={{ background: 'rgba(15, 23, 42, 0.9)' }}
            >
              <option value="employee">Employee</option>
              <option value="admin">Administrator</option>
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Save size={16} />
              {loading ? 'Saving...' : 'Save Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EmployeeFormModal;
