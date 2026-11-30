from flask import Blueprint, request, jsonify, send_from_directory, g
from datetime import datetime, timezone
import os
import json
from bson import ObjectId
from app.db import db
from app.utils.auth_helpers import admin_required
from app.utils.audit import log_audit_event

backup_bp = Blueprint('backup', __name__, url_prefix='/api/backup')

BACKUP_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'backups')
os.makedirs(BACKUP_DIR, exist_ok=True)


def serialize_doc(doc):
    """Recursively converts BSON/datetime objects to JSON-serializable types."""
    if isinstance(doc, dict):
        new_doc = {}
        for k, v in doc.items():
            if k == '_id' or isinstance(v, ObjectId):
                new_doc[k] = str(v)
            elif isinstance(v, datetime):
                new_doc[k] = v.isoformat()
            elif isinstance(v, (dict, list)):
                new_doc[k] = serialize_doc(v)
            else:
                new_doc[k] = v
        return new_doc
    elif isinstance(doc, list):
        return [serialize_doc(item) for item in doc]
    return doc


def dump_database(backup_type='manual'):
    now = datetime.now(timezone.utc)
    timestamp_str = now.strftime("%Y%m%d_%H%M%S")
    filename = f"backup_{timestamp_str}_{backup_type}.json"
    filepath = os.path.join(BACKUP_DIR, filename)

    data = {
        'metadata': {
            'timestamp': now.isoformat(),
            'backup_type': backup_type,
            'version': '1.0.0',
            'system': 'PROD-ADAPT Enterprise'
        },
        'users': serialize_doc(list(db.users.find({}))),
        'tasks': serialize_doc(list(db.tasks.find({}))),
        'attendance': serialize_doc(list(db.attendance.find({}))),
        'leaves': serialize_doc(list(db.leaves.find({}))),
        'audit_logs': serialize_doc(list(db.audit_logs.find({}))),
        'settings': serialize_doc(list(db.settings.find({}))),
        'notifications': serialize_doc(list(db.notifications.find({})))
    }

    with open(filepath, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2)

    file_size_bytes = os.path.getsize(filepath)

    meta_doc = {
        'filename': filename,
        'filepath': filepath,
        'backup_type': backup_type,
        'file_size_kb': round(file_size_bytes / 1024.0, 2),
        'created_at': now
    }
    db.backups.insert_one(meta_doc)

    return meta_doc, filename


@backup_bp.route('/create', methods=['POST'])
@admin_required
def create_backup():
    try:
        data = request.get_json() or {}
        backup_type = data.get('type', 'manual')

        meta, filename = dump_database(backup_type)

        try:
            log_audit_event(
                "MongoDB Backup Created",
                user_doc=g.user,
                details=f"Database snapshot backup '{filename}' ({meta['file_size_kb']} KB) created."
            )
        except Exception as e:
            print(f"Failed to log audit event: {e}")

        meta['id'] = str(meta['_id'])
        del meta['_id']
        meta['created_at'] = meta['created_at'].isoformat()

        return jsonify({
            'message': 'MongoDB backup snapshot created successfully!',
            'backup': meta
        }), 201
    except Exception as e:
        return jsonify({'message': f"Backup failed: {str(e)}"}), 500


@backup_bp.route('/list', methods=['GET'])
@admin_required
def list_backups():
    backups = list(db.backups.find({}).sort('created_at', -1))
    for b in backups:
        b['id'] = str(b['_id'])
        del b['_id']
        if isinstance(b.get('created_at'), datetime):
            b['created_at'] = b['created_at'].isoformat()

    return jsonify({'backups': backups}), 200


@backup_bp.route('/download/<filename>', methods=['GET'])
@admin_required
def download_backup_file(filename):
    if not os.path.exists(os.path.join(BACKUP_DIR, filename)):
        return jsonify({'message': 'Backup file not found'}), 404

    try:
        log_audit_event("Backup Downloaded", user_doc=g.user, details=f"Downloaded backup file '{filename}'.")
    except Exception as e:
        print(f"Failed to log audit event: {e}")

    return send_from_directory(BACKUP_DIR, filename, as_attachment=True)


@backup_bp.route('/restore', methods=['POST'])
@admin_required
def restore_backup():
    data = None
    if 'file' in request.files:
        uploaded_file = request.files['file']
        try:
            data = json.load(uploaded_file)
        except Exception as e:
            return jsonify({'message': f"Invalid JSON backup file format: {str(e)}"}), 400
    elif request.is_json:
        req_data = request.get_json() or {}
        filename = req_data.get('filename')
        if filename:
            filepath = os.path.join(BACKUP_DIR, filename)
            if not os.path.exists(filepath):
                return jsonify({'message': 'Specified backup file not found'}), 404
            with open(filepath, 'r', encoding='utf-8') as f:
                data = json.load(f)

    if not data or 'users' not in data:
        return jsonify({'message': 'Invalid backup data format. Missing database collections.'}), 400

    try:
        def restore_collection(coll_name, items):
            if not items:
                return
            db[coll_name].delete_many({})
            restored_items = []
            for item in items:
                if 'id' in item and '_id' not in item:
                    item['_id'] = ObjectId(item['id'])
                    del item['id']
                elif '_id' in item and isinstance(item['_id'], str):
                    try:
                        item['_id'] = ObjectId(item['_id'])
                    except Exception:
                        pass
                
                # Format dates
                for k, v in item.items():
                    if isinstance(v, str) and ('T' in v or '-' in v) and len(v) >= 19:
                        try:
                            item[k] = datetime.fromisoformat(v.replace('Z', '+00:00'))
                        except Exception:
                            pass
                restored_items.append(item)
            if restored_items:
                db[coll_name].insert_many(restored_items)

        restore_collection('users', data.get('users', []))
        restore_collection('tasks', data.get('tasks', []))
        restore_collection('attendance', data.get('attendance', []))
        restore_collection('leaves', data.get('leaves', []))
        restore_collection('audit_logs', data.get('audit_logs', []))
        restore_collection('settings', data.get('settings', []))
        restore_collection('notifications', data.get('notifications', []))

        try:
            log_audit_event("MongoDB Restored", user_doc=g.user, details="Database successfully restored from backup snapshot.")
        except Exception as e:
            print(f"Failed to log audit event: {e}")

        return jsonify({'message': 'MongoDB database successfully restored from backup snapshot!'}), 200
    except Exception as e:
        return jsonify({'message': f"Database restore failed: {str(e)}"}), 500
