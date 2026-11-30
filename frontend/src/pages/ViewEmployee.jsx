import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { TrendLineChart } from '../components/AnalyticsCharts';
import { 
  ArrowLeft, 
  User, 
  Briefcase, 
  Calendar, 
  TrendingUp, 
  CheckCircle, 
  Clock, 
  XOctagon, 
  Cpu, 
  Activity, 
  Mail, 
  Tag, 
  ShieldAlert,
  Search,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const ViewEmployee = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Task list local table state (sorting, search, pagination)
  const [taskSearch, setTaskSearch] = useState('');
  const [sortField, setSortField] = useState('deadline');
  const [sortDirection, setSortDirection] = useState('asc'); // asc or desc
  const [currentPage, setCurrentPage] = useState(1);
  const tasksPerPage = 5;

  const fetchDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/admin/employees/${id}/details`);
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load employee details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [id]);

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '80vh', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          width: '40px',
          height: '40px',
          border: '4px solid rgba(255,255,255,0.1)',
          borderTopColor: 'var(--primary)',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ maxWidth: '1200px', margin: '40px auto', padding: '0 24px' }}>
        <button onClick={() => navigate('/admin')} className="btn btn-secondary" style={{ marginBottom: '20px' }}>
          <ArrowLeft size={16} /> Back to Dashboard
        </button>
        <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
          <ShieldAlert size={48} color="var(--danger)" style={{ marginBottom: '16px' }} />
          <h2 style={{ color: 'var(--danger)', marginBottom: '8px' }}>Access Error</h2>
          <p style={{ color: 'var(--text-secondary)' }}>{error}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { employee, stats, productivity_history, ai_analysis, recent_activities, tasks } = data;

  // Sorting Handler
  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Filter Tasks
  const filteredTasks = tasks.filter(t => 
    t.title.toLowerCase().includes(taskSearch.toLowerCase()) ||
    (t.description && t.description.toLowerCase().includes(taskSearch.toLowerCase()))
  );

  // Sort Tasks
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    let valA = a[sortField] || '';
    let valB = b[sortField] || '';

    if (typeof valA === 'string') {
      return sortDirection === 'asc' 
        ? valA.localeCompare(valB) 
        : valB.localeCompare(valA);
    } else {
      return sortDirection === 'asc' 
        ? valA - valB 
        : valB - valA;
    }
  });

  // Paginate Tasks
  const totalPages = Math.ceil(sortedTasks.length / tasksPerPage) || 1;
  const indexOfLastTask = currentPage * tasksPerPage;
  const indexOfFirstTask = indexOfLastTask - tasksPerPage;
  const currentTasks = sortedTasks.slice(indexOfFirstTask, indexOfLastTask);

  const getWorkloadColor = (wl) => {
    if (wl === 'Low') return 'var(--success)';
    if (wl === 'Medium') return 'var(--warning)';
    return 'var(--danger)';
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 24px 60px' }}>
      
      {/* Back Button & Header */}
      <div style={{ margin: '30px 0', display: 'flex', alignItems: 'center', gap: '16px' }}>
        <button onClick={() => navigate('/admin')} className="btn btn-secondary" style={{ padding: '8px 12px' }}>
          <ArrowLeft size={16} /> Back
        </button>
        <div>
          <h1 className="gradient-text glow-text-primary" style={{ fontSize: '1.75rem' }}>
            Profile Analytics: {employee.username}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            Detailed metrics, workload audits, and AI productivity logs.
          </p>
        </div>
      </div>

      {/* Grid: Profile and Quick stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', marginBottom: '24px' }}>
        
        {/* Profile Card */}
        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, var(--secondary), var(--primary))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 20px rgba(99, 102, 241, 0.3)'
            }}>
              <User size={28} color="#fff" />
            </div>
            <div>
              <h2 style={{ fontSize: '1.25rem' }}>{employee.username}</h2>
              <span className={`badge badge-${employee.status === 'Active' ? 'completed' : 'pending'}`} style={{ marginTop: '4px' }}>
                {employee.status}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.875rem', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Mail size={16} color="var(--text-secondary)" />
              <span style={{ color: 'var(--text-secondary)', width: '90px' }}>Email:</span>
              <span style={{ fontWeight: 500 }}>{employee.email}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Briefcase size={16} color="var(--text-secondary)" />
              <span style={{ color: 'var(--text-secondary)', width: '90px' }}>Department:</span>
              <span style={{ fontWeight: 500 }}>{employee.department}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Tag size={16} color="var(--text-secondary)" />
              <span style={{ color: 'var(--text-secondary)', width: '90px' }}>Designation:</span>
              <span style={{ fontWeight: 500 }}>{employee.position}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Clock size={16} color="var(--text-secondary)" />
              <span style={{ color: 'var(--text-secondary)', width: '90px' }}>Last Login:</span>
              <span style={{ fontWeight: 500 }}>
                {employee.last_login ? new Date(employee.last_login).toLocaleString() : 'Never logged in'}
              </span>
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Skills Matrix</span>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
              {employee.skills && employee.skills.length > 0 ? (
                employee.skills.map((s, idx) => (
                  <span key={idx} style={{
                    fontSize: '0.7rem',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-color)',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    color: 'var(--text-secondary)'
                  }}>{s}</span>
                ))
              ) : (
                <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontStyle: 'italic' }}>No skills logged</span>
              )}
            </div>
          </div>
        </div>

        {/* Stats Summary Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Productivity Rating</span>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary)', textShadow: '0 0 10px var(--primary-glow)', margin: '6px 0 2px' }}>
              {stats.productivity_score}%
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>AI Level:</span>
              <span style={{
                fontSize: '0.75rem',
                fontWeight: 800,
                color: stats.productivity_classification === 'Excellent' ? 'var(--success)' : 
                       stats.productivity_classification === 'Good' ? 'var(--secondary)' : 
                       stats.productivity_classification === 'Average' ? 'var(--warning)' : 'var(--danger)'
              }}>
                {stats.productivity_classification || 'Average'}
              </span>
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Current Workload</span>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: getWorkloadColor(stats.workload), margin: '6px 0 2px' }}>
              {stats.workload}
            </div>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{stats.active_tasks} active tasks</span>
          </div>

          <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Task Completion Rate</span>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--secondary)', textShadow: '0 0 10px var(--secondary-glow)', margin: '6px 0 2px' }}>
              {stats.completion_rate}%
            </div>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{stats.completed_tasks} / {stats.total_tasks} completed</span>
          </div>

          <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Skill Alignment</span>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--success)', textShadow: '0 0 10px var(--success-glow)', margin: '6px 0 2px' }}>
              {stats.skill_match_pct}%
            </div>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Matching required skills</span>
          </div>
        </div>
      </div>

      {/* Row 2: AI narrative and Trend chart */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px', marginBottom: '24px' }}>
        
        {/* AI Performance Analysis Card */}
        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Cpu size={18} color="var(--primary)" />
            AI Performance Analysis
          </h3>
          <div style={{
            background: 'rgba(99, 102, 241, 0.05)',
            border: '1px solid rgba(99, 102, 241, 0.1)',
            borderRadius: '12px',
            padding: '16px',
            fontSize: '0.875rem',
            lineHeight: '1.6',
            color: 'var(--text-primary)'
          }}>
            {ai_analysis}
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginTop: 'auto', textAlign: 'center' }}>
            <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>Pending</span>
              <strong style={{ fontSize: '1.15rem', color: 'var(--warning)' }}>{stats.pending_tasks}</strong>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>In Progress</span>
              <strong style={{ fontSize: '1.15rem', color: 'var(--secondary)' }}>{stats.accepted_tasks}</strong>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>Rejected</span>
              <strong style={{ fontSize: '1.15rem', color: 'var(--danger)' }}>{stats.rejected_tasks}</strong>
            </div>
          </div>
        </div>

        {/* Productivity History Trend Line Chart */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
            <TrendingUp size={18} color="var(--secondary)" />
            Productivity History
          </h3>
          <TrendLineChart 
            labels={productivity_history.labels} 
            data={productivity_history.data}
            title="Completed Tasks Trend (Past 6 Months)" 
          />
        </div>
      </div>

      {/* Row 3: Recent Activity and Tasks listing */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        
        {/* Recent Activity Timeline */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
            <Activity size={18} color="var(--success)" />
            Recent Activity Log
          </h3>
          {recent_activities.length === 0 ? (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', textAlign: 'center', padding: '20px' }}>
              No recent activity logs.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', position: 'relative', paddingLeft: '12px', borderLeft: '2px solid var(--border-color)' }}>
              {recent_activities.map((act, index) => (
                <div key={index} style={{ position: 'relative' }}>
                  {/* Timeline node */}
                  <div style={{
                    position: 'absolute',
                    left: '-18px',
                    top: '4px',
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    background: 'var(--success)',
                    border: '2px solid var(--bg-main)',
                    boxShadow: '0 0 8px var(--success)'
                  }} />
                  <p style={{ fontSize: '0.8125rem', color: 'var(--text-primary)', margin: 0, fontWeight: 500 }}>
                    {act.description}
                  </p>
                  <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                    {act.date}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Assigned Tasks Listing Table */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
            <h3 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Briefcase size={18} color="var(--primary)" />
              Assigned Tasks
            </h3>
            
            {/* Table Search */}
            <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px', width: '220px' }}>
              <Search size={14} color="var(--text-muted)" />
              <input 
                type="text" 
                placeholder="Search tasks..." 
                value={taskSearch}
                onChange={(e) => { setTaskSearch(e.target.value); setCurrentPage(1); }}
                style={{ background: 'transparent', border: 'none', color: '#fff', fontSize: '0.75rem', width: '100%', outline: 'none' }}
              />
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              No tasks match the search parameters.
            </div>
          ) : (
            <div>
              <div className="table-container">
                <table className="custom-table" style={{ fontSize: '0.8rem' }}>
                  <thead>
                    <tr>
                      <th style={{ cursor: 'pointer' }} onClick={() => handleSort('title')}>
                        Task Name {sortField === 'title' && (sortDirection === 'asc' ? '▲' : '▼')}
                      </th>
                      <th style={{ cursor: 'pointer' }} onClick={() => handleSort('priority')}>
                        Priority {sortField === 'priority' && (sortDirection === 'asc' ? '▲' : '▼')}
                      </th>
                      <th style={{ cursor: 'pointer' }} onClick={() => handleSort('deadline')}>
                        Deadline {sortField === 'deadline' && (sortDirection === 'asc' ? '▲' : '▼')}
                      </th>
                      <th style={{ cursor: 'pointer' }} onClick={() => handleSort('status')}>
                        Status {sortField === 'status' && (sortDirection === 'asc' ? '▲' : '▼')}
                      </th>
                      <th style={{ cursor: 'pointer' }} onClick={() => handleSort('progress')}>
                        Progress {sortField === 'progress' && (sortDirection === 'asc' ? '▲' : '▼')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentTasks.map(task => (
                      <tr key={task.id}>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontWeight: 600 }}>{task.title}</span>
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textOverflow: 'ellipsis', maxWidth: '200px', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                              {task.description || 'No description.'}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className={`badge badge-priority-${task.priority}`} style={{ padding: '2px 6px', fontSize: '0.65rem' }}>
                            {task.priority}
                          </span>
                        </td>
                        <td>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem' }}>
                            <Calendar size={10} color="var(--text-muted)" />
                            {task.deadline || 'No Date'}
                          </span>
                        </td>
                        <td>
                          <span className={`badge badge-${task.status}`} style={{ fontSize: '0.65rem' }}>
                            {task.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ flex: 1, background: 'rgba(255,255,255,0.05)', height: '4px', borderRadius: '2px', width: '40px' }}>
                              <div style={{ 
                                background: task.status === 'completed' ? 'var(--success)' : task.status === 'rejected' ? 'var(--danger)' : 'var(--primary)', 
                                height: '100%', 
                                width: `${task.progress}%`,
                                borderRadius: '2px'
                              }} />
                            </div>
                            <span style={{ fontSize: '0.7rem', fontWeight: 600 }}>{task.progress}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Table Pagination */}
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Showing {indexOfFirstTask + 1}-{Math.min(indexOfLastTask, filteredTasks.length)} of {filteredTasks.length} tasks
                  </span>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button 
                      onClick={() => setCurrentPage(currentPage - 1)} 
                      disabled={currentPage === 1}
                      className="btn btn-secondary"
                      style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button 
                      onClick={() => setCurrentPage(currentPage + 1)} 
                      disabled={currentPage === totalPages}
                      className="btn btn-secondary"
                      style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

    </div>
  );
};

export default ViewEmployee;
