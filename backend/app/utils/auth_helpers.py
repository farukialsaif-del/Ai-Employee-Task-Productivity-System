import jwt
import bcrypt
from datetime import datetime, timezone, timedelta
from functools import wraps
from flask import request, jsonify, g
from bson import ObjectId
from app.config import Config
from app.db import db

def hash_password(password: str) -> str:
    """Hashes a plain password using bcrypt."""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def check_password(hashed: str, password: str) -> bool:
    """Checks a plain password against the hashed database password."""
    try:
        return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))
    except Exception:
        return False

def generate_jwt(user_id: str, role: str) -> str:
    """Generates a secure JWT token for the user with an expiration of 24 hours."""
    payload = {
        'sub': str(user_id),
        'role': role,
        'exp': datetime.now(timezone.utc) + timedelta(days=1),
        'iat': datetime.now(timezone.utc)
    }
    return jwt.encode(payload, Config.JWT_SECRET, algorithm='HS256')

def decode_jwt(token: str) -> dict:
    """Decodes and validates a JWT token."""
    try:
        payload = jwt.decode(token, Config.JWT_SECRET, algorithms=['HS256'])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

def login_required(f):
    """Decorator to require JWT authentication and active account status on endpoints."""
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        if not auth_header:
            return jsonify({'message': 'Authorization header is missing'}), 401
        
        try:
            parts = auth_header.split(' ')
            if len(parts) != 2 or parts[0].lower() != 'bearer':
                return jsonify({'message': 'Authorization header must be Bearer <token>'}), 401
            token = parts[1]
        except Exception:
            return jsonify({'message': 'Invalid Authorization header format'}), 401
            
        payload = decode_jwt(token)
        if not payload:
            return jsonify({'message': 'Session expired or invalid token. Please log in again.'}), 401
            
        sub_str = str(payload['sub'])
        user = None
        try:
            user = db.users.find_one({'_id': ObjectId(sub_str)})
        except Exception:
            pass
        if not user:
            user = db.users.find_one({'_id': sub_str})

        if not user:
            return jsonify({'message': 'User account not found or deactivated'}), 401

        # Security Requirement: Instant Account Status Enforcement
        if user.get('status') == 'Inactive':
            return jsonify({'message': 'Your account has been disabled or is inactive. Access denied.'}), 403
            
        # Clean sensitive details like password hash
        user['id'] = str(user['_id'])
        user['_id'] = str(user['_id'])
        if 'password' in user:
            del user['password']
            
        g.user = user
        return f(*args, **kwargs)
    return decorated

def admin_required(f):
    """Decorator to require admin role on endpoints."""
    @wraps(f)
    @login_required
    def decorated(*args, **kwargs):
        if g.user.get('role') != 'admin':
            return jsonify({'message': 'Access Denied (403 Forbidden): Admin privileges required to access this resource.'}), 403
        return f(*args, **kwargs)
    return decorated

def employee_required(f):
    """Decorator to require employee or admin role on endpoints."""
    @wraps(f)
    @login_required
    def decorated(*args, **kwargs):
        if g.user.get('role') not in ['employee', 'admin']:
            return jsonify({'message': 'Access Denied (403 Forbidden): Employee privileges required.'}), 403
        return f(*args, **kwargs)
    return decorated
