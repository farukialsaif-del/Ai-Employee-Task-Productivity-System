import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { SettingsContext } from '../context/SettingsContext';
import api from '../services/api';
import {
  Settings as SettingsIcon,
  Building,
  Upload,
  Mail,
  Shield,
  Clock,
  Palette,
  Globe,
  Bell,
  Database,
  Save,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  RefreshCw,
  Download,
  Send,
  Lock,
  Moon,
  X
} from 'lucide-react';
import { useToast } from '../context/ToastContext';

const Settings = () => {
  const { user } = useContext(AuthContext);
  const { refreshSettings, updateSettingsLocally } = useContext(SettingsContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('general');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testMailSending, setTestMailSending] = useState(false);
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState('success');

  // Form State
  const [companyName, setCompanyName] = useState('PROD-ADAPT Enterprise');
  const [companyLogo, setCompanyLogo] = useState(null);
  
  // SMTP State
  const [smtp, setSmtp] = useState({
    host: 'smtp.gmail.com',
    port: 587,
    username: '',
    password: '',
    sender_email: '',
    use_tls: true,
    use_ssl: false
  });

  // Password Policy State
  const [passwordPolicy, setPasswordPolicy] = useState({
    min_length: 8,
    require_uppercase: true,
    require_digit: true,
    require_special: true
  });

  // Session Timeout
  const [sessionTimeout, setSessionTimeout] = useState(60);

  // Appearance & Language
  const [theme, setTheme] = useState('glassmorphism');
  const [language, setLanguage] = useState('en');

  // Notifications
  const [notifications, setNotifications] = useState({
    email_alerts: true,
    socket_alerts: true,
    desktop_alerts: true
  });

  // Backup
  const [backup, setBackup] = useState({
    auto_backup_frequency: 'daily',
    last_backup: null
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const triggerAlert = (msg, type = 'success') => {
    setAlertMsg(msg);
    setAlertType(type);
    showToast(msg, type);
    setTimeout(() => setAlertMsg(null), 4000);
  };

  const DEFAULT_SMTP = {
    host: 'smtp.gmail.com',
    port: 587,
    username: '',
    password: '',
    sender_email: '',
    use_tls: true,
    use_ssl: false
  };

  const DEFAULT_PASSWORD_POLICY = {
    min_length: 8,
    require_uppercase: true,
    require_digit: true,
    require_special: true
  };

  const DEFAULT_NOTIFICATIONS = {
    email_alerts: true,
    socket_alerts: true,
    desktop_alerts: true
  };

  const DEFAULT_BACKUP = {
    auto_backup_frequency: 'daily',
    last_backup: null
  };

  const applySettingsToState = (s) => {
    if (!s) return;
    if (s.company_name) setCompanyName(s.company_name);
    if (s.company_logo !== undefined) setCompanyLogo(s.company_logo);
    if (s.smtp) setSmtp(prev => ({ ...DEFAULT_SMTP, ...s.smtp }));
    if (s.password_policy) setPasswordPolicy(prev => ({ ...DEFAULT_PASSWORD_POLICY, ...s.password_policy }));
    if (s.session_timeout) setSessionTimeout(s.session_timeout);
    if (s.theme) setTheme(s.theme);
    if (s.language) setLanguage(s.language);
    if (s.notifications) setNotifications(prev => ({ ...DEFAULT_NOTIFICATIONS, ...s.notifications }));
    if (s.backup) setBackup(prev => ({ ...DEFAULT_BACKUP, ...s.backup }));
  };

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/settings');
      const s = res.data.settings || {};
      applySettingsToState(s);
    } catch (err) {
      console.error("Failed to load settings:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        triggerAlert('Image size must be less than 2MB', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setCompanyLogo(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveSettings = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        company_name: companyName,
        company_logo: companyLogo,
        smtp,
        password_policy: passwordPolicy,
        session_timeout: sessionTimeout,
        theme,
        language,
        notifications,
        backup
      };
      const res = await api.post('/settings', payload);
      if (res.data?.settings) {
        applySettingsToState(res.data.settings);
        updateSettingsLocally(res.data.settings);
      }
      await refreshSettings();
      triggerAlert(res.data.message || 'System settings saved successfully!');
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };


  const handleTestSmtp = async () => {
    setTestMailSending(true);
    try {
      const res = await api.post('/settings/smtp/test', {
        ...smtp,
        recipient_email: user?.email
      });
      triggerAlert(res.data.message || 'SMTP test mail dispatched successfully!');
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'SMTP test failed.', 'error');
    } finally {
      setTestMailSending(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await api.get('/settings/backup', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `prod_adapt_backup_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      triggerAlert('System backup file downloaded successfully!');
      fetchSettings();
    } catch (err) {
      triggerAlert('Failed to generate database backup file.', 'error');
    }
  };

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

      {/* Header */}
      <div style={{ margin: '30px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button onClick={() => navigate('/admin')} className="btn btn-secondary" style={{ padding: '8px 14px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ArrowLeft size={16} /> Back to Admin
          </button>
          <div>
            <h1 className="gradient-text glow-text-primary" style={{ fontSize: '1.85rem', margin: 0, fontWeight: 800, display: 'flex', alignItems: 'center', gap: '10px' }}>
              <SettingsIcon size={26} color="var(--primary)" /> System Administration Settings
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', margin: 0 }}>
              Branding, logo, SMTP server, password security policy, session timeout, themes, notifications, and backups
            </p>
          </div>
        </div>

        <button onClick={handleSaveSettings} className="btn btn-primary" disabled={saving} style={{ padding: '10px 20px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Save size={16} /> {saving ? 'Saving Changes...' : 'Save All Settings'}
        </button>
      </div>

      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-color)', marginBottom: '24px', overflowX: 'auto', paddingBottom: '4px' }}>
        {[
          { id: 'general', label: 'General & Branding', icon: <Building size={16} /> },
          { id: 'smtp', label: 'SMTP Mail Server', icon: <Mail size={16} /> },
          { id: 'security', label: 'Security & Session', icon: <Shield size={16} /> },
          { id: 'appearance', label: 'Theme & Language', icon: <Palette size={16} /> },
          { id: 'notifications', label: 'Notifications', icon: <Bell size={16} /> },
          { id: 'backup', label: 'Backup & Database', icon: <Database size={16} /> }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '10px 18px',
              background: activeTab === tab.id ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
              color: activeTab === tab.id ? 'var(--primary)' : 'var(--text-secondary)',
              border: 'none',
              borderBottom: activeTab === tab.id ? '2px solid var(--primary)' : '2px solid transparent',
              fontWeight: 700,
              fontSize: '0.875rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap'
            }}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* TAB CONTENTS */}
      <div className="glass-panel" style={{ padding: '30px', borderRadius: '24px' }}>
        {loading ? (
          <div style={{ display: 'flex', height: '220px', alignItems: 'center', justifyContent: 'center' }}>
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
          <form onSubmit={handleSaveSettings}>

            {/* TAB 1: GENERAL & BRANDING */}
            {activeTab === 'general' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.2rem' }}>Company Branding & Identity</h3>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>Company / Organization Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>Upload Company Logo</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
                    {companyLogo ? (
                      <img
                        src={companyLogo}
                        alt="Company Logo"
                        style={{ width: '80px', height: '80px', borderRadius: '16px', objectFit: 'cover', border: '1px solid var(--border-color)' }}
                      />
                    ) : (
                      <div style={{ width: '80px', height: '80px', borderRadius: '16px', background: 'rgba(255,255,255,0.03)', border: '1px dashed var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Building size={32} color="var(--text-muted)" />
                      </div>
                    )}
                    <label className="btn btn-secondary" style={{ padding: '8px 16px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Upload size={16} /> Choose Image File
                      <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ display: 'none' }} />
                    </label>
                    {companyLogo && (
                      <button
                        type="button"
                        onClick={() => setCompanyLogo(null)}
                        className="btn btn-secondary"
                        style={{ padding: '8px 14px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--danger)' }}
                      >
                        <X size={16} /> Remove Logo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: SMTP MAIL SERVER */}
            {activeTab === 'smtp' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.2rem' }}>SMTP Mail Server Configuration</h3>
                  <button type="button" onClick={handleTestSmtp} className="btn btn-secondary" disabled={testMailSending} style={{ padding: '6px 14px', fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Send size={14} /> {testMailSending ? 'Sending...' : 'Test Connection'}
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: 600 }}>SMTP Host</label>
                    <input
                      type="text"
                      className="form-input"
                      value={smtp.host}
                      onChange={(e) => setSmtp({ ...smtp, host: e.target.value })}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: 600 }}>SMTP Port</label>
                    <input
                      type="number"
                      className="form-input"
                      value={smtp.port}
                      onChange={(e) => setSmtp({ ...smtp, port: parseInt(e.target.value) || 587 })}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: 600 }}>SMTP Username / Email</label>
                    <input
                      type="text"
                      className="form-input"
                      value={smtp.username}
                      onChange={(e) => setSmtp({ ...smtp, username: e.target.value })}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: 600 }}>SMTP Password / App Secret</label>
                    <input
                      type="password"
                      className="form-input"
                      value={smtp.password}
                      onChange={(e) => setSmtp({ ...smtp, password: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>Sender Email Address</label>
                  <input
                    type="email"
                    className="form-input"
                    value={smtp.sender_email}
                    onChange={(e) => setSmtp({ ...smtp, sender_email: e.target.value })}
                  />
                </div>

                <div style={{ display: 'flex', gap: '20px', marginTop: '10px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input
                      type="checkbox"
                      checked={smtp.use_tls}
                      onChange={(e) => setSmtp({ ...smtp, use_tls: e.target.checked })}
                    /> Enable TLS Encryption
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input
                      type="checkbox"
                      checked={smtp.use_ssl}
                      onChange={(e) => setSmtp({ ...smtp, use_ssl: e.target.checked })}
                    /> Enable SSL Encryption
                  </label>
                </div>
              </div>
            )}

            {/* TAB 3: SECURITY & SESSION */}
            {activeTab === 'security' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.2rem' }}>Password Policy & Session Timeout</h3>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>Minimum Password Length ({passwordPolicy.min_length} characters)</label>
                  <input
                    type="range"
                    min="6"
                    max="16"
                    value={passwordPolicy.min_length}
                    onChange={(e) => setPasswordPolicy({ ...passwordPolicy, min_length: parseInt(e.target.value) })}
                    style={{ width: '100%' }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input
                      type="checkbox"
                      checked={passwordPolicy.require_uppercase}
                      onChange={(e) => setPasswordPolicy({ ...passwordPolicy, require_uppercase: e.target.checked })}
                    /> Require at least one Uppercase Letter (A-Z)
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input
                      type="checkbox"
                      checked={passwordPolicy.require_digit}
                      onChange={(e) => setPasswordPolicy({ ...passwordPolicy, require_digit: e.target.checked })}
                    /> Require at least one Numeric Digit (0-9)
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input
                      type="checkbox"
                      checked={passwordPolicy.require_special}
                      onChange={(e) => setPasswordPolicy({ ...passwordPolicy, require_special: e.target.checked })}
                    /> Require at least one Special Character (@, $, !, %, *, #)
                  </label>
                </div>

                <div className="form-group" style={{ marginTop: '16px', marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>Session Timeout Duration</label>
                  <select
                    className="form-input"
                    value={sessionTimeout}
                    onChange={(e) => setSessionTimeout(parseInt(e.target.value))}
                  >
                    <option value={15}>15 Minutes</option>
                    <option value={30}>30 Minutes</option>
                    <option value={60}>1 Hour (60 Minutes)</option>
                    <option value={120}>2 Hours (120 Minutes)</option>
                    <option value={240}>4 Hours (240 Minutes)</option>
                  </select>
                </div>
              </div>
            )}

            {/* TAB 4: THEME & LANGUAGE */}
            {activeTab === 'appearance' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.2rem' }}>Appearance & Localization</h3>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>Default System Theme</label>
                  <select
                    className="form-input"
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                  >
                    <option value="glassmorphism">Glassmorphism Dark (Default)</option>
                    <option value="dark">Sleek Dark Mode</option>
                    <option value="light">Modern Light Mode</option>
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>Default System Language</label>
                  <select
                    className="form-input"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  >
                    <option value="en">English (US)</option>
                    <option value="es">Español (Spanish)</option>
                    <option value="fr">Français (French)</option>
                    <option value="de">Deutsch (German)</option>
                  </select>
                </div>
              </div>
            )}

            {/* TAB 5: NOTIFICATIONS */}
            {activeTab === 'notifications' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.2rem' }}>Notification Preferences</h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input
                      type="checkbox"
                      checked={notifications.email_alerts}
                      onChange={(e) => setNotifications({ ...notifications, email_alerts: e.target.checked })}
                    /> Dispatch Automated Email Notifications
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input
                      type="checkbox"
                      checked={notifications.socket_alerts}
                      onChange={(e) => setNotifications({ ...notifications, socket_alerts: e.target.checked })}
                    /> Real-Time WebSocket Navbar Bell Alerts
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input
                      type="checkbox"
                      checked={notifications.desktop_alerts}
                      onChange={(e) => setNotifications({ ...notifications, desktop_alerts: e.target.checked })}
                    /> Browser Desktop Pop-up Alerts
                  </label>
                </div>
              </div>
            )}

            {/* TAB 6: BACKUP & DATABASE */}
            {activeTab === 'backup' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.2rem' }}>Database Backup & Disaster Recovery</h3>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>Automated Backup Schedule</label>
                  <select
                    className="form-input"
                    value={backup.auto_backup_frequency}
                    onChange={(e) => setBackup({ ...backup, auto_backup_frequency: e.target.value })}
                  >
                    <option value="daily">Daily Automated Backup</option>
                    <option value="weekly">Weekly Automated Backup</option>
                    <option value="monthly">Monthly Automated Backup</option>
                  </select>
                </div>

                <div style={{ padding: '20px', borderRadius: '16px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Manual System Backup</div>
                    <div style={{ fontSize: '0.78125rem', color: 'var(--text-secondary)' }}>
                      Download a full JSON export of all database collections (Users, Tasks, Attendance, Leaves, Audit Logs).
                    </div>
                    {backup.last_backup && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--primary)', marginTop: '4px', fontWeight: 600 }}>
                        Last Backup: {new Date(backup.last_backup).toLocaleString()}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button type="button" onClick={handleDownloadBackup} className="btn btn-secondary" style={{ padding: '8px 16px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Download size={16} color="var(--primary)" /> Download Backup File
                    </button>
                    <button type="button" onClick={() => navigate('/backups')} className="btn btn-secondary" style={{ padding: '8px 16px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Database size={16} color="var(--secondary)" /> Backup & Restore Center
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Form Actions */}
            <div style={{ marginTop: '30px', paddingTop: '20px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                type="button"
                onClick={fetchSettings}
                className="btn btn-secondary"
                disabled={saving || loading}
                style={{ padding: '10px 18px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <RefreshCw size={16} /> Reset
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || loading}
                style={{ padding: '10px 24px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}
              >
                <Save size={16} /> {saving ? 'Saving Changes...' : 'Save Settings'}
              </button>
            </div>

          </form>

        )}
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default Settings;
