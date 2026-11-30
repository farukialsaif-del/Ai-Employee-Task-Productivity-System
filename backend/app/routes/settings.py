from flask import Blueprint, request, jsonify, Response, g
from datetime import datetime, timezone
from bson import ObjectId
import json
from app.db import db
from app.utils.auth_helpers import login_required, admin_required
from app.utils.audit import log_audit_event

settings_bp = Blueprint('settings', __name__, url_prefix='/api/settings')

DEFAULT_SETTINGS = {
    'company_name': 'PROD-ADAPT Enterprise',
    'company_logo': None,
    'smtp': {
        'host': 'smtp.gmail.com',
        'port': 587,
        'username': 'your-email@gmail.com',
        'password': 'your-app-password',
        'sender_email': 'no-reply@company.com',
        'use_tls': True,
        'use_ssl': False
    },
    'password_policy': {
        'min_length': 8,
        'require_uppercase': True,
        'require_digit': True,
        'require_special': True
    },
    'session_timeout': 60,
    'theme': 'glassmorphism',
    'language': 'en',
    'notifications': {
        'email_alerts': True,
        'socket_alerts': True,
        'desktop_alerts': True
    },
    'backup': {
        'auto_backup_frequency': 'daily',
        'last_backup': None
    }
}


def get_current_settings():
    doc = db.settings.find_one({'key': 'system_settings'})
    if not doc:
        doc = db.settings.find_one({})
        if doc:
            db.settings.update_one({'_id': doc['_id']}, {'$set': {'key': 'system_settings'}})
            doc['key'] = 'system_settings'

    if not doc:
        doc = dict(DEFAULT_SETTINGS)
        doc['key'] = 'system_settings'
        doc['created_at'] = datetime.now(timezone.utc)
        result = db.settings.insert_one(doc)
        doc['id'] = str(result.inserted_id)
        if '_id' in doc:
            del doc['_id']
    else:
        # Merge defaults for any missing nested fields
        merged = {**DEFAULT_SETTINGS, **doc}
        merged['smtp'] = {**DEFAULT_SETTINGS['smtp'], **(doc.get('smtp') or {})}
        merged['password_policy'] = {**DEFAULT_SETTINGS['password_policy'], **(doc.get('password_policy') or {})}
        merged['notifications'] = {**DEFAULT_SETTINGS['notifications'], **(doc.get('notifications') or {})}
        merged['backup'] = {**DEFAULT_SETTINGS['backup'], **(doc.get('backup') or {})}
        merged['id'] = str(doc['_id'])
        if '_id' in merged:
            del merged['_id']
        doc = merged

    for k, v in list(doc.items()):
        if isinstance(v, datetime):
            doc[k] = v.isoformat()

    return doc


@settings_bp.route('/public', methods=['GET'])
def get_public_settings():
    s = get_current_settings()
    public_doc = {
        'company_name': s.get('company_name', 'PROD-ADAPT Enterprise'),
        'company_logo': s.get('company_logo'),
        'password_policy': s.get('password_policy', DEFAULT_SETTINGS['password_policy']),
        'session_timeout': s.get('session_timeout', 60),
        'theme': s.get('theme', 'glassmorphism'),
        'language': s.get('language', 'en'),
        'notifications': s.get('notifications', DEFAULT_SETTINGS['notifications'])
    }
    return jsonify({'settings': public_doc}), 200


@settings_bp.route('', methods=['GET'])
@settings_bp.route('/', methods=['GET'])
@admin_required
def get_settings():
    settings_doc = get_current_settings()
    return jsonify({'settings': settings_doc}), 200


@settings_bp.route('', methods=['POST'])
@settings_bp.route('/', methods=['POST'])
@admin_required
def update_settings():
    data = request.get_json() or {}

    current = get_current_settings()
    update_fields = {}

    if 'company_name' in data:
        update_fields['company_name'] = str(data['company_name']).strip()
    if 'company_logo' in data:
        update_fields['company_logo'] = data['company_logo']
    if 'smtp' in data and isinstance(data['smtp'], dict):
        update_fields['smtp'] = {**current.get('smtp', {}), **data['smtp']}
    if 'password_policy' in data and isinstance(data['password_policy'], dict):
        update_fields['password_policy'] = {**current.get('password_policy', {}), **data['password_policy']}
    if 'session_timeout' in data:
        try:
            update_fields['session_timeout'] = int(data['session_timeout'])
        except ValueError:
            pass
    if 'theme' in data:
        update_fields['theme'] = data['theme']
    if 'language' in data:
        update_fields['language'] = data['language']
    if 'notifications' in data and isinstance(data['notifications'], dict):
        update_fields['notifications'] = {**current.get('notifications', {}), **data['notifications']}
    if 'backup' in data and isinstance(data['backup'], dict):
        update_fields['backup'] = {**current.get('backup', {}), **data['backup']}

    update_fields['updated_at'] = datetime.now(timezone.utc)

    db.settings.update_one({'key': 'system_settings'}, {'$set': update_fields}, upsert=True)

    try:
        log_audit_event(
            "Settings Updated",
            user_doc=g.user,
            details="System settings updated by Administrator."
        )
    except Exception as e:
        print(f"Failed to log audit event: {e}")

    updated = get_current_settings()
    if isinstance(updated.get('created_at'), datetime):
        updated['created_at'] = updated['created_at'].isoformat()
    if isinstance(updated.get('updated_at'), datetime):
        updated['updated_at'] = updated['updated_at'].isoformat()

    return jsonify({
        'message': 'System settings updated successfully',
        'settings': updated
    }), 200


@settings_bp.route('/logo', methods=['POST'])
@admin_required
def upload_logo():
    data = request.get_json() or {}
    logo_base64 = data.get('company_logo')
    if not logo_base64:
        return jsonify({'message': 'Company logo image data is required'}), 400

    db.settings.update_one(
        {'key': 'system_settings'},
        {'$set': {'company_logo': logo_base64, 'updated_at': datetime.now(timezone.utc)}},
        upsert=True
    )

    try:
        log_audit_event("Logo Uploaded", user_doc=g.user, details="Company logo updated.")
    except Exception as e:
        print(f"Failed to log audit event: {e}")

    return jsonify({'message': 'Company logo uploaded and updated successfully'}), 200


@settings_bp.route('/backup', methods=['GET'])
@admin_required
def download_backup():
    """Generates a downloadable JSON export of MongoDB collections."""
    try:
        users = list(db.users.find({}, {'password': 0}))
        tasks = list(db.tasks.find({}))
        attendance = list(db.attendance.find({}))
        leaves = list(db.leaves.find({}))
        audit_logs = list(db.audit_logs.find({}))

        def clean_list(item_list):
            for doc in item_list:
                doc['id'] = str(doc['_id'])
                del doc['_id']
                for k, v in doc.items():
                    if isinstance(v, datetime):
                        doc[k] = v.isoformat()
            return item_list

        backup_data = {
            'metadata': {
                'timestamp': datetime.now(timezone.utc).isoformat(),
                'version': '1.0.0',
                'system': 'PROD-ADAPT Enterprise'
            },
            'users': clean_list(users),
            'tasks': clean_list(tasks),
            'attendance': clean_list(attendance),
            'leaves': clean_list(leaves),
            'audit_logs': clean_list(audit_logs)
        }

        # Update last backup timestamp
        db.settings.update_one(
            {'key': 'system_settings'},
            {'$set': {'backup.last_backup': datetime.now(timezone.utc).isoformat()}},
            upsert=True
        )

        try:
            log_audit_event("Database Backup Downloaded", user_doc=g.user, details="Manual system database backup generated.")
        except Exception as e:
            print(f"Failed to log audit event: {e}")

        json_str = json.dumps(backup_data, indent=2)
        return Response(
            json_str,
            mimetype='application/json',
            headers={'Content-Disposition': 'attachment;filename=prod_adapt_backup.json'}
        )
    except Exception as e:
        return jsonify({'message': f"Failed to generate database backup: {str(e)}"}), 500


@settings_bp.route('/smtp/test', methods=['POST'])
@admin_required
def test_smtp():
    data = request.get_json() or {}
    recipient = data.get('recipient_email') or g.user.get('email')

    # Extract test SMTP settings if provided in request body
    override_smtp = {}
    if 'host' in data: override_smtp['host'] = data['host']
    if 'port' in data: override_smtp['port'] = data['port']
    if 'username' in data: override_smtp['username'] = data['username']
    if 'password' in data: override_smtp['password'] = data['password']
    if 'sender_email' in data: override_smtp['sender_email'] = data['sender_email']
    if 'use_tls' in data: override_smtp['use_tls'] = data['use_tls']
    if 'use_ssl' in data: override_smtp['use_ssl'] = data['use_ssl']

    try:
        from app.mail_config import mail

        class MailMessage:
            def __init__(self, subject, recipients, body):
                self.subject = subject
                self.recipients = recipients
                self.body = body

        msg = MailMessage(
            subject="SMTP Server Configuration Test - PROD-ADAPT",
            recipients=[recipient],
            body="Hello,\n\nThis is an automated test email from PROD-ADAPT Enterprise to verify your SMTP Mail Server settings.\n\nYour SMTP configuration is active and working properly!\n\nRegards,\nSystem Administrator"
        )
        mail.send(msg, override_smtp=override_smtp)
        return jsonify({'message': f"Test email sent successfully to {recipient}!"}), 200
    except Exception as e:
        print(f"SMTP Test Error: {e}")
        return jsonify({'message': f"SMTP Connection Check Failed: {str(e)}"}), 400
