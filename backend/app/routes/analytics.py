import csv
from io import StringIO
from datetime import datetime, timezone, timedelta
from flask import Blueprint, jsonify, Response, request
from bson import ObjectId
import pandas as pd
from app.db import db
from app.utils.auth_helpers import admin_required
from app.utils.ml_engine import train_and_predict_analytics

analytics_bp = Blueprint('analytics', __name__, url_prefix='/api/admin')

def parse_datetime(val):
    if not val:
        return None
    if isinstance(val, datetime):
        if val.tzinfo is None:
            return val.replace(tzinfo=timezone.utc)
        return val.astimezone(timezone.utc)
    if isinstance(val, str):
        try:
            val_clean = val.replace('Z', '+00:00')
            dt = datetime.fromisoformat(val_clean)
            if dt.tzinfo is None:
                return dt.replace(tzinfo=timezone.utc)
            return dt.astimezone(timezone.utc)
        except Exception:
            try:
                dt = datetime.strptime(val[:10], "%Y-%m-%d")
                return dt.replace(tzinfo=timezone.utc)
            except Exception:
                return None
    return None

def task_matches_filters(task, s_date=None, e_date=None, status_filter=None, dept_filter=None, emp_filter=None, users_map=None):
    if status_filter and status_filter != 'all':
        if task.get('status', 'pending').lower() != status_filter.lower():
            return False

    if emp_filter and emp_filter != 'all':
        assigned = str(task.get('assigned_to', ''))
        if assigned != str(emp_filter):
            return False

    if dept_filter and dept_filter != 'all' and users_map:
        assigned = str(task.get('assigned_to', ''))
        user_info = users_map.get(assigned)
        if user_info and user_info.get('department', 'General').lower() != dept_filter.lower():
            return False

    if s_date or e_date:
        task_dt = parse_datetime(task.get('created_at'))
        if task_dt:
            if s_date and task_dt < s_date:
                return False
            if e_date and task_dt > e_date:
                return False

    return True

@analytics_bp.route('/analytics', methods=['GET'])
@analytics_bp.route('/analytics/', methods=['GET'])
@admin_required
def get_analytics():
    now = datetime.now(timezone.utc)

    # Filter parameters
    start_date_str = request.args.get('start_date')
    end_date_str = request.args.get('end_date')
    status_filter = request.args.get('status')
    dept_filter = request.args.get('department')
    emp_filter = request.args.get('employee_id')

    s_date = parse_datetime(start_date_str) if start_date_str else None
    e_date = parse_datetime(end_date_str) if end_date_str else None
    if e_date:
        e_date = e_date.replace(hour=23, minute=59, second=59)

    # Load users map
    users_map = {}
    users_list = list(db.users.find({'role': 'employee'}))
    for u in users_list:
        users_map[str(u['_id'])] = u

    # Fetch and filter tasks
    all_raw_tasks = list(db.tasks.find())
    all_tasks = [t for t in all_raw_tasks if task_matches_filters(t, s_date, e_date, status_filter, dept_filter, emp_filter, users_map)]

    # 1. Task Status Distribution (Completed, Accepted/In Progress, Pending, Rejected, Overdue)
    status_distribution = {
        'completed': 0,
        'accepted': 0,
        'pending': 0,
        'rejected': 0,
        'overdue': 0
    }

    overdue_count = 0
    completed_on_time = 0
    completed_late = 0
    completion_durations_hrs = []

    for task in all_tasks:
        st = str(task.get('status', 'pending')).lower()
        if st in status_distribution:
            status_distribution[st] += 1
        
        c_dt = parse_datetime(task.get('created_at')) or (now - timedelta(days=2))
        u_dt = parse_datetime(task.get('updated_at')) or now
        
        deadline_raw = task.get('deadline')
        d_dt = None
        if deadline_raw:
            try:
                d_dt = datetime.strptime(str(deadline_raw)[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
            except Exception:
                d_dt = None

        if st != 'completed' and d_dt and now > d_dt:
            overdue_count += 1

        if st == 'completed':
            duration_h = round((u_dt - c_dt).total_seconds() / 3600.0, 1)
            completion_durations_hrs.append(max(0.5, duration_h))
            if d_dt and u_dt > d_dt:
                completed_late += 1
            else:
                completed_on_time += 1

    status_distribution['overdue'] = overdue_count

    # 2. Priority Distribution (High, Medium, Low)
    priority_distribution = {'high': 0, 'medium': 0, 'low': 0}
    for task in all_tasks:
        prio = str(task.get('priority', 'medium')).lower()
        if prio in priority_distribution:
            priority_distribution[prio] += 1
        else:
            priority_distribution['medium'] += 1

    # 3. Weekly Productivity (Last 7 Days)
    days = []
    for i in range(6, -1, -1):
        day = now - timedelta(days=i)
        days.append({
            'date_str': day.strftime('%Y-%m-%d'),
            'label': day.strftime('%a'),
            'count': 0
        })

    seven_days_ago = now - timedelta(days=7)
    for task in all_tasks:
        if task.get('status') == 'completed':
            dt = parse_datetime(task.get('updated_at') or task.get('created_at'))
            if dt and dt >= seven_days_ago:
                task_date = dt.strftime('%Y-%m-%d')
                for day in days:
                    if day['date_str'] == task_date:
                        day['count'] += 1

    # 4. Monthly Productivity (Last 6 Months)
    months = []
    for i in range(5, -1, -1):
        month_date = now - timedelta(days=i*30)
        months.append({
            'year_month': month_date.strftime('%Y-%m'),
            'label': month_date.strftime('%b'),
            'count': 0
        })

    six_months_ago = now - timedelta(days=180)
    for task in all_tasks:
        if task.get('status') == 'completed':
            dt = parse_datetime(task.get('updated_at') or task.get('created_at'))
            if dt and dt >= six_months_ago:
                task_month = dt.strftime('%Y-%m')
                for m in months:
                    if m['year_month'] == task_month:
                        m['count'] += 1

    # 5. Employee Rankings & Workload
    employee_ranks = []
    for emp in users_list:
        emp_id_str = str(emp['_id'])
        
        emp_tasks = [t for t in all_tasks if str(t.get('assigned_to', '')) == emp_id_str]
        completed_count = sum(1 for t in emp_tasks if t.get('status') == 'completed')
        active_count = sum(1 for t in emp_tasks if t.get('status') in ['pending', 'accepted'])

        employee_ranks.append({
            'id': emp_id_str,
            'username': emp.get('fullname') or emp.get('username', 'Unknown'),
            'department': emp.get('department', 'General'),
            'productivity_score': int(float(emp.get('productivity_score', 0.7)) * 100),
            'total_assigned': len(emp_tasks),
            'completed_tasks': completed_count,
            'active_tasks': active_count
        })

    employee_ranks.sort(key=lambda x: (x['completed_tasks'], x['productivity_score']), reverse=True)

    # 6. Summary Key Metrics
    total_tasks = len(all_tasks)
    completed_tasks_total = status_distribution['completed']
    completion_rate = round((completed_tasks_total / total_tasks * 100.0), 1) if total_tasks > 0 else 0.0
    avg_completion_hours = round(sum(completion_durations_hrs) / len(completion_durations_hrs), 1) if completion_durations_hrs else 8.5

    # 7. Department Task Distribution
    dept_distribution = {}
    for task in all_tasks:
        assignee_id = str(task.get('assigned_to', ''))
        dept = 'General'
        if assignee_id in users_map:
            dept = users_map[assignee_id].get('department', 'General')
        dept_distribution[dept] = dept_distribution.get(dept, 0) + 1

    return jsonify({
        'summary': {
            'total_tasks': total_tasks,
            'completed_tasks': completed_tasks_total,
            'pending_tasks': status_distribution['pending'],
            'in_progress_tasks': status_distribution['accepted'],
            'overdue_tasks': overdue_count,
            'completion_rate': completion_rate,
            'avg_completion_hours': avg_completion_hours,
            'completed_on_time': completed_on_time,
            'completed_late': completed_late
        },
        'task_status': status_distribution,
        'priority_distribution': {
            'labels': ['High Priority', 'Medium Priority', 'Low Priority'],
            'data': [priority_distribution['high'], priority_distribution['medium'], priority_distribution['low']]
        },
        'weekly_productivity': {
            'labels': [d['label'] for d in days],
            'data': [d['count'] for d in days]
        },
        'monthly_productivity': {
            'labels': [m['label'] for m in months],
            'data': [m['count'] for m in months]
        },
        'employee_rankings': employee_ranks,
        'completion_rate': completion_rate,
        'department_distribution': {
            'labels': list(dept_distribution.keys()),
            'data': list(dept_distribution.values())
        }
    }), 200


@analytics_bp.route('/predictive-insights', methods=['GET'])
@analytics_bp.route('/predictive-insights/', methods=['GET'])
@admin_required
def get_predictive_insights():
    try:
        results = train_and_predict_analytics()
        return jsonify(results), 200
    except Exception as e:
        print(f"Error in predictive insights: {e}")
        return jsonify({
            'trained': False,
            'message': 'Failed to execute machine learning prediction model.',
            'predictions': []
        }), 500


@analytics_bp.route('/report', methods=['GET'])
@analytics_bp.route('/report/', methods=['GET'])
@admin_required
def get_report():
    """Generates a downloadable CSV productivity report for all employee accounts."""
    si = StringIO()
    cw = csv.writer(si)
    
    cw.writerow([
        'Username', 
        'Email', 
        'Department', 
        'Position', 
        'Skills', 
        'Productivity Rating (%)', 
        'Active Tasks (Pending/Accepted)', 
        'Completed Tasks'
    ])
    
    try:
        employees = list(db.users.find({'role': 'employee'}))
        for emp in employees:
            emp_id_str = str(emp['_id'])
            emp_id_obj = emp['_id']
            skills_str = ", ".join(emp.get('skills', []))
            
            completed_count = db.tasks.count_documents({
                'assigned_to': {'$in': [emp_id_str, emp_id_obj]},
                'status': 'completed'
            })
            
            active_count = db.tasks.count_documents({
                'assigned_to': {'$in': [emp_id_str, emp_id_obj]},
                'status': {'$in': ['pending', 'accepted']}
            })
            
            prod_pct = int(float(emp.get('productivity_score', 0.7)) * 100)
            
            cw.writerow([
                emp.get('username', 'Unknown'),
                emp.get('email', 'N/A'),
                emp.get('department', 'General'),
                emp.get('position', 'Staff'),
                skills_str,
                f"{prod_pct}%",
                active_count,
                completed_count
            ])
    except Exception as e:
        print(f"Error compiling CSV report: {e}")
        return jsonify({'message': 'Failed to compile report data'}), 500

    output = si.getvalue()
    return Response(
        output,
        mimetype="text/csv",
        headers={"Content-disposition": "attachment; filename=employee_productivity_report.csv"}
    )
