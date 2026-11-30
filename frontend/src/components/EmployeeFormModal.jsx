import React, { useState, useEffect } from 'react';
import { X, UserPlus, Save, Eye, EyeOff, Hash, User, Mail, Phone, Lock, Briefcase, Building, ShieldCheck } from 'lucide-react';
import api from '../services/api';

const EmployeeFormModal = ({ isOpen, onClose, employee, onSave }) => {
  const [fullname, setFullname] = useState('');
  const [empId, setEmpId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [position, setPosition] = useState('');
  const [status, setStatus] = useState('Active');
  const [role, setRole] = useState('employee');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [skills, setSkills] = useState('');
  const [productivityScore, setProductivityScore] = useState(70);

  // Show/Hide password toggles
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    if (employee) {
      setFullname(employee.fullname || employee.username || '');
      setEmpId(employee.emp_id || employee.employee_id || '');
      setEmail(employee.email || '');
      setPhone(employee.phone || '');
      setDepartment(employee.department || '');
      setPosition(employee.position || '');
      setStatus(employee.status || 'Active');
      setRole(employee.role || 'employee');
      setSkills(employee.skills ? employee.skills.join(', ') : '');
      setProductivityScore(employee.productivity_score ? Math.round(employee.productivity_score * 100) : 70);
      setPassword('');
      setConfirmPassword('');
    } else {
      setFullname('');
      setEmpId(`EMP-${Math.floor(100000 + Math.random() * 900000)}`);
      setEmail('');
      setPhone('');
      setDepartment('Engineering');
      setPosition('Developer');
      setStatus('Active');
      setRole('employee');
      setPassword('');
      setConfirmPassword('');
      setSkills('');
      setProductivityScore(70);
    }
    setErrors({});
    setServerError(null);
  }, [employee, isOpen]);

  if (!isOpen) return null;

  // Real-time Field Validations
  const validateFullname = (val) => {
    if (!val.trim()) return 'Full Name is required.';
    return '';
  };

  const validateEmpId = (val) => {
    if (!val.trim()) return 'Employee ID is required.';
    return '';
  };

  const validateEmail = (val) => {
    const emailRegex = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;
    if (!val.trim()) return 'Email address is required.';
    if (!emailRegex.test(val.trim())) return 'Please enter a valid email address.';
    return '';
  };

  const validatePhone = (val) => {
    if (!val.trim()) return '';
    const phoneRegex = /^\+?[0-9]{10,15}$/;
    if (!phoneRegex.test(val.trim())) return 'Mobile number must be 10 to 15 digits.';
    return '';
  };

  const validatePassword = (val, isEdit) => {
    if (!val && isEdit) return '';
    if (!val) return 'Password is required for new employees.';
    if (val.length < 8) return 'Password must be at least 8 characters long.';
    return '';
  };

  const validateConfirmPassword = (val, pwd, isEdit) => {
    if (!val && !pwd && isEdit) return '';
    if (pwd && val !== pwd) return 'Password and Confirm Password do not match.';
    return '';
  };

  const handleBlur = (field) => {
    let err = '';
    const isEdit = !!employee;
    if (field === 'fullname') err = validateFullname(fullname);
    if (field === 'empId') err = validateEmpId(empId);
    if (field === 'email') err = validateEmail(email);
    if (field === 'phone') err = validatePhone(phone);
    if (field === 'password') err = validatePassword(password, isEdit);
    if (field === 'confirmPassword') err = validateConfirmPassword(confirmPassword, password, isEdit);

    setErrors(prev => ({ ...prev, [field]: err }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);

    const isEdit = !!employee;
    const fullnameErr = validateFullname(fullname);
    const empIdErr = validateEmpId(empId);
    const emailErr = validateEmail(email);
    const phoneErr = validatePhone(phone);
    const passwordErr = validatePassword(password, isEdit);
    const confirmPasswordErr = validateConfirmPassword(confirmPassword, password, isEdit);

    const fieldErrors = {
      fullname: fullnameErr,
      empId: empIdErr,
      email: emailErr,
      phone: phoneErr,
      password: passwordErr,
      confirmPassword: confirmPasswordErr
    };

    setErrors(fieldErrors);

    if (fullnameErr || empIdErr || emailErr || phoneErr || passwordErr || confirmPasswordErr) {
      return;
    }

    setLoading(true);

    const skillsArray = skills
      ? skills.split(',').map(s => s.trim()).filter(Boolean)
      : [];

    const payload = {
      fullname: fullname.trim(),
      emp_id: empId.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      department: department.trim(),
      position: position.trim(),
      status,
      role,
      skills: skillsArray,
      productivity_score: parseFloat(productivityScore / 100)
    };

    if (password) {
      payload.password = password;
      payload.confirm_password = confirmPassword;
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
      setServerError(err.response?.data?.message || 'Failed to save employee record.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel" style={{ border: '1px solid var(--border-color)', maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.25rem', fontWeight: 700 }}>
            <UserPlus size={22} color="var(--primary)" />
            {employee ? 'Edit Employee Record' : 'Create Employee Account'}
          </h3>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        {serverError && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.12)',
            color: 'var(--danger)',
            padding: '12px 16px',
            borderRadius: '10px',
            fontSize: '0.8125rem',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            marginBottom: '18px'
          }}>
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          
          {/* Row 1: Full Name & Employee ID */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Full Name *</label>
              <div style={{ position: 'relative' }}>
                <User size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  className="form-input"
                  value={fullname}
                  onChange={(e) => setFullname(e.target.value)}
                  onBlur={() => handleBlur('fullname')}
                  placeholder="e.g. John Doe"
                  style={{ paddingLeft: '40px', borderColor: errors.fullname ? 'var(--danger)' : undefined }}
                />
              </div>
              {errors.fullname && <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>{errors.fullname}</span>}
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Employee ID (Unique) *</label>
              <div style={{ position: 'relative' }}>
                <Hash size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  className="form-input"
                  value={empId}
                  onChange={(e) => setEmpId(e.target.value)}
                  onBlur={() => handleBlur('empId')}
                  placeholder="e.g. EMP-1002"
                  style={{ paddingLeft: '40px', borderColor: errors.empId ? 'var(--danger)' : undefined }}
                />
              </div>
              {errors.empId && <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>{errors.empId}</span>}
            </div>
          </div>

          {/* Row 2: Email & Mobile Number */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Email Address *</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="email"
                  className="form-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => handleBlur('email')}
                  placeholder="e.g. john@company.com"
                  style={{ paddingLeft: '40px', borderColor: errors.email ? 'var(--danger)' : undefined }}
                />
              </div>
              {errors.email && <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>{errors.email}</span>}
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Mobile Number</label>
              <div style={{ position: 'relative' }}>
                <Phone size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="tel"
                  className="form-input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={() => handleBlur('phone')}
                  placeholder="e.g. +15550199000"
                  style={{ paddingLeft: '40px', borderColor: errors.phone ? 'var(--danger)' : undefined }}
                />
              </div>
              {errors.phone && <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>{errors.phone}</span>}
            </div>
          </div>

          {/* Row 3: Department & Designation */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Department</label>
              <div style={{ position: 'relative' }}>
                <Building size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  className="form-input"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Engineering"
                  style={{ paddingLeft: '40px' }}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Designation / Position</label>
              <div style={{ position: 'relative' }}>
                <Briefcase size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  className="form-input"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="e.g. Senior Developer"
                  style={{ paddingLeft: '40px' }}
                />
              </div>
            </div>
          </div>

          {/* Row 4: Account Status & Role */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Account Status</label>
              <select
                className="form-input"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                style={{ background: 'rgba(15, 23, 42, 0.9)', color: status === 'Active' ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}
              >
                <option value="Active">Active (Can Log In)</option>
                <option value="Inactive">Inactive (Login Blocked)</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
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
          </div>

          {/* Row 5: Password & Confirm Password (with Eye Icons) */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">
                {employee ? 'Password (leave blank to keep current)' : 'Password *'}
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => handleBlur('password')}
                  placeholder={employee ? '••••••••' : 'Min 8 characters'}
                  style={{ paddingLeft: '40px', paddingRight: '40px', borderColor: errors.password ? 'var(--danger)' : undefined }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>{errors.password}</span>}
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">
                {employee ? 'Confirm Password' : 'Confirm Password *'}
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  className="form-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onBlur={() => handleBlur('confirmPassword')}
                  placeholder={employee ? '••••••••' : 'Must match password'}
                  style={{ paddingLeft: '40px', paddingRight: '40px', borderColor: errors.confirmPassword ? 'var(--danger)' : undefined }}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.confirmPassword && <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>{errors.confirmPassword}</span>}
            </div>
          </div>

          {/* Row 6: Skills */}
          <div className="form-group" style={{ marginBottom: '14px' }}>
            <label className="form-label">Skills & Expertise (comma separated)</label>
            <input
              type="text"
              className="form-input"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="e.g. Python, React, Data Analysis, SQL"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Save size={16} />
              {loading ? 'Saving...' : employee ? 'Update Employee' : 'Create Employee Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EmployeeFormModal;
