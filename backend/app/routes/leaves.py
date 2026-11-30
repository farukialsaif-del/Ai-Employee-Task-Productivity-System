from flask import Blueprint, request, jsonify, g
from datetime import datetime, timezone, timedelta
from bson import ObjectId
from app.db import db
from app.utils.auth_helpers import login_required, admin_required
from app.socket import emit_notification

leaves_bp = Blueprint('leaves', __name__, url_prefix='/api/leaves')

def send_leave_email(recipient_email, subject, body_text):
    """Sends an email notification via Flask-Mail with fallback logging."""
    try:
        from flask_mail import Message
        from app.mail_config import mail
        msg = Message(
            subject=subject,
            recipients=[recipient_email],
            body=body_text
        )
        mail.send(msg)
        print(f"SUCCESS: Leave notification email sent to {recipient_email}")
    except Exception as e:
        print(f"ERROR: Failed to send leave email to {recipient_email}: {e}")
        print(f"FALLBACK EMAIL LOG:\nTo: {recipient_email}\nSubject: {subject}\nBody: {body_text}\n")


@leaves_bp.route('/apply', methods=['POST'])
@login_required
def apply_leave():
    data = request.get_json() or {}
    leave_type = data.get('leave_type', 'Casual').strip()
    start_date_str = data.get('start_date', '').strip()
    end_date_str = data.get('end_date', '').strip()
    reason = data.get('reason', '').strip()

    if not start_date_str or not end_date_str:
        return jsonify({'message': 'Start Date and End Date are required'}), 400

    if not reason:
        return jsonify({'message': 'Reason for leave is required'}), 400

    try:
        s_date = datetime.strptime(start_date_str, "%Y-%m-%d")
        e_date = datetime.strptime(end_date_str, "%Y-%m-%d")
        if e_date < s_date:
            return jsonify({'message': 'End Date cannot be before Start Date'}), 400
        
        total_days = (e_date - s_date).days + 1
    except Exception:
        return jsonify({'message': 'Invalid date format. Use YYYY-MM-DD'}), 400

    user_id_str = str(g.user['id'])
    now = datetime.now(timezone.utc)

    leave_doc = {
        'user_id': user_id_str,
        'user_name': g.user.get('fullname') or g.user.get('username'),
        'user_email': g.user.get('email'),
        'department': g.user.get('department', 'General'),
        'leave_type': leave_type, # Casual, Sick, Earned, Unpaid
        'start_date': start_date_str,
        'end_date': end_date_str,
        'total_days': total_days,
        'reason': reason,
        'status': 'Pending', # Pending, Approved, Rejected, Cancelled
        'rejection_reason': None,
        'created_at': now
    }

    result = db.leaves.insert_one(leave_doc)
    leave_id = str(result.inserted_id)

    # 1. Real-Time WebSocket Notification to Admins
    try:
        emit_notification(
            'all',
            "New Leave Request Applied",
            f"Employee '{leave_doc['user_name']}' applied for {total_days} day(s) of {leave_type} Leave ({start_date_str} to {end_date_str}).",
            n_type="info",
            event_type="leave_applied"
        )
    except Exception as e:
        print(f"Failed to emit leave socket notification: {e}")

    # 2. Email Notification to Admin / Employee
    email_body = f"Hello,\n\nLeave request has been successfully submitted:\n- Employee: {leave_doc['user_name']}\n- Type: {leave_type}\n- Duration: {start_date_str} to {end_date_str} ({total_days} days)\n- Reason: {reason}\n- Status: Pending Approval\n\nThank you,\nSystem Admin"
    send_leave_email(leave_doc['user_email'], f"Leave Request Applied - {leave_type} Leave", email_body)

    leave_doc['id'] = leave_id
    del leave_doc['_id']
    leave_doc['created_at'] = now.isoformat()

    return jsonify({
        'message': 'Leave application submitted successfully. Pending Admin approval.',
        'leave': leave_doc
    }), 201


@leaves_bp.route('/<leave_id>/cancel', methods=['POST'])
@login_required
def cancel_leave(leave_id):
    try:
        obj_id = ObjectId(leave_id)
    except Exception:
        return jsonify({'message': 'Invalid leave ID format'}), 400

    leave = db.leaves.find_one({'_id': obj_id})
    if not leave:
        return jsonify({'message': 'Leave request not found'}), 404

    if g.user.get('role') != 'admin' and leave.get('user_id') != str(g.user['id']):
        return jsonify({'message': 'Unauthorized to cancel this leave request'}), 403

    if leave.get('status') != 'Pending':
        return jsonify({'message': f"Cannot cancel a leave request with status '{leave.get('status')}'."}), 400

    db.leaves.update_one({'_id': obj_id}, {'$set': {'status': 'Cancelled'}})

    try:
        emit_notification(
            leave.get('user_id'),
            "Leave Request Cancelled",
            f"Leave request for {leave.get('leave_type')} Leave ({leave.get('start_date')}) was cancelled.",
            n_type="warning",
            event_type="leave_cancelled"
        )
    except Exception as e:
        print(f"Failed to emit leave cancellation socket alert: {e}")

    email_body = f"Hello {leave.get('user_name')},\n\nYour {leave.get('leave_type')} Leave request ({leave.get('start_date')} to {leave.get('end_date')}) has been cancelled successfully.\n\nThank you."
    send_leave_email(leave.get('user_email'), "Leave Request Cancelled", email_body)

    return jsonify({'message': 'Leave request cancelled successfully'}), 200


@leaves_bp.route('/<leave_id>/approve', methods=['POST'])
@admin_required
def approve_leave(leave_id):
    try:
        obj_id = ObjectId(leave_id)
    except Exception:
        return jsonify({'message': 'Invalid leave ID format'}), 400

    leave = db.leaves.find_one({'_id': obj_id})
    if not leave:
        return jsonify({'message': 'Leave request not found'}), 404

    db.leaves.update_one({'_id': obj_id}, {'$set': {'status': 'Approved', 'rejection_reason': None}})

    # Real-Time WebSocket Notification
    try:
        emit_notification(
            leave.get('user_id'),
            "Leave Request Approved!",
            f"Your {leave.get('leave_type')} Leave ({leave.get('start_date')} to {leave.get('end_date')}) has been APPROVED by Admin.",
            n_type="success",
            event_type="leave_approved"
        )
    except Exception as e:
        print(f"Failed to emit leave approval socket alert: {e}")

    # Email Notification to Employee
    email_body = f"Hello {leave.get('user_name')},\n\nGreat news! Your {leave.get('leave_type')} Leave request has been APPROVED.\n- Dates: {leave.get('start_date')} to {leave.get('end_date')} ({leave.get('total_days')} days)\n- Status: APPROVED\n\nHave a great leave!\nSystem Administrator"
    send_leave_email(leave.get('user_email'), "Leave Request APPROVED", email_body)

    return jsonify({'message': 'Leave request approved successfully'}), 200


@leaves_bp.route('/<leave_id>/reject', methods=['POST'])
@admin_required
def reject_leave(leave_id):
    data = request.get_json() or {}
    rejection_reason = data.get('rejection_reason', '').strip()

    try:
        obj_id = ObjectId(leave_id)
    except Exception:
        return jsonify({'message': 'Invalid leave ID format'}), 400

    leave = db.leaves.find_one({'_id': obj_id})
    if not leave:
        return jsonify({'message': 'Leave request not found'}), 404

    db.leaves.update_one(
        {'_id': obj_id},
        {'$set': {'status': 'Rejected', 'rejection_reason': rejection_reason or 'Not specified'}}
    )

    # Real-Time WebSocket Notification
    try:
        emit_notification(
            leave.get('user_id'),
            "Leave Request Rejected",
            f"Your {leave.get('leave_type')} Leave request was rejected by Admin. Reason: {rejection_reason or 'Not specified'}",
            n_type="danger",
            event_type="leave_rejected"
        )
    except Exception as e:
        print(f"Failed to emit leave rejection socket alert: {e}")

    # Email Notification to Employee
    email_body = f"Hello {leave.get('user_name')},\n\nYour {leave.get('leave_type')} Leave request ({leave.get('start_date')} to {leave.get('end_date')}) has been REJECTED by Admin.\n- Reason: {rejection_reason or 'Not specified'}\n\nPlease contact your manager for further discussion."
    send_leave_email(leave.get('user_email'), "Leave Request REJECTED", email_body)

    return jsonify({'message': 'Leave request rejected successfully'}), 200


@leaves_bp.route('', methods=['GET'])
@leaves_bp.route('/', methods=['GET'])
@login_required
def get_leaves():
    user = g.user
    role = user.get('role', 'employee')

    query = {}
    if role != 'admin':
        query['user_id'] = str(user['id'])
    else:
        target_emp = request.args.get('employee_id')
        if target_emp and target_emp != 'all':
            query['user_id'] = target_emp

    status_filter = request.args.get('status')
    if status_filter and status_filter != 'all':
        query['status'] = status_filter.capitalize()

    leaves = list(db.leaves.find(query).sort('created_at', -1))
    for l in leaves:
        l['id'] = str(l['_id'])
        del l['_id']
        if isinstance(l.get('created_at'), datetime):
            l['created_at'] = l['created_at'].isoformat()

    return jsonify({'leaves': leaves}), 200


@leaves_bp.route('/calendar', methods=['GET'])
@login_required
def get_leave_calendar():
    leaves = list(db.leaves.find({'status': {'$in': ['Approved', 'Pending']}}))
    events = []
    for l in leaves:
        events.append({
            'id': str(l['_id']),
            'title': f"{l.get('user_name')} ({l.get('leave_type')} Leave)",
            'user_name': l.get('user_name'),
            'leave_type': l.get('leave_type'),
            'start_date': l.get('start_date'),
            'end_date': l.get('end_date'),
            'total_days': l.get('total_days'),
            'status': l.get('status')
        })

    return jsonify({'calendar_events': events}), 200
