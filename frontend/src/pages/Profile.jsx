import React, { useState, useEffect, useContext, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api';
import {
  User,
  Mail,
  Phone,
  Briefcase,
  Shield,
  Tag,
  Calendar,
  TrendingUp,
  CheckCircle,
  Clock,
  Camera,
  Save,
  Edit2,
  XCircle,
  AlertCircle,
  ArrowLeft,
  Lock,
  Eye,
  EyeOff,
  Hash,
  X
} from 'lucide-react';

import { useToast } from '../context/ToastContext';

const Profile = () => {
  const { user, setUser, changePassword } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState('success');
  const [submitLoading, setSubmitLoading] = useState(false);

  // Profile Form State
  const [formData, setFormData] = useState({
    fullname: '',
    email: '',
    phone: '',
    department: '',
    position: '',
    skills: ''
  });
  const [phoneError, setPhoneError] = useState('');

  // Password Form State
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordData, setPasswordData] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showOldPw, setShowOldPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const triggerAlert = (msg, type = 'success') => {
    setAlertMsg(msg);
    setAlertType(type);
    showToast(msg, type);
    setTimeout(() => setAlertMsg(null), 5000);
  };

  const validatePhone = (val) => {
    if (!val || !val.trim()) return '';
    const phoneRegex = /^[0-9+\s-]{10,15}$/;
    if (!phoneRegex.test(val.trim())) {
      return 'Please enter a valid mobile number (10-15 digits).';
    }
    return '';
  };

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await api.get('/auth/profile');
      setProfile(res.data.profile);
      const prof = res.data.profile;
      setFormData({
        fullname: prof.fullname || prof.username || '',
        email: prof.email || '',
        phone: prof.phone || '',
        department: prof.department || 'General',
        position: prof.position || 'Staff',
        skills: Array.isArray(prof.skills) ? prof.skills.join(', ') : ''
      });
    } catch (err) {
      triggerAlert('Failed to load profile details.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (name === 'phone') {
      setPhoneError(validatePhone(value));
    }
  };

  const handleImageClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      triggerAlert('Image size exceeds 2MB limit.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result;
      try {
        setSubmitLoading(true);
        const res = await api.put('/auth/profile', { profile_pic: base64String });
        setProfile(res.data.profile);
        if (user) {
          setUser({
            ...user,
            profile_pic: base64String
          });
        }
        triggerAlert('Profile picture updated successfully!');
      } catch (err) {
        triggerAlert(err.response?.data?.message || 'Failed to upload profile picture.', 'error');
      } finally {
        setSubmitLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    
    // Validate Mobile Phone Format
    const pErr = validatePhone(formData.phone);
    if (pErr) {
      setPhoneError(pErr);
      return;
    }

    setSubmitLoading(true);
    try {
      const skillsArray = formData.skills
        ? formData.skills.split(',').map(s => s.trim()).filter(s => s.length > 0)
        : [];

      const payload = {
        fullname: formData.fullname,
        phone: formData.phone,
        skills: skillsArray
      };

      const res = await api.put('/auth/profile', payload);
      const updatedProfile = res.data.profile;
      
      setProfile(updatedProfile);
      if (user) {
        setUser({
          ...user,
          fullname: updatedProfile.fullname,
          phone: updatedProfile.phone
        });
      }
      
      setIsEditing(false);
      triggerAlert('Profile details updated successfully!');
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to update profile.', 'error');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    const { oldPassword, newPassword, confirmPassword } = passwordData;

    if (newPassword !== confirmPassword) {
      triggerAlert('New Password and Confirm Password do not match.', 'error');
      return;
    }

    if (newPassword.length < 8) {
      triggerAlert('Password must be at least 8 characters long.', 'error');
      return;
    }

    setPasswordLoading(true);
    try {
      await changePassword(oldPassword, newPassword);
      triggerAlert('Password updated successfully via bcrypt encryption!', 'success');
      setPasswordData({
        oldPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
    } catch (err) {
      triggerAlert(err.message || 'Failed to update password.', 'error');
    } finally {
      setPasswordLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '80vh', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          width: '35px',
          height: '35px',
          border: '3px solid rgba(255,255,255,0.1)',
          borderTopColor: 'var(--primary)',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div style={{ maxWidth: '600px', margin: '60px auto', textAlign: 'center', padding: '24px' }} className="glass-panel">
        <h2 style={{ color: 'var(--danger)', marginBottom: '12px' }}>Profile Error</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>Unable to load profile information. Please log in again.</p>
        <button onClick={() => navigate('/login')} className="btn btn-primary">Go to Login</button>
      </div>
    );
  }

  const empIdVal = profile.emp_id || profile.employee_id || (profile.id ? `EMP-${profile.id.slice(-6).toUpperCase()}` : 'EMP-1001');
  const defaultAvatarUrl = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(profile.fullname || profile.username)}&backgroundType=gradientLinear&fontSize=42`;
  const isAdmin = profile.role === 'admin';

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

      {/* Header Bar */}
      <div style={{ margin: '30px 0', display: 'flex', alignItems: 'center', gap: '16px' }}>
        <button 
          onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')} 
          className="btn btn-secondary" 
          style={{ padding: '8px 14px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <ArrowLeft size={16} />
          Back to Dashboard
        </button>
        <div>
          <h1 className="gradient-text glow-text-primary" style={{ fontSize: '1.85rem', margin: 0, fontWeight: 800 }}>
            {isAdmin ? 'Admin Profile' : 'Employee Profile'}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', margin: 0 }}>
            View and manage your employee credentials and account security
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '30px', alignItems: 'start' }}>
        
        {/* Left Side: Avatar & Summary Card */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="glass-panel" style={{ padding: '30px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', borderRadius: '20px' }}>
            <div style={{ position: 'relative', width: '130px', height: '130px', margin: '0 auto' }}>
              <div 
                onClick={handleImageClick}
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: '50%',
                  overflow: 'hidden',
                  border: '3px solid var(--border-color)',
                  boxShadow: '0 0 25px rgba(99, 102, 241, 0.25)',
                  cursor: 'pointer',
                  position: 'relative'
                }}
                className="avatar-container"
              >
                <img 
                  src={profile.profile_pic || defaultAvatarUrl} 
                  alt="Profile Avatar" 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <div style={{
                  position: 'absolute',
                  top: 0, left: 0, right: 0, bottom: 0,
                  background: 'rgba(15, 23, 42, 0.65)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: 0,
                  transition: '0.2s',
                  color: '#fff'
                }} className="avatar-hover-overlay">
                  <Camera size={24} />
                </div>
              </div>
              
              <button 
                onClick={handleImageClick}
                style={{
                  position: 'absolute',
                  bottom: '2px',
                  right: '2px',
                  background: 'var(--primary)',
                  border: 'none',
                  borderRadius: '50%',
                  width: '34px',
                  height: '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 10px rgba(0,0,0,0.3)',
                  cursor: 'pointer',
                  color: '#fff'
                }}
                title="Upload Profile Picture"
              >
                <Camera size={16} />
              </button>
            </div>
            
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleImageUpload} 
              accept="image/*" 
              style={{ display: 'none' }}
            />

            <div>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: '0 0 4px' }}>
                {profile.fullname || profile.username}
              </h2>
              <span style={{ fontSize: '0.78125rem', color: 'var(--primary)', fontWeight: 700 }}>
                {empIdVal}
              </span>
            </div>

            {/* Read-Only Employee Metadata */}
            <div style={{ width: '100%', borderTop: '1px solid var(--border-color)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.8125rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Employee ID</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{empIdVal}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Department</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{profile.department || 'General'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Designation</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{profile.position || 'Staff'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Profile Details & Password Security */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', width: '100%' }}>
          
          {/* Profile Details Card */}
          <div className="glass-panel" style={{ padding: '28px', borderRadius: '20px', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontWeight: 800 }}>
                <User size={18} color="var(--primary)" /> Employee Profile Information
              </h3>
              
              {!isEditing && (
                <button 
                  onClick={() => setIsEditing(true)} 
                  className="btn btn-secondary" 
                  style={{ padding: '6px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px', borderRadius: '10px' }}
                >
                  <Edit2 size={14} /> Edit Profile
                </button>
              )}
            </div>

            {isEditing ? (
              <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                  
                  {/* 1. Edit Full Name */}
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: 600 }}>Full Name</label>
                    <input 
                      type="text" 
                      name="fullname" 
                      className="form-input" 
                      value={formData.fullname} 
                      onChange={handleInputChange} 
                      placeholder="e.g. John Doe"
                      required
                    />
                  </div>

                  {/* 2. Edit Mobile Number with Validation */}
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: 600 }}>Mobile Number</label>
                    <input 
                      type="text" 
                      name="phone" 
                      className="form-input" 
                      value={formData.phone} 
                      onChange={handleInputChange} 
                      placeholder="e.g. +1 555 019 2834"
                      style={{ borderColor: phoneError ? 'var(--danger)' : undefined }}
                    />
                    {phoneError && (
                      <span style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>
                        {phoneError}
                      </span>
                    )}
                  </div>

                  {/* 3. Read-Only Email (Cannot be changed) */}
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <label className="form-label" style={{ fontWeight: 600, marginBottom: 0 }}>Email Address</label>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <Lock size={10} /> Cannot be changed
                      </span>
                    </div>
                    <input 
                      type="email" 
                      className="form-input" 
                      value={formData.email} 
                      disabled={true}
                      style={{ opacity: 0.65, cursor: 'not-allowed', background: 'rgba(255,255,255,0.02)' }}
                    />
                  </div>

                  {/* 4. Read-Only Employee ID */}
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <label className="form-label" style={{ fontWeight: 600, marginBottom: 0 }}>Employee ID</label>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Read-only</span>
                    </div>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={empIdVal} 
                      disabled={true}
                      style={{ opacity: 0.65, cursor: 'not-allowed', background: 'rgba(255,255,255,0.02)', fontWeight: 700 }}
                    />
                  </div>

                  {/* 5. Read-Only Department */}
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <label className="form-label" style={{ fontWeight: 600, marginBottom: 0 }}>Department</label>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Read-only</span>
                    </div>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={formData.department} 
                      disabled={true}
                      style={{ opacity: 0.65, cursor: 'not-allowed', background: 'rgba(255,255,255,0.02)' }}
                    />
                  </div>

                  {/* 6. Designation */}
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: 600 }}>Designation</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={formData.position} 
                      disabled={true}
                      style={{ opacity: 0.65, cursor: 'not-allowed', background: 'rgba(255,255,255,0.02)' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '10px' }}>
                  <button 
                    type="button" 
                    onClick={() => {
                      setIsEditing(false);
                      setPhoneError('');
                    }} 
                    className="btn btn-secondary"
                    disabled={submitLoading}
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="btn btn-primary"
                    disabled={submitLoading || !!phoneError}
                  >
                    {submitLoading ? 'Saving Profile...' : 'Save Profile Changes'}
                  </button>
                </div>
              </form>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                  
                  <div>
                    <span className="form-label" style={{ fontSize: '0.72rem' }}>Full Name</span>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{profile.fullname || profile.username}</div>
                  </div>

                  <div>
                    <span className="form-label" style={{ fontSize: '0.72rem' }}>Employee ID</span>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--primary)' }}>{empIdVal}</div>
                  </div>

                  <div>
                    <span className="form-label" style={{ fontSize: '0.72rem' }}>Email Address</span>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-secondary)' }}>{profile.email}</div>
                  </div>

                  <div>
                    <span className="form-label" style={{ fontSize: '0.72rem' }}>Mobile Phone</span>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{profile.phone || 'Not provided'}</div>
                  </div>

                  <div>
                    <span className="form-label" style={{ fontSize: '0.72rem' }}>Department</span>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{profile.department || 'General'}</div>
                  </div>

                  <div>
                    <span className="form-label" style={{ fontSize: '0.72rem' }}>Designation</span>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{profile.position || 'Staff'}</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Change Password Card with Eye Icon Toggles */}
          <div className="glass-panel" style={{ padding: '28px', borderRadius: '20px', width: '100%' }}>
            <h3 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', fontWeight: 800 }}>
              <Lock size={18} color="var(--primary)" /> Change Password (Bcrypt Encrypted)
            </h3>

            <form onSubmit={handlePasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              
              {/* 1. Current Password with Eye Icon */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: 600 }}>Current Password</label>
                <div style={{ position: 'relative' }}>
                  <input 
                    type={showOldPw ? 'text' : 'password'} 
                    className="form-input" 
                    value={passwordData.oldPassword} 
                    onChange={(e) => setPasswordData({ ...passwordData, oldPassword: e.target.value })} 
                    placeholder="••••••••"
                    required
                    style={{ paddingRight: '44px' }}
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowOldPw(!showOldPw)} 
                    style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}
                  >
                    {showOldPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* 2. New Password with Eye Icon */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: 600 }}>New Password</label>
                <div style={{ position: 'relative' }}>
                  <input 
                    type={showNewPw ? 'text' : 'password'} 
                    className="form-input" 
                    value={passwordData.newPassword} 
                    onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })} 
                    placeholder="••••••••"
                    required
                    style={{ paddingRight: '44px' }}
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowNewPw(!showNewPw)} 
                    style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}
                  >
                    {showNewPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* 3. Confirm Password with Eye Icon */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: 600 }}>Confirm New Password</label>
                <div style={{ position: 'relative' }}>
                  <input 
                    type={showConfirmPw ? 'text' : 'password'} 
                    className="form-input" 
                    value={passwordData.confirmPassword} 
                    onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })} 
                    placeholder="••••••••"
                    required
                    style={{ paddingRight: '44px' }}
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowConfirmPw(!showConfirmPw)} 
                    style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}
                  >
                    {showConfirmPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button 
                type="submit" 
                className="btn btn-primary" 
                style={{ width: '100%', padding: '12px', marginTop: '6px', fontWeight: 700, borderRadius: '10px' }}
                disabled={passwordLoading}
              >
                {passwordLoading ? 'Encrypting & Updating Password...' : 'Update Password'}
              </button>
            </form>
          </div>

        </div>

      </div>

      <style>{`
        .avatar-container:hover .avatar-hover-overlay {
          opacity: 1;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default Profile;
