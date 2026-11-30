from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from app.db import db
from app.utils.auth_helpers import login_required

search_bp = Blueprint('search', __name__, url_prefix='/api/search')

REPORT_TYPES = [
    {'id': 'employee', 'title': 'Employee Performance & Status Report', 'category': 'Report', 'url': '/reports?type=employee'},
    {'id': 'task', 'title': 'Task Deliverables & Priority Report', 'category': 'Report', 'url': '/reports?type=task'},
    {'id': 'department', 'title': 'Department Operations & Metrics Report', 'category': 'Report', 'url': '/reports?type=department'},
    {'id': 'performance', 'title': 'Productivity Ranking & Performance Report', 'category': 'Report', 'url': '/reports?type=performance'},
    {'id': 'monthly', 'title': 'Monthly Productivity Trend Report', 'category': 'Report', 'url': '/reports?type=monthly'},
    {'id': 'weekly', 'title': 'Weekly Workload Summary Report', 'category': 'Report', 'url': '/reports?type=weekly'}
]

@search_bp.route('', methods=['GET'])
@search_bp.route('/', methods=['GET'])
@login_required
def global_search():
    query_str = request.args.get('q', '').strip()
    if not query_str:
        return jsonify({
            'query': '',
            'total': 0,
            'employees': [],
            'tasks': [],
            'departments': [],
            'reports': []
        }), 200

    regex_pattern = {'$regex': query_str, '$options': 'i'}
    user_role = g.user.get('role', 'employee')
    user_id_str = str(g.user['id'])

    # 1. Search Employees
    emp_query = {
        '$or': [
            {'fullname': regex_pattern},
            {'username': regex_pattern},
            {'email': regex_pattern},
            {'department': regex_pattern},
            {'position': regex_pattern},
            {'emp_id': regex_pattern}
        ]
    }
    raw_employees = list(db.users.find(emp_query).limit(10))
    employees_res = []
    for emp in raw_employees:
        employees_res.append({
            'id': str(emp['_id']),
            'title': emp.get('fullname') or emp.get('username'),
            'subtitle': f"{emp.get('emp_id') or 'EMP'} • {emp.get('department', 'General')} • {emp.get('email')}",
            'department': emp.get('department', 'General'),
            'position': emp.get('position', 'Staff'),
            'type': 'Employee',
            'url': f"/admin/employees/{str(emp['_id'])}" if user_role == 'admin' else '/profile'
        })

    # 2. Search Tasks
    task_query = {
        '$or': [
            {'title': regex_pattern},
            {'description': regex_pattern},
            {'priority': regex_pattern},
            {'status': regex_pattern}
        ]
    }
    if user_role != 'admin':
        task_query['assigned_to'] = user_id_str

    raw_tasks = list(db.tasks.find(task_query).limit(10))
    tasks_res = []
    for t in raw_tasks:
        tasks_res.append({
            'id': str(t['_id']),
            'title': t.get('title'),
            'subtitle': f"Priority: {t.get('priority', 'medium').upper()} • Status: {t.get('status', 'pending').upper()}",
            'description': t.get('description', ''),
            'priority': t.get('priority', 'medium'),
            'status': t.get('status', 'pending'),
            'type': 'Task',
            'url': '/admin' if user_role == 'admin' else '/dashboard'
        })

    # 3. Search Departments
    dept_query = {'department': regex_pattern}
    depts_distinct = db.users.distinct('department', dept_query)
    depts_res = []
    for d in depts_distinct:
        if d:
            count = db.users.count_documents({'department': d})
            depts_res.append({
                'id': d,
                'title': f"{d} Department",
                'subtitle': f"{count} Active Staff Member(s)",
                'count': count,
                'type': 'Department',
                'url': '/admin' if user_role == 'admin' else '/dashboard'
            })

    # 4. Search Reports
    reports_res = []
    for r in REPORT_TYPES:
        if query_str.lower() in r['title'].lower() or query_str.lower() in r['id'].lower() or 'report' in query_str.lower():
            if user_role == 'admin':
                reports_res.append(r)

    total_results = len(employees_res) + len(tasks_res) + len(depts_res) + len(reports_res)

    return jsonify({
        'query': query_str,
        'total': total_results,
        'employees': employees_res,
        'tasks': tasks_res,
        'departments': depts_res,
        'reports': reports_res
    }), 200
