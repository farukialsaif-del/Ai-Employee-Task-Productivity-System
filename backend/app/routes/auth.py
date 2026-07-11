import secrets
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

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    username = data.get('username')
    email = data.get('email')
    password = data.get('password')
    role = data.get('role', 'employee') # Default role is employee
    department = data.get('department', 'General')
    position = data.get('position', 'Staff')

    if not username or not email or not password:
        return jsonify({'message': 'Username, email, and password are required'}), 400

    if role not in ['admin', 'employee']:
        return jsonify({'message': 'Invalid role choice. Allowed: admin, employee'}), 400

    # Clean check for duplicate email
    existing_user = db.users.find_one({'email': email.lower()})
    if existing_user:
        return jsonify({'message': 'User with this email already exists'}), 400

    hashed_pw = hash_password(password)

    new_user = {
        'username': username,
        'email': email.lower(),
        'password': hashed_pw,
        'role': role,
        'department': department,
        'position': position,
        'created_at': datetime.now(timezone.utc),
        'reset_token': None,
        'reset_token_exp': None
    }

    result = db.users.insert_one(new_user)
    
    # Auto-generate token upon successful registration
    token = generate_jwt(str(result.inserted_id), role)

    return jsonify({
        'message': 'User registered successfully',
        'token': token,
        'user': {
            'id': str(result.inserted_id),
            'username': username,
            'email': email.lower(),
            'role': role,
            'department': department,
            'position': position
        }
    }), 201


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    email = data.get('email')
    password = data.get('password')

    if not email or not password:
        return jsonify({'message': 'Email and password are required'}), 400

    user = db.users.find_one({'email': email.lower()})
    if not user:
        return jsonify({'message': 'Invalid email or password'}), 401

    if not check_password(user['password'], password):
        return jsonify({'message': 'Invalid email or password'}), 401

    # Record last login timestamp
    db.users.update_one(
        {'_id': user['_id']},
        {'$set': {'last_login': datetime.now(timezone.utc)}}
    )

    token = generate_jwt(str(user['_id']), user['role'])

    return jsonify({
        'message': 'Login successful',
        'token': token,
        'user': {
            'id': str(user['_id']),
            'username': user['username'],
            'email': user['email'],
            'role': user['role'],
            'department': user.get('department', 'General'),
            'position': user.get('position', 'Staff')
        }
    }), 200


@auth_bp.route('/forgot-password', methods=['POST'])
def forgot_password():
    data = request.get_json() or {}
    email = data.get('email')

    if not email:
        return jsonify({'message': 'Email is required'}), 400

    user = db.users.find_one({'email': email.lower()})
    if not user:
        # Avoid user enumeration by returning a success message regardless
        return jsonify({'message': 'If the email exists, a reset link has been logged'}), 200

    # Generate reset token and set expiry to 1 hour
    token = secrets.token_hex(20)
    expiry = datetime.now(timezone.utc) + timedelta(hours=1)

    db.users.update_one(
        {'_id': user['_id']},
        {
            '$set': {
                'reset_token': token,
                'reset_token_exp': expiry
            }
        }
    )

    # Log/Print mock email reset link
    reset_link = f"http://localhost:5173/reset-password/{token}"
    print("\n" + "="*80)
    print("MOCK SMTP EMAIL SEND:")
    print(f"To: {email}")
    print(f"Subject: Password Reset Request")
    print(f"Link: {reset_link}")
    print("="*80 + "\n")

    return jsonify({'message': 'If the email exists, a reset link has been logged'}), 200


@auth_bp.route('/reset-password', methods=['POST'])
def reset_password():
    data = request.get_json() or {}
    token = data.get('token')
    new_password = data.get('new_password')

    if not token or not new_password:
        return jsonify({'message': 'Token and new password are required'}), 400

    user = db.users.find_one({
        'reset_token': token,
        'reset_token_exp': {'$gt': datetime.now(timezone.utc)}
    })

    if not user:
        return jsonify({'message': 'Token is invalid or has expired'}), 400

    hashed_pw = hash_password(new_password)

    db.users.update_one(
        {'_id': user['_id']},
        {
            '$set': {'password': hashed_pw},
            '$unset': {'reset_token': '', 'reset_token_exp': ''}
        }
    )

    return jsonify({'message': 'Password has been reset successfully'}), 200


@auth_bp.route('/change-password', methods=['POST'])
@login_required
def change_password():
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

    hashed_pw = hash_password(new_password)

    db.users.update_one(
        {'_id': user['_id']},
        {'$set': {'password': hashed_pw}}
    )

    return jsonify({'message': 'Password changed successfully'}), 200


@auth_bp.route('/me', methods=['GET'])
@login_required
def get_me():
    return jsonify({'user': g.user}), 200
