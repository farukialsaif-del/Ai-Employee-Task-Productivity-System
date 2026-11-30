from flask import Blueprint, request, jsonify
from datetime import datetime
from app.db import db
from app.utils.auth_helpers import admin_required

audit_bp = Blueprint('audit', __name__, url_prefix='/api/audit')

@audit_bp.route('/logs', methods=['GET'])
@admin_required
def get_audit_logs():
    """
    Admin-only endpoint to retrieve audit logs with action filters, date range filters, and search capabilities.
    """
    action_filter = request.args.get('action')
    search_query = request.args.get('search', '').strip()
    date_filter = request.args.get('date', '').strip()

    query = {}
    if action_filter and action_filter != 'all':
        query['action'] = action_filter

    if date_filter:
        query['date'] = date_filter

    if search_query:
        query['$or'] = [
            {'user_name': {'$regex': search_query, '$options': 'i'}},
            {'user_email': {'$regex': search_query, '$options': 'i'}},
            {'action': {'$regex': search_query, '$options': 'i'}},
            {'details': {'$regex': search_query, '$options': 'i'}},
            {'ip_address': {'$regex': search_query, '$options': 'i'}}
        ]

    logs = list(db.audit_logs.find(query).sort('created_at', -1).limit(200))
    for l in logs:
        l['id'] = str(l['_id'])
        del l['_id']
        if isinstance(l.get('created_at'), datetime):
            l['created_at'] = l['created_at'].isoformat()

    return jsonify({
        'total': len(logs),
        'logs': logs
    }), 200
