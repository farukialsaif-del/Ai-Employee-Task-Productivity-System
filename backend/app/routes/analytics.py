import csv
from io import StringIO
from datetime import datetime, timezone, timedelta
from flask import Blueprint, jsonify, Response, g
from bson import ObjectId
from app.db import db
from app.utils.auth_helpers import admin_required

analytics_bp = Blueprint('analytics', __name__, url_prefix='/api/admin/analytics')

@analytics_bp.route('', methods=['GET'])
@analytics_bp.route('/', methods=['GET'])
@admin_required
def get_analytics():
    # 1. Task Status Distribution
    statuses = ['pending', 'accepted', 'rejected', 'completed']
    status_distribution = {s: 0 for s in statuses}
    
    try:
        task_counts = list(db.tasks.aggregate([
            {'$group': {'_id': '$status', 'count': {'$sum': 1}}}
        ]))
        for tc in task_counts:
            status_name = tc['_id']
            if status_name in status_distribution:
                status_distribution[status_name] = tc['count']
    except Exception as e:
        print(f"Error computing task status distribution: {e}")

    # 2. Weekly Productivity (Last 7 Days)
    # Generate labels for past 7 days (e.g., "Mon", "Tue")
    days = []
    now = datetime.now(timezone.utc)
    for i in range(6, -1, -1):
        day = now - timedelta(days=i)
        days.append({
            'date_str': day.strftime('%Y-%m-%d'),
            'label': day.strftime('%a'),
            'count': 0
        })

    try:
        # Fetch completed tasks in the last 7 days
        seven_days_ago = now - timedelta(days=7)
        completed_tasks = list(db.tasks.find({
            'status': 'completed',
            'updated_at': {'$gte': seven_days_ago}
        }))
        
        for task in completed_tasks:
            task_date = task['updated_at'].strftime('%Y-%m-%d')
            for day in days:
                if day['date_str'] == task_date:
                    day['count'] += 1
    except Exception as e:
        print(f"Error computing weekly analytics: {e}")

    # 3. Monthly Productivity (Last 6 Months)
    months = []
    for i in range(5, -1, -1):
        # Approximate month start
        month_date = now - timedelta(days=i*30)
        months.append({
            'year_month': month_date.strftime('%Y-%m'),
            'label': month_date.strftime('%b'),
            'count': 0
        })

    try:
        six_months_ago = now - timedelta(days=180)
        completed_months = list(db.tasks.find({
            'status': 'completed',
            'updated_at': {'$gte': six_months_ago}
        }))
        
        for task in completed_months:
            task_month = task['updated_at'].strftime('%Y-%m')
            for m in months:
                if m['year_month'] == task_month:
                    m['count'] += 1
    except Exception as e:
        print(f"Error computing monthly analytics: {e}")

    # 4. Employee Rankings (Top performing staff based on completed tasks)
    employee_ranks = []
    try:
        employees = list(db.users.find({'role': 'employee'}))
        for emp in employees:
            emp_id = str(emp['_id'])
            
            # Count completed tasks
            completed_count = db.tasks.count_documents({
                'assigned_to': emp_id,
                'status': 'completed'
            })
            
            # Count active tasks
            active_count = db.tasks.count_documents({
                'assigned_to': emp_id,
                'status': {'$in': ['pending', 'accepted']}
            })

            employee_ranks.append({
                'username': emp['username'],
                'department': emp.get('department', 'General'),
                'productivity_score': int(float(emp.get('productivity_score', 0.7)) * 100),
                'completed_tasks': completed_count,
                'active_tasks': active_count
            })
            
        # Sort employees by completed tasks descending, then productivity rating
        employee_ranks.sort(key=lambda x: (x['completed_tasks'], x['productivity_score']), reverse=True)
    except Exception as e:
        print(f"Error compiling rankings: {e}")

    return jsonify({
        'task_status': status_distribution,
        'weekly_productivity': {
            'labels': [d['label'] for d in days],
            'data': [d['count'] for d in days]
        },
        'monthly_productivity': {
            'labels': [m['label'] for m in months],
            'data': [m['count'] for m in months]
        },
        'employee_rankings': employee_ranks[:5] # Return top 5
    }), 200


@analytics_bp.route('/report', methods=['GET'])
@analytics_bp.route('/report/', methods=['GET'])
@admin_required
def get_report():
    """Generates a downloadable CSV productivity report for all employee accounts."""
    si = StringIO()
    cw = csv.writer(si)
    
    # Headers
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
            emp_id = str(emp['_id'])
            skills_str = ", ".join(emp.get('skills', []))
            
            completed_count = db.tasks.count_documents({
                'assigned_to': emp_id,
                'status': 'completed'
            })
            
            active_count = db.tasks.count_documents({
                'assigned_to': emp_id,
                'status': {'$in': ['pending', 'accepted']}
            })
            
            prod_pct = int(float(emp.get('productivity_score', 0.7)) * 100)
            
            cw.writerow([
                emp['username'],
                emp['email'],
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
