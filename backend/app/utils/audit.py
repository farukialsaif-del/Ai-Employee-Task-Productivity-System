from datetime import datetime, timezone
from flask import request, g
from app.db import db

def get_client_ip():
    """Extracts client IP address safely considering proxies."""
    try:
        if request:
            if request.headers.get('X-Forwarded-For'):
                return request.headers.get('X-Forwarded-For').split(',')[0].strip()
            if request.headers.get('X-Real-IP'):
                return request.headers.get('X-Real-IP').strip()
            return request.remote_addr or '127.0.0.1'
    except Exception:
        pass
    return '127.0.0.1'


def log_audit_event(action, user_doc=None, details=None):
    """
    Logs system activity into db.audit_logs collection.
    Tracks: Date, Time, IP Address, User (Name, Email, Role), Action Title & Details.
    Actions: Admin Login, Employee Login, Employee Created, Employee Deleted,
             Task Created, Task Updated, Password Changed, OTP Verification.
    """
    now = datetime.now(timezone.utc)
    date_str = now.strftime("%Y-%m-%d")
    time_str = now.strftime("%H:%M:%S")

    # Determine user identity
    user_name = "System / Guest"
    user_email = "n/a"
    user_role = "guest"
    user_id_str = "system"

    if user_doc:
        user_name = user_doc.get('fullname') or user_doc.get('username') or user_name
        user_email = user_doc.get('email') or user_email
        user_role = user_doc.get('role') or user_role
        user_id_str = str(user_doc.get('_id') or user_doc.get('id') or 'system')
    elif hasattr(g, 'user') and g.user:
        user_name = g.user.get('fullname') or g.user.get('username') or user_name
        user_email = g.user.get('email') or user_email
        user_role = g.user.get('role') or user_role
        user_id_str = str(g.user.get('id') or 'system')

    ip_address = get_client_ip()

    log_doc = {
        'user_id': user_id_str,
        'user_name': user_name,
        'user_email': user_email,
        'role': user_role,
        'action': action,
        'details': details or '',
        'ip_address': ip_address,
        'date': date_str,
        'time': time_str,
        'created_at': now
    }

    try:
        db.audit_logs.insert_one(log_doc)
    except Exception as e:
        print(f"Failed to save audit log entry: {e}")
