from flask import Blueprint, request, jsonify, g
from datetime import datetime, timezone, time
from bson import ObjectId
from app.db import db
from app.utils.auth_helpers import login_required, admin_required

attendance_bp = Blueprint('attendance', __name__, url_prefix='/api/attendance')

def get_today_date_str():
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")

@attendance_bp.route('/today', methods=['GET'])
@login_required
def get_today_attendance():
    user_id_str = str(g.user['id'])
    today_str = get_today_date_str()

    record = db.attendance.find_one({'user_id': user_id_str, 'date': today_str})
    if not record:
        return jsonify({
            'date': today_str,
            'checked_in': False,
            'checked_out': False,
            'on_break': False,
            'record': None
        }), 200

    record['id'] = str(record['_id'])
    del record['_id']
    if isinstance(record.get('created_at'), datetime):
        record['created_at'] = record['created_at'].isoformat()

    return jsonify({
        'date': today_str,
        'checked_in': bool(record.get('check_in')),
        'checked_out': bool(record.get('check_out')),
        'on_break': bool(record.get('break_start') and not record.get('break_end')),
        'record': record
    }), 200


@attendance_bp.route('/check-in', methods=['POST'])
@login_required
def check_in():
    user_id_str = str(g.user['id'])
    today_str = get_today_date_str()

    existing = db.attendance.find_one({'user_id': user_id_str, 'date': today_str})
    if existing and existing.get('check_in'):
        return jsonify({'message': 'You have already checked in today.'}), 400

    now = datetime.now(timezone.utc)
    # Late arrival condition: Checked in after 09:30 AM UTC/Local time
    is_late = now.hour > 9 or (now.hour == 9 and now.minute > 30)

    record = {
        'user_id': user_id_str,
        'user_name': g.user.get('fullname') or g.user.get('username'),
        'user_email': g.user.get('email'),
        'department': g.user.get('department', 'General'),
        'date': today_str,
        'check_in': now.isoformat(),
        'check_out': None,
        'break_start': None,
        'break_end': None,
        'total_break_seconds': 0,
        'working_hours': 0.0,
        'late_arrival': is_late,
        'created_at': now
    }

    if existing:
        db.attendance.update_one({'_id': existing['_id']}, {'$set': record})
        record['id'] = str(existing['_id'])
    else:
        result = db.attendance.insert_one(record)
        record['id'] = str(result.inserted_id)

    del record['_id']
    record['created_at'] = now.isoformat()

    return jsonify({
        'message': f"Check-in successful! Status: {'Late Arrival' if is_late else 'On Time'}.",
        'record': record
    }), 200


@attendance_bp.route('/break-start', methods=['POST'])
@login_required
def break_start():
    user_id_str = str(g.user['id'])
    today_str = get_today_date_str()

    record = db.attendance.find_one({'user_id': user_id_str, 'date': today_str})
    if not record or not record.get('check_in'):
        return jsonify({'message': 'You must check in before starting a break.'}), 400

    if record.get('check_out'):
        return jsonify({'message': 'Cannot start break after check-out.'}), 400

    if record.get('break_start') and not record.get('break_end'):
        return jsonify({'message': 'You are already on a break.'}), 400

    now = datetime.now(timezone.utc)
    db.attendance.update_one(
        {'_id': record['_id']},
        {'$set': {'break_start': now.isoformat(), 'break_end': None}}
    )

    return jsonify({'message': 'Break started successfully.'}), 200


@attendance_bp.route('/break-end', methods=['POST'])
@login_required
def break_end():
    user_id_str = str(g.user['id'])
    today_str = get_today_date_str()

    record = db.attendance.find_one({'user_id': user_id_str, 'date': today_str})
    if not record or not record.get('break_start'):
        return jsonify({'message': 'No active break found to end.'}), 400

    now = datetime.now(timezone.utc)
    try:
        b_start = datetime.fromisoformat(record['break_start'])
        if b_start.tzinfo is None:
            b_start = b_start.replace(tzinfo=timezone.utc)
        duration_sec = int((now - b_start).total_seconds())
    except Exception:
        duration_sec = 0

    accumulated_break = record.get('total_break_seconds', 0) + duration_sec

    db.attendance.update_one(
        {'_id': record['_id']},
        {
            '$set': {
                'break_end': now.isoformat(),
                'total_break_seconds': accumulated_break
            }
        }
    )

    return jsonify({'message': f"Break ended. Break duration: {duration_sec // 60} minutes."}), 200


@attendance_bp.route('/check-out', methods=['POST'])
@login_required
def check_out():
    user_id_str = str(g.user['id'])
    today_str = get_today_date_str()

    record = db.attendance.find_one({'user_id': user_id_str, 'date': today_str})
    if not record or not record.get('check_in'):
        return jsonify({'message': 'No active check-in record found for today.'}), 400

    if record.get('check_out'):
        return jsonify({'message': 'You have already checked out today.'}), 400

    now = datetime.now(timezone.utc)
    try:
        c_in = datetime.fromisoformat(record['check_in'])
        if c_in.tzinfo is None:
            c_in = c_in.replace(tzinfo=timezone.utc)
        total_span_sec = (now - c_in).total_seconds()
    except Exception:
        total_span_sec = 0.0

    break_sec = record.get('total_break_seconds', 0)
    net_work_sec = max(0.0, total_span_sec - break_sec)
    working_hours = round(net_work_sec / 3600.0, 2)

    db.attendance.update_one(
        {'_id': record['_id']},
        {
            '$set': {
                'check_out': now.isoformat(),
                'working_hours': working_hours
            }
        }
    )

    return jsonify({
        'message': f"Check-out successful! Total working hours: {working_hours} hrs.",
        'working_hours': working_hours
    }), 200


@attendance_bp.route('/history', methods=['GET'])
@login_required
def attendance_history():
    user = g.user
    role = user.get('role', 'employee')

    query = {}
    if role != 'admin':
        query['user_id'] = str(user['id'])
    else:
        target_emp = request.args.get('employee_id')
        if target_emp and target_emp != 'all':
            query['user_id'] = target_emp

    logs = list(db.attendance.find(query).sort('created_at', -1).limit(100))
    for l in logs:
        l['id'] = str(l['_id'])
        del l['_id']
        if isinstance(l.get('created_at'), datetime):
            l['created_at'] = l['created_at'].isoformat()

    return jsonify({'history': logs}), 200
