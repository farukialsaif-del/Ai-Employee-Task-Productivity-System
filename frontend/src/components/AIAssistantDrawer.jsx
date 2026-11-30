import React, { useState, useEffect, useRef, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api';
import {
  Sparkles,
  X,
  Send,
  Bot,
  User,
  Users,
  CheckSquare,
  Clock,
  TrendingUp,
  FileText,
  RotateCcw,
  Database,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  Minimize2,
  Maximize2,
  ChevronDown
} from 'lucide-react';
import { useToast } from '../context/ToastContext';

const AIAssistantDrawer = () => {
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [inputMsg, setInputMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState({
    has_llm_key: false,
    model: 'gemini-1.5-flash',
    provider: 'PROD-ADAPT Data Engine'
  });

  const isAdmin = user?.role === 'admin';

  const defaultGreeting = () => ({
    sender: 'ai',
    text: isAdmin
      ? `👋 **Hello, ${user?.fullname || user?.username || 'Administrator'}!**\n\nI am your **PROD-ADAPT AI Operations Assistant**. I monitor real-time company workloads, task risks, and team productivity scores.\n\nAsk me about **system backlog**, **top performers**, **overdue tasks**, or **AI reassignment**.`
      : `👋 **Hello, ${user?.fullname || user?.username || 'Team Member'}!**\n\nI am your personal **Productivity Assistant**. I have live access to your assigned tasks, deadlines, and personal productivity rating.\n\nAsk me about **your pending tasks**, **upcoming deadlines**, or **how to boost your rating**.`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });

  const [messages, setMessages] = useState([defaultGreeting()]);
  const messagesEndRef = useRef(null);

  // Fetch AI engine status on mount
  useEffect(() => {
    if (!user) return;
    const fetchStatus = async () => {
      try {
        const res = await api.get('/ai/status');
        setAiStatus(res.data);
      } catch (err) {
        console.warn("Could not check AI status:", err);
      }
    };
    fetchStatus();
  }, [user]);

  // Auto-scroll messages
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized, loading]);

  if (!user) return null;

  const handleSendMessage = async (customQuery = null) => {
    const query = customQuery || inputMsg.trim();
    if (!query || loading) return;

    const userMsg = {
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const currentHistory = [...messages];
    setMessages(prev => [...prev, userMsg]);
    if (!customQuery) setInputMsg('');
    setLoading(true);

    try {
      const res = await api.post('/ai/chat', { 
        message: query, 
        history: currentHistory.map(m => ({ sender: m.sender, text: m.text })) 
      });

      const aiReply = {
        sender: 'ai',
        text: res.data.answer || "No response received.",
        is_llm: res.data.is_llm,
        model_used: res.data.model_used,
        action_proposal: res.data.action_proposal || null,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, aiReply]);
    } catch (err) {
      const errReply = {
        sender: 'ai',
        text: `❌ **Service Error:** ${err.response?.data?.message || "Failed to reach AI Engine. Please check your backend connection and try again."}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errReply]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearChat = () => {
    setMessages([defaultGreeting()]);
  };

  // Safe action execution confirmed by user
  const handleExecuteAction = async (proposal, msgIndex) => {
    if (actionLoading) return;
    setActionLoading(true);

    try {
      const res = await api.post('/ai/action/execute', proposal);
      showToast(res.data.message || "Action executed successfully!", 'success');

      // Update message to mark proposal executed
      setMessages(prev => {
        const next = [...prev];
        if (next[msgIndex]) {
          next[msgIndex] = {
            ...next[msgIndex],
            action_proposal: {
              ...next[msgIndex].action_proposal,
              executed: true,
              result_message: res.data.message
            }
          };
        }
        return [
          ...next,
          {
            sender: 'ai',
            text: `✅ **Action Executed:** ${res.data.message}\n\n*Dashboards and operational metrics have refreshed automatically via WebSockets.*`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ];
      });
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to execute action.", 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const employeePromptChips = [
    { label: '📋 My Pending Tasks', query: 'What are my pending tasks?' },
    { label: '🎯 My Productivity Score', query: 'What is my current productivity score and how can I improve it?' },
    { label: '⏰ Next Deadlines', query: 'Show my upcoming task deadlines' },
    { label: '⏱️ Am I Clocked In?', query: 'Am I clocked in today?' },
    { label: '🚀 Project Purpose', query: 'What is the purpose of this project?' }
  ];

  const adminPromptChips = [
    { label: '📋 Backlog & Overdue', query: 'Show system backlog and overdue tasks' },
    { label: '🏆 Top Performers', query: 'Who are the top performing employees?' },
    { label: '👥 Workforce Health', query: 'Summarize workforce productivity and staffing status' },
    { label: '🤖 AI Reassignment', query: 'How does AI task reassignment work?' },
    { label: '📊 6-Factor Algorithm', query: 'Explain the 6-factor productivity score algorithm' }
  ];

  const promptChips = isAdmin ? adminPromptChips : employeePromptChips;

  // Simple clean markdown parser for headings, lists, bold, code
  const formatText = (text) => {
    if (!text) return null;
    return text.split('\n').map((line, idx) => {
      // Bold + italic
      let formatted = line
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code style="background:rgba(99,102,241,0.15);padding:1px 5px;border-radius:4px;font-size:0.78rem;">$1</code>');

      // Headings
      if (line.startsWith('### ')) {
        return (
          <h5 key={idx} style={{ margin: '8px 0 4px 0', color: 'var(--text-primary)', fontSize: '0.875rem' }}
              dangerouslySetInnerHTML={{ __html: formatted.replace('### ', '') }} />
        );
      }
      if (line.startsWith('## ') || line.startsWith('# ')) {
        return (
          <h4 key={idx} style={{ margin: '10px 0 5px 0', color: 'var(--primary)', fontSize: '0.925rem' }}
              dangerouslySetInnerHTML={{ __html: formatted.replace(/#+\s/, '') }} />
        );
      }

      // Bullet points
      if (line.trim().startsWith('• ') || line.trim().startsWith('- ')) {
        return (
          <div key={idx} style={{ display: 'flex', gap: '6px', margin: '3px 0 3px 6px', alignItems: 'flex-start' }}>
            <span style={{ color: 'var(--primary)', fontSize: '0.8rem', lineHeight: '1.4' }}>•</span>
            <span style={{ flex: 1, fontSize: '0.8125rem', lineHeight: '1.45' }} dangerouslySetInnerHTML={{ __html: formatted.replace(/^[\s•-]+/, '') }} />
          </div>
        );
      }

      return (
        <span
          key={idx}
          dangerouslySetInnerHTML={{ __html: formatted }}
          style={{ display: 'block', marginBottom: line.trim() === '' ? '8px' : '2px', fontSize: '0.8125rem', lineHeight: '1.45' }}
        />
      );
    });
  };

  return (
    <>
      {/* Floating Trigger Button in bottom-right corner */}
      {!isOpen && (
        <button
          onClick={() => { setIsOpen(true); setIsMinimized(false); }}
          className="glass-panel"
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            padding: '11px 18px',
            borderRadius: '50px',
            background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
            color: '#fff',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            cursor: 'pointer',
            zIndex: 2500,
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
            fontWeight: 700,
            boxShadow: '0 8px 28px rgba(99, 102, 241, 0.55)',
            transition: 'var(--transition-smooth)'
          }}
          title="Open Prod AI Assistant"
        >
          <Sparkles size={18} color="#fff" />
          <span style={{ fontSize: '0.84rem', letterSpacing: '0.02em' }}>PROD AI</span>
          <span style={{
            fontSize: '0.62rem',
            background: aiStatus.has_llm_key ? 'rgba(16, 185, 129, 0.3)' : 'rgba(255, 255, 255, 0.22)',
            padding: '1px 6px',
            borderRadius: '8px',
            fontWeight: 800
          }}>
            {aiStatus.has_llm_key ? 'GEMINI' : 'DATA'}
          </span>
        </button>
      )}

      {/* AI Assistant Chat Panel */}
      {isOpen && (
        <div
          className="glass-panel"
          style={{
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            width: '430px',
            maxWidth: 'calc(100vw - 32px)',
            height: isMinimized ? '58px' : '630px',
            maxHeight: '88vh',
            borderRadius: '22px',
            zIndex: 3000,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.85)',
            border: '1px solid var(--border-color)',
            background: 'var(--bg-surface)',
            transition: 'height 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
        >
          {/* Header */}
          <div style={{
            padding: '12px 16px',
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.12), rgba(15, 23, 42, 0.6))',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            cursor: 'pointer'
          }}
          onClick={() => { if (isMinimized) setIsMinimized(false); }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                padding: '6px',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 12px var(--primary-glow)'
              }}>
                <Sparkles size={16} color="#fff" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <h4 style={{ margin: 0, fontWeight: 800, fontSize: '0.9rem', lineHeight: 1.2 }}>
                    PROD-ADAPT AI
                  </h4>
                  <span style={{
                    fontSize: '0.62rem',
                    padding: '1px 6px',
                    borderRadius: '6px',
                    fontWeight: 700,
                    background: aiStatus.has_llm_key ? 'rgba(16, 185, 129, 0.15)' : 'rgba(14, 165, 233, 0.15)',
                    color: aiStatus.has_llm_key ? 'var(--success)' : 'var(--secondary)'
                  }}>
                    {aiStatus.has_llm_key ? 'Gemini 1.5' : 'MongoDB Live'}
                  </span>
                </div>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                  {isAdmin ? 'Admin Operational Command' : 'Personal Productivity Companion'}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} onClick={(e) => e.stopPropagation()}>
              <button
                onClick={handleClearChat}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '5px', borderRadius: '6px' }}
                title="Start New Conversation"
              >
                <RotateCcw size={15} />
              </button>
              <button
                onClick={() => setIsMinimized(!isMinimized)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '5px', borderRadius: '6px' }}
                title={isMinimized ? "Expand" : "Minimize"}
              >
                {isMinimized ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '5px', borderRadius: '6px' }}
                title="Close"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* API Mode Banner */}
              {!aiStatus.has_llm_key && (
                <div style={{
                  padding: '7px 14px',
                  background: 'rgba(14, 165, 233, 0.08)',
                  borderBottom: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.7rem',
                  color: 'var(--text-secondary)'
                }}>
                  <Database size={12} color="var(--secondary)" />
                  <span>
                    <strong>Project Engine Mode:</strong> Answering live data queries. Add <code>GEMINI_API_KEY</code> to <code>.env</code> for open LLM generation.
                  </span>
                </div>
              )}

              {/* Quick Prompt Chips */}
              <div style={{
                padding: '9px 14px',
                borderBottom: '1px solid var(--border-color)',
                background: 'rgba(255,255,255,0.015)',
                display: 'flex',
                gap: '6px',
                overflowX: 'auto'
              }}>
                {promptChips.map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(chip.query)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color)',
                      background: 'rgba(99, 102, 241, 0.08)',
                      color: 'var(--text-primary)',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      transition: 'var(--transition-fast)'
                    }}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* Message Thread */}
              <div style={{ flex: 1, padding: '16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {messages.map((msg, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: msg.sender === 'user' ? 'flex-end' : 'flex-start'
                    }}
                  >
                    <div style={{
                      maxWidth: '88%',
                      padding: '11px 14px',
                      borderRadius: '16px',
                      borderBottomRightRadius: msg.sender === 'user' ? '3px' : '16px',
                      borderBottomLeftRadius: msg.sender === 'ai' ? '3px' : '16px',
                      background: msg.sender === 'user' ? 'linear-gradient(135deg, var(--primary), var(--primary-hover))' : 'var(--bg-card)',
                      color: '#fff',
                      fontSize: '0.8125rem',
                      lineHeight: 1.45,
                      border: msg.sender === 'ai' ? '1px solid var(--border-color)' : 'none',
                      boxShadow: msg.sender === 'user' ? '0 3px 12px var(--primary-glow)' : 'none'
                    }}>
                      {formatText(msg.text)}

                      {/* Interactive Action Proposal Card */}
                      {msg.action_proposal && !msg.action_proposal.executed && (
                        <div style={{
                          marginTop: '10px',
                          padding: '10px 12px',
                          borderRadius: '12px',
                          background: 'rgba(99, 102, 241, 0.1)',
                          border: '1px solid var(--border-focus)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '0.78rem', color: 'var(--primary)' }}>
                            <CheckSquare size={13} />
                            <span>Action Proposal: {msg.action_proposal.action_title}</span>
                          </div>
                          <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                            {msg.action_proposal.description}
                          </p>
                          <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                            <button
                              onClick={() => handleExecuteAction(msg.action_proposal, idx)}
                              disabled={actionLoading}
                              className="btn btn-primary"
                              style={{ padding: '5px 12px', fontSize: '0.74rem', borderRadius: '8px' }}
                            >
                              {actionLoading ? "Executing..." : "Confirm & Execute"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', marginTop: '3px', padding: '0 4px' }}>
                      {msg.timestamp}
                    </span>
                  </div>
                ))}

                {loading && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                    <div style={{
                      width: '14px',
                      height: '14px',
                      border: '2px solid rgba(255,255,255,0.2)',
                      borderTopColor: 'var(--primary)',
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite'
                    }} />
                    <span>PROD-ADAPT AI is thinking...</span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Footer */}
              <div style={{ padding: '10px 14px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    className="form-input"
                    value={inputMsg}
                    onChange={(e) => setInputMsg(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={isAdmin ? "Ask about staff, overdue tasks, or type 'reassign task'..." : "Ask about your deadlines, rating, or type 'clock in'..."}
                    style={{ fontSize: '0.8rem', padding: '9px 12px', borderRadius: '10px' }}
                  />
                  <button
                    onClick={() => handleSendMessage()}
                    className="btn btn-primary"
                    disabled={loading || !inputMsg.trim()}
                    style={{ padding: '9px 12px', borderRadius: '10px' }}
                    title="Send Message"
                  >
                    <Send size={15} />
                  </button>
                </div>
                <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textAlign: 'right', paddingRight: '4px' }}>
                  Enter to send • Shift+Enter for newline
                </span>
              </div>
            </>
          )}
        </div>
      )}

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </>
  );
};

export default AIAssistantDrawer;
