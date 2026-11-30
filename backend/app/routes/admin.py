from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from datetime import datetime, timezone
import re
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
            {'emp_id': {'$regex': search_query, '$options': 'i'}},
            {'employee_id': {'$regex': search_query, '$options': 'i'}},
            {'username': {'$regex': search_query, '$options': 'i'}},
            {'fullname': {'$regex': search_query, '$options': 'i'}},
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
        emp['emp_id'] = emp.get('emp_id') or emp.get('employee_id') or f"EMP-{emp_id[-6:].upper()}"
        emp['fullname'] = emp.get('fullname') or emp.get('username')
        emp['phone'] = emp.get('phone', '')
        emp['status'] = emp.get('status', 'Active')
        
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
        
        # Retrieve the AI calculated productivity score stored in DB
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
        emp['productivity_classification'] = emp.get('productivity_classification', 'Average')
        emp['workload'] = workload
        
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
    fullname = data.get('fullname', '').strip()
    emp_id_val = (data.get('emp_id') or data.get('employee_id') or '').strip()
    email = data.get('email', '').strip()
    phone = (data.get('phone') or data.get('mobile') or '').strip()
    password = data.get('password', '')
    confirm_password = data.get('confirm_password', '')
    department = data.get('department', 'General').strip()
    position = (data.get('position') or data.get('designation') or 'Staff').strip()
    status = data.get('status', 'Active')
    role = data.get('role', 'employee')
    skills = data.get('skills', [])
    productivity_score = data.get('productivity_score', 0.7)

    username = data.get('username') or (fullname.lower().replace(' ', '') if fullname else email.split('@')[0])

    if not fullname and not username:
        return jsonify({'message': 'Full Name is required'}), 400

    if not emp_id_val:
        return jsonify({'message': 'Employee ID is required'}), 400

    if not email:
        return jsonify({'message': 'Email address is required'}), 400

    if not password:
        return jsonify({'message': 'Password is required'}), 400

    # 1. Employee ID Unique Check
    existing_emp_id = db.users.find_one({'$or': [{'emp_id': emp_id_val}, {'employee_id': emp_id_val}]})
    if existing_emp_id:
        return jsonify({'message': 'Employee ID must be unique. An employee with this ID already exists.'}), 400

    # 2. Email format validation
    email_regex = r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$'
    if not re.match(email_regex, email):
        return jsonify({'message': 'Please enter a valid email address'}), 400

    # 3. Unique email check
    existing_email = db.users.find_one({'email': email.lower()})
    if existing_email:
        return jsonify({'message': 'An account with this email address already exists'}), 400

    # 4. Mobile format & unique check
    if phone:
        phone_regex = r'^\+?[0-9]{10,15}$'
        if not re.match(phone_regex, phone):
            return jsonify({'message': 'Please enter a valid mobile number (10 to 15 digits)'}), 400

        existing_phone = db.users.find_one({'phone': phone})
        if existing_phone:
            return jsonify({'message': 'An account with this mobile number already exists'}), 400

    # 5. Password length & match check
    if len(password) < 8:
        return jsonify({'message': 'Password must be at least 8 characters long'}), 400

    if confirm_password and password != confirm_password:
        return jsonify({'message': 'Password and Confirm Password do not match'}), 400

    if role not in ['admin', 'employee']:
        return jsonify({'message': 'Invalid role. Allowed values: admin, employee'}), 400

    # Format skills
    if not isinstance(skills, list):
        skills = [s.strip() for s in str(skills).split(',') if s.strip()]

    try:
        prod_val = float(productivity_score)
    except ValueError:
        prod_val = 0.7

    hashed_pw = hash_password(password)

    new_employee = {
        'emp_id': emp_id_val,
        'username': username,
        'fullname': fullname or username,
        'email': email.lower(),
        'phone': phone,
        'password': hashed_pw,
        'role': role,
        'department': department,
        'position': position,
        'status': status if status in ['Active', 'Inactive'] else 'Active',
        'skills': skills,
        'productivity_score': prod_val,
        'created_at': datetime.now(timezone.utc),
        'reset_token': None,
        'reset_token_exp': None
    }

    result = db.users.insert_one(new_employee)
    new_id_str = str(result.inserted_id)

    try:
        from app.socket import emit_notification
        from app.utils.audit import log_audit_event
        emit_notification(
            'all',
            "New Employee Registered",
            f"Employee '{fullname}' ({emp_id_val}) registered under {department} department.",
            n_type="info",
            event_type="employee_created"
        )
        log_audit_event(
            "Employee Created",
            user_doc=g.user if hasattr(g, 'user') else None,
            details=f"Employee '{fullname}' ({emp_id_val}) created under {department} department."
        )
    except Exception as e:
        print(f"Failed to log employee creation audit event: {e}")

    return jsonify({
        'message': 'Employee created successfully',
        'employee': {
            'id': str(result.inserted_id),
            'emp_id': emp_id_val,
            'username': username,
            'fullname': fullname or username,
            'email': email.lower(),
            'phone': phone,
            'role': role,
            'department': department,
            'position': position,
            'status': new_employee['status'],
            'skills': skills,
            'productivity_score': prod_val
        }
    }), 201


@admin_bp.route('/employees/<emp_id>', methods=['PUT'])
@admin_required
def update_employee(emp_id):
    data = request.get_json() or {}
    fullname = data.get('fullname')
    emp_id_val = data.get('emp_id') or data.get('employee_id')
    username = data.get('username')
    email = data.get('email')
    phone = data.get('phone') or data.get('mobile')
    role = data.get('role')
    department = data.get('department')
    position = data.get('position') or data.get('designation')
    status = data.get('status')
    password = data.get('password') # Optional update password
    confirm_password = data.get('confirm_password')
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

    if emp_id_val is not None:
        emp_id_clean = str(emp_id_val).strip()
        if emp_id_clean != employee.get('emp_id') and emp_id_clean != employee.get('employee_id'):
            existing_id = db.users.find_one({'$or': [{'emp_id': emp_id_clean}, {'employee_id': emp_id_clean}]})
            if existing_id:
                return jsonify({'message': 'Employee ID must be unique. An employee with this ID already exists.'}), 400
        update_fields['emp_id'] = emp_id_clean

    if fullname is not None:
        update_fields['fullname'] = fullname.strip()
    if username is not None:
        update_fields['username'] = username.strip()

    if email is not None:
        email_clean = email.strip().lower()
        if email_clean != employee['email']:
            email_regex = r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$'
            if not re.match(email_regex, email_clean):
                return jsonify({'message': 'Please enter a valid email address'}), 400
            existing = db.users.find_one({'email': email_clean})
            if existing:
                return jsonify({'message': 'An account with this email address already exists'}), 400
        update_fields['email'] = email_clean

    if phone is not None:
        phone_clean = str(phone).strip()
        if phone_clean != employee.get('phone', ''):
            if phone_clean:
                phone_regex = r'^\+?[0-9]{10,15}$'
                if not re.match(phone_regex, phone_clean):
                    return jsonify({'message': 'Please enter a valid mobile number (10 to 15 digits)'}), 400
                existing_phone = db.users.find_one({'phone': phone_clean})
                if existing_phone:
                    return jsonify({'message': 'An account with this mobile number already exists'}), 400
        update_fields['phone'] = phone_clean

    if role in ['admin', 'employee']:
        update_fields['role'] = role
    if department is not None:
        update_fields['department'] = department
    if position is not None:
        update_fields['position'] = position

    if status in ['Active', 'Inactive']:
        update_fields['status'] = status

    if password:
        if len(password) < 8:
            return jsonify({'message': 'Password must be at least 8 characters long'}), 400
        if confirm_password and password != confirm_password:
            return jsonify({'message': 'Password and Confirm Password do not match'}), 400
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
    updated['emp_id'] = updated.get('emp_id') or updated.get('employee_id') or f"EMP-{updated['id'][-6:].upper()}"
    updated['fullname'] = updated.get('fullname') or updated.get('username')
    updated['phone'] = updated.get('phone', '')
    updated['status'] = updated.get('status', 'Active')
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

    try:
        from app.utils.audit import log_audit_event
        log_audit_event(
            "Employee Deleted",
            user_doc=g.user,
            details=f"Employee account '{employee.get('fullname') or employee.get('username')}' ({employee.get('email')}) deleted."
        )
    except Exception as e:
        print(f"Failed to log employee deletion audit event: {e}")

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

    # Retrieve stored AI calculated productivity score
    productivity_score = round(float(employee.get('productivity_score', 0.7)) * 100.0, 1)
    dynamic_score = productivity_score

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
            'productivity_classification': employee.get('productivity_classification', 'Average'),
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


def generate_behavior_alerts():
    import math
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc)
    alerts = []
    
    employees = list(db.users.find({'role': 'employee'}))
    for emp in employees:
        emp_id = str(emp['_id'])
        username = emp['username']
        
        # 1. Check Long Inactivity (> 7 days)
        last_login = emp.get('last_login')
        inactive_days = None
        if last_login:
            if last_login.tzinfo is None:
                last_login = last_login.replace(tzinfo=timezone.utc)
            inactive_days = (now - last_login).days
        else:
            created_at = emp.get('created_at')
            if created_at:
                if created_at.tzinfo is None:
                    created_at = created_at.replace(tzinfo=timezone.utc)
                inactive_days = (now - created_at).days
                
        if inactive_days is not None and inactive_days > 7:
            alerts.append({
                'employee_id': emp_id,
                'employee_name': username,
                'problem': f"Inactivity: No login activity recorded for {inactive_days} days.",
                'severity': 'Medium',
                'suggested_action': "Contact the employee directly to confirm status and check for blockers."
            })

        # 2. Check Productivity Drop (< 50%)
        prod_score = float(emp.get('productivity_score', 0.7)) * 100.0
        if prod_score < 50.0:
            severity = 'High' if prod_score < 40.0 else 'Medium'
            alerts.append({
                'employee_id': emp_id,
                'employee_name': username,
                'problem': f"Productivity Drop: Score fell to {round(prod_score, 1)}% ({emp.get('productivity_classification', 'Needs Improvement')}).",
                'severity': severity,
                'suggested_action': "Review workload balance, offer developer mentoring, or schedule a performance review."
            })

        # Fetch tasks for detailed time calculations
        emp_tasks = list(db.tasks.find({'assigned_to': emp_id}))
        
        # 3. Check Repeated Late Submissions (>= 2 late completed tasks)
        late_completed_count = 0
        for task in emp_tasks:
            if task.get('status') == 'completed':
                deadline_str = task.get('deadline')
                updated_at = task.get('updated_at')
                if deadline_str and updated_at:
                    try:
                        deadline_dt = datetime.strptime(deadline_str.split('T')[0], "%Y-%m-%d").replace(tzinfo=timezone.utc)
                        if updated_at.tzinfo is None:
                            updated_at = updated_at.replace(tzinfo=timezone.utc)
                        if updated_at > deadline_dt:
                            late_completed_count += 1
                    except Exception:
                        pass
                        
        if late_completed_count >= 2:
            severity = 'High' if late_completed_count >= 3 else 'Medium'
            alerts.append({
                'employee_id': emp_id,
                'employee_name': username,
                'problem': f"Repeated Late Submissions: Completed {late_completed_count} tasks past the deadline.",
                'severity': severity,
                'suggested_action': "Audit deadline estimations for current sprints and guide the employee on planning workflows."
            })

        # 4. Check Missed Deadlines (Active overdue tasks)
        overdue_active_tasks = 0
        overdue_titles = []
        for task in emp_tasks:
            if task.get('status') in ['pending', 'accepted']:
                deadline_str = task.get('deadline')
                if deadline_str:
                    try:
                        deadline_dt = datetime.strptime(deadline_str.split('T')[0], "%Y-%m-%d").replace(tzinfo=timezone.utc)
                        if now > deadline_dt:
                            overdue_active_tasks += 1
                            overdue_titles.append(f"'{task.get('title')}'")
                    except Exception:
                        pass
                        
        if overdue_active_tasks > 0:
            severity = 'High' if overdue_active_tasks >= 2 else 'Medium'
            alerts.append({
                'employee_id': emp_id,
                'employee_name': username,
                'problem': f"Missed Deadline: Has {overdue_active_tasks} active task(s) overdue: {', '.join(overdue_titles)}.",
                'severity': severity,
                'suggested_action': "Follow up on overdue deliverables immediately to see if re-assignment or backup support is needed."
            })

    return alerts


@admin_bp.route('/behavior-alerts', methods=['GET'])
@admin_bp.route('/behavior-alerts/', methods=['GET'])
@admin_required
def get_behavior_alerts():
    alerts = generate_behavior_alerts()
    return jsonify({'alerts': alerts}), 200


@admin_bp.route('/predictive-insights', methods=['GET'])
@admin_bp.route('/predictive-insights/', methods=['GET'])
@admin_required
def get_predictive_insights():
    from app.utils.predictive_ai import PredictiveAIService
    from datetime import datetime, timezone
    
    ai_service = PredictiveAIService()
    ai_service.train_models()
    
    # Fetch active tasks (pending or accepted)
    active_tasks = list(db.tasks.find({'status': {'$in': ['pending', 'accepted']}}))
    
    tasks_at_risk = []
    employees_flagged = {}
    predictions = []
    
    for task in active_tasks:
        assigned_to = task.get('assigned_to')
        if not assigned_to:
            continue
            
        try:
            emp = db.users.find_one({'_id': ObjectId(assigned_to)}) if isinstance(assigned_to, str) else db.users.find_one({'_id': assigned_to})
        except Exception:
            emp = None
        if not emp:
            continue
            
        prediction = ai_service.predict_task(task, emp)
        task_id_str = str(task['_id'])
        
        is_risk = bool(prediction.get('is_at_risk'))
        duration_days = float(prediction.get('predicted_duration_days', 1) or 1)
        pred_item = {
            'task_id': task_id_str,
            'title': task.get('title', 'Untitled'),
            'priority': str(task.get('priority', 'medium')).upper(),
            'complexity': task.get('complexity', 'medium'),
            'deadline': str(task.get('deadline') or 'N/A'),
            'assignee': emp.get('username', 'Unknown'),
            'assignee_name': emp.get('username', 'Unknown'),
            'expected_completion_date': prediction.get('expected_completion_date'),
            'predicted_duration_days': duration_days,
            'estimated_hrs': round(duration_days * 24.0, 1),
            'is_at_risk': is_risk,
            'risk_level': 'High Risk' if is_risk else 'Low Risk',
            'risk_color': '#ef4444' if is_risk else '#22c55e',
            'delay_risk_pct': 85 if is_risk else 15,
            'risk_reason': prediction.get('risk_reason') or ('Delay risk detected' if is_risk else 'Normal progression'),
            'recommendation': prediction.get('risk_reason') or ('Consider reviewing workload' if is_risk else 'On track for timely completion.')
        }
        predictions.append(pred_item)
        
        if is_risk:
            tasks_at_risk.append(pred_item)
            
            emp_id_str = str(emp['_id'])
            if emp_id_str not in employees_flagged:
                employees_flagged[emp_id_str] = {
                    'employee_id': emp_id_str,
                    'employee_name': emp.get('username', 'Unknown'),
                    'department': emp.get('department', 'General'),
                    'position': emp.get('position', 'Staff'),
                    'at_risk_tasks_count': 0,
                    'productivity_score': float(emp.get('productivity_score', 0.7)) * 100.0,
                    'risk_reason': prediction.get('risk_reason')
                }
            employees_flagged[emp_id_str]['at_risk_tasks_count'] += 1
            
    from app.utils.ml_engine import train_and_predict_analytics
    ml_res = train_and_predict_analytics()
    
    return jsonify({
        'tasks_at_risk': tasks_at_risk,
        'employees_at_risk': list(employees_flagged.values()),
        'all_predictions': ml_res.get('predictions', predictions),
        'predictions': ml_res.get('predictions', predictions),
        'algorithm': ml_res.get('algorithm', 'DecisionTree & RandomForest (Scikit-Learn)'),
        'sample_size': ml_res.get('sample_size', len(active_tasks)),
        'total_tasks_analyzed': ml_res.get('total_tasks_analyzed', len(active_tasks)),
        'metrics': ml_res.get('metrics', {
            'r2_score': 'N/A',
            'mae_hours': 'N/A',
            'accuracy': 'Provisional'
        })
    }), 200


@admin_bp.route('/ai-recommendations', methods=['GET'])
@admin_bp.route('/ai-recommendations/', methods=['GET'])
@admin_required
def get_ai_recommendations():
    recommendations = []
    
    # 1. Overloaded Employees & Performance Drops
    try:
        employees = list(db.users.find({'role': 'employee'}))
        for emp in employees:
            emp_id = str(emp['_id'])
            username = emp.get('username', 'Unknown')
            
            # Count active tasks
            active_tasks = db.tasks.count_documents({
                'assigned_to': emp_id,
                'status': {'$in': ['pending', 'accepted']}
            })
            
            if active_tasks > 2:
                recommendations.append({
                    'id': f"overload-{emp_id}",
                    'type': 'overload',
                    'title': f"Employee '{username}' is overloaded",
                    'detail': f"Currently handling {active_tasks} active tasks. Threshold is 2.",
                    'severity': 'medium',
                    'action': "Consider re-assigning some pending tasks to balance team workload."
                })
                
            raw_score = float(emp.get('productivity_score_raw', emp.get('productivity_score', 0.7) * 100.0))
            classification = emp.get('productivity_classification', 'Average')
            if classification == 'Needs Improvement' or raw_score < 50.0:
                recommendations.append({
                    'id': f"perf-{emp_id}",
                    'type': 'performance',
                    'title': f"Employee '{username}' performance dropped",
                    'detail': f"Productivity score fell to {round(raw_score, 1)}% ({classification}).",
                    'severity': 'high',
                    'action': "Schedule a performance review or direct sync to identify blockers."
                })
    except Exception as e:
        print(f"Error compiling overload/performance recommendations: {e}")

    # 2. Task Delay Risks (Scikit-learn Predictions)
    try:
        from app.utils.predictive_ai import PredictiveAIService
        ai_service = PredictiveAIService()
        ai_service.train_models()
        
        active_tasks = list(db.tasks.find({'status': {'$in': ['pending', 'accepted']}}))
        for task in active_tasks:
            assigned_to = task.get('assigned_to')
            if not assigned_to:
                continue
            
            try:
                emp = db.users.find_one({'_id': ObjectId(assigned_to)})
            except Exception:
                continue
                
            if not emp:
                continue
                
            prediction = ai_service.predict_task(task, emp)
            if prediction['is_at_risk']:
                task_id_str = str(task['_id'])
                recommendations.append({
                    'id': f"risk-{task_id_str}",
                    'type': 'risk',
                    'title': f"Task '{task.get('title')}' has high delay risk",
                    'detail': f"Predicted completion takes {prediction['predicted_duration_days']} days (Deadline: {task.get('deadline')}). Reason: {prediction['risk_reason']}",
                    'severity': 'high',
                    'action': "Follow up on overdue/at-risk deliverables, or assign a co-worker to assist."
                })
    except Exception as e:
        print(f"Error compiling delay risk recommendations: {e}")

    # 3. Next Task Smart Assignments
    try:
        # Find unassigned tasks
        unassigned_tasks = list(db.tasks.find({'assigned_to': {'$in': [None, ""]}}))
        from app.utils.ai_engine import get_recommendations
        
        for task in unassigned_tasks:
            task_id_str = str(task['_id'])
            req_skills = task.get('required_skills', [])
            priority = task.get('priority', 'medium')
            deadline = task.get('deadline')
            
            recs = get_recommendations(task)
            if recs:
                top_candidate = recs[0]
                recommendations.append({
                    'id': f"assign-{task_id_str}",
                    'type': 'assignment',
                    'title': f"Assign next task to '{top_candidate['username']}'",
                    'detail': f"Unassigned task '{task.get('title')}' matches profile with rating of {top_candidate['score']}% (Reason: {top_candidate['reason']}).",
                    'severity': 'low',
                    'action': f"Go to tasks list, click Edit for '{task.get('title')}', and select '{top_candidate['username']}'."
                })
    except Exception as e:
        print(f"Error compiling smart assignment recommendations: {e}")
        
    return jsonify({'recommendations': recommendations}), 200


@admin_bp.route('/dashboard-stats', methods=['GET'])
@admin_bp.route('/dashboard-stats/', methods=['GET'])
@admin_required
def get_dashboard_stats():
    now = datetime.now(timezone.utc)
    today_start = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)
    today_str = now.strftime('%Y-%m-%d')

    total_employees = db.users.count_documents({'role': 'employee'})
    active_employees = db.users.count_documents({'role': 'employee', 'status': {'$ne': 'Inactive'}})
    inactive_employees = db.users.count_documents({'role': 'employee', 'status': 'Inactive'})

    total_tasks = db.tasks.count_documents({})
    pending_tasks = db.tasks.count_documents({'status': 'pending'})
    completed_tasks = db.tasks.count_documents({'status': 'completed'})

    # Calculate overdue active tasks
    overdue_count = 0
    active_tasks = list(db.tasks.find({'status': {'$in': ['pending', 'accepted']}}))
    for t in active_tasks:
        deadline_str = t.get('deadline')
        if deadline_str:
            try:
                deadline_dt = datetime.strptime(deadline_str.split('T')[0], "%Y-%m-%d").replace(tzinfo=timezone.utc)
                if now > deadline_dt:
                    overdue_count += 1
            except Exception:
                pass

    # Calculate today's completed tasks
    today_completed_count = 0
    completed_list = list(db.tasks.find({'status': 'completed'}))
    for t in completed_list:
        updated_at = t.get('updated_at')
        if updated_at:
            if isinstance(updated_at, datetime):
                if updated_at.tzinfo is None:
                    updated_at = updated_at.replace(tzinfo=timezone.utc)
                if updated_at >= today_start:
                    today_completed_count += 1
            elif isinstance(updated_at, str) and today_str in updated_at:
                today_completed_count += 1

    return jsonify({
        'total_employees': total_employees,
        'active_employees': active_employees,
        'inactive_employees': inactive_employees,
        'total_tasks': total_tasks,
        'pending_tasks': pending_tasks,
        'completed_tasks': completed_tasks,
        'overdue_tasks': overdue_count,
        'today_completed_tasks': today_completed_count
    }), 200


@admin_bp.route('/recent-activities', methods=['GET'])
@admin_bp.route('/recent-activities/', methods=['GET'])
@admin_required
def get_recent_activities():
    activities = []
    
    # 1. Employee Activities (Created, Updated, Login)
    employees = list(db.users.find({}))
    for emp in employees:
        user_name = emp.get('fullname') or emp.get('username') or emp.get('email')
        created_at = emp.get('created_at')
        last_login = emp.get('last_login')

        if created_at:
            dt = created_at if isinstance(created_at, datetime) else now
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            activities.append({
                'user_name': user_name,
                'activity': f"New Account Registered ({emp.get('role', 'employee').capitalize()})",
                'date': dt.strftime('%Y-%m-%d'),
                'time': dt.strftime('%H:%M:%S'),
                'timestamp': dt.isoformat()
            })

        if last_login:
            dt = last_login if isinstance(last_login, datetime) else now
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            activities.append({
                'user_name': user_name,
                'activity': f"User Signed In ({emp.get('role', 'employee').capitalize()})",
                'date': dt.strftime('%Y-%m-%d'),
                'time': dt.strftime('%H:%M:%S'),
                'timestamp': dt.isoformat()
            })

    # 2. Task Activities (Assigned, Updated, Completed)
    tasks = list(db.tasks.find({}))
    for t in tasks:
        title = t.get('title', 'Task')
        assignee_name = t.get('assignee', {}).get('username') or 'Employee'
        status = t.get('status', 'pending')
        updated_at = t.get('updated_at') or t.get('created_at')

        dt = updated_at if isinstance(updated_at, datetime) else datetime.now(timezone.utc)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)

        if status == 'completed':
            act_text = f"Task Completed: '{title}' by {assignee_name}"
        elif status == 'accepted':
            act_text = f"Task Progress Updated ({t.get('progress', 0)}%): '{title}'"
        else:
            act_text = f"Task Assigned: '{title}' to {assignee_name}"

        activities.append({
            'user_name': assignee_name,
            'activity': act_text,
            'date': dt.strftime('%Y-%m-%d'),
            'time': dt.strftime('%H:%M:%S'),
            'timestamp': dt.isoformat()
        })

    # Sort activities by timestamp descending (newest first)
    activities.sort(key=lambda x: x['timestamp'], reverse=True)

    return jsonify({'activities': activities[:25]}), 200


@admin_bp.route('/live-employee-status', methods=['GET'])
@admin_bp.route('/live-employee-status/', methods=['GET'])
@admin_required
def get_live_employee_status():
    now = datetime.now(timezone.utc)
    employees = list(db.users.find({'role': 'employee'}))
    status_list = []

    for emp in employees:
        emp_id_str = str(emp['_id'])
        last_login = emp.get('last_login')
        is_online = False

        if last_login:
            if isinstance(last_login, str):
                try:
                    last_login = datetime.fromisoformat(last_login)
                except Exception:
                    last_login = None

            if last_login:
                if last_login.tzinfo is None:
                    last_login = last_login.replace(tzinfo=timezone.utc)
                diff_minutes = (now - last_login).total_seconds() / 60.0
                if diff_minutes <= 15.0:
                    is_online = True

        status_list.append({
            'id': emp_id_str,
            'name': emp.get('fullname') or emp.get('username'),
            'emp_id': emp.get('emp_id') or emp.get('employee_id') or f"EMP-{emp_id_str[-6:].upper()}",
            'department': emp.get('department', 'General'),
            'status': emp.get('status', 'Active'),
            'is_online': is_online
        })

    return jsonify({'employees': status_list}), 200


@admin_bp.route('/notifications', methods=['GET'])
@admin_bp.route('/notifications/', methods=['GET'])
@admin_required
def get_notifications():
    notifications = []
    now = datetime.now(timezone.utc)
    today_str = now.strftime('%Y-%m-%d')

    # 1. Overdue Tasks
    active_tasks = list(db.tasks.find({'status': {'$in': ['pending', 'accepted']}}))
    for t in active_tasks:
        deadline_str = t.get('deadline')
        if deadline_str:
            try:
                deadline_dt = datetime.strptime(deadline_str.split('T')[0], "%Y-%m-%d").replace(tzinfo=timezone.utc)
                if now > deadline_dt:
                    notifications.append({
                        'id': f"overdue-{t['_id']}",
                        'type': 'overdue',
                        'title': 'Overdue Task Alert',
                        'message': f"Task '{t.get('title')}' is past its deadline ({deadline_str.split('T')[0]}).",
                        'timestamp': now.isoformat()
                    })
                elif (deadline_dt - now).days <= 1:
                    notifications.append({
                        'id': f"near-{t['_id']}",
                        'type': 'warning',
                        'title': 'Task Deadline Near',
                        'message': f"Task '{t.get('title')}' deadline is within 24 hours.",
                        'timestamp': now.isoformat()
                    })
            except Exception:
                pass

    # 2. Disabled/Inactive Accounts
    inactive_emps = list(db.users.find({'role': 'employee', 'status': 'Inactive'}))
    for emp in inactive_emps:
        notifications.append({
            'id': f"inactive-{emp['_id']}",
            'type': 'danger',
            'title': 'Employee Account Disabled',
            'message': f"Account for '{emp.get('fullname') or emp.get('username')}' is currently set to Inactive.",
            'timestamp': now.isoformat()
        })

    # 3. Newly Completed Tasks Today
    completed_tasks = list(db.tasks.find({'status': 'completed'}))
    for t in completed_tasks:
        updated_at = t.get('updated_at')
        if updated_at:
            dt_str = str(updated_at)
            if today_str in dt_str:
                notifications.append({
                    'id': f"completed-{t['_id']}",
                    'type': 'success',
                    'title': 'Task Completed Today',
                    'message': f"Task '{t.get('title')}' has been marked completed.",
                    'timestamp': dt_str
                })

    return jsonify({
        'unread_count': len(notifications),
        'notifications': notifications[:20]
    }), 200

