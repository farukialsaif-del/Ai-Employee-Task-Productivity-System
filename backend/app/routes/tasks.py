from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from datetime import datetime, timezone
from app.db import db
from app.utils.auth_helpers import login_required, admin_required

tasks_bp = Blueprint('tasks', __name__, url_prefix='/api/tasks')

@tasks_bp.route('', methods=['GET'])
@tasks_bp.route('/', methods=['GET'])
@login_required
def get_tasks():
    if g.user.get('role') == 'admin':
        tasks_cursor = db.tasks.find().sort('created_at', -1)
    else:
        tasks_cursor = db.tasks.find({'assigned_to': g.user['id']}).sort('created_at', -1)
        
    tasks = list(tasks_cursor)
    for t in tasks:
        t['id'] = str(t['_id'])
        del t['_id']
        
        if 'created_at' in t and isinstance(t['created_at'], datetime):
            t['created_at'] = t['created_at'].isoformat()
        if 'updated_at' in t and isinstance(t['updated_at'], datetime):
            t['updated_at'] = t['updated_at'].isoformat()

        if t.get('assigned_to'):
            try:
                emp = db.users.find_one({'_id': ObjectId(t['assigned_to'])})
                if emp:
                    t['assignee'] = {
                        'id': str(emp['_id']),
                        'username': emp['username'],
                        'email': emp['email'],
                        'department': emp.get('department', 'General'),
                        'position': emp.get('position', 'Staff')
                    }
                else:
                    t['assignee'] = None
            except Exception:
                t['assignee'] = None
        else:
            t['assignee'] = None

    return jsonify({'tasks': tasks}), 200


@tasks_bp.route('', methods=['POST'])
@tasks_bp.route('/', methods=['POST'])
@admin_required
def create_task():
    data = request.get_json() or {}
    title = data.get('title')
    description = data.get('description', '')
    assigned_to = data.get('assigned_to')
    deadline = data.get('deadline')
    priority = data.get('priority', 'medium')
    required_skills = data.get('required_skills', [])

    if not title:
        return jsonify({'message': 'Task title is required'}), 400

    if priority not in ['low', 'medium', 'high']:
        return jsonify({'message': 'Invalid priority level'}), 400

    if not isinstance(required_skills, list):
        required_skills = [s.strip() for s in str(required_skills).split(',') if s.strip()]

    if assigned_to:
        try:
            emp = db.users.find_one({'_id': ObjectId(assigned_to)})
            if not emp:
                return jsonify({'message': 'Assigned employee does not exist'}), 400
        except Exception:
            return jsonify({'message': 'Invalid assignee ID format'}), 400

    new_task = {
        'title': title,
        'description': description,
        'assigned_to': assigned_to,
        'deadline': deadline,
        'priority': priority,
        'required_skills': required_skills,
        'status': 'pending',
        'progress': 0,
        'rejection_reason': None,
        'created_at': datetime.now(timezone.utc),
        'updated_at': datetime.now(timezone.utc)
    }

    result = db.tasks.insert_one(new_task)
    new_task['id'] = str(result.inserted_id)
    del new_task['_id']
    new_task['created_at'] = new_task['created_at'].isoformat()
    new_task['updated_at'] = new_task['updated_at'].isoformat()

    return jsonify({
        'message': 'Task created and assigned successfully',
        'task': new_task
    }), 201


@tasks_bp.route('/<task_id>', methods=['PUT'])
@admin_required
def update_task_admin(task_id):
    data = request.get_json() or {}
    title = data.get('title')
    description = data.get('description')
    assigned_to = data.get('assigned_to')
    deadline = data.get('deadline')
    priority = data.get('priority')
    status = data.get('status')
    progress = data.get('progress')
    rejection_reason = data.get('rejection_reason')
    required_skills = data.get('required_skills')

    try:
        obj_id = ObjectId(task_id)
    except Exception:
        return jsonify({'message': 'Invalid task ID format'}), 400

    task = db.tasks.find_one({'_id': obj_id})
    if not task:
        return jsonify({'message': 'Task not found'}), 404

    update_fields = {'updated_at': datetime.now(timezone.utc)}
    if title is not None:
        update_fields['title'] = title
    if description is not None:
        update_fields['description'] = description
    if assigned_to is not None:
        if assigned_to:
            try:
                emp = db.users.find_one({'_id': ObjectId(assigned_to)})
                if not emp:
                    return jsonify({'message': 'Assigned employee does not exist'}), 400
            except Exception:
                return jsonify({'message': 'Invalid assignee ID format'}), 400
        update_fields['assigned_to'] = assigned_to if assigned_to else None
    if deadline is not None:
        update_fields['deadline'] = deadline
    if priority in ['low', 'medium', 'high']:
        update_fields['priority'] = priority
    if status in ['pending', 'accepted', 'rejected', 'completed']:
        update_fields['status'] = status
        if status == 'completed':
            update_fields['progress'] = 100
        elif status == 'pending':
            update_fields['progress'] = 0
    if progress is not None:
        try:
            prog_val = int(progress)
            if 0 <= prog_val <= 100:
                update_fields['progress'] = prog_val
                if prog_val == 100:
                    update_fields['status'] = 'completed'
            else:
                return jsonify({'message': 'Progress must be between 0 and 100'}), 400
        except ValueError:
            return jsonify({'message': 'Progress must be an integer'}), 400
    if rejection_reason is not None:
        update_fields['rejection_reason'] = rejection_reason
    if required_skills is not None:
        if not isinstance(required_skills, list):
            required_skills = [s.strip() for s in str(required_skills).split(',') if s.strip()]
        update_fields['required_skills'] = required_skills

    db.tasks.update_one({'_id': obj_id}, {'$set': update_fields})
    
    updated = db.tasks.find_one({'_id': obj_id})
    updated['id'] = str(updated['_id'])
    del updated['_id']
    updated['created_at'] = updated['created_at'].isoformat()
    updated['updated_at'] = updated['updated_at'].isoformat()

    return jsonify({
        'message': 'Task updated successfully',
        'task': updated
    }), 200


@tasks_bp.route('/<task_id>/status', methods=['PUT'])
@login_required
def update_task_status(task_id):
    data = request.get_json() or {}
    new_status = data.get('status')
    rejection_reason = data.get('rejection_reason', '').strip()

    if new_status not in ['accepted', 'rejected', 'completed']:
        return jsonify({'message': 'Invalid status option. Must be: accepted, rejected, completed'}), 400

    try:
        obj_id = ObjectId(task_id)
    except Exception:
        return jsonify({'message': 'Invalid task ID format'}), 400

    task = db.tasks.find_one({'_id': obj_id})
    if not task:
        return jsonify({'message': 'Task not found'}), 404

    if g.user.get('role') != 'admin' and task.get('assigned_to') != g.user['id']:
        return jsonify({'message': 'Unauthorized. This task is not assigned to you.'}), 403

    update_fields = {
        'status': new_status,
        'updated_at': datetime.now(timezone.utc)
    }

    if new_status == 'completed':
        update_fields['progress'] = 100
        update_fields['rejection_reason'] = None
    elif new_status == 'rejected':
        if not rejection_reason:
            return jsonify({'message': 'Rejection reason is required when rejecting a task'}), 400
        update_fields['rejection_reason'] = rejection_reason
    elif new_status == 'accepted':
        update_fields['rejection_reason'] = None
        if task['status'] in ['pending', 'rejected']:
            update_fields['progress'] = 0

    db.tasks.update_one({'_id': obj_id}, {'$set': update_fields})

    return jsonify({'message': f"Task status updated to '{new_status}' successfully"}), 200


@tasks_bp.route('/<task_id>/progress', methods=['PUT'])
@login_required
def update_task_progress(task_id):
    data = request.get_json() or {}
    progress = data.get('progress')

    if progress is None:
        return jsonify({'message': 'Progress value is required'}), 400

    try:
        prog_val = int(progress)
        if not (0 <= prog_val <= 100):
            return jsonify({'message': 'Progress must be between 0 and 100'}), 400
    except ValueError:
        return jsonify({'message': 'Progress must be an integer'}), 400

    try:
        obj_id = ObjectId(task_id)
    except Exception:
        return jsonify({'message': 'Invalid task ID format'}), 400

    task = db.tasks.find_one({'_id': obj_id})
    if not task:
        return jsonify({'message': 'Task not found'}), 404

    if g.user.get('role') != 'admin' and task.get('assigned_to') != g.user['id']:
        return jsonify({'message': 'Unauthorized. This task is not assigned to you.'}), 403

    if g.user.get('role') != 'admin' and task['status'] not in ['accepted', 'completed']:
        return jsonify({'message': 'You can only update progress on accepted tasks'}), 400

    update_fields = {
        'progress': prog_val,
        'updated_at': datetime.now(timezone.utc)
    }

    if prog_val == 100:
        update_fields['status'] = 'completed'
    elif task['status'] == 'completed' and prog_val < 100:
        update_fields['status'] = 'accepted'

    db.tasks.update_one({'_id': obj_id}, {'$set': update_fields})

    return jsonify({'message': 'Task progress updated successfully', 'progress': prog_val}), 200


@tasks_bp.route('/<task_id>', methods=['DELETE'])
@admin_required
def delete_task(task_id):
    try:
        obj_id = ObjectId(task_id)
    except Exception:
        return jsonify({'message': 'Invalid task ID format'}), 400

    task = db.tasks.find_one({'_id': obj_id})
    if not task:
        return jsonify({'message': 'Task not found'}), 404

    db.tasks.delete_one({'_id': obj_id})

    return jsonify({'message': 'Task deleted successfully'}), 200


# Endpoint to recommend for UNSAVED / HYPOTHETICAL tasks
@tasks_bp.route('/recommend', methods=['POST'])
@admin_required
def recommend_unsaved_task():
    data = request.get_json() or {}
    from app.utils.ai_engine import get_recommendations
    
    # Map required skills from comma string if needed
    req_skills = data.get('required_skills', [])
    if isinstance(req_skills, str):
        req_skills = [s.strip() for s in req_skills.split(',') if s.strip()]
        
    task_mock = {
        'required_skills': req_skills,
        'priority': data.get('priority', 'medium'),
        'deadline': data.get('deadline')
    }
    
    recommendations = get_recommendations(task_mock)
    return jsonify({'recommendations': recommendations}), 200


@tasks_bp.route('/<task_id>/recommend', methods=['GET'])
@admin_required
def recommend_assignee(task_id):
    try:
        obj_id = ObjectId(task_id)
    except Exception:
        return jsonify({'message': 'Invalid task ID format'}), 400

    task = db.tasks.find_one({'_id': obj_id})
    if not task:
        return jsonify({'message': 'Task not found'}), 404

    from app.utils.ai_engine import get_recommendations
    task['required_skills'] = task.get('required_skills', [])
    recommendations = get_recommendations(task)
    
    return jsonify({'recommendations': recommendations}), 200


@tasks_bp.route('/<task_id>/auto-assign', methods=['POST'])
@admin_required
def auto_assign_task(task_id):
    try:
        obj_id = ObjectId(task_id)
    except Exception:
        return jsonify({'message': 'Invalid task ID format'}), 400

    task = db.tasks.find_one({'_id': obj_id})
    if not task:
        return jsonify({'message': 'Task not found'}), 404

    from app.utils.ai_engine import get_recommendations
    task['required_skills'] = task.get('required_skills', [])
    recommendations = get_recommendations(task)
    
    if not recommendations:
        return jsonify({'message': 'No eligible employees found for assignment'}), 400
        
    top_candidate = recommendations[0]
    best_emp_id = top_candidate['employee_id']
    
    db.tasks.update_one(
        {'_id': obj_id},
        {'$set': {
            'assigned_to': best_emp_id,
            'updated_at': datetime.now(timezone.utc)
        }}
    )
    
    return jsonify({
        'message': f"Auto-assigned to {top_candidate['username']} (Score: {top_candidate['score']}%)",
        'reason': top_candidate['reason'],
        'assigned_to': best_emp_id,
        'assignee_name': top_candidate['username']
    }), 200
