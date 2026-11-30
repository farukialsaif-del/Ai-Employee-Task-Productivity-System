import React, { useState, useContext, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { UserPlus, Mail, Lock, User, Phone, Eye, EyeOff, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import api from '../services/api';

const AdminRegister = () => {
  const [fullname, setFullname] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // Show/Hide password toggles
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Field validation error states
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const { user, setUser, setToken } = useContext(AuthContext);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      if (user.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    }
  }, [user, navigate]);

  // Real-time Field Validations
  const validateFullname = (val) => {
    if (!val.trim()) return 'Full Name is required.';
    if (val.trim().length < 3) return 'Full Name must be at least 3 characters.';
    return '';
  };

  const validateEmail = (val) => {
    const emailRegex = /^([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+|[a-zA-Z0-9_.+-]+\.[a-zA-Z0-9-.]+)$/;
    if (!val.trim()) return 'Email address is required.';
    if (!emailRegex.test(val.trim())) {
      return 'Please enter a valid email address (e.g. admin@company.com).';
    }
    return '';
  };

  const validatePhone = (val) => {
    if (val.trim()) {
      const cleanPhone = val.trim().replace(/[\s\-\(\)]/g, '');
      const phoneRegex = /^\+?[0-9]{10,15}$/;
      if (!phoneRegex.test(cleanPhone)) {
        return 'Please enter a valid mobile number (10 to 15 digits).';
      }
    }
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
    if (field === 'fullname') err = validateFullname(fullname);
    if (field === 'email') err = validateEmail(email);
    if (field === 'phone') err = validatePhone(phone);
    if (field === 'password') err = validatePassword(password);
    if (field === 'confirmPassword') err = validateConfirmPassword(confirmPassword, password);

    setErrors(prev => ({ ...prev, [field]: err }));
  };

  const extractErrorMessage = (err) => {
    if (!err) return 'Registration failed. Please check your inputs.';
    if (err.response) {
      const data = err.response.data;
      if (typeof data === 'string' && data.trim()) return data;
      if (data && typeof data === 'object') {
        return data.message || data.error || data.msg || `Server error (${err.response.status}). Please try again.`;
      }
      return `HTTP ${err.response.status}: Registration failed.`;
    }
    if (err.message === 'Network Error' || err.code === 'ERR_NETWORK') {
      return 'Network Error: Unable to connect to backend server. Please verify the API server is running on http://localhost:5000.';
    }
    if (err.message) return err.message;
    return 'Registration failed. Unable to connect to the server.';
  };


  // Handler: Submit Registration Form
  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    // Run all field validations
    const fullnameErr = validateFullname(fullname);
    const emailErr = validateEmail(email);
    const phoneErr = validatePhone(phone);
    const passwordErr = validatePassword(password);
    const confirmPasswordErr = validateConfirmPassword(confirmPassword, password);

    const newErrors = {
      fullname: fullnameErr,
      email: emailErr,
      phone: phoneErr,
      password: passwordErr,
      confirmPassword: confirmPasswordErr
    };

    setErrors(newErrors);

    // Block submission if any input validation fails
    if (fullnameErr || emailErr || phoneErr || passwordErr || confirmPasswordErr) {
      return;
    }

    setLoading(true);

    const cleanPhone = phone.trim().replace(/[\s\-\(\)]/g, '');

    try {
      const res = await api.post('/auth/register', {
        fullname: fullname.trim(),
        email: email.trim().toLowerCase(),
        phone: cleanPhone,
        password,
        confirm_password: confirmPassword,
        role: 'admin',
        department: 'Administration',
        position: 'System Administrator'
      });

      setSuccessMessage('Administrator account created successfully!');
      
      const { token: receivedToken, user: receivedUser } = res.data;
      if (receivedToken && receivedUser) {
        localStorage.setItem('token', receivedToken);
        setToken(receivedToken);
        setUser(receivedUser);
      }
    } catch (err) {
      const errMsg = extractErrorMessage(err);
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
        {/* Header Badge & Title */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: 'rgba(99, 102, 241, 0.12)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            padding: '6px 14px',
            borderRadius: '20px',
            fontSize: '0.75rem',
            color: 'var(--primary)',
            fontWeight: 600,
            marginBottom: '12px'
          }}>
            <ShieldCheck size={14} />
            Administrator Registration
          </div>
          <h2 className="gradient-text glow-text-primary" style={{ fontSize: '1.85rem', marginBottom: '6px', fontWeight: 800 }}>
            Create Admin Account
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            Register as a system administrator to manage staff and tasks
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
            <AlertCircle size={18} style={{ shrink: 0 }} />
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

        {/* Registration Form */}
        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          
          {/* 1. Full Name */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontWeight: 600 }}>Full Name</label>
            <div style={{ position: 'relative' }}>
              <User size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                className="form-input"
                value={fullname}
                onChange={(e) => {
                  setFullname(e.target.value);
                  if (errors.fullname) setErrors(prev => ({ ...prev, fullname: '' }));
                }}
                onBlur={() => handleBlur('fullname')}
                placeholder="e.g. Alexander Vance"
                style={{
                  paddingLeft: '46px',
                  borderColor: errors.fullname ? 'var(--danger)' : undefined
                }}
              />
            </div>
            {errors.fullname && (
              <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>
                {errors.fullname}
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
                placeholder="e.g. admin@company.com"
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

          {/* 3. Mobile Number */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontWeight: 600 }}>Mobile Number</label>
            <div style={{ position: 'relative' }}>
              <Phone size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="tel"
                className="form-input"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) setErrors(prev => ({ ...prev, phone: '' }));
                }}
                onBlur={() => handleBlur('phone')}
                placeholder="e.g. +15550199000 or 9876543210"
                style={{
                  paddingLeft: '46px',
                  borderColor: errors.phone ? 'var(--danger)' : undefined
                }}
              />
            </div>
            {errors.phone && (
              <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>
                {errors.phone}
              </span>
            )}
          </div>

          {/* 4. Password with Eye Icon Toggle */}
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

          {/* 5. Confirm Password with Eye Icon Toggle */}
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

          {/* Submit Button */}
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
            {loading ? 'Creating Admin Account...' : 'Register Administrator'}
          </button>
        </form>

        {/* Footer Navigation Link */}
        <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
          Already registered?{' '}
          <Link to="/admin-login" style={{ color: 'var(--secondary)', textDecoration: 'none', fontWeight: 600 }}>
            Sign In here
          </Link>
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

export default AdminRegister;
