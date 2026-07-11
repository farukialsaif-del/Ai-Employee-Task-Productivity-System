from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from datetime import datetime, timezone
from app.db import db
from app.utils.auth_helpers import admin_required, hash_password

admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')

@admin_bp.route('/employees', methods=['GET'])
@admin_bp.route('/employees/', methods=['GET'])
@admin_required
def get_employees():
    search_query = request.args.get('q', '').strip()
    
    query = {}
    if search_query:
        query['$or'] = [
            {'username': {'$regex': search_query, '$options': 'i'}},
            {'email': {'$regex': search_query, '$options': 'i'}},
            {'department': {'$regex': search_query, '$options': 'i'}},
            {'position': {'$regex': search_query, '$options': 'i'}}
        ]
        
    employees = list(db.users.find(query))
    for emp in employees:
        emp_id = str(emp['_id'])
        emp['id'] = emp_id
        del emp['_id']
        if 'password' in emp:
            del emp['password']
            
        emp['skills'] = emp.get('skills', [])
        
        # Calculate task counts
        active_tasks_count = db.tasks.count_documents({
            'assigned_to': emp_id,
            'status': {'$ne': 'completed'}
        })
        pending_tasks_count = db.tasks.count_documents({
            'assigned_to': emp_id,
            'status': 'pending'
        })
        completed_tasks_count = db.tasks.count_documents({
            'assigned_to': emp_id,
            'status': 'completed'
        })
        total_tasks_count = db.tasks.count_documents({
            'assigned_to': emp_id
        })
        
        # Calculate productivity score dynamically
        if total_tasks_count > 0:
            prod_score = round((completed_tasks_count / total_tasks_count) * 100.0, 1)
        else:
            prod_score = round(float(emp.get('productivity_score', 0.7)) * 100.0, 1)
            
        # Calculate workload level
        if active_tasks_count <= 2:
            workload = 'Low'
        elif active_tasks_count <= 5:
            workload = 'Medium'
        else:
            workload = 'High'
            
        # Find last assigned task
        last_task = db.tasks.find_one({'assigned_to': emp_id}, sort=[('created_at', -1)])
        if last_task:
            task_date = last_task.get('created_at')
            if isinstance(task_date, datetime):
                task_date_str = task_date.strftime('%Y-%m-%d')
            else:
                task_date_str = str(task_date) if task_date else ''
            emp['last_assigned_task'] = {
                'title': last_task.get('title', ''),
                'date': task_date_str
            }
        else:
            emp['last_assigned_task'] = None
            
        emp['active_tasks'] = active_tasks_count
        emp['pending_tasks'] = pending_tasks_count
        emp['completed_tasks'] = completed_tasks_count
        emp['productivity_score_pct'] = prod_score
        emp['workload'] = workload
        emp['status'] = emp.get('status', 'Active')
        
        last_login_val = emp.get('last_login')
        if last_login_val:
            if isinstance(last_login_val, datetime):
                emp['last_login'] = last_login_val.isoformat()
            else:
                emp['last_login'] = str(last_login_val)
        else:
            emp['last_login'] = None
            
    return jsonify({'employees': employees}), 200


@admin_bp.route('/employees', methods=['POST'])
@admin_required
def create_employee():
    data = request.get_json() or {}
    username = data.get('username')
    email = data.get('email')
    password = data.get('password')
    role = data.get('role', 'employee')
    department = data.get('department', 'General')
    position = data.get('position', 'Staff')
    skills = data.get('skills', [])
    productivity_score = data.get('productivity_score', 0.7)

    if not username or not email or not password:
        return jsonify({'message': 'Username, email, and password are required'}), 400

    if role not in ['admin', 'employee']:
        return jsonify({'message': 'Invalid role. Allowed values: admin, employee'}), 400

    # Ensure unique email
    existing = db.users.find_one({'email': email.lower()})
    if existing:
        return jsonify({'message': 'An account with this email already exists'}), 400

    # Format skills
    if not isinstance(skills, list):
        skills = [s.strip() for s in str(skills).split(',') if s.strip()]

    try:
        prod_val = float(productivity_score)
    except ValueError:
        prod_val = 0.7

    hashed_pw = hash_password(password)

    new_employee = {
        'username': username,
        'email': email.lower(),
        'password': hashed_pw,
        'role': role,
        'department': department,
        'position': position,
        'skills': skills,
        'productivity_score': prod_val,
        'created_at': datetime.now(timezone.utc),
        'reset_token': None,
        'reset_token_exp': None
    }

    result = db.users.insert_one(new_employee)

    return jsonify({
        'message': 'Employee created successfully',
        'employee': {
            'id': str(result.inserted_id),
            'username': username,
            'email': email.lower(),
            'role': role,
            'department': department,
            'position': position,
            'skills': skills,
            'productivity_score': prod_val
        }
    }), 201


@admin_bp.route('/employees/<emp_id>', methods=['PUT'])
@admin_required
def update_employee(emp_id):
    data = request.get_json() or {}
    username = data.get('username')
    email = data.get('email')
    role = data.get('role')
    department = data.get('department')
    position = data.get('position')
    password = data.get('password') # Optional update password
    skills = data.get('skills')
    productivity_score = data.get('productivity_score')

    try:
        obj_id = ObjectId(emp_id)
    except Exception:
        return jsonify({'message': 'Invalid employee ID format'}), 400

    employee = db.users.find_one({'_id': obj_id})
    if not employee:
        return jsonify({'message': 'Employee not found'}), 404

    update_fields = {}
    if username is not None:
        update_fields['username'] = username
    if email is not None:
        email_clean = email.lower()
        if email_clean != employee['email']:
            existing = db.users.find_one({'email': email_clean})
            if existing:
                return jsonify({'message': 'An account with this email already exists'}), 400
        update_fields['email'] = email_clean
    if role in ['admin', 'employee']:
        update_fields['role'] = role
    if department is not None:
        update_fields['department'] = department
    if position is not None:
        update_fields['position'] = position
    if password:
        update_fields['password'] = hash_password(password)
    if skills is not None:
        if not isinstance(skills, list):
            skills = [s.strip() for s in str(skills).split(',') if s.strip()]
        update_fields['skills'] = skills
    if productivity_score is not None:
        try:
            update_fields['productivity_score'] = float(productivity_score)
        except ValueError:
            pass

    if not update_fields:
        return jsonify({'message': 'No changes provided'}), 400

    db.users.update_one({'_id': obj_id}, {'$set': update_fields})

    # Return refreshed object
    updated = db.users.find_one({'_id': obj_id})
    updated['id'] = str(updated['_id'])
    del updated['_id']
    if 'password' in updated:
        del updated['password']

    return jsonify({
        'message': 'Employee details updated successfully',
        'employee': updated
    }), 200


@admin_bp.route('/employees/<emp_id>', methods=['DELETE'])
@admin_required
def delete_employee(emp_id):
    try:
        obj_id = ObjectId(emp_id)
    except Exception:
        return jsonify({'message': 'Invalid employee ID format'}), 400

    if str(obj_id) == str(g.user['id']):
        return jsonify({'message': 'You cannot delete your own admin account'}), 400

    employee = db.users.find_one({'_id': obj_id})
    if not employee:
        return jsonify({'message': 'Employee not found'}), 404

    db.users.delete_one({'_id': obj_id})
    db.tasks.update_many({'assigned_to': str(obj_id)}, {'$set': {'assigned_to': None}})

    return jsonify({'message': f"Employee '{employee['username']}' deleted successfully"}), 200


@admin_bp.route('/employees/<emp_id>/details', methods=['GET'])
@admin_required
def get_employee_details(emp_id):
    try:
        obj_id = ObjectId(emp_id)
    except Exception:
        return jsonify({'message': 'Invalid employee ID format'}), 400

    employee = db.users.find_one({'_id': obj_id})
    if not employee:
        return jsonify({'message': 'Employee not found'}), 404

    # Format profile info
    employee['id'] = str(employee['_id'])
    del employee['_id']
    if 'password' in employee:
        del employee['password']

    # Task stats aggregation
    assigned_tasks_cursor = db.tasks.find({'assigned_to': emp_id}).sort('created_at', -1)
    assigned_tasks = list(assigned_tasks_cursor)

    total_tasks = len(assigned_tasks)
    completed_tasks_count = 0
    pending_tasks_count = 0
    accepted_tasks_count = 0
    rejected_tasks_count = 0

    for t in assigned_tasks:
        t['id'] = str(t['_id'])
        del t['_id']
        if 'created_at' in t and isinstance(t['created_at'], datetime):
            t['created_at'] = t['created_at'].isoformat()
        if 'updated_at' in t and isinstance(t['updated_at'], datetime):
            t['updated_at'] = t['updated_at'].isoformat()

        status = t.get('status', 'pending')
        if status == 'completed':
            completed_tasks_count += 1
        elif status == 'pending':
            pending_tasks_count += 1
        elif status == 'accepted':
            accepted_tasks_count += 1
        elif status == 'rejected':
            rejected_tasks_count += 1

    active_tasks_count = pending_tasks_count + accepted_tasks_count + rejected_tasks_count # not completed

    # Calculate workload level
    if active_tasks_count <= 2:
        workload = 'Low'
    elif active_tasks_count <= 5:
        workload = 'Medium'
    else:
        workload = 'High'

    # Task completion rate
    completion_rate = round((completed_tasks_count / total_tasks) * 100.0, 1) if total_tasks > 0 else 100.0

    # Productivity score
    productivity_score = round(float(employee.get('productivity_score', 0.7)) * 100.0, 1)
    # Dynamic display score
    dynamic_score = round((completed_tasks_count / total_tasks) * 100.0, 1) if total_tasks > 0 else productivity_score

    # Recent activities (generate recent updates based on task modifications)
    recent_activities = []
    sorted_by_activity = sorted(assigned_tasks, key=lambda x: x.get('updated_at', ''), reverse=True)
    for t in sorted_by_activity[:10]: # Return top 10 activities
        updated_at = t.get('updated_at', '')
        title = t.get('title')
        status = t.get('status')
        progress = t.get('progress', 0)
        
        date_label = updated_at.split('T')[0] if 'T' in str(updated_at) else str(updated_at)
        
        if status == 'completed':
            action_desc = f"Completed task '{title}'"
        elif status == 'rejected':
            action_desc = f"Rejected task '{title}'"
        elif status == 'accepted':
            action_desc = f"Updated task '{title}' progress to {progress}%"
        else:
            action_desc = f"Assigned task '{title}' (Awaiting acceptance)"
            
        recent_activities.append({
            'description': action_desc,
            'date': date_label
        })

    # Productivity History (counts of completed tasks for the past 6 months)
    from datetime import timedelta
    months_history = []
    now = datetime.now(timezone.utc)
    for i in range(5, -1, -1):
        month_date = now - timedelta(days=i*30)
        year_month = month_date.strftime('%Y-%m')
        month_label = month_date.strftime('%b')
        
        month_start = datetime(month_date.year, month_date.month, 1, tzinfo=timezone.utc)
        if month_date.month == 12:
            month_end = datetime(month_date.year + 1, 1, 1, tzinfo=timezone.utc)
        else:
            month_end = datetime(month_date.year, month_date.month + 1, 1, tzinfo=timezone.utc)
            
        count = db.tasks.count_documents({
            'assigned_to': emp_id,
            'status': 'completed',
            'updated_at': {'$gte': month_start, '$lt': month_end}
        })
        months_history.append({
            'label': month_label,
            'count': count
        })

    # AI Performance Analysis Narrative
    skills_matching = 0
    emp_skills = [s.strip().lower() for s in employee.get('skills', [])]
    
    total_matching_opportunities = 0
    matched_skills_count = 0
    
    for t in assigned_tasks:
        req_skills = [s.strip().lower() for s in t.get('required_skills', [])]
        if req_skills:
            total_matching_opportunities += len(req_skills)
            matched_skills_count += len(set(emp_skills).intersection(set(req_skills)))
            
    skill_match_pct = round((matched_skills_count / total_matching_opportunities) * 100.0, 1) if total_matching_opportunities > 0 else 100.0

    # Build evaluation narrative
    if total_tasks == 0:
        ai_narrative = f"{employee['username']} has not been assigned any tasks yet. Currently, their status is {employee.get('status', 'Active')}. Suggest assigning introductory tasks matching their skills: {', '.join(employee.get('skills', []))}."
    else:
        if completion_rate >= 75.0:
            rating_desc = "exceptional performance and execution speed"
            next_step = "Consider promoting or assigning more challenging responsibilities."
        elif completion_rate >= 40.0:
            rating_desc = "running steady progress and moderate task delivery rates"
            next_step = "Encourage minor workload balance optimizations to clear pending items."
        else:
            rating_desc = "critical delays with tasks backlogged"
            next_step = "Suggest direct performance reviews and distributing tasks to other team members."

        ai_narrative = (
            f"AI Analysis: {employee['username']} shows {rating_desc} as a {employee.get('position', 'Staff')} in the {employee.get('department', 'General')} department. "
            f"With a dynamic task completion rate of {completion_rate}% and skill alignment rating of {skill_match_pct}%, they successfully manage their workload. "
            f"Current active tasks workload is '{workload}' ({active_tasks_count} tasks active). {next_step}"
        )

    details = {
        'employee': employee,
        'stats': {
            'total_tasks': total_tasks,
            'active_tasks': active_tasks_count,
            'pending_tasks': pending_tasks_count,
            'completed_tasks': completed_tasks_count,
            'accepted_tasks': accepted_tasks_count,
            'rejected_tasks': rejected_tasks_count,
            'completion_rate': completion_rate,
            'workload': workload,
            'productivity_score': dynamic_score,
            'skill_match_pct': skill_match_pct
        },
        'productivity_history': {
            'labels': [m['label'] for m in months_history],
            'data': [m['count'] for m in months_history]
        },
        'ai_analysis': ai_narrative,
        'recent_activities': recent_activities,
        'tasks': assigned_tasks
    }

    return jsonify(details), 200
