import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import api from '../services/api';
import EmployeeFormModal from '../components/EmployeeFormModal';
import TaskFormModal from '../components/TaskFormModal';
import TaskDetailsModal from '../components/TaskDetailsModal';
import { 
  StatusDoughnutChart, 
  TrendLineChart, 
  EmployeeRankingsList,
  DistributionBarChart,
  CompletionGaugeChart,
  PriorityBarChart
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
  ChevronRight,
  Bell,
  Activity,
  CheckSquare,
  XCircle,
  AlertTriangle,
  UserCheck,
  Zap,
  Filter,
  Shield,
  RefreshCw,
  Settings,
  X,
  FileText
} from 'lucide-react';
import AnalyticsErrorBoundary from '../components/AnalyticsErrorBoundary';
import { useToast } from '../context/ToastContext';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const initialTab = searchParams.get('tab') || 'overview';
  const [activeTab, setActiveTab] = useState(initialTab); // overview, employees, tasks, analytics, predictive

  useEffect(() => {
    const tabParam = searchParams.get('tab') || 'overview';
    if (tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
    if (tabParam === 'analytics' && !analyticsData) {
      fetchAnalytics();
    }
    if (tabParam === 'predictive' && !predictiveData) {
      fetchPredictiveInsights();
    }
  }, [searchParams]);

  // Real-Time Dashboard Stats
  const [stats, setStats] = useState({
    total_employees: 0,
    active_employees: 0,
    inactive_employees: 0,
    total_tasks: 0,
    pending_tasks: 0,
    completed_tasks: 0,
    overdue_tasks: 0,
    today_completed_tasks: 0
  });

  // Recent Activities & Live Status & Notifications
  const [recentActivities, setRecentActivities] = useState([]);
  const [liveEmployees, setLiveEmployees] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);

  // Global Search Filter
  const [globalSearch, setGlobalSearch] = useState('');

  // Core Data State
  const [employees, setEmployees] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [empSearch, setEmpSearch] = useState('');
  const [taskSearch, setTaskSearch] = useState('');

  // Sorting & Pagination
  const [empSortField, setEmpSortField] = useState('username');
  const [empSortDirection, setEmpSortDirection] = useState('asc');
  const [empCurrentPage, setEmpCurrentPage] = useState(1);
  const [taskStatusFilter, setTaskStatusFilter] = useState('all');
  const [taskPriorityFilter, setTaskPriorityFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState('success');

  // Analytics & Predictive
  const [analyticsData, setAnalyticsData] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsStartDate, setAnalyticsStartDate] = useState('');
  const [analyticsEndDate, setAnalyticsEndDate] = useState('');
  const [analyticsStatusFilter, setAnalyticsStatusFilter] = useState('all');
  const [analyticsDeptFilter, setAnalyticsDeptFilter] = useState('all');
  const [analyticsEmpFilter, setAnalyticsEmpFilter] = useState('all');

  const [predictiveData, setPredictiveData] = useState(null);
  const [predictiveLoading, setPredictiveLoading] = useState(false);

  // Modals
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [deleteConfirmEmp, setDeleteConfirmEmp] = useState(null);
  const [deletingEmp, setDeletingEmp] = useState(false);
  
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);

  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [detailsTask, setDetailsTask] = useState(null);

  // Fetch Dashboard Real-time Stats
  const fetchDashboardStats = async () => {
    try {
      const res = await api.get('/admin/dashboard-stats');
      setStats(res.data);
    } catch (err) {
      console.error("Failed to load dashboard stats:", err);
    }
  };

  // Fetch Recent Activities
  const fetchRecentActivities = async () => {
    try {
      const res = await api.get('/admin/recent-activities');
      setRecentActivities(res.data.activities || []);
    } catch (err) {
      console.error("Failed to load recent activities:", err);
    }
  };

  // Fetch Live Employee Status
  const fetchLiveEmployeeStatus = async () => {
    try {
      const res = await api.get('/admin/live-employee-status');
      setLiveEmployees(res.data.employees || []);
    } catch (err) {
      console.error("Failed to load live employee status:", err);
    }
  };

  // Fetch Notifications
  const fetchNotifications = async () => {
    try {
      const res = await api.get('/admin/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unread_count || 0);
    } catch (err) {
      console.error("Failed to load notifications:", err);
    }
  };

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

  const fetchAnalytics = async (overrideParams = {}) => {
    setAnalyticsLoading(true);
    try {
      const params = new URLSearchParams({
        start_date: overrideParams.start_date !== undefined ? overrideParams.start_date : analyticsStartDate,
        end_date: overrideParams.end_date !== undefined ? overrideParams.end_date : analyticsEndDate,
        status: overrideParams.status !== undefined ? overrideParams.status : analyticsStatusFilter,
        department: overrideParams.department !== undefined ? overrideParams.department : analyticsDeptFilter,
        employee_id: overrideParams.employee_id !== undefined ? overrideParams.employee_id : analyticsEmpFilter
      });
      const res = await api.get(`/admin/analytics?${params.toString()}`);
      setAnalyticsData(res.data);
    } catch (err) {
      triggerAlert('Failed to load analytics details.', 'error');
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const fetchAlerts = async () => {
    try {
      const res = await api.get('/admin/behavior-alerts');
      setAlerts(res.data.alerts);
    } catch (err) {
      console.error("Failed to load behavior alerts:", err);
    }
  };

  const fetchRecommendations = async () => {
    try {
      const res = await api.get('/admin/ai-recommendations');
      setRecommendations(res.data.recommendations);
    } catch (err) {
      console.error("Failed to load AI recommendations:", err);
    }
  };

  const fetchPredictiveInsights = async () => {
    setPredictiveLoading(true);
    try {
      const res = await api.get('/admin/predictive-insights');
      setPredictiveData(res.data);
    } catch (err) {
      triggerAlert('Failed to load AI predictive insights.', 'error');
    } finally {
      setPredictiveLoading(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    await Promise.all([
      fetchDashboardStats(),
      fetchRecentActivities(),
      fetchLiveEmployeeStatus(),
      fetchNotifications(),
      fetchEmployees(empSearch), 
      fetchTasks(),
      fetchAnalytics(),
      fetchAlerts(),
      fetchRecommendations()
    ]);
    setLoading(false);
  };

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

  // WebSockets for Real-time Auto Updates
  useEffect(() => {
    const getSocketUrl = () => {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      // Strip /api suffix to get the server root for SocketIO
      return apiUrl.replace(/\/api\/?$/, '');
    };
    const socket = io(getSocketUrl(), { transports: ['polling', 'websocket'] });

    socket.on('connect', () => {
      console.log('Admin Dashboard connected to SocketIO');
    });

    socket.on('system_update', (event) => {
      console.log('Received real-time update event:', event);
      fetchDashboardStats();
      fetchRecentActivities();
      fetchLiveEmployeeStatus();
      fetchNotifications();
      fetchEmployees(empSearch);
      fetchTasks();
      fetchAnalytics();
    });

    socket.on('system_notification', (data) => {
      triggerAlert(data.message, data.type || 'info', data.title);
      fetchNotifications();
    });

    return () => {
      socket.disconnect();
    };
  }, [empSearch]);

  const triggerAlert = (msg, type = 'success', title = null) => {
    setAlertMsg(msg);
    setAlertType(type);
    showToast(msg, type, title);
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

  const handleToggleEmployeeStatus = async (emp) => {
    const newStatus = emp.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await api.put(`/admin/employees/${emp.id}`, { status: newStatus });
      triggerAlert(`Employee "${emp.fullname || emp.username}" set to ${newStatus}.`);
      loadData();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to update employee status.', 'error');
    }
  };

  const handleDeleteEmployee = (empId, name) => {
    setDeleteConfirmEmp({ id: empId, name });
  };

  const handleConfirmDeleteEmployee = async () => {
    if (!deleteConfirmEmp) return;
    setDeletingEmp(true);
    try {
      await api.delete(`/admin/employees/${deleteConfirmEmp.id}`);
      triggerAlert(`Employee "${deleteConfirmEmp.name}" permanently deleted.`);
      loadData();
    } catch (err) {
      triggerAlert(err.response?.data?.message || 'Failed to delete employee.', 'error');
    } finally {
      setDeletingEmp(false);
      setDeleteConfirmEmp(null);
    }
  };

  // Task CRUD operations
  const handleOpenTaskModal = (task = null) => {
    setSelectedTask(task);
    setTaskModalOpen(true);
  };

  const handleTaskSaved = (savedTask, action) => {
    triggerAlert(`Task ${action === 'add' || action === 'create' ? 'assigned' : 'updated'} successfully.`);
    loadData();
  };

  const handleDeleteTask = async (taskId) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      try {
        await api.delete(`/tasks/${taskId}`);
        triggerAlert('Task deleted successfully.');
        loadData();
      } catch (err) {
        triggerAlert(err.response?.data?.message || 'Failed to delete task.', 'error');
      }
    }
  };

  // Global Filtered Employees & Tasks based on globalSearch
  const searchLower = globalSearch.trim().toLowerCase();
  
  const filteredEmployeesList = employees.filter(emp => {
    if (!searchLower) return true;
    return (
      (emp.fullname && emp.fullname.toLowerCase().includes(searchLower)) ||
      (emp.username && emp.username.toLowerCase().includes(searchLower)) ||
      (emp.emp_id && emp.emp_id.toLowerCase().includes(searchLower)) ||
      (emp.email && emp.email.toLowerCase().includes(searchLower)) ||
      (emp.department && emp.department.toLowerCase().includes(searchLower))
    );
  });

  const filteredTasksList = tasks.filter(task => {
    if (taskStatusFilter !== 'all' && task.status !== taskStatusFilter) return false;
    if (taskPriorityFilter !== 'all' && task.priority !== taskPriorityFilter) return false;
    
    if (searchLower) {
      const titleMatch = task.title && task.title.toLowerCase().includes(searchLower);
      const assigneeMatch = task.assignee?.username && task.assignee.username.toLowerCase().includes(searchLower);
      return titleMatch || assigneeMatch;
    }
    
    if (taskSearch) {
      const q = taskSearch.toLowerCase();
      const titleMatch = task.title && task.title.toLowerCase().includes(q);
      const assigneeMatch = task.assignee?.username && task.assignee.username.toLowerCase().includes(q);
      return titleMatch || assigneeMatch;
    }
    return true;
  });

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      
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

      {/* Header Bar & Quick Actions */}
      <div className="glass-panel" style={{ padding: '24px 28px', borderRadius: '24px', marginBottom: '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(99, 102, 241, 0.12)', color: 'var(--primary)', padding: '4px 14px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 700, marginBottom: '8px', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
              <Shield size={13} /> ADMIN COMMAND CENTER
            </div>
            <h1 className="gradient-text glow-text-primary" style={{ fontSize: '1.95rem', margin: 0, fontWeight: 800 }}>
              Admin Operations Dashboard
            </h1>
            <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
              Real-time oversight of staff performance, task distribution, and AI-driven productivity insights.
            </p>
          </div>

          {/* Top Controls: Search Filter & Refresh */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {/* Quick Filter Search Bar */}
            <div style={{ position: 'relative', width: '280px' }}>
              <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                className="form-input"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Filter staff, ID, task title..."
                style={{ paddingLeft: '40px', fontSize: '0.84rem', height: '42px', borderRadius: '12px' }}
              />
            </div>

            {/* Refresh Data Button */}
            <button
              onClick={loadData}
              className="btn btn-secondary"
              style={{ padding: '0 16px', borderRadius: '12px', height: '42px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8125rem', fontWeight: 600 }}
              title="Refresh Dashboard Data"
            >
              <RefreshCw size={15} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
          <button onClick={() => handleOpenEmployeeModal(null)} className="btn btn-primary" style={{ padding: '10px 20px', fontSize: '0.84rem', borderRadius: '12px', gap: '8px' }}>
            <Plus size={16} /> Add Employee
          </button>
          <button onClick={() => handleOpenTaskModal(null)} className="btn btn-secondary" style={{ padding: '10px 20px', fontSize: '0.84rem', borderRadius: '12px', color: 'var(--secondary)', borderColor: 'rgba(6, 182, 212, 0.4)', gap: '8px' }}>
            <Plus size={16} /> Assign Task
          </button>
          <button onClick={() => { setActiveTab('analytics'); if (!analyticsData) fetchAnalytics(); }} className="btn btn-secondary" style={{ padding: '10px 20px', fontSize: '0.84rem', borderRadius: '12px', gap: '8px' }}>
            <BarChart2 size={16} /> View Reports & Analytics
          </button>
          <button onClick={() => setActiveTab('employees')} className="btn btn-secondary" style={{ padding: '10px 20px', fontSize: '0.84rem', borderRadius: '12px', gap: '8px' }}>
            <Users size={16} /> Manage Staff Directory
          </button>
          <button onClick={() => navigate('/settings')} className="btn btn-secondary" style={{ padding: '10px 20px', fontSize: '0.84rem', borderRadius: '12px', gap: '8px' }}>
            <Settings size={16} /> System Settings
          </button>
        </div>
      </div>

      {/* 4 Premium SaaS KPI Metric Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: '20px',
        marginBottom: '28px'
      }}>
        {/* Card 1: Staff Overview */}
        <div className="kpi-card-premium" style={{ '--card-accent': 'var(--primary)', '--card-glow': 'var(--primary-glow)' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                TOTAL WORKFORCE
              </span>
              <div className="kpi-icon-badge" style={{ '--badge-bg': 'rgba(99, 102, 241, 0.15)', '--badge-color': 'var(--primary)', '--badge-border': 'rgba(99, 102, 241, 0.25)' }}>
                <Users size={22} />
              </div>
            </div>
            <div className="kpi-value-text">
              {stats.total_employees}
            </div>
          </div>
          <div style={{ marginTop: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', fontWeight: 600, marginBottom: '6px' }}>
              <span style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <CheckCircle size={13} /> {stats.active_employees} Active Staff
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                {stats.inactive_employees} Inactive
              </span>
            </div>
            <div style={{ width: '100%', height: '6px', background: 'rgba(255, 255, 255, 0.06)', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{
                width: `${stats.total_employees ? (stats.active_employees / stats.total_employees) * 100 : 0}%`,
                height: '100%',
                background: 'linear-gradient(90deg, var(--primary), var(--secondary))',
                borderRadius: '4px'
              }} />
            </div>
          </div>
        </div>

        {/* Card 2: Total Tasks */}
        <div className="kpi-card-premium" style={{ '--card-accent': 'var(--secondary)', '--card-glow': 'var(--secondary-glow)' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                ACTIVE DELIVERABLES
              </span>
              <div className="kpi-icon-badge" style={{ '--badge-bg': 'rgba(14, 165, 233, 0.15)', '--badge-color': 'var(--secondary)', '--badge-border': 'rgba(14, 165, 233, 0.25)' }}>
                <Briefcase size={22} />
              </div>
            </div>
            <div className="kpi-value-text">
              {stats.total_tasks}
            </div>
          </div>
          <div style={{ marginTop: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', fontWeight: 600, marginBottom: '6px' }}>
              <span style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Clock size={13} /> {stats.pending_tasks} Pending
              </span>
              <span style={{ color: 'var(--secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Activity size={13} /> {Math.max(0, stats.total_tasks - stats.pending_tasks - stats.completed_tasks)} In Progress
              </span>
            </div>
            <div style={{ width: '100%', height: '6px', background: 'rgba(255, 255, 255, 0.06)', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{
                width: `${stats.total_tasks ? ((stats.total_tasks - stats.pending_tasks) / stats.total_tasks) * 100 : 0}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #f59e0b, var(--secondary))',
                borderRadius: '4px'
              }} />
            </div>
          </div>
        </div>

        {/* Card 3: Completed Tasks */}
        <div className="kpi-card-premium" style={{ '--card-accent': 'var(--success)', '--card-glow': 'var(--success-glow)' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                COMPLETED DELIVERABLES
              </span>
              <div className="kpi-icon-badge" style={{ '--badge-bg': 'rgba(16, 185, 129, 0.15)', '--badge-color': 'var(--success)', '--badge-border': 'rgba(16, 185, 129, 0.25)' }}>
                <CheckSquare size={22} />
              </div>
            </div>
            <div className="kpi-value-text" style={{ color: 'var(--success)' }}>
              {stats.completed_tasks}
            </div>
          </div>
          <div style={{ marginTop: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', fontWeight: 600, marginBottom: '6px' }}>
              <span style={{ color: '#8b5cf6', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <TrendingUp size={13} /> {stats.today_completed_tasks} Completed Today
              </span>
              <span className="kpi-trend-pill" style={{ background: 'rgba(16, 185, 129, 0.12)', color: 'var(--success)' }}>
                {stats.total_tasks ? Math.round((stats.completed_tasks / stats.total_tasks) * 100) : 0}% Rate
              </span>
            </div>
            <div style={{ width: '100%', height: '6px', background: 'rgba(255, 255, 255, 0.06)', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{
                width: `${stats.total_tasks ? (stats.completed_tasks / stats.total_tasks) * 100 : 0}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #10b981, #059669)',
                borderRadius: '4px'
              }} />
            </div>
          </div>
        </div>

        {/* Card 4: Overdue Tasks Alert */}
        <div className="kpi-card-premium" style={{ '--card-accent': 'var(--danger)', '--card-glow': 'var(--danger-glow)' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                OVERDUE RISK ALERTS
              </span>
              <div className="kpi-icon-badge" style={{ '--badge-bg': 'rgba(239, 68, 68, 0.15)', '--badge-color': 'var(--danger)', '--badge-border': 'rgba(239, 68, 68, 0.25)' }}>
                <AlertTriangle size={22} />
              </div>
            </div>
            <div className="kpi-value-text" style={{ color: stats.overdue_tasks > 0 ? 'var(--danger)' : 'var(--text-primary)' }}>
              {stats.overdue_tasks}
            </div>
          </div>
          <div style={{ marginTop: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', fontWeight: 600, marginBottom: '6px' }}>
              <span style={{ color: stats.overdue_tasks > 0 ? 'var(--danger)' : 'var(--success)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                {stats.overdue_tasks > 0 ? <AlertCircle size={13} /> : <CheckCircle size={13} />}
                {stats.overdue_tasks > 0 ? 'Requires Action' : 'All Deadlines on Track'}
              </span>
              <span className="kpi-trend-pill" style={{
                background: stats.overdue_tasks > 0 ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                color: stats.overdue_tasks > 0 ? 'var(--danger)' : 'var(--success)'
              }}>
                {stats.overdue_tasks > 0 ? 'High Risk' : 'Healthy'}
              </span>
            </div>
            <div style={{ width: '100%', height: '6px', background: 'rgba(255, 255, 255, 0.06)', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{
                width: `${stats.total_tasks ? (stats.overdue_tasks / stats.total_tasks) * 100 : 0}%`,
                height: '100%',
                background: 'var(--danger)',
                borderRadius: '4px'
              }} />
            </div>
          </div>
        </div>
      </div>

      {/* Main Tab Navigation: Modern Segmented Control */}
      <div className="segmented-tabs-bar" style={{ marginBottom: '26px' }}>
        <button
          onClick={() => { setActiveTab('overview'); setSearchParams({ tab: 'overview' }); }}
          className={`segmented-tab-item ${activeTab === 'overview' ? 'active' : ''}`}
        >
          <Activity size={16} /> Overview Stream
        </button>

        <button
          onClick={() => { setActiveTab('employees'); setSearchParams({ tab: 'employees' }); }}
          className={`segmented-tab-item ${activeTab === 'employees' ? 'active' : ''}`}
        >
          <Users size={16} /> Staff Directory ({filteredEmployeesList.length})
        </button>

        <button
          onClick={() => { setActiveTab('tasks'); setSearchParams({ tab: 'tasks' }); }}
          className={`segmented-tab-item ${activeTab === 'tasks' ? 'active' : ''}`}
        >
          <Briefcase size={16} /> Task Routing ({filteredTasksList.length})
        </button>

        <button
          onClick={() => {
            setActiveTab('analytics');
            setSearchParams({ tab: 'analytics' });
            if (!analyticsData) fetchAnalytics();
          }}
          className={`segmented-tab-item ${activeTab === 'analytics' ? 'active' : ''}`}
        >
          <BarChart2 size={16} /> Task Analytics
        </button>

        <button
          onClick={() => {
            setActiveTab('predictive');
            setSearchParams({ tab: 'predictive' });
            if (!predictiveData) fetchPredictiveInsights();
          }}
          className={`segmented-tab-item ${activeTab === 'predictive' ? 'active' : ''}`}
        >
          <Sparkles size={16} /> AI Predictive Insights
        </button>
      </div>

      {/* TAB 1: OVERVIEW STREAM (Recent Activities Audit & Live Employee Status Split) */}
      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px' }}>
          
          {/* Recent Activities Audit Log Panel */}
          <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
            <h3 style={{ fontSize: '1.1rem', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800 }}>
              <Clock size={18} color="var(--primary)" /> Recent Activity Stream (Audit Logs)
            </h3>

            {recentActivities.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No recent activity records available.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '460px', overflowY: 'auto' }}>
                {recentActivities.map((act, idx) => (
                  <div key={idx} style={{
                    padding: '12px 14px',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.8125rem', color: 'var(--primary)' }}>{act.user_name}</span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{act.date} {act.time}</span>
                    </div>
                    <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                      {act.activity}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Employee Status Panel */}
          <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
            <h3 style={{ fontSize: '1.1rem', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800 }}>
              <UserCheck size={18} color="var(--secondary)" /> Live Employee Status Tracker
            </h3>

            {liveEmployees.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No employee records found.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '460px', overflowY: 'auto' }}>
                {liveEmployees.map((emp) => (
                  <div key={emp.id} style={{
                    padding: '12px 16px',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        background: emp.is_online ? 'var(--success)' : 'var(--text-muted)',
                        boxShadow: emp.is_online ? '0 0 8px var(--success)' : 'none'
                      }} title={emp.is_online ? 'Online' : 'Offline'} />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{emp.name} ({emp.emp_id})</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{emp.department}</div>
                      </div>
                    </div>

                    <span style={{
                      padding: '4px 10px',
                      borderRadius: '12px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      background: emp.status === 'Active' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                      color: emp.status === 'Active' ? 'var(--success)' : 'var(--danger)'
                    }}>
                      {emp.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: EMPLOYEES DIRECTORY */}
      {activeTab === 'employees' && (
        <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>Employee Workforce Directory</h3>
              <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.8rem' }}>Manage registered staff accounts, role designations, and access statuses.</p>
            </div>
            <button onClick={() => handleOpenEmployeeModal(null)} className="btn btn-primary" style={{ padding: '9px 18px', fontSize: '0.8125rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Plus size={15} /> Add New Employee
            </button>
          </div>

          <div className="saas-table-container">
            <table className="saas-table">
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Full Name</th>
                  <th>Department</th>
                  <th>Designation</th>
                  <th>Work Email</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployeesList.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                      No employees match your search criteria.
                    </td>
                  </tr>
                ) : (
                  filteredEmployeesList.map(emp => (
                    <tr key={emp.id}>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--primary)' }}>{emp.emp_id}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{
                            width: '30px',
                            height: '30px',
                            borderRadius: '50%',
                            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.2), rgba(14, 165, 233, 0.2))',
                            color: 'var(--primary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.75rem',
                            fontWeight: 800
                          }}>
                            {(emp.fullname || emp.username || 'E')[0].toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{emp.fullname || emp.username}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>@{emp.username}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span style={{ background: 'rgba(255, 255, 255, 0.04)', padding: '3px 8px', borderRadius: '6px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          {emp.department || 'General'}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>{emp.position || 'Staff Specialist'}</td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>{emp.email}</td>
                      <td>
                        <button
                          onClick={() => handleToggleEmployeeStatus(emp)}
                          className={`status-pill ${emp.status === 'Active' ? 'status-pill-active' : 'status-pill-inactive'}`}
                          style={{ cursor: 'pointer', border: 'none' }}
                          title="Click to toggle status"
                        >
                          {emp.status}
                        </button>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button onClick={() => handleOpenEmployeeModal(emp)} className="table-action-btn btn-edit" title="Edit Staff Profile">
                            <Edit size={14} />
                          </button>
                          <button onClick={() => handleDeleteEmployee(emp.id, emp.fullname || emp.username)} className="table-action-btn btn-delete" title="Delete Account">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TASK MANAGEMENT */}
      {activeTab === 'tasks' && (
        <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>Adaptive Task Backlog</h3>
              <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.8rem' }}>View, track, assign, and audit active workload tasks.</p>
            </div>
            <button onClick={() => handleOpenTaskModal(null)} className="btn btn-primary" style={{ padding: '9px 18px', fontSize: '0.8125rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Plus size={15} /> Assign New Task
            </button>
          </div>

          <div className="saas-table-container">
            <table className="saas-table">
              <thead>
                <tr>
                  <th>Task Title</th>
                  <th>Assignee</th>
                  <th>Priority</th>
                  <th>Deadline</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasksList.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                      No tasks found matching your filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredTasksList.map(task => {
                    const isOverdue = task.status !== 'completed' && task.deadline && new Date(task.deadline) < new Date();
                    return (
                      <tr key={task.id}>
                        <td style={{ fontWeight: 700, color: 'var(--text-primary)', maxWidth: '240px' }}>
                          <div>{task.title}</div>
                          {task.description && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {task.description}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{
                              width: '24px',
                              height: '24px',
                              borderRadius: '50%',
                              background: 'rgba(255, 255, 255, 0.08)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.7rem',
                              fontWeight: 700
                            }}>
                              {(task.assignee?.username || 'U')[0].toUpperCase()}
                            </div>
                            <span style={{ fontSize: '0.8125rem', fontWeight: 600 }}>{task.assignee?.username || 'Unassigned'}</span>
                          </div>
                        </td>
                        <td>
                          <span className={`priority-pill priority-pill-${task.priority || 'medium'}`}>
                            {task.priority || 'medium'}
                          </span>
                        </td>
                        <td style={{ fontSize: '0.8125rem', color: isOverdue ? 'var(--danger)' : 'var(--text-secondary)', fontWeight: isOverdue ? 700 : 500 }}>
                          {task.deadline ? task.deadline.split('T')[0] : 'No deadline'}
                        </td>
                        <td style={{ width: '130px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ flex: 1, height: '6px', background: 'rgba(255, 255, 255, 0.06)', borderRadius: '3px', overflow: 'hidden' }}>
                              <div style={{
                                width: `${task.progress || 0}%`,
                                height: '100%',
                                background: task.status === 'completed' ? 'var(--success)' : 'var(--primary)',
                                borderRadius: '3px'
                              }} />
                            </div>
                            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', minWidth: '28px' }}>
                              {task.progress || 0}%
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className={`status-pill ${
                            isOverdue
                              ? 'status-pill-overdue'
                              : task.status === 'completed'
                              ? 'status-pill-completed'
                              : task.status === 'accepted'
                              ? 'status-pill-accepted'
                              : 'status-pill-pending'
                          }`}>
                            {isOverdue ? 'Overdue' : task.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                            <button onClick={() => { setDetailsTask(task); setDetailsModalOpen(true); }} className="table-action-btn btn-view" title="View Comments & Audit History">
                              <Eye size={14} />
                            </button>
                            <button onClick={() => handleOpenTaskModal(task)} className="table-action-btn btn-edit" title="Edit Task Parameters">
                              <Edit size={14} />
                            </button>
                            <button onClick={() => handleDeleteTask(task.id)} className="table-action-btn btn-delete" title="Permanently Delete Task">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: TASK ANALYTICS & REPORTS */}
      {activeTab === 'analytics' && (
        <AnalyticsErrorBoundary title="Task Analytics Module Error" onReset={fetchAnalytics}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>System Task Analytics & Performance Overview</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', margin: 0 }}>
                  Real-time MongoDB metrics, duration estimates, priority breakdown, and task completion trends
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button 
                  onClick={() => fetchAnalytics()} 
                  className="btn btn-secondary" 
                  style={{ padding: '8px 14px', fontSize: '0.8125rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <RefreshCw size={14} /> Refresh Analytics
                </button>
                <button onClick={() => navigate('/reports')} className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '0.8125rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <FileText size={15} /> Reports & Export Center
                </button>
              </div>
            </div>

            {/* Analytics Interactive Filter Controls Bar */}
            <div className="glass-panel" style={{ padding: '16px 20px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Filter size={14} color="var(--primary)" /> FILTER ANALYTICS DATA
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
                <div>
                  <label className="form-label" style={{ fontSize: '0.72rem', marginBottom: '4px' }}>Start Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={analyticsStartDate}
                    onChange={(e) => {
                      setAnalyticsStartDate(e.target.value);
                      fetchAnalytics({ start_date: e.target.value });
                    }}
                    style={{ fontSize: '0.8rem', padding: '6px 10px' }}
                  />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.72rem', marginBottom: '4px' }}>End Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={analyticsEndDate}
                    onChange={(e) => {
                      setAnalyticsEndDate(e.target.value);
                      fetchAnalytics({ end_date: e.target.value });
                    }}
                    style={{ fontSize: '0.8rem', padding: '6px 10px' }}
                  />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.72rem', marginBottom: '4px' }}>Task Status</label>
                  <select
                    className="form-input"
                    value={analyticsStatusFilter}
                    onChange={(e) => {
                      setAnalyticsStatusFilter(e.target.value);
                      fetchAnalytics({ status: e.target.value });
                    }}
                    style={{ fontSize: '0.8rem', padding: '6px 10px', background: 'rgba(15,23,42,0.9)' }}
                  >
                    <option value="all">All Statuses</option>
                    <option value="completed">Completed</option>
                    <option value="accepted">Accepted / In Progress</option>
                    <option value="pending">Pending Acceptance</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.72rem', marginBottom: '4px' }}>Department</label>
                  <select
                    className="form-input"
                    value={analyticsDeptFilter}
                    onChange={(e) => {
                      setAnalyticsDeptFilter(e.target.value);
                      fetchAnalytics({ department: e.target.value });
                    }}
                    style={{ fontSize: '0.8rem', padding: '6px 10px', background: 'rgba(15,23,42,0.9)' }}
                  >
                    <option value="all">All Departments</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Product">Product</option>
                    <option value="Marketing">Marketing</option>
                    <option value="Administration">Administration</option>
                  </select>
                </div>
              </div>
            </div>

            {analyticsLoading ? (
              <div style={{ display: 'flex', height: '260px', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.02)', borderRadius: '20px', border: '1px solid var(--border-color)' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  border: '4px solid rgba(255,255,255,0.1)',
                  borderTopColor: 'var(--primary)',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite'
                }} />
              </div>
            ) : analyticsData ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                
                {/* Summary Metric KPI Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '16px' }}>
                  <div className="glass-panel" style={{ padding: '16px', borderRadius: '16px' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Tasks</span>
                    <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '4px' }}>
                      {analyticsData.summary?.total_tasks || 0}
                    </div>
                  </div>
                  <div className="glass-panel" style={{ padding: '16px', borderRadius: '16px' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--success)', fontWeight: 600 }}>Completed</span>
                    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--success)', marginTop: '4px' }}>
                      {analyticsData.summary?.completed_tasks || 0}
                    </div>
                  </div>
                  <div className="glass-panel" style={{ padding: '16px', borderRadius: '16px' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--secondary)', fontWeight: 600 }}>In Progress</span>
                    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--secondary)', marginTop: '4px' }}>
                      {analyticsData.summary?.in_progress_tasks || 0}
                    </div>
                  </div>
                  <div className="glass-panel" style={{ padding: '16px', borderRadius: '16px' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 600 }}>Overdue Alerts</span>
                    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--danger)', marginTop: '4px' }}>
                      {analyticsData.summary?.overdue_tasks || 0}
                    </div>
                  </div>
                  <div className="glass-panel" style={{ padding: '16px', borderRadius: '16px' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>Avg Resolution Time</span>
                    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary)', marginTop: '4px' }}>
                      {analyticsData.summary?.avg_completion_hours || 0} <span style={{ fontSize: '0.85rem' }}>hrs</span>
                    </div>
                  </div>
                  <div className="glass-panel" style={{ padding: '16px', borderRadius: '16px' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--warning)', fontWeight: 600 }}>On-Time Rate</span>
                    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--warning)', marginTop: '4px' }}>
                      {analyticsData.summary?.completed_on_time && (analyticsData.summary?.completed_tasks > 0)
                        ? ((analyticsData.summary.completed_on_time / analyticsData.summary.completed_tasks) * 100).toFixed(1) 
                        : 100}%
                    </div>
                  </div>
                </div>

                {/* Row 1: Doughnut Status & Priority Distribution */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
                  <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
                    <h4 style={{ margin: '0 0 16px 0', fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Task Completion Status Distribution
                    </h4>
                    <StatusDoughnutChart data={analyticsData.task_status || {}} />
                  </div>

                  <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
                    <h4 style={{ margin: '0 0 16px 0', fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Task Priority Distribution (High, Med, Low)
                    </h4>
                    <PriorityBarChart 
                      labels={analyticsData.priority_distribution?.labels || []} 
                      data={analyticsData.priority_distribution?.data || []} 
                    />
                  </div>
                </div>

                {/* Row 2: Completion Gauge & Employee Performance Rankings */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
                  <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
                    <h4 style={{ margin: '0 0 16px 0', fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Overall Task Completion Rate
                    </h4>
                    <CompletionGaugeChart rate={analyticsData.completion_rate || 0} />
                  </div>

                  <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
                    <h4 style={{ margin: '0 0 16px 0', fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Employee Workload & Performance Rankings
                    </h4>
                    <EmployeeRankingsList rankings={analyticsData.employee_rankings || []} />
                  </div>
                </div>

                {/* Row 3: Department Distribution & Productivity Trends */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px' }}>
                  <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
                    <h4 style={{ margin: '0 0 16px 0', fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Department Task Distribution
                    </h4>
                    <DistributionBarChart 
                      labels={analyticsData.department_distribution?.labels || []} 
                      data={analyticsData.department_distribution?.data || []} 
                    />
                  </div>

                  <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
                    <TrendLineChart 
                      labels={analyticsData.weekly_productivity?.labels || []} 
                      data={analyticsData.weekly_productivity?.data || []} 
                      title="Weekly Task Completion Trend" 
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                No analytics data compiled. Click refresh to recalculate.
              </div>
            )}
          </div>
        </AnalyticsErrorBoundary>
      )}

      {/* TAB 5: AI PREDICTIVE MACHINE LEARNING INSIGHTS */}
      {activeTab === 'predictive' && (
        <AnalyticsErrorBoundary title="AI Predictive Engine Error" onReset={fetchPredictiveInsights}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Sparkles size={18} color="var(--primary)" /> AI Machine Learning Task Predictive Engine
                </h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', margin: 0 }}>
                  Powered by Scikit-learn RandomForestRegressor & Classifier models trained on MongoDB historical data
                </p>
              </div>
              <button 
                onClick={() => fetchPredictiveInsights()} 
                className="btn btn-secondary" 
                disabled={predictiveLoading}
                style={{ padding: '8px 14px', fontSize: '0.8125rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <RefreshCw size={14} className={predictiveLoading ? 'spin' : ''} /> {predictiveLoading ? 'Evaluating...' : 'Retrain & Evaluate Model'}
              </button>
            </div>

            {predictiveLoading ? (
              <div style={{ display: 'flex', height: '260px', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.02)', borderRadius: '20px', border: '1px solid var(--border-color)' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  border: '4px solid rgba(255,255,255,0.1)',
                  borderTopColor: 'var(--primary)',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite'
                }} />
              </div>
            ) : predictiveData ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                
                {/* ML Model Training Performance Metrics */}
                <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Zap size={14} /> MODEL TRAINING METRICS & HYPERPARAMETERS
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
                    <div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>ML Algorithm</span>
                      <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{predictiveData.algorithm || 'RandomForest'}</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Training Sample Size</span>
                      <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--secondary)' }}>{predictiveData.sample_size ?? 0} Completed Tasks</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>R² Regression Score</span>
                      <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--success)' }}>
                        {predictiveData.metrics?.r2_score !== undefined && predictiveData.metrics?.r2_score !== null ? predictiveData.metrics.r2_score : 'N/A'}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>MAE Hours</span>
                      <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--warning)' }}>
                        {predictiveData.metrics?.mae_hours !== undefined && predictiveData.metrics?.mae_hours !== null ? `±${predictiveData.metrics.mae_hours} hrs` : 'N/A'}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Classification Accuracy</span>
                      <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--success)' }}>{predictiveData.metrics?.accuracy || 'Provisional Baseline'}</div>
                    </div>
                  </div>
                </div>

                {/* Predictions Table */}
                <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
                  <h4 style={{ margin: '0 0 16px 0', fontSize: '1rem', fontWeight: 800 }}>
                    Active Tasks Delay Risk & Estimated Completion Times
                  </h4>

                  {(() => {
                    const predictionList = predictiveData.predictions || predictiveData.all_predictions || [];
                    if (predictionList.length > 0) {
                      return (
                        <div className="saas-table-container">
                          <table className="saas-table">
                            <thead>
                              <tr>
                                <th>Task Title</th>
                                <th>Assignee</th>
                                <th>Priority</th>
                                <th>Deadline</th>
                                <th>ML Est. Duration</th>
                                <th>Delay Risk</th>
                                <th>AI Recommended Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {predictionList.map((pred, idx) => {
                                const title = pred.title || 'Untitled Task';
                                const assignee = pred.assignee || pred.assignee_name || 'Unassigned';
                                const priority = String(pred.priority || 'medium').toLowerCase();
                                const deadline = pred.deadline ? String(pred.deadline).split('T')[0] : 'N/A';
                                const estHrs = pred.estimated_hrs ?? (pred.predicted_duration_days ? (Number(pred.predicted_duration_days) * 24).toFixed(1) : 'N/A');
                                const isAtRisk = pred.is_at_risk || (pred.risk_level && String(pred.risk_level).toLowerCase().includes('high'));
                                const riskLevel = pred.risk_level || (isAtRisk ? 'High Risk' : 'Low Risk');
                                const riskPct = pred.delay_risk_pct !== undefined ? pred.delay_risk_pct : (isAtRisk ? 85 : 15);
                                const recommendation = pred.recommendation || pred.risk_reason || 'On track for timely completion.';

                                return (
                                  <tr key={idx}>
                                    <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{title}</td>
                                    <td>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <div style={{
                                          width: '24px',
                                          height: '24px',
                                          borderRadius: '50%',
                                          background: 'rgba(255, 255, 255, 0.08)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          fontSize: '0.7rem',
                                          fontWeight: 700
                                        }}>
                                          {assignee[0].toUpperCase()}
                                        </div>
                                        <span style={{ fontSize: '0.8125rem', fontWeight: 600 }}>{assignee}</span>
                                      </div>
                                    </td>
                                    <td>
                                      <span className={`priority-pill priority-pill-${priority}`}>
                                        {priority}
                                      </span>
                                    </td>
                                    <td style={{ fontSize: '0.8125rem', color: isAtRisk ? 'var(--danger)' : 'var(--text-secondary)' }}>{deadline}</td>
                                    <td style={{ fontWeight: 700, color: 'var(--secondary)' }}>
                                      ~{estHrs} hrs
                                    </td>
                                    <td>
                                      <span className={`status-pill ${isAtRisk ? 'status-pill-overdue' : 'status-pill-completed'}`}>
                                        {riskLevel} ({riskPct}%)
                                      </span>
                                    </td>
                                    <td style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', maxWidth: '260px' }}>
                                      {recommendation}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      );
                    }
                    return (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                        No active tasks require delay risk prediction currently.
                      </p>
                    );
                  })()}
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                Click Retrain & Evaluate Model to compute predictions.
              </div>
            )}
          </div>
        </AnalyticsErrorBoundary>
      )}

      {/* Modals */}
      {employeeModalOpen && (
        <EmployeeFormModal
          isOpen={employeeModalOpen}
          onClose={() => setEmployeeModalOpen(false)}
          employee={selectedEmployee}
          onSaved={handleEmployeeSaved}
        />
      )}

      {taskModalOpen && (
        <TaskFormModal
          isOpen={taskModalOpen}
          onClose={() => setTaskModalOpen(false)}
          task={selectedTask}
          employees={employees}
          onSave={handleTaskSaved}
        />
      )}

      {/* Delete Employee Confirmation Modal */}
      {deleteConfirmEmp && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 9999
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '400px', padding: '28px', borderRadius: '20px', textAlign: 'center' }}>
            <AlertCircle size={40} color="var(--danger)" style={{ marginBottom: '12px' }} />
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.2rem' }}>Confirm Deletion</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '20px' }}>
              Are you sure you want to permanently delete account for <strong>{deleteConfirmEmp.name}</strong>?
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button onClick={() => setDeleteConfirmEmp(null)} className="btn btn-secondary" disabled={deletingEmp}>Cancel</button>
              <button onClick={handleConfirmDeleteEmployee} className="btn btn-danger" disabled={deletingEmp}>
                {deletingEmp ? 'Deleting...' : 'Delete Account'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Task Details & Comments Modal */}
      {detailsModalOpen && detailsTask && (
        <TaskDetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          task={detailsTask}
          onUpdate={loadData}
        />
      )}
    </div>
  );
};

export default AdminDashboard;
