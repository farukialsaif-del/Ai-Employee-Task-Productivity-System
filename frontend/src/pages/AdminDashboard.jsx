import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import EmployeeFormModal from '../components/EmployeeFormModal';
import TaskFormModal from '../components/TaskFormModal';
import { 
  StatusDoughnutChart, 
  TrendLineChart, 
  EmployeeRankingsList 
} from '../components/AnalyticsCharts';
import { 
  Users, 
  Briefcase, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  CheckCircle, 
  TrendingUp, 
  Clock, 
  Calendar,
  AlertCircle,
  BarChart2,
  Download,
  Sparkles,
  Eye,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('employees'); // employees, tasks, analytics
  
  // Data State
  const [employees, setEmployees] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [empSearch, setEmpSearch] = useState('');
  const [taskSearch, setTaskSearch] = useState('');
  
  // Employees sorting and pagination states
  const [empSortField, setEmpSortField] = useState('username');
  const [empSortDirection, setEmpSortDirection] = useState('asc');
  const [empCurrentPage, setEmpCurrentPage] = useState(1);
  const [taskStatusFilter, setTaskStatusFilter] = useState('all');
  const [taskPriorityFilter, setTaskPriorityFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState('success');

  // Analytics State
  const [analyticsData, setAnalyticsData] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Modals state
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);

  const fetchEmployees = async (query = '') => {
    try {
      const res = await api.get(`/admin/employees?q=${encodeURIComponent(query)}`);
      setEmployees(res.data.employees);
    } catch (err) {
      triggerAlert('Failed to load employee list.', 'error');
    }
  };

  const fetchTasks = async () => {
    try {
      const res = await api.get('/tasks');
      setTasks(res.data.tasks);
    } catch (err) {
      triggerAlert('Failed to load task list.', 'error');
    }
  };

  const fetchAnalytics = async () => {
    setAnalyticsLoading(true);
    try {
      const res = await api.get('/admin/analytics');
      setAnalyticsData(res.data);
    } catch (err) {
      triggerAlert('Failed to load analytics details.', 'error');
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    await Promise.all([
      fetchEmployees(empSearch), 
      fetchTasks(),
      fetchAnalytics()
    ]);
    setLoading(false);
  };

  // Poll search updates for employees
  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchEmployees(empSearch);
      setEmpCurrentPage(1);
    }, 400);

    return () => clearTimeout(delayDebounce);
  }, [empSearch]);

  useEffect(() => {
    loadData();
  }, []);

  const triggerAlert = (msg, type = 'success') => {
    setAlertMsg(msg);
    setAlertType(type);
    setTimeout(() => setAlertMsg(null), 5000);
  };

  // Employee CRUD operations
  const handleOpenEmployeeModal = (emp = null) => {
    setSelectedEmployee(emp);
    setEmployeeModalOpen(true);
  };

  const handleEmployeeSaved = (savedEmp, action) => {
    triggerAlert(`Employee account ${action === 'add' ? 'created' : 'updated'} successfully.`);
    loadData();
  };

  const handleDeleteEmployee = async (empId, name) => {
    if (!window.confirm(`Are you sure you want to permanently delete employee "${name}"? This will unassign their tasks.`)) {
      return;
    }
    try {
      await api.delete(`/admin/employees/${empId}`);
      triggerAlert(`Employee "${name}" deleted.`);
      loadData();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to delete employee.', 'error');
    }
  };

  // Tasks CRUD operations
  const handleOpenTaskModal = (task = null) => {
    setSelectedTask(task);
    setTaskModalOpen(true);
  };

  const handleTaskSaved = (savedTask, action) => {
    triggerAlert(`Task ${action === 'add' ? 'created' : 'updated'} successfully.`);
    loadData();
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm('Are you sure you want to delete this task?')) {
      return;
    }
    try {
      await api.delete(`/tasks/${taskId}`);
      triggerAlert('Task deleted successfully.');
      loadData();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to delete task.', 'error');
    }
  };

  // Auto-Assign API Call for existing tasks
  const handleAutoAssignTask = async (taskId) => {
    try {
      const res = await api.post(`/tasks/${taskId}/auto-assign`);
      const reasonSuffix = res.data.reason ? ` | Reason: ${res.data.reason}` : '';
      triggerAlert(`${res.data.message || 'Auto-assignment completed.'}${reasonSuffix}`);
      loadData();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Auto-assignment failed.', 'error');
    }
  };

  // Secure download report handler
  const handleDownloadReport = async () => {
    try {
      const res = await api.get('/admin/analytics/report', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'employee_productivity_report.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      triggerAlert('Report downloaded successfully!');
    } catch (err) {
      triggerAlert('Failed to generate report file.', 'error');
    }
  };

  // Client side task filtering
  const filteredTasks = tasks.filter(t => {
    const titleMatch = t.title.toLowerCase().includes(taskSearch.toLowerCase());
    const assigneeMatch = t.assignee?.username.toLowerCase().includes(taskSearch.toLowerCase()) || false;
    const skillMatch = t.required_skills?.some(s => s.toLowerCase().includes(taskSearch.toLowerCase())) || false;
    const matchesSearch = titleMatch || assigneeMatch || skillMatch;
    
    const matchesStatus = taskStatusFilter === 'all' || t.status === taskStatusFilter;
    const matchesPriority = taskPriorityFilter === 'all' || t.priority === taskPriorityFilter;
    
    return matchesSearch && matchesStatus && matchesPriority;
  });

  // Sorting handler for employees
  const handleEmpSort = (field) => {
    if (empSortField === field) {
      setEmpSortDirection(empSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setEmpSortField(field);
      setEmpSortDirection('asc');
    }
  };

  // Sort employees client-side
  const sortedEmployees = [...employees].sort((a, b) => {
    let valA = a[empSortField];
    let valB = b[empSortField];
    
    if (empSortField === 'last_assigned_task') {
      valA = a.last_assigned_task?.title || '';
      valB = b.last_assigned_task?.title || '';
    }

    if (valA === undefined || valA === null) valA = '';
    if (valB === undefined || valB === null) valB = '';

    if (typeof valA === 'string') {
      return empSortDirection === 'asc' 
        ? valA.localeCompare(valB) 
        : valB.localeCompare(valA);
    } else {
      return empSortDirection === 'asc' 
        ? valA - valB 
        : valB - valA;
    }
  });

  // Paginate employees client-side
  const empsPerPage = 5;
  const totalEmpPages = Math.ceil(sortedEmployees.length / empsPerPage) || 1;
  const indexOfLastEmp = empCurrentPage * empsPerPage;
  const indexOfFirstEmp = indexOfLastEmp - empsPerPage;
  const currentEmployees = sortedEmployees.slice(indexOfFirstEmp, indexOfLastEmp);

  // Calculate statistics
  const totalEmployees = employees.length;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.status === 'completed').length;
  const pendingTasks = tasks.filter(t => t.status === 'pending').length;
  const inProgressTasks = tasks.filter(t => t.status === 'accepted').length;
  const completionRate = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '0 24px 60px' }}>
      
      {/* Page Header */}
      <div style={{ margin: '30px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 className="gradient-text glow-text-primary" style={{ fontSize: '2rem' }}>
            System Administrator Control
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9375rem' }}>
            Manage staff profiles, allocate projects with AI scoring, and audit productivity.
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '12px' }}>
          {activeTab === 'analytics' && (
            <button onClick={handleDownloadReport} className="btn btn-secondary" style={{ color: 'var(--secondary)', borderColor: 'rgba(6,182,212,0.2)' }}>
              <Download size={16} /> Export CSV Report
            </button>
          )}
          {activeTab === 'employees' && (
            <button onClick={() => handleOpenEmployeeModal()} className="btn btn-primary">
              <Plus size={16} /> Add Employee
            </button>
          )}
          {activeTab === 'tasks' && (
            <button onClick={() => handleOpenTaskModal()} className="btn btn-primary">
              <Plus size={16} /> Create Task
            </button>
          )}
        </div>
      </div>

      {/* Floating Alert Alert */}
      {alertMsg && (
        <div className="glass-panel" style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          background: alertType === 'success' ? 'rgba(34, 197, 94, 0.9)' : 'rgba(239, 68, 68, 0.9)',
          color: '#fff',
          padding: '12px 20px',
          borderRadius: '12px',
          zIndex: 2000,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
          border: '1px solid rgba(255,255,255,0.15)',
          animation: 'slideUp 0.2s ease-out'
        }}>
          <AlertCircle size={16} />
          <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>{alertMsg}</span>
        </div>
      )}

      {/* Main Two-Column Layout */}
      <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        
        {/* Left Sidebar Navigation */}
        <div className="glass-panel" style={{
          flex: '1 0 240px',
          maxWidth: '300px',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}>
          <h3 style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px', paddingLeft: '8px' }}>
            Navigation
          </h3>
          <button 
            className={`btn ${activeTab === 'employees' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ justifyContent: 'flex-start', width: '100%', padding: '12px 16px' }}
            onClick={() => setActiveTab('employees')}
          >
            <Users size={16} />
            <span style={{ marginLeft: '4px' }}>Manage Employees</span>
          </button>
          <button 
            className={`btn ${activeTab === 'tasks' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ justifyContent: 'flex-start', width: '100%', padding: '12px 16px' }}
            onClick={() => setActiveTab('tasks')}
          >
            <Briefcase size={16} />
            <span style={{ marginLeft: '4px' }}>Manage Tasks</span>
          </button>
          <button 
            className={`btn ${activeTab === 'analytics' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ justifyContent: 'flex-start', width: '100%', padding: '12px 16px' }}
            onClick={() => {
              setActiveTab('analytics');
              fetchAnalytics();
            }}
          >
            <BarChart2 size={16} />
            <span style={{ marginLeft: '4px' }}>Analytics & Reports</span>
          </button>
        </div>

        {/* Right Content Area */}
        <div style={{ flex: '3 1 700px', minWidth: '0' }}>
          
          {/* Admin Stat Blocks (4 Cards) */}
          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginBottom: '24px' }}>
            <div className="glass-panel stat-card">
              <div className="stat-header">
                <span>Total Employees</span>
                <Users size={16} color="var(--primary)" />
              </div>
              <div className="stat-value">{totalEmployees}</div>
              <div className="stat-desc">Registered employee accounts</div>
            </div>

            <div className="glass-panel stat-card">
              <div className="stat-header">
                <span>Total Tasks</span>
                <Briefcase size={16} color="var(--secondary)" />
              </div>
              <div className="stat-value">{totalTasks}</div>
              <div className="stat-desc">Total tasks in system</div>
            </div>

            <div className="glass-panel stat-card">
              <div className="stat-header">
                <span>Pending Tasks</span>
                <Clock size={16} color="var(--warning)" />
              </div>
              <div className="stat-value" style={{ color: 'var(--warning)' }}>{pendingTasks}</div>
              <div className="stat-desc">Awaiting employee response</div>
            </div>

            <div className="glass-panel stat-card">
              <div className="stat-header">
                <span>Completed Tasks</span>
                <CheckCircle size={16} color="var(--success)" />
              </div>
              <div className="stat-value" style={{ color: 'var(--success)' }}>{completedTasks}</div>
              <div className="stat-desc">Completed and closed tasks</div>
            </div>
          </div>

          {/* Panel Contents */}
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '60px' }}>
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
            <div>
          
          {/* EMPLOYEES CONTROL PANEL */}
          {activeTab === 'employees' && (
            <div>
              {/* Search filter bar */}
              <div className="glass-panel" style={{
                padding: '12px 18px',
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                <Search size={18} color="var(--text-muted)" />
                <input 
                  type="text"
                  className="form-input"
                  style={{ border: 'none', background: 'transparent', padding: '4px', fontSize: '0.875rem' }}
                  placeholder="Search staff by username, email, department, position, skills..."
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                />
              </div>

              {employees.length === 0 ? (
                <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  No matching employees found.
                </div>
              ) : (
                <div>
                  <div className="glass-panel table-container" style={{ overflowX: 'auto' }}>
                    <table className="custom-table" style={{ minWidth: '1300px' }}>
                      <thead>
                        <tr>
                          <th style={{ cursor: 'pointer' }} onClick={() => handleEmpSort('username')}>
                            Employee Name {empSortField === 'username' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ cursor: 'pointer' }} onClick={() => handleEmpSort('id')}>
                            Employee ID {empSortField === 'id' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ cursor: 'pointer' }} onClick={() => handleEmpSort('email')}>
                            Email {empSortField === 'email' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ cursor: 'pointer' }} onClick={() => handleEmpSort('department')}>
                            Department {empSortField === 'department' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ cursor: 'pointer' }} onClick={() => handleEmpSort('position')}>
                            Designation {empSortField === 'position' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th>Skills</th>
                          <th style={{ cursor: 'pointer' }} onClick={() => handleEmpSort('status')}>
                            Status {empSortField === 'status' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ cursor: 'pointer', textAlign: 'center' }} onClick={() => handleEmpSort('active_tasks')}>
                            Active Tasks {empSortField === 'active_tasks' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ cursor: 'pointer', textAlign: 'center' }} onClick={() => handleEmpSort('pending_tasks')}>
                            Pending Tasks {empSortField === 'pending_tasks' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ cursor: 'pointer', textAlign: 'center' }} onClick={() => handleEmpSort('completed_tasks')}>
                            Completed Tasks {empSortField === 'completed_tasks' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ cursor: 'pointer' }} onClick={() => handleEmpSort('productivity_score_pct')}>
                            Productivity Score (%) {empSortField === 'productivity_score_pct' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ cursor: 'pointer' }} onClick={() => handleEmpSort('workload')}>
                            Current Workload {empSortField === 'workload' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ cursor: 'pointer' }} onClick={() => handleEmpSort('last_assigned_task')}>
                            Last Task Assigned {empSortField === 'last_assigned_task' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ cursor: 'pointer' }} onClick={() => handleEmpSort('last_login')}>
                            Last Login {empSortField === 'last_login' && (empSortDirection === 'asc' ? '▲' : '▼')}
                          </th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentEmployees.map(emp => {
                          const workloadColor = emp.workload === 'Low' 
                            ? 'var(--success)' 
                            : emp.workload === 'Medium' 
                              ? 'var(--warning)' 
                              : 'var(--danger)';
                              
                          const statusColor = emp.status === 'Active' ? 'var(--success)' : 'var(--text-muted)';
                          const statusBg = emp.status === 'Active' ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.05)';
                          const statusBorder = emp.status === 'Active' ? 'rgba(34,197,94,0.2)' : 'var(--border-color)';
                          
                          const wlBg = emp.workload === 'Low' 
                            ? 'rgba(34,197,94,0.1)' 
                            : emp.workload === 'Medium' 
                              ? 'rgba(234,179,8,0.1)' 
                              : 'rgba(239,68,68,0.1)';
                              
                          const wlBorder = emp.workload === 'Low' 
                            ? 'rgba(34,197,94,0.2)' 
                            : emp.workload === 'Medium' 
                              ? 'rgba(234,179,8,0.2)' 
                              : 'rgba(239,68,68,0.2)';

                          return (
                            <tr key={emp.id}>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <div style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '50%',
                                    background: emp.role === 'admin' ? 'linear-gradient(135deg, var(--primary), #a5b4fc)' : 'rgba(255,255,255,0.05)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '0.75rem',
                                    fontWeight: 700
                                  }}>
                                    {emp.username.substring(0, 2).toUpperCase()}
                                  </div>
                                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <span style={{ fontWeight: 600 }}>{emp.username}</span>
                                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{emp.role}</span>
                                  </div>
                                </div>
                              </td>
                              <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                                {emp.id.substring(0, 8)}...
                              </td>
                              <td style={{ color: 'var(--text-secondary)' }}>{emp.email}</td>
                              <td>{emp.department || '-'}</td>
                              <td>{emp.position || '-'}</td>
                              <td>
                                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', maxWidth: '160px' }}>
                                  {emp.skills && emp.skills.length > 0 ? (
                                    emp.skills.map((skill, sIdx) => (
                                      <span key={sIdx} style={{
                                        fontSize: '0.65rem',
                                        background: 'rgba(255,255,255,0.04)',
                                        border: '1px solid var(--border-color)',
                                        padding: '2px 6px',
                                        borderRadius: '4px',
                                        color: 'var(--text-secondary)'
                                      }}>
                                        {skill}
                                      </span>
                                    ))
                                  ) : (
                                    <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', fontStyle: 'italic' }}>None</span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <span style={{
                                  display: 'inline-flex',
                                  padding: '2px 8px',
                                  borderRadius: '4px',
                                  fontSize: '0.7rem',
                                  fontWeight: 600,
                                  background: statusBg,
                                  color: statusColor,
                                  border: `1px solid ${statusBorder}`
                                }}>
                                  {emp.status}
                                </span>
                              </td>
                              <td style={{ fontWeight: 600, textAlign: 'center' }}>{emp.active_tasks}</td>
                              <td style={{ fontWeight: 600, textAlign: 'center' }}>{emp.pending_tasks}</td>
                              <td style={{ fontWeight: 600, color: 'var(--success)', textAlign: 'center' }}>{emp.completed_tasks}</td>
                              <td>
                                <strong style={{ color: 'var(--secondary)', textShadow: '0 0 10px var(--secondary-glow)' }}>
                                  {emp.productivity_score_pct}%
                                </strong>
                              </td>
                              <td>
                                <span style={{
                                  display: 'inline-flex',
                                  padding: '2px 8px',
                                  borderRadius: '4px',
                                  fontSize: '0.7rem',
                                  fontWeight: 600,
                                  background: wlBg,
                                  color: workloadColor,
                                  border: `1px solid ${wlBorder}`
                                }}>
                                  {emp.workload}
                                </span>
                              </td>
                              <td>
                                {emp.last_assigned_task ? (
                                  <div style={{ display: 'flex', flexDirection: 'column', fontSize: '0.75rem', maxWidth: '140px' }}>
                                    <span style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={emp.last_assigned_task.title}>
                                      {emp.last_assigned_task.title}
                                    </span>
                                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                                      {emp.last_assigned_task.date}
                                    </span>
                                  </div>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', fontStyle: 'italic' }}>None</span>
                                )}
                              </td>
                              <td style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                {emp.last_login ? new Date(emp.last_login).toLocaleString() : 'Never'}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                                  <button 
                                    onClick={() => navigate(`/admin/employees/${emp.id}`)} 
                                    className="btn btn-secondary" 
                                    style={{ padding: '6px 10px', borderColor: 'rgba(6, 182, 212, 0.2)', color: 'var(--secondary)' }}
                                    title="View Details"
                                  >
                                    <Eye size={14} />
                                  </button>
                                  <button onClick={() => handleOpenEmployeeModal(emp)} className="btn btn-secondary" style={{ padding: '6px 10px' }}>
                                    <Edit size={14} />
                                  </button>
                                  <button 
                                    onClick={() => handleDeleteEmployee(emp.id, emp.username)} 
                                    className="btn btn-secondary" 
                                    style={{ padding: '6px 10px', borderColor: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)' }}
                                    title="Delete Account"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Controls */}
                  {totalEmpPages > 1 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        Showing {indexOfFirstEmp + 1}-{Math.min(indexOfLastEmp, sortedEmployees.length)} of {sortedEmployees.length} employees
                      </span>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button 
                          onClick={() => setEmpCurrentPage(empCurrentPage - 1)} 
                          disabled={empCurrentPage === 1}
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                        >
                          <ChevronLeft size={14} /> Previous
                        </button>
                        <button 
                          onClick={() => setEmpCurrentPage(empCurrentPage + 1)} 
                          disabled={empCurrentPage === totalEmpPages}
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                        >
                          Next <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TASKS CONTROL PANEL */}
          {activeTab === 'tasks' && (
            <div>
              {/* Search & Filter Bar */}
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
                <div className="glass-panel" style={{
                  flex: '2 1 300px',
                  padding: '12px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  <Search size={18} color="var(--text-muted)" />
                  <input 
                    type="text"
                    className="form-input"
                    style={{ border: 'none', background: 'transparent', padding: '4px', fontSize: '0.875rem', width: '100%' }}
                    placeholder="Search tasks by title, assignee, or required skills..."
                    value={taskSearch}
                    onChange={(e) => setTaskSearch(e.target.value)}
                  />
                </div>

                <div className="glass-panel" style={{
                  flex: '1 1 150px',
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'center'
                }}>
                  <select 
                    value={taskStatusFilter}
                    onChange={(e) => setTaskStatusFilter(e.target.value)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.875rem',
                      width: '100%',
                      outline: 'none',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="all" style={{ background: 'var(--bg-main)', color: 'var(--text-primary)' }}>All Statuses</option>
                    <option value="pending" style={{ background: 'var(--bg-main)', color: 'var(--text-primary)' }}>Pending</option>
                    <option value="accepted" style={{ background: 'var(--bg-main)', color: 'var(--text-primary)' }}>Accepted</option>
                    <option value="rejected" style={{ background: 'var(--bg-main)', color: 'var(--text-primary)' }}>Rejected</option>
                    <option value="completed" style={{ background: 'var(--bg-main)', color: 'var(--text-primary)' }}>Completed</option>
                  </select>
                </div>

                <div className="glass-panel" style={{
                  flex: '1 1 150px',
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'center'
                }}>
                  <select 
                    value={taskPriorityFilter}
                    onChange={(e) => setTaskPriorityFilter(e.target.value)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.875rem',
                      width: '100%',
                      outline: 'none',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="all" style={{ background: 'var(--bg-main)', color: 'var(--text-primary)' }}>All Priorities</option>
                    <option value="low" style={{ background: 'var(--bg-main)', color: 'var(--text-primary)' }}>Low</option>
                    <option value="medium" style={{ background: 'var(--bg-main)', color: 'var(--text-primary)' }}>Medium</option>
                    <option value="high" style={{ background: 'var(--bg-main)', color: 'var(--text-primary)' }}>High</option>
                  </select>
                </div>
              </div>

              {filteredTasks.length === 0 ? (
                <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  No tasks matched your criteria.
                </div>
              ) : (
                <div className="glass-panel table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Task Details</th>
                        <th>Required Skills</th>
                        <th>Assignee</th>
                        <th>Priority</th>
                        <th>Deadline</th>
                        <th>Status</th>
                        <th>Progress</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTasks.map(task => (
                        <tr key={task.id}>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                              <span style={{ fontWeight: 600 }}>{task.title}</span>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textOverflow: 'ellipsis', maxWidth: '200px', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                                {task.description || 'No description.'}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', maxWidth: '160px' }}>
                              {task.required_skills && task.required_skills.length > 0 ? (
                                task.required_skills.map((skill, sIdx) => (
                                  <span key={sIdx} style={{
                                    fontSize: '0.65rem',
                                    background: 'rgba(99, 102, 241, 0.1)',
                                    border: '1px solid rgba(99, 102, 241, 0.2)',
                                    padding: '2px 6px',
                                    borderRadius: '4px',
                                    color: 'var(--primary)'
                                  }}>
                                    {skill}
                                  </span>
                                ))
                              ) : (
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', fontStyle: 'italic' }}>Open</span>
                              )}
                            </div>
                          </td>
                          <td>
                            {task.assignee ? (
                              <span style={{ display: 'flex', flexDirection: 'column' }}>
                                <span style={{ fontWeight: 500 }}>{task.assignee.username}</span>
                                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{task.assignee.department}</span>
                              </span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Unassigned</span>
                            )}
                          </td>
                          <td>
                            <span className={`badge badge-priority-${task.priority}`} style={{ padding: '2px 8px', fontSize: '0.7rem' }}>
                              {task.priority}
                            </span>
                          </td>
                          <td>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8125rem' }}>
                              <Calendar size={12} color="var(--text-muted)" />
                              {task.deadline || 'No Date'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <span className={`badge badge-${task.status}`} style={{ fontSize: '0.65rem' }}>
                                {task.status}
                              </span>
                              {task.status === 'rejected' && task.rejection_reason && (
                                <span style={{ fontSize: '0.7rem', color: 'var(--danger)', maxWidth: '120px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={task.rejection_reason}>
                                  Reason: {task.rejection_reason}
                                </span>
                              )}
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <div style={{ flex: 1, background: 'rgba(255,255,255,0.05)', height: '6px', borderRadius: '3px', width: '50px' }}>
                                <div style={{ 
                                  background: task.status === 'completed' ? 'var(--success)' : task.status === 'rejected' ? 'var(--danger)' : 'var(--primary)', 
                                  height: '100%', 
                                  width: `${task.progress}%`,
                                  borderRadius: '3px'
                                }} />
                              </div>
                              <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>{task.progress}%</span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                              {!task.assignee && (
                                <button 
                                  onClick={() => handleAutoAssignTask(task.id)} 
                                  className="btn btn-secondary" 
                                  style={{ padding: '6px', borderColor: 'rgba(99, 102, 241, 0.2)', color: 'var(--primary)' }}
                                  title="AI Auto-Assign"
                                >
                                  <Sparkles size={14} />
                                </button>
                              )}
                              <button onClick={() => handleOpenTaskModal(task)} className="btn btn-secondary" style={{ padding: '6px 10px' }}>
                                <Edit size={14} />
                              </button>
                              <button 
                                onClick={() => handleDeleteTask(task.id)} 
                                className="btn btn-secondary" 
                                style={{ padding: '6px 10px', borderColor: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)' }}
                              >
                                <Trash2 size={14} />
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
          )}

          {/* ANALYTICS & REPORTS TAB */}
          {activeTab === 'analytics' && (
            <div>
              {analyticsLoading && !analyticsData ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '60px' }}>
                  <div style={{
                    width: '30px',
                    height: '30px',
                    border: '3px solid rgba(255,255,255,0.1)',
                    borderTopColor: 'var(--primary)',
                    borderRadius: '50%',
                    animation: 'spin 1s linear infinite'
                  }} />
                </div>
              ) : analyticsData ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  
                  {/* Row 1: Status distribution and rankings */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>
                    <div className="glass-panel" style={{ padding: '24px' }}>
                      <h3 style={{ fontSize: '1rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <BarChart2 size={18} color="var(--primary)" />
                        Task Allocation Breakdown
                      </h3>
                      <StatusDoughnutChart data={analyticsData.task_status} />
                    </div>

                    <div className="glass-panel" style={{ padding: '24px' }}>
                      <h3 style={{ fontSize: '1rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <TrendingUp size={18} color="var(--secondary)" />
                        Top Employee Performance Ranking
                      </h3>
                      <EmployeeRankingsList rankings={analyticsData.employee_rankings} />
                    </div>
                  </div>

                  {/* Row 2: Weekly and Monthly trend lines */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>
                    <div className="glass-panel" style={{ padding: '24px' }}>
                      <TrendLineChart 
                        labels={analyticsData.weekly_productivity.labels} 
                        data={analyticsData.weekly_productivity.data}
                        title="Completed Tasks Trend (Past 7 Days)" 
                      />
                    </div>
                    <div className="glass-panel" style={{ padding: '24px' }}>
                      <TrendLineChart 
                        labels={analyticsData.monthly_productivity.labels} 
                        data={analyticsData.monthly_productivity.data}
                        title="Completed Tasks Trend (Past 6 Months)" 
                      />
                    </div>
                  </div>

                </div>
              ) : (
                <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Unable to calculate analytics parameters at this time.
                </div>
              )}
            </div>
          )}

        </div>
      )}

        </div>
      </div>

      {/* Modal Dialogs */}
      <EmployeeFormModal
        isOpen={employeeModalOpen}
        onClose={() => {
          setEmployeeModalOpen(false);
          setSelectedEmployee(null);
        }}
        employee={selectedEmployee}
        onSave={handleEmployeeSaved}
      />

      <TaskFormModal
        isOpen={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setSelectedTask(null);
        }}
        task={selectedTask}
        employees={employees}
        onSave={handleTaskSaved}
      />

    </div>
  );
};

export default AdminDashboard;
