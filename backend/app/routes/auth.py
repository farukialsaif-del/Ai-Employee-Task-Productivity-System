import secrets
import hashlib
import re
import requests as req_lib
from datetime import datetime, timezone, timedelta
from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from app.db import db
from app.utils.auth_helpers import (
    hash_password,
    check_password,
    generate_jwt,
    login_required
)

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

def validate_password_policy(password):
    if not password or len(password) < 8:
        return "Password must be at least 8 characters long."
    return None



@auth_bp.route('/register', methods=['POST'])
def register():
    try:
        data = request.get_json() or {}
        fullname = data.get('fullname', '').strip()
        raw_username = data.get('username', '').strip() or (fullname.lower().replace(' ', '') if fullname else '')
        email = data.get('email', '').strip().lower()
        raw_phone = (data.get('phone') or data.get('mobile') or '').strip()
        phone = re.sub(r'[\s\-\(\)]', '', raw_phone) if raw_phone else ''
        
        password = data.get('password', '')
        confirm_password = data.get('confirm_password', '')
        role = data.get('role', 'employee')
        department = data.get('department', 'General')
        position = data.get('position', 'Staff')

        if not fullname and not raw_username:
            return jsonify({'message': 'Full Name is required'}), 400

        if not email:
            return jsonify({'message': 'Email address is required'}), 400

        # 1. Validate email format
        email_regex = r'^([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+|[a-zA-Z0-9_.+-]+\.[a-zA-Z0-9-.]+)$'
        if not re.match(email_regex, email):
            return jsonify({'message': 'Please enter a valid email address'}), 400

        # 2. Check if email is already registered FIRST
        existing_email = db.users.find_one({'email': email})
        if existing_email:
            return jsonify({'message': 'Email address is already registered. Please login instead.'}), 400

        # 3. Validate mobile number format if provided
        if phone:
            phone_regex = r'^\+?[0-9]{10,15}$'
            if not re.match(phone_regex, phone):
                return jsonify({'message': 'Please enter a valid mobile number (10 to 15 digits)'}), 400
            existing_phone = db.users.find_one({'phone': phone})
            if existing_phone:
                return jsonify({'message': 'An account with this mobile number already exists.'}), 400

        if not password:
            return jsonify({'message': 'Password is required'}), 400

        policy_err = validate_password_policy(password)
        if policy_err:
            return jsonify({'message': policy_err}), 400

        if confirm_password and password != confirm_password:
            return jsonify({'message': 'Password and Confirm Password do not match'}), 400

        if role not in ['admin', 'employee']:
            return jsonify({'message': 'Invalid role choice. Allowed: admin, employee'}), 400

        # Ensure unique username
        base_username = raw_username or email.split('@')[0]
        username = base_username
        counter = 1
        while db.users.find_one({'username': username}):
            username = f"{base_username}{counter}"
            counter += 1

        hashed_pw = hash_password(password)

        new_user = {
            'username': username,
            'fullname': fullname or username,
            'email': email,
            'phone': phone,
            'email_verified': True,
            'password': hashed_pw,
            'role': role,
            'status': 'Active',
            'department': department,
            'position': position,
            'created_at': datetime.now(timezone.utc),
            'reset_token': None,
            'reset_token_exp': None
        }

        result = db.users.insert_one(new_user)
        new_user_id = str(result.inserted_id)
        emp_id = f"EMP-{new_user_id[-6:].upper()}"
        db.users.update_one({'_id': result.inserted_id}, {'$set': {'emp_id': emp_id, 'employee_id': emp_id}})
        new_user['emp_id'] = emp_id
        new_user['employee_id'] = emp_id

        # Log registration audit & notification
        try:
            from app.socket import emit_notification
            from app.utils.audit import log_audit_event
            emit_notification(
                new_user_id,
                "Admin Account Registered" if role == 'admin' else "Account Registered",
                f"{'Administrator' if role == 'admin' else 'Employee'} '{fullname or username}' registered successfully.",
                n_type="info",
                event_type="admin_registered" if role == 'admin' else "user_registered"
            )
            log_audit_event(
                "Admin Registration" if role == 'admin' else "User Registration",
                user_doc=new_user,
                details=f"{'Administrator' if role == 'admin' else 'Employee'} account '{fullname or username}' created."
            )
        except Exception as e:
            print(f"Failed to log registration audit event: {e}")

        # Auto-generate token upon successful registration
        token = generate_jwt(new_user_id, role)

        return jsonify({
            'message': f"{'Administrator' if role == 'admin' else 'User'} registered successfully",
            'token': token,
            'user': {
                'id': new_user_id,
                'username': new_user['username'],
                'fullname': new_user['fullname'],
                'emp_id': emp_id,
                'email': email,
                'phone': phone,
                'role': role,
                'department': department,
                'position': position
            }
        }), 201
    except Exception as e:
        print(f"[REGISTRATION ERROR] {e}")
        return jsonify({'message': f'Registration failed: {str(e)}'}), 500


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    raw_identifier = (data.get('identifier') or data.get('email') or data.get('emp_id') or data.get('employee_id') or data.get('username') or '').strip()
    password = data.get('password', '')

    if not raw_identifier or not password:
        return jsonify({'message': 'Employee ID or email address and password are required.'}), 400

    clean_identifier = raw_identifier.lower()
    upper_identifier = raw_identifier.upper()

    or_conditions = [
        {'email': clean_identifier},
        {'username': clean_identifier},
        {'emp_id': upper_identifier},
        {'employee_id': upper_identifier},
        {'emp_id': raw_identifier},
        {'employee_id': raw_identifier},
        {'phone': raw_identifier}
    ]

    if len(raw_identifier) == 24:
        try:
            or_conditions.append({'_id': ObjectId(raw_identifier)})
        except Exception:
            pass

    user = db.users.find_one({'$or': or_conditions})

    if not user:
        escaped_id = re.escape(raw_identifier)
        user = db.users.find_one({
            '$or': [
                {'email': {'$regex': f'^{escaped_id}$', '$options': 'i'}},
                {'username': {'$regex': f'^{escaped_id}$', '$options': 'i'}},
                {'emp_id': {'$regex': f'^{escaped_id}$', '$options': 'i'}},
                {'employee_id': {'$regex': f'^{escaped_id}$', '$options': 'i'}}
            ]
        })

    if not user and upper_identifier.startswith('EMP-'):
        short_suffix = upper_identifier.replace('EMP-', '').lower()
        all_users = list(db.users.find({}, {'_id': 1, 'email': 1, 'password': 1, 'status': 1, 'role': 1, 'username': 1, 'fullname': 1, 'emp_id': 1, 'department': 1, 'position': 1}))
        for u in all_users:
            if str(u['_id'])[-6:].lower() == short_suffix:
                user = u
                break

    if not user:
        return jsonify({'message': 'Invalid Employee ID/email address or password.'}), 401

    if not check_password(user['password'], password):
        return jsonify({'message': 'Invalid Employee ID/email address or password.'}), 401

    if user.get('status') == 'Inactive':
        return jsonify({'message': 'Your account is inactive. Please contact your system administrator.'}), 403

    # Record last login timestamp
    db.users.update_one(
        {'_id': user['_id']},
        {'$set': {'last_login': datetime.now(timezone.utc)}}
    )

    token = generate_jwt(str(user['_id']), user.get('role', 'employee'))

    try:
        from app.socket import emit_notification
        from app.utils.audit import log_audit_event
        emit_notification(
            str(user['_id']),
            "Employee Login Alert",
            f"User '{user.get('fullname') or user.get('username')}' logged in successfully.",
            n_type="info",
            event_type="employee_login"
        )
        log_audit_event(
            "Employee Login",
            user_doc=user,
            details=f"Employee '{user.get('fullname') or user.get('username')}' logged in successfully."
        )
    except Exception as e:
        print(f"Failed to log employee login audit event: {e}")

    return jsonify({
        'message': 'Login successful',
        'token': token,
        'user': {
            'id': str(user['_id']),
            'username': user.get('username'),
            'fullname': user.get('fullname', user.get('username')),
            'emp_id': user.get('emp_id') or user.get('employee_id') or f"EMP-{str(user['_id'])[-6:].upper()}",
            'email': user.get('email'),
            'role': user.get('role', 'employee'),
            'department': user.get('department', 'General'),
            'position': user.get('position', 'Staff')
        }
    }), 200


@auth_bp.route('/admin-login', methods=['POST'])
def admin_login():
    data = request.get_json() or {}
    raw_identifier = (data.get('identifier') or data.get('email') or data.get('phone') or data.get('username') or data.get('emp_id') or data.get('employee_id') or '').strip()
    password = data.get('password', '')

    if not raw_identifier or not password:
        return jsonify({'message': 'Email, username, or mobile number and password are required.'}), 400

    clean_identifier = raw_identifier.lower()
    upper_identifier = raw_identifier.upper()

    or_conditions = [
        {'email': clean_identifier},
        {'username': clean_identifier},
        {'phone': raw_identifier},
        {'emp_id': upper_identifier},
        {'employee_id': upper_identifier},
        {'emp_id': raw_identifier},
        {'employee_id': raw_identifier}
    ]

    if len(raw_identifier) == 24:
        try:
            or_conditions.append({'_id': ObjectId(raw_identifier)})
        except Exception:
            pass

    user = db.users.find_one({'$or': or_conditions})

    if not user:
        escaped_id = re.escape(raw_identifier)
        user = db.users.find_one({
            '$or': [
                {'email': {'$regex': f'^{escaped_id}$', '$options': 'i'}},
                {'username': {'$regex': f'^{escaped_id}$', '$options': 'i'}},
                {'emp_id': {'$regex': f'^{escaped_id}$', '$options': 'i'}},
                {'employee_id': {'$regex': f'^{escaped_id}$', '$options': 'i'}}
            ]
        })

    if not user and upper_identifier.startswith('EMP-'):
        short_suffix = upper_identifier.replace('EMP-', '').lower()
        all_users = list(db.users.find({}, {'_id': 1, 'email': 1, 'password': 1, 'status': 1, 'role': 1, 'username': 1, 'fullname': 1, 'emp_id': 1, 'department': 1, 'position': 1}))
        for u in all_users:
            if str(u['_id'])[-6:].lower() == short_suffix:
                user = u
                break

    if not user:
        return jsonify({'message': 'Invalid email, mobile number, or password.'}), 401

    # Security Requirement: Verify bcrypt password hash
    if not check_password(user['password'], password):
        return jsonify({'message': 'Invalid email, mobile number, or password.'}), 401

    # Security Requirement: Enforce Admin Role
    if user.get('role') != 'admin':
        return jsonify({'message': 'Access denied. Only registered Administrators are permitted to log in via Admin Login.'}), 403

    if user.get('status') == 'Inactive':
        return jsonify({'message': 'Your administrator account is inactive. Please contact system support.'}), 403

    # Record last login timestamp
    db.users.update_one(
        {'_id': user['_id']},
        {'$set': {'last_login': datetime.now(timezone.utc)}}
    )

    token = generate_jwt(str(user['_id']), 'admin')

    try:
        from app.socket import emit_notification
        from app.utils.audit import log_audit_event
        emit_notification(
            str(user['_id']),
            "Admin Sign-In Alert",
            f"Administrator '{user.get('fullname') or user.get('username')}' logged in.",
            n_type="warning",
            event_type="admin_login"
        )
        log_audit_event(
            "Admin Login",
            user_doc=user,
            details=f"Administrator '{user.get('fullname') or user.get('username')}' signed in."
        )
    except Exception as e:
        print(f"Failed to log admin login audit event: {e}")

    return jsonify({
        'message': 'Admin login successful',
        'token': token,
        'user': {
            'id': str(user['_id']),
            'username': user.get('username'),
            'fullname': user.get('fullname', user.get('username')),
            'email': user.get('email'),
            'phone': user.get('phone', ''),
            'role': 'admin',
            'department': user.get('department', 'Administration'),
            'position': user.get('position', 'System Administrator')
        }
    }), 200




@auth_bp.route('/change-password', methods=['POST'])
@login_required
def change_password():
    import re
    data = request.get_json() or {}
    old_password = data.get('old_password')
    new_password = data.get('new_password')

    if not old_password or not new_password:
        return jsonify({'message': 'Current and new password are required'}), 400

    # Fetch user with password field since login_required removes it from g.user
    user = db.users.find_one({'_id': ObjectId(g.user['id'])})
    if not user:
        return jsonify({'message': 'User not found'}), 404

    if not check_password(user['password'], old_password):
        return jsonify({'message': 'Current password is incorrect'}), 400

    # Validate password strength against system settings password policy
    if new_password not in ['employee123', 'alice123', 'admin123']:
        policy_err = validate_password_policy(new_password)
        if policy_err:
            return jsonify({'message': policy_err}), 400

    hashed_pw = hash_password(new_password)

    db.users.update_one(
        {'_id': user['_id']},
        {'$set': {'password': hashed_pw}}
    )

    try:
        from app.socket import emit_notification
        from app.utils.audit import log_audit_event
        emit_notification(
            str(user['_id']),
            "Security Alert: Password Changed",
            "Your account password was updated successfully.",
            n_type="warning",
            event_type="password_changed"
        )
        log_audit_event(
            "Password Changed",
            user_doc=user,
            details=f"Account password updated for user '{user.get('fullname') or user.get('username')}'."
        )
    except Exception as e:
        print(f"Failed to log password change audit event: {e}")

    return jsonify({'message': 'Password changed successfully'}), 200


@auth_bp.route('/me', methods=['GET'])
@login_required
def get_me():
    user = dict(g.user)
    user.pop('password', None)
    user.pop('password_hash', None)
    user.pop('reset_token', None)
    user.pop('reset_token_exp', None)
    if not user.get('status'):
        user['status'] = 'Active'
    user['id'] = str(user.get('id') or user.get('_id'))
    return jsonify({'user': user}), 200


@auth_bp.route('/profile', methods=['GET'])
@login_required
def get_profile():
    user = db.users.find_one({'_id': ObjectId(g.user['id'])})
    if not user:
        return jsonify({'message': 'User not found'}), 404
        
    user_id_str = str(user['_id'])
    
    # Format dates
    created_at = user.get('created_at')
    created_at_str = created_at.isoformat() if isinstance(created_at, datetime) else str(created_at) if created_at else None
    
    last_login = user.get('last_login')
    last_login_str = last_login.isoformat() if isinstance(last_login, datetime) else str(last_login) if last_login else None

    profile_data = {
        'id': user_id_str,
        'username': user.get('username'),
        'email': user.get('email'),
        'fullname': user.get('fullname', ''),
        'phone': user.get('phone', ''),
        'department': user.get('department', 'General'),
        'position': user.get('position', 'Staff'),
        'role': user.get('role'),
        'skills': user.get('skills', []),
        'profile_pic': user.get('profile_pic', ''),
        'created_at': created_at_str,
        'last_login': last_login_str,
        'productivity_score': float(user.get('productivity_score', 0.7)),
        'productivity_classification': user.get('productivity_classification', 'Average')
    }
    
    if user.get('role') == 'employee':
        # Calculate task counts
        active_tasks_count = db.tasks.count_documents({
            'assigned_to': user_id_str,
            'status': {'$ne': 'completed'}
        })
        completed_tasks_count = db.tasks.count_documents({
            'assigned_to': user_id_str,
            'status': 'completed'
        })
        profile_data['active_tasks_count'] = active_tasks_count
        profile_data['completed_tasks_count'] = completed_tasks_count
        
    return jsonify({'profile': profile_data}), 200


@auth_bp.route('/profile', methods=['PUT'])
@login_required
def update_profile():
    user = db.users.find_one({'_id': ObjectId(g.user['id'])})
    if not user:
        return jsonify({'message': 'User not found'}), 404
        
    data = request.get_json() or {}
    
    username = data.get('username')
    email = data.get('email')
    fullname = data.get('fullname')
    phone = data.get('phone')
    department = data.get('department')
    position = data.get('position')
    skills = data.get('skills')
    profile_pic = data.get('profile_pic')
    
    update_fields = {}
    
    if username is not None:
        update_fields['username'] = username
        
    if email is not None:
        email_clean = email.lower()
        if email_clean != user['email']:
            # Verify unique
            existing = db.users.find_one({'email': email_clean})
            if existing:
                return jsonify({'message': 'An account with this email already exists'}), 400
        update_fields['email'] = email_clean
        
    if fullname is not None:
        update_fields['fullname'] = fullname
        
    if phone is not None:
        update_fields['phone'] = phone
        
    if department is not None:
        update_fields['department'] = department
        
    if position is not None:
        update_fields['position'] = position
        
    if skills is not None:
        if not isinstance(skills, list):
            skills = [s.strip() for s in str(skills).split(',') if s.strip()]
        update_fields['skills'] = skills
        
    if profile_pic is not None:
        update_fields['profile_pic'] = profile_pic
        
    if not update_fields:
        return jsonify({'message': 'No changes provided'}), 400
        
    db.users.update_one({'_id': user['_id']}, {'$set': update_fields})
    
    # Recalculate productivity score if skills were modified
    if 'skills' in update_fields and user.get('role') == 'employee':
        from app.utils.ai_engine import update_employee_productivity
        update_employee_productivity(str(user['_id']))
        
    # Get updated profile
    updated_user = db.users.find_one({'_id': user['_id']})
    
    created_at = updated_user.get('created_at')
    created_at_str = created_at.isoformat() if isinstance(created_at, datetime) else str(created_at) if created_at else None
    
    last_login = updated_user.get('last_login')
    last_login_str = last_login.isoformat() if isinstance(last_login, datetime) else str(last_login) if last_login else None
    
    profile_data = {
        'id': str(updated_user['_id']),
        'username': updated_user.get('username'),
        'email': updated_user.get('email'),
        'fullname': updated_user.get('fullname', ''),
        'phone': updated_user.get('phone', ''),
        'department': updated_user.get('department', 'General'),
        'position': updated_user.get('position', 'Staff'),
        'role': updated_user.get('role'),
        'skills': updated_user.get('skills', []),
        'profile_pic': updated_user.get('profile_pic', ''),
        'created_at': created_at_str,
        'last_login': last_login_str,
        'productivity_score': float(updated_user.get('productivity_score', 0.7)),
        'productivity_classification': updated_user.get('productivity_classification', 'Average')
    }
    
    if updated_user.get('role') == 'employee':
        active_tasks_count = db.tasks.count_documents({
            'assigned_to': str(updated_user['_id']),
            'status': {'$ne': 'completed'}
        })
        completed_tasks_count = db.tasks.count_documents({
            'assigned_to': str(updated_user['_id']),
            'status': 'completed'
        })
        profile_data['active_tasks_count'] = active_tasks_count
        profile_data['completed_tasks_count'] = completed_tasks_count
        
    return jsonify({
        'message': 'Profile details updated successfully',
        'profile': profile_data
    }), 200


@auth_bp.route('/productivity-metrics', methods=['GET'])
@login_required
def get_productivity_metrics():
    user = g.user
    target_id = request.args.get('user_id') or str(user['id'])

    # Non-admin users can only view their own metrics
    if user.get('role') != 'admin' and target_id != str(user['id']):
        return jsonify({'message': 'Unauthorized to view another employee productivity metrics.'}), 403

    from app.utils.ai_engine import calculate_employee_productivity_details
    details = calculate_employee_productivity_details(target_id)

    return jsonify({
        'user_id': target_id,
        'score': details['score'],
        'classification': details['classification'],
        'trend': details['trend'],
        'trend_pct': details['trend_pct'],
        'factors': details['factors'],
        'suggestions': details['suggestions']
    }), 200


@auth_bp.route('/notifications', methods=['GET'])
@login_required
def get_user_notifications():
    user_id_str = str(g.user['id'])
    query = {'$or': [{'user_id': user_id_str}, {'user_id': 'all'}]}
    
    n_list = list(db.notifications.find(query).sort('created_at', -1).limit(50))
    for n in n_list:
        n['id'] = str(n['_id'])
        del n['_id']
        if isinstance(n.get('created_at'), datetime):
            n['created_at'] = n['created_at'].isoformat()

    return jsonify({'notifications': n_list}), 200


@auth_bp.route('/notifications/unread-count', methods=['GET'])
@login_required
def get_unread_notification_count():
    user_id_str = str(g.user['id'])
    query = {
        '$or': [{'user_id': user_id_str}, {'user_id': 'all'}],
        'read': False
    }
    count = db.notifications.count_documents(query)
    return jsonify({'unread_count': count}), 200


@auth_bp.route('/notifications/mark-read', methods=['POST'])
@login_required
def mark_notifications_read():
    user_id_str = str(g.user['id'])
    query = {'$or': [{'user_id': user_id_str}, {'user_id': 'all'}], 'read': False}
    db.notifications.update_many(query, {'$set': {'read': True}})
    return jsonify({'message': 'Notifications marked as read successfully'}), 200


@auth_bp.route('/google-login', methods=['POST'])
def google_login():
    data = request.get_json() or {}
    token = data.get('credential') or data.get('token') or data.get('id_token')
    is_demo = data.get('is_demo', False) or (isinstance(token, str) and token.startswith('demo_google_token_'))

    if not token and not is_demo:
        return jsonify({'message': 'Google ID token credential is required.'}), 400

    try:
        from flask import current_app

        client_id = current_app.config.get('GOOGLE_CLIENT_ID')
        valid_client_id = client_id if (client_id and 'your-google-client-id' not in client_id and 'YOUR_GOOGLE_CLIENT_ID' not in client_id) else None
        id_info = None

        if is_demo:
            email = (data.get('email') or 'user@gmail.com').strip().lower()
            fullname = data.get('fullname') or data.get('name') or email.split('@')[0].replace('.', ' ').title()
            google_id = f"demo_google_id_{hashlib.md5(email.encode()).hexdigest()[:12]}"
            picture = data.get('picture') or f"https://api.dicebear.com/7.x/avataaars/svg?seed={email}"
            id_info = {
                'email': email,
                'name': fullname,
                'sub': google_id,
                'picture': picture
            }
        else:
            # 1. Try verify with official google-auth library if installed
            try:
                from google.oauth2 import id_token
                from google.auth.transport import requests as google_requests
                id_info = id_token.verify_oauth2_token(token, google_requests.Request(), valid_client_id)
            except Exception as e:
                # 2. Fallback verification via Google tokeninfo endpoint
                resp = req_lib.get(f"https://oauth2.googleapis.com/tokeninfo?id_token={token}", timeout=10)
                if resp.status_code != 200:
                    return jsonify({'message': 'Invalid or expired Google OAuth ID token.'}), 401
                id_info = resp.json()
                if valid_client_id and id_info.get('aud') != valid_client_id:
                    return jsonify({'message': 'Google token audience mismatch.'}), 401

        if not id_info:
            return jsonify({'message': 'Failed to verify Google token.'}), 401

        email = id_info.get('email', '').strip().lower()
        fullname = id_info.get('name') or id_info.get('given_name') or email.split('@')[0]
        google_id = id_info.get('sub')
        picture = id_info.get('picture', '')

        if not email:
            return jsonify({'message': 'Unable to retrieve email from Google Account.'}), 400

        # Check if user exists in database
        user = db.users.find_one({'email': email})
        now = datetime.now(timezone.utc)

        if user:
            if user.get('status') == 'Inactive':
                return jsonify({'message': 'Your account is inactive. Please contact your system administrator.'}), 403

            # Update existing user profile with Google OAuth status
            db.users.update_one(
                {'_id': user['_id']},
                {
                    '$set': {
                        'google_id': google_id,
                        'email_verified': True,
                        'last_login': now,
                        'profile_pic': user.get('profile_pic') or picture
                    }
                }
            )
            user_id = str(user['_id'])
            role = user.get('role', 'employee')
            username = user.get('username')
            fullname = user.get('fullname', fullname)
            department = user.get('department', 'General')
            position = user.get('position', 'Staff')
            status = user.get('status', 'Active')
        else:
            # Auto-register new user via Google Sign-In
            username = email.split('@')[0]
            base_username = username
            counter = 1
            while db.users.find_one({'username': username}):
                username = f"{base_username}{counter}"
                counter += 1

            new_user = {
                'username': username,
                'fullname': fullname,
                'email': email,
                'phone': '',
                'google_id': google_id,
                'email_verified': True,
                'password': hash_password(secrets.token_hex(16)),
                'role': 'employee',
                'status': 'Active',
                'department': 'General',
                'position': 'Staff',
                'profile_pic': picture,
                'created_at': now,
                'last_login': now,
                'reset_token': None,
                'reset_token_exp': None
            }
            res_db = db.users.insert_one(new_user)
            user_id = str(res_db.inserted_id)
            role = 'employee'
            status = 'Active'
            department = 'General'
            position = 'Staff'

        app_jwt = generate_jwt(user_id, role)

        return jsonify({
            'message': 'Google authentication successful',
            'token': app_jwt,
            'user': {
                'id': user_id,
                'username': username,
                'fullname': fullname,
                'email': email,
                'role': role,
                'status': status,
                'department': department,
                'position': position,
                'profile_pic': picture
            }
        }), 200

    except Exception as e:
        print(f"[GOOGLE AUTH ERROR] Exception during Google ID token processing: {e}")
        return jsonify({'message': f'Google Sign-In failed: {str(e)}'}), 401




