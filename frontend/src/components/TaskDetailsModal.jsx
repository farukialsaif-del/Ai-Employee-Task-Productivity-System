import React, { useState, useEffect } from 'react';
import { 
  X, 
  Briefcase, 
  MessageSquare, 
  Paperclip, 
  History, 
  Clock, 
  CheckSquare, 
  Send, 
  FileText, 
  AlertCircle, 
  TrendingUp, 
  User, 
  Upload,
  Sparkles,
  AlertTriangle,
  CheckCircle
} from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

const TaskDetailsModal = ({ isOpen, onClose, task, onUpdate }) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('comments'); // comments, attachments, history
  
  // Comments State
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  // Attachments State
  const [attachments, setAttachments] = useState([]);
  const [attachmentLoading, setAttachmentLoading] = useState(false);

  // History State
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Task inline state
  const [progressVal, setProgressVal] = useState(0);
  const [statusVal, setStatusVal] = useState('pending');
  const [alertMsg, setAlertMsg] = useState(null);

  useEffect(() => {
    if (task) {
      setProgressVal(task.progress || 0);
      setStatusVal(task.status || 'pending');
      fetchComments();
      fetchHistory();
      if (task.attachments) {
        setAttachments(task.attachments);
      }
    }
  }, [task]);

  const triggerAlert = (msg, type = 'info') => {
    setAlertMsg(msg);
    showToast(msg, type);
    setTimeout(() => setAlertMsg(null), 4000);
  };

  const fetchComments = async () => {
    if (!task) return;
    setCommentsLoading(true);
    try {
      const res = await api.get(`/tasks/${task.id}/comments`);
      setComments(res.data.comments || []);
    } catch (err) {
      console.error("Failed to load comments:", err);
    } finally {
      setCommentsLoading(false);
    }
  };

  const fetchHistory = async () => {
    if (!task) return;
    setHistoryLoading(true);
    try {
      const res = await api.get(`/tasks/${task.id}/history`);
      setHistory(res.data.history || []);
    } catch (err) {
      console.error("Failed to load task history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !task) return;

    setCommentSubmitting(true);
    try {
      const res = await api.post(`/tasks/${task.id}/comments`, { text: newComment.trim() });
      setComments(prev => [...prev, res.data.comment]);
      setNewComment('');
      fetchHistory();
      triggerAlert('Comment posted successfully.');
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to post comment.');
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !task) return;

    if (file.size > 5 * 1024 * 1024) {
      triggerAlert('File size exceeds 5MB limit.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64Data = reader.result;
      try {
        setAttachmentLoading(true);
        const res = await api.post(`/tasks/${task.id}/attachments`, {
          filename: file.name,
          file_data: base64Data
        });
        setAttachments(prev => [...prev, res.data.attachment]);
        fetchHistory();
        triggerAlert('Attachment uploaded successfully.');
      } catch (err) {
        triggerAlert(err.response?.data?.message || 'Failed to upload attachment.');
      } finally {
        setAttachmentLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProgress = async () => {
    if (!task) return;
    try {
      await api.put(`/tasks/${task.id}/progress`, { progress: progressVal });
      triggerAlert(`Progress updated to ${progressVal}%.`);
      fetchHistory();
      if (onUpdate) onUpdate();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to update progress.');
    }
  };

  if (!isOpen || !task) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel" style={{ border: '1px solid var(--border-color)', maxWidth: '640px', padding: '28px', borderRadius: '24px', position: 'relative' }}>
        
        {alertMsg && (
          <div className="glass-panel toast-notification-banner" style={{
            background: 'rgba(34, 197, 94, 0.95)',
            borderLeft: '4px solid #22c55e',
            zIndex: 1000000
          }}>
            <CheckCircle size={20} style={{ flexShrink: 0 }} />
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <span style={{
              padding: '3px 10px',
              borderRadius: '12px',
              fontSize: '0.72rem',
              fontWeight: 800,
              background: task.priority === 'high' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(99, 102, 241, 0.15)',
              color: task.priority === 'high' ? 'var(--danger)' : 'var(--primary)',
              marginRight: '8px'
            }}>
              {task.priority ? task.priority.toUpperCase() : 'MEDIUM'} PRIORITY
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID: {task.id}</span>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        {/* Title & Description */}
        <h2 style={{ fontSize: '1.3rem', fontWeight: 800, margin: '0 0 8px' }}>{task.title}</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '16px' }}>{task.description || 'No description provided.'}</p>

        {/* Status & Deadline & Progress Control Bar */}
        <div style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)', padding: '14px', borderRadius: '14px', marginBottom: '20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>DEADLINE</div>
            <div style={{ fontWeight: 700, fontSize: '0.875rem', marginTop: '2px' }}>{task.deadline ? task.deadline.split('T')[0] : 'No deadline'}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>STATUS</div>
            <div style={{ fontWeight: 700, fontSize: '0.875rem', marginTop: '2px', color: task.status === 'completed' ? 'var(--success)' : 'var(--primary)' }}>
              {task.status ? task.status.toUpperCase() : 'PENDING'}
            </div>
          </div>

          {/* Progress Slider */}
          <div style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '12px', marginTop: '6px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, minWidth: '70px' }}>Progress: {progressVal}%</span>
            <input
              type="range"
              min="0"
              max="100"
              value={progressVal}
              onChange={(e) => setProgressVal(parseInt(e.target.value))}
              style={{ flex: 1 }}
            />
            <button onClick={handleSaveProgress} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
              Save %
            </button>
          </div>
        </div>

        {alertMsg && (
          <div style={{ background: 'rgba(99, 102, 241, 0.15)', color: 'var(--primary)', padding: '8px 12px', borderRadius: '8px', fontSize: '0.78125rem', marginBottom: '16px' }}>
            {alertMsg}
          </div>
        )}

        {/* Tab Buttons */}
        <div style={{ display: 'flex', gap: '10px', borderBottom: '1px solid var(--border-color)', marginBottom: '16px' }}>
          <button
            onClick={() => setActiveTab('comments')}
            style={{
              padding: '8px 14px',
              background: activeTab === 'comments' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
              color: activeTab === 'comments' ? 'var(--primary)' : 'var(--text-secondary)',
              border: 'none',
              borderBottom: activeTab === 'comments' ? '2px solid var(--primary)' : '2px solid transparent',
              fontWeight: 700,
              fontSize: '0.8125rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <MessageSquare size={14} /> Comments ({comments.length})
          </button>

          <button
            onClick={() => setActiveTab('attachments')}
            style={{
              padding: '8px 14px',
              background: activeTab === 'attachments' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
              color: activeTab === 'attachments' ? 'var(--primary)' : 'var(--text-secondary)',
              border: 'none',
              borderBottom: activeTab === 'attachments' ? '2px solid var(--primary)' : '2px solid transparent',
              fontWeight: 700,
              fontSize: '0.8125rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Paperclip size={14} /> Attachments ({attachments.length})
          </button>

          <button
            onClick={() => setActiveTab('history')}
            style={{
              padding: '8px 14px',
              background: activeTab === 'history' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
              color: activeTab === 'history' ? 'var(--primary)' : 'var(--text-secondary)',
              border: 'none',
              borderBottom: activeTab === 'history' ? '2px solid var(--primary)' : '2px solid transparent',
              fontWeight: 700,
              fontSize: '0.8125rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <History size={14} /> Audit Trail
          </button>
        </div>

        {/* TAB 1: COMMENTS */}
        {activeTab === 'comments' && (
          <div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '220px', overflowY: 'auto', marginBottom: '16px' }}>
              {comments.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>No comments posted yet.</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id || Math.random()} style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.78125rem', color: 'var(--primary)' }}>{c.user_name} ({c.user_role})</span>
                      <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>{c.created_at ? c.created_at.split('T')[0] : 'Just now'}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>{c.text}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handlePostComment} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                className="form-input"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Write a comment..."
                style={{ flex: 1, fontSize: '0.8125rem' }}
              />
              <button type="submit" className="btn btn-primary" style={{ padding: '8px 14px' }} disabled={commentSubmitting || !newComment.trim()}>
                <Send size={14} /> Post
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: ATTACHMENTS */}
        {activeTab === 'attachments' && (
          <div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto', marginBottom: '16px' }}>
              {attachments.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>No attachments uploaded yet.</p>
              ) : (
                attachments.map((att) => (
                  <div key={att.id || Math.random()} style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <FileText size={16} color="var(--primary)" />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.8125rem' }}>{att.filename}</div>
                        <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>Uploaded by {att.uploaded_by}</div>
                      </div>
                    </div>
                    {att.file_data && (
                      <a href={att.file_data} download={att.filename} style={{ color: 'var(--secondary)', fontSize: '0.75rem', fontWeight: 600, textDecoration: 'none' }}>
                        Download
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>

            <label className="btn btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '0.8125rem' }}>
              <Upload size={14} /> {attachmentLoading ? 'Uploading...' : 'Upload File Attachment'}
              <input type="file" onChange={handleFileUpload} style={{ display: 'none' }} disabled={attachmentLoading} />
            </label>
          </div>
        )}

        {/* TAB 3: AUDIT TRAIL HISTORY */}
        {activeTab === 'history' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '240px', overflowY: 'auto' }}>
            {history.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>No history records.</p>
            ) : (
              history.map((h, idx) => (
                <div key={idx} style={{ padding: '8px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', borderLeft: '3px solid var(--primary)', fontSize: '0.78125rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 700, color: 'var(--primary)' }}>{h.action}</span>
                    <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>{h.timestamp ? h.timestamp.split('T')[0] : ''}</span>
                  </div>
                  <div style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>{h.details} (by {h.user_name})</div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default TaskDetailsModal;
