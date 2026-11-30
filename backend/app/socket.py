from flask_socketio import SocketIO
from datetime import datetime, timezone
from app.db import db
from bson import ObjectId
import os

_cors_env = os.getenv("ALLOWED_ORIGINS", "").strip()
if not _cors_env or _cors_env == "*":
    _cors_origins = "*"
else:
    _cors_origins = [o.strip() for o in _cors_env.split(",") if o.strip() and o.strip() != "*"] or "*"

# Use eventlet in production (Render/gunicorn), threading for local dev
_async_mode = 'eventlet' if os.getenv('FLASK_ENV') == 'production' else 'threading'
socketio = SocketIO(cors_allowed_origins=_cors_origins, async_mode=_async_mode)

def emit_system_update(event_type, data=None):
    """
    Broadcasts a real-time system update event.
    event_type: 'task_created', 'task_assigned', 'task_updated', 'task_completed', 'score_updated'
    """
    try:
        socketio.emit('system_update', {
            'type': event_type,
            'data': data or {},
            'timestamp': datetime.now(timezone.utc).isoformat()
        }, namespace='/')
    except Exception as e:
        print(f"Failed to emit socket event: {e}")


def emit_notification(target_user_id, title, message, n_type='info', event_type=None):
    """
    Persists notification to DB and broadcasts real-time socket alert.
    Triggers: task_assigned, task_updated, task_completed, task_deadline,
              employee_created, password_changed, admin_login, employee_login
    """
    now = datetime.now(timezone.utc)
    notification_doc = {
        'user_id': str(target_user_id) if target_user_id else 'all',
        'title': title,
        'message': message,
        'type': n_type, # info, success, warning, danger
        'event_type': event_type,
        'read': False,
        'created_at': now
    }

    try:
        result = db.notifications.insert_one(notification_doc)
        notification_doc['id'] = str(result.inserted_id)
        notification_doc['created_at'] = now.isoformat()
        if '_id' in notification_doc:
            del notification_doc['_id']

        # Broadcast via WebSocket
        socketio.emit('system_notification', notification_doc, namespace='/')
    except Exception as e:
        print(f"Failed to emit/save notification: {e}")
