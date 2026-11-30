import React, { useState, useContext, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { UserPlus, Mail, User, Briefcase, Lock, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';

const Register = () => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('employee');
  const [department, setDepartment] = useState('');
  const [position, setPosition] = useState('');

  // Password toggles
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Field validation errors
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const { register, user, setUser, setToken, error, setError } = useContext(AuthContext);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    setError(null);
    if (user) {
      if (user.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    }
  }, [user, navigate, setError]);
  // Real-time Field Validations
  const validateEmail = (val) => {
    const emailRegex = /^([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+|[a-zA-Z0-9_.+-]+\.[a-zA-Z0-9-.]+)$/;
    if (!val.trim()) return 'Email address is required.';
    if (!emailRegex.test(val.trim())) {
      return 'Please enter a valid email address (e.g. user@domain.com).';
    }
    return '';
  };

  const validateUsername = (val) => {
    if (!val.trim()) return 'Username is required.';
    if (val.trim().length < 3) return 'Username must be at least 3 characters.';
    return '';
  };

  const validatePassword = (val) => {
    if (!val) return 'Password is required.';
    if (val.length < 8) return 'Password must be at least 8 characters long.';
    return '';
  };

  const validateConfirmPassword = (val, pwd) => {
    if (!val) return 'Please confirm your password.';
    if (val !== pwd) return 'Password and Confirm Password do not match.';
    return '';
  };

  const handleBlur = (field) => {
    let err = '';
    if (field === 'username') err = validateUsername(username);
    if (field === 'email') err = validateEmail(email);
    if (field === 'password') err = validatePassword(password);
    if (field === 'confirmPassword') err = validateConfirmPassword(confirmPassword, password);

    setErrors(prev => ({ ...prev, [field]: err }));
  };

  // Handler: Submit Registration Form
  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    const usernameErr = validateUsername(username);
    const emailErr = validateEmail(email);
    const passwordErr = validatePassword(password);
    const confirmPasswordErr = validateConfirmPassword(confirmPassword, password);

    const newErrors = {
      username: usernameErr,
      email: emailErr,
      password: passwordErr,
      confirmPassword: confirmPasswordErr
    };

    setErrors(newErrors);

    if (usernameErr || emailErr || passwordErr || confirmPasswordErr) {
      return;
    }

    setLoading(true);

    try {
      const regUser = await register(
        username.trim(),
        email.trim().toLowerCase(),
        password,
        role,
        department.trim() || 'General',
        position.trim() || 'Staff'
      );
      setSuccessMessage('Account created successfully!');
      if (regUser.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      const rawMsg = err.response?.data?.message || err.response?.data?.error || err.message;
      const errMsg = (err.message === 'Network Error' || err.code === 'ERR_NETWORK')
        ? 'Network Error: Unable to connect to backend server. Please verify the API server is running on http://localhost:5000.'
        : (rawMsg || 'Registration failed. Please check your inputs.');
      setServerError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '88vh',
      padding: '24px 16px'
    }}>
      <div className="glass-panel" style={{
        width: '100%',
        maxWidth: '520px',
        padding: '36px',
        borderRadius: '24px',
        border: '1px solid var(--border-color)',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        backdropFilter: 'blur(16px)'
      }}>
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <h2 className="gradient-text glow-text-primary" style={{ fontSize: '1.85rem', marginBottom: '6px', fontWeight: 800 }}>
            Create Account
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            Register to join the productivity network
          </p>
        </div>

        {/* Global Error Banner */}
        {serverError && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.12)',
            color: 'var(--danger)',
            padding: '12px 16px',
            borderRadius: '12px',
            fontSize: '0.8125rem',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}>
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{serverError}</span>
          </div>
        )}

        {/* Global Success Banner */}
        {successMessage && (
          <div style={{
            background: 'rgba(34, 197, 94, 0.12)',
            color: 'var(--success)',
            padding: '12px 16px',
            borderRadius: '12px',
            fontSize: '0.8125rem',
            border: '1px solid rgba(34, 197, 94, 0.25)',
            marginBottom: '20px',
            textAlign: 'center',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px'
          }}>
            <CheckCircle2 size={18} />
            {successMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          
          {/* 1. Username */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontWeight: 600 }}>Username</label>
            <div style={{ position: 'relative' }}>
              <User size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                className="form-input"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (errors.username) setErrors(prev => ({ ...prev, username: '' }));
                }}
                onBlur={() => handleBlur('username')}
                placeholder="e.g. johndoe"
                style={{
                  paddingLeft: '46px',
                  borderColor: errors.username ? 'var(--danger)' : undefined
                }}
              />
            </div>
            {errors.username && (
              <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>
                {errors.username}
              </span>
            )}
          </div>

          {/* 2. Email Address */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontWeight: 600 }}>Email Address</label>
            <div style={{ position: 'relative' }}>
              <Mail size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors(prev => ({ ...prev, email: '' }));
                }}
                onBlur={() => handleBlur('email')}
                placeholder="e.g. john@company.com"
                style={{
                  paddingLeft: '46px',
                  borderColor: errors.email ? 'var(--danger)' : undefined
                }}
              />
            </div>
            {errors.email && (
              <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>
                {errors.email}
              </span>
            )}
          </div>

          {/* 3. Password with Eye Icon Toggle */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontWeight: 600 }}>Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors(prev => ({ ...prev, password: '' }));
                  if (confirmPassword && errors.confirmPassword) {
                    setErrors(prev => ({ ...prev, confirmPassword: '' }));
                  }
                }}
                onBlur={() => handleBlur('password')}
                placeholder="•••••••• (Min 8 characters)"
                style={{
                  paddingLeft: '46px',
                  paddingRight: '46px',
                  borderColor: errors.password ? 'var(--danger)' : undefined
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title={showPassword ? 'Hide Password' : 'Show Password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {errors.password && (
              <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>
                {errors.password}
              </span>
            )}
          </div>

          {/* 4. Confirm Password with Eye Icon Toggle */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontWeight: 600 }}>Confirm Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                className="form-input"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errors.confirmPassword) setErrors(prev => ({ ...prev, confirmPassword: '' }));
                }}
                onBlur={() => handleBlur('confirmPassword')}
                placeholder="•••••••• (Must match password)"
                style={{
                  paddingLeft: '46px',
                  paddingRight: '46px',
                  borderColor: errors.confirmPassword ? 'var(--danger)' : undefined
                }}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                style={{
                  position: 'absolute',
                  right: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title={showConfirmPassword ? 'Hide Password' : 'Show Password'}
              >
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {errors.confirmPassword && (
              <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>
                {errors.confirmPassword}
              </span>
            )}
          </div>

          {/* Department & Position */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: 0 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontWeight: 600 }}>Department</label>
              <input
                type="text"
                className="form-input"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Engineering"
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontWeight: 600 }}>Position</label>
              <input
                type="text"
                className="form-input"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="e.g. Staff Developer"
              />
            </div>
          </div>

          {/* Initial Role */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontWeight: 600 }}>Initial Role</label>
            <select
              className="form-input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="employee">Employee</option>
              <option value="admin">Administrator</option>
            </select>
          </div>

          {/* Submit Registration Button */}
          <button
            type="submit"
            className="btn btn-primary"
            style={{
              width: '100%',
              padding: '14px',
              marginTop: '10px',
              fontSize: '0.95rem',
              fontWeight: 700,
              borderRadius: '12px',
              opacity: loading ? 0.7 : 1
            }}
            disabled={loading}
          >
            <UserPlus size={18} />
            {loading ? 'Creating Account...' : 'Register'}
          </button>
        </form>

        <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '0.8125rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--secondary)', textDecoration: 'none', fontWeight: 600 }}>
              Sign In here
            </Link>
          </div>
          <div>
            Want to register as an admin?{' '}
            <Link to="/admin-register" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 600 }}>
              Admin Registration Page
            </Link>
          </div>
        </div>
      </div>

      <style>{`
        .spin-icon {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default Register;
