import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api';
import {
  Database,
  Download,
  Upload,
  RefreshCw,
  Plus,
  CheckCircle,
  AlertTriangle,
  ArrowLeft,
  HardDrive,
  FileCode,
  Clock,
  ShieldCheck,
  RotateCcw,
  AlertCircle,
  X
} from 'lucide-react';

import { useToast } from '../context/ToastContext';

const BackupRestore = () => {
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState('success');
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [targetRestoreFile, setTargetRestoreFile] = useState(null);

  useEffect(() => {
    fetchBackups();
  }, []);

  const triggerAlert = (msg, type = 'success', title = null) => {
    setAlertMsg(msg);
    setAlertType(type);
    showToast(msg, type, title);
    setTimeout(() => setAlertMsg(null), 4000);
  };

  const fetchBackups = async () => {
    setLoading(true);
    try {
      const res = await api.get('/backup/list');
      setBackups(res.data.backups || []);
    } catch (err) {
      console.error("Failed to load backups:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBackup = async () => {
    setCreating(true);
    try {
      const res = await api.post('/backup/create', { type: 'manual' });
      triggerAlert(res.data.message || 'MongoDB backup created successfully!');
      fetchBackups();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to create backup.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDownloadBackup = async (filename) => {
    try {
      const res = await api.get(`/backup/download/${filename}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      triggerAlert(`Downloaded '${filename}' successfully!`);
    } catch (err) {
      triggerAlert('Failed to download backup file.', 'error');
    }
  };

  const handleFileRestoreUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      triggerAlert('Please select a JSON backup file to restore.', 'error');
      return;
    }

    setRestoring(true);
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const res = await api.post('/backup/restore', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      triggerAlert(res.data.message || 'Database restored successfully!');
      setRestoreConfirmOpen(false);
      setSelectedFile(null);
      fetchBackups();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Database restore failed.', 'error');
    } finally {
      setRestoring(false);
    }
  };

  const handleNamedRestore = async (filename) => {
    setRestoring(true);
    try {
      const res = await api.post('/backup/restore', { filename });
      triggerAlert(res.data.message || 'Database restored successfully!');
      setRestoreConfirmOpen(false);
      setTargetRestoreFile(null);
      fetchBackups();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Database restore failed.', 'error');
    } finally {
      setRestoring(false);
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
              <Database size={26} color="var(--primary)" /> MongoDB Backup & Restore Engine
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', margin: 0 }}>
              Manual snapshots, scheduled automatic backups, JSON downloads, and database disaster recovery
            </p>
          </div>
        </div>

        <button onClick={handleCreateBackup} className="btn btn-primary" disabled={creating} style={{ padding: '10px 20px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Plus size={16} /> {creating ? 'Creating Backup...' : 'Create Backup Snapshot Now'}
        </button>
      </div>

      {/* Action Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginBottom: '30px' }}>
        
        {/* Manual Backup Card */}
        <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px', borderLeft: '4px solid var(--primary)' }}>
          <h3 style={{ margin: '0 0 8px 0', fontWeight: 800, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <HardDrive size={18} color="var(--primary)" /> Instant Manual Backup
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '16px', lineHeight: 1.4 }}>
            Take an immediate full JSON snapshot of all MongoDB collections (Users, Tasks, Attendance, Leaves, Audit Logs, Settings).
          </p>
          <button onClick={handleCreateBackup} className="btn btn-primary" disabled={creating} style={{ width: '100%', borderRadius: '10px', fontWeight: 700 }}>
            {creating ? 'Creating Snapshot...' : 'Take Manual Snapshot'}
          </button>
        </div>

        {/* Restore Backup Card */}
        <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px', borderLeft: '4px solid var(--warning)' }}>
          <h3 style={{ margin: '0 0 8px 0', fontWeight: 800, fontSize: '1.1rem', color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <RotateCcw size={18} /> Upload & Restore Database
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '16px', lineHeight: 1.4 }}>
            Upload a `.json` backup file to restore database collections and recover system state.
          </p>

          <form onSubmit={handleFileRestoreUpload} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input
              type="file"
              accept=".json"
              onChange={(e) => setSelectedFile(e.target.files[0])}
              className="form-input"
              style={{ fontSize: '0.8125rem', padding: '6px 10px' }}
            />
            <button type="submit" className="btn btn-secondary" disabled={restoring || !selectedFile} style={{ width: '100%', borderRadius: '10px', fontWeight: 700, color: '#f59e0b', borderColor: 'rgba(245, 158, 11, 0.4)' }}>
              {restoring ? 'Restoring Database...' : 'Restore Database from Upload'}
            </button>
          </form>
        </div>

      </div>

      {/* Backup History Snapshots Table */}
      <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileCode size={18} color="var(--primary)" /> Database Backup Snapshots History
          </h3>
          <button onClick={fetchBackups} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <RefreshCw size={14} /> Refresh List
          </button>
        </div>

        {loading ? (
          <div style={{ display: 'flex', height: '180px', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{
              width: '30px',
              height: '30px',
              border: '3px solid rgba(255,255,255,0.1)',
              borderTopColor: 'var(--primary)',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite'
            }} />
          </div>
        ) : backups.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', textAlign: 'center', padding: '30px 0' }}>
            No backup snapshots found. Click "Create Backup Snapshot Now" to create your first backup.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '12px' }}>Filename</th>
                  <th style={{ padding: '12px' }}>Created Date & Time</th>
                  <th style={{ padding: '12px' }}>File Size</th>
                  <th style={{ padding: '12px' }}>Type</th>
                  <th style={{ padding: '12px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {backups.map((b) => (
                  <tr key={b.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <td style={{ padding: '12px', fontWeight: 700, fontFamily: 'monospace' }}>{b.filename}</td>
                    <td style={{ padding: '12px' }}>{b.created_at ? b.created_at.replace('T', ' ').substring(0, 19) : '-'}</td>
                    <td style={{ padding: '12px', color: 'var(--secondary)', fontWeight: 700 }}>{b.file_size_kb || 0} KB</td>
                    <td style={{ padding: '12px' }}>
                      <span style={{
                        padding: '3px 8px',
                        borderRadius: '8px',
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        background: b.backup_type === 'auto' ? 'rgba(168, 85, 247, 0.15)' : 'rgba(99, 102, 241, 0.15)',
                        color: b.backup_type === 'auto' ? '#a855f7' : 'var(--primary)'
                      }}>
                        {b.backup_type || 'manual'}
                      </span>
                    </td>
                    <td style={{ padding: '12px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        <button onClick={() => handleDownloadBackup(b.filename)} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Download size={12} /> Download
                        </button>
                        <button onClick={() => { setTargetRestoreFile(b.filename); setRestoreConfirmOpen(true); }} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem', color: '#f59e0b', borderColor: 'rgba(245,158,11,0.3)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <RotateCcw size={12} /> Restore
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* RESTORE CONFIRMATION MODAL */}
      {restoreConfirmOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ border: '1px solid var(--border-color)', maxWidth: '440px', padding: '24px', borderRadius: '20px' }}>
            <h3 style={{ margin: '0 0 10px 0', fontSize: '1.1rem', fontWeight: 800, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={20} /> Confirm Database Restore
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '16px', lineHeight: 1.4 }}>
              Are you sure you want to restore MongoDB from <strong>{targetRestoreFile}</strong>? Existing collection records will be updated and synchronized.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" onClick={() => { setRestoreConfirmOpen(false); setTargetRestoreFile(null); }} className="btn btn-secondary">
                Cancel
              </button>
              <button type="button" onClick={() => handleNamedRestore(targetRestoreFile)} className="btn btn-primary" disabled={restoring} style={{ background: '#f59e0b', borderColor: '#f59e0b' }}>
                {restoring ? 'Restoring...' : 'Confirm Restore'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default BackupRestore;
