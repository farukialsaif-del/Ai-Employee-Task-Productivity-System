import React, { useState, useEffect, useRef, useContext } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api';
import {
  Search,
  X,
  User,
  CheckSquare,
  Building,
  FileText,
  ArrowRight,
  Sparkles,
  Command
} from 'lucide-react';

const GlobalSearchModal = ({ isOpen, onClose }) => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [results, setResults] = useState({ employees: [], tasks: [], departments: [], reports: [], total: 0 });
  const [loading, setLoading] = useState(false);

  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setResults({ employees: [], tasks: [], departments: [], reports: [], total: 0 });
    }
  }, [isOpen]);

  useEffect(() => {
    if (!query.trim()) {
      setResults({ employees: [], tasks: [], departments: [], reports: [], total: 0 });
      return;
    }

    const timer = setTimeout(() => {
      performSearch(query.trim());
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  const performSearch = async (q) => {
    setLoading(true);
    try {
      const res = await api.get(`/search?q=${encodeURIComponent(q)}`);
      setResults(res.data || { employees: [], tasks: [], departments: [], reports: [], total: 0 });
    } catch (err) {
      console.error("Global search failed:", err);
    } finally {
      setLoading(false);
    }
  };

  // Helper function to highlight query match substrings
  const highlightMatch = (text, q) => {
    if (!text || !q.trim()) return text;
    const parts = text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === q.toLowerCase() ? (
        <mark key={i} style={{ background: 'rgba(99, 102, 241, 0.35)', color: '#fff', padding: '0 2px', borderRadius: '4px', fontWeight: 800 }}>
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  const handleSelectResult = (url) => {
    onClose();
    navigate(url);
  };

  if (!isOpen) return null;

  const filterEmployees = activeCategory === 'all' || activeCategory === 'employees';
  const filterTasks = activeCategory === 'all' || activeCategory === 'tasks';
  const filterDepts = activeCategory === 'all' || activeCategory === 'departments';
  const filterReports = activeCategory === 'all' || activeCategory === 'reports';

  const modalContent = (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 99999,
        background: 'rgba(7, 10, 20, 0.85)',
        backdropFilter: 'blur(16px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        paddingTop: '65px',
        paddingLeft: '16px',
        paddingRight: '16px',
        animation: 'fadeIn 0.2s ease-out'
      }}
      onClick={onClose}
    >
      <div
        className="glass-panel"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '80vh',
          borderRadius: '24px',
          padding: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 60px -10px rgba(0, 0, 0, 0.8)',
          border: '1px solid var(--border-color)',
          background: 'rgba(15, 23, 42, 0.96)',
          animation: 'slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
      >
        {/* Search Header Input */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '18px 24px', borderBottom: '1px solid var(--border-color)', gap: '14px' }}>
          <Search size={22} color="var(--primary)" />
          <input
            ref={inputRef}
            type="text"
            className="form-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type to search Employees, Tasks, Departments, Reports... (Esc to close)"
            style={{
              background: 'transparent',
              border: 'none',
              fontSize: '1.05rem',
              color: '#fff',
              outline: 'none',
              boxShadow: 'none',
              padding: 0
            }}
          />
          {query && (
            <button onClick={() => setQuery('')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
              <X size={18} />
            </button>
          )}
          <span style={{ fontSize: '0.72rem', background: 'rgba(255,255,255,0.08)', padding: '4px 8px', borderRadius: '6px', color: 'var(--text-muted)', fontWeight: 700 }}>
            ESC
          </span>
        </div>

        {/* Category Tabs */}
        <div style={{ display: 'flex', gap: '6px', padding: '10px 24px', borderBottom: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', overflowX: 'auto' }}>
          {[
            { id: 'all', label: `All (${results.total})` },
            { id: 'employees', label: `Employees (${results.employees.length})` },
            { id: 'tasks', label: `Tasks (${results.tasks.length})` },
            { id: 'departments', label: `Departments (${results.departments.length})` },
            { id: 'reports', label: `Reports (${results.reports.length})` }
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              style={{
                padding: '6px 12px',
                borderRadius: '10px',
                border: 'none',
                background: activeCategory === cat.id ? 'var(--primary)' : 'transparent',
                color: activeCategory === cat.id ? '#fff' : 'var(--text-secondary)',
                fontSize: '0.78125rem',
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Search Results List */}
        <div style={{ padding: '16px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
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
          ) : !query.trim() ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
              <Command size={36} color="var(--primary)" style={{ opacity: 0.5, marginBottom: '10px' }} />
              <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 600 }}>Start typing to search across system entities...</p>
              <span style={{ fontSize: '0.78125rem' }}>Tip: Press <kbd style={{ background: 'rgba(255,255,255,0.1)', padding: '2px 6px', borderRadius: '4px' }}>Ctrl + K</kbd> anytime</span>
            </div>
          ) : results.total === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
              <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 600 }}>No matching results found for "{query}".</p>
            </div>
          ) : (
            <>
              {/* Employees Section */}
              {filterEmployees && results.employees.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--primary)', textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '0.05em' }}>
                    EMPLOYEES ({results.employees.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {results.employees.map((emp) => (
                      <div
                        key={emp.id}
                        onClick={() => handleSelectResult(emp.url)}
                        style={{
                          padding: '10px 14px',
                          borderRadius: '12px',
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid var(--border-color)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <User size={16} color="var(--primary)" />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{highlightMatch(emp.title, query)}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{highlightMatch(emp.subtitle, query)}</div>
                          </div>
                        </div>
                        <ArrowRight size={14} color="var(--text-muted)" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tasks Section */}
              {filterTasks && results.tasks.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--secondary)', textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '0.05em' }}>
                    TASKS ({results.tasks.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {results.tasks.map((task) => (
                      <div
                        key={task.id}
                        onClick={() => handleSelectResult(task.url)}
                        style={{
                          padding: '10px 14px',
                          borderRadius: '12px',
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid var(--border-color)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <CheckSquare size={16} color="var(--secondary)" />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{highlightMatch(task.title, query)}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{highlightMatch(task.subtitle, query)}</div>
                          </div>
                        </div>
                        <ArrowRight size={14} color="var(--text-muted)" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Departments Section */}
              {filterDepts && results.departments.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '0.05em' }}>
                    DEPARTMENTS ({results.departments.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {results.departments.map((dept) => (
                      <div
                        key={dept.id}
                        onClick={() => handleSelectResult(dept.url)}
                        style={{
                          padding: '10px 14px',
                          borderRadius: '12px',
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid var(--border-color)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <Building size={16} color="#f59e0b" />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{highlightMatch(dept.title, query)}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{highlightMatch(dept.subtitle, query)}</div>
                          </div>
                        </div>
                        <ArrowRight size={14} color="var(--text-muted)" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Reports Section */}
              {filterReports && results.reports.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--success)', textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '0.05em' }}>
                    REPORTS ({results.reports.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {results.reports.map((rep) => (
                      <div
                        key={rep.id}
                        onClick={() => handleSelectResult(rep.url)}
                        style={{
                          padding: '10px 14px',
                          borderRadius: '12px',
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid var(--border-color)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <FileText size={16} color="var(--success)" />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{highlightMatch(rep.title, query)}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>System Export & Analytics Report</div>
                          </div>
                        </div>
                        <ArrowRight size={14} color="var(--text-muted)" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default GlobalSearchModal;
