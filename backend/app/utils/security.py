import re
import html
from datetime import datetime, timezone
from flask import request, jsonify, g
from app.db import db

# In-Memory Rate Limiter Store
RATE_LIMIT_STORE = {}

def sanitize_nosql_input(data, parent_key=None):
    """
    Recursively neutralizes NoSQL injection payloads by stripping 
    dictionary keys that start with '$' (e.g. $ne, $gt, $where, $expr).
    Protects password and credential fields from XSS transformation corruption.
    """
    if isinstance(data, dict):
        clean_dict = {}
        for k, v in data.items():
            if isinstance(k, str) and k.startswith('$'):
                clean_key = k.lstrip('$')
                clean_dict[clean_key] = sanitize_nosql_input(v, parent_key=clean_key)
            else:
                clean_dict[k] = sanitize_nosql_input(v, parent_key=k)
        return clean_dict
    elif isinstance(data, list):
        return [sanitize_nosql_input(item, parent_key=parent_key) for item in data]
    elif isinstance(data, str):
        # Do NOT mutate or trim raw password/credential values
        sensitive_keys = {'password', 'confirm_password', 'old_password', 'new_password', 'credential', 'token', 'id_token'}
        if parent_key and parent_key.lower() in sensitive_keys:
            return data
        return sanitize_xss_string(data)
    return data


def sanitize_xss_string(s):
    """
    Strips script tags and dangerous HTML attributes to prevent XSS attacks.
    """
    if not isinstance(s, str):
        return s
    
    # Strip script, iframe, embed, object, and style tags
    clean = re.sub(r'<(script|iframe|embed|object|style)[^>]*>.*?</\1>', '', s, flags=re.IGNORECASE | re.DOTALL)
    # Strip inline event handlers (e.g., onload=, onerror=, onclick=)
    clean = re.sub(r'on[a-z]+\s*=\s*["\'][^"\']*["\']', '', clean, flags=re.IGNORECASE)
    # Strip javascript: protocol URIs
    clean = re.sub(r'javascript:\s*', '', clean, flags=re.IGNORECASE)
    
    return clean.strip()


def apply_security_headers(response):
    """
    Injects production-grade HTTP security headers for HTTPS & XSS/Clickjacking protection.
    """
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'DENY'
    response.headers['X-XSS-Protection'] = '1; mode=block'
    response.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
    response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    response.headers['Content-Security-Policy'] = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' https://fonts.gstatic.com; connect-src 'self' https: wss:; img-src 'self' data: https:;"
    return response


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


def is_rate_limited(endpoint_key, max_requests=100, window_seconds=60):
    """
    IP-Based Rate Limiting check.
    Enforces maximum requests within sliding window seconds per IP.
    """
    ip = get_client_ip()
    key = f"{ip}:{endpoint_key}"
    now = datetime.now(timezone.utc).timestamp()

    if key not in RATE_LIMIT_STORE:
        RATE_LIMIT_STORE[key] = []

    # Clean old timestamps
    timestamps = [t for t in RATE_LIMIT_STORE[key] if now - t < window_seconds]
    RATE_LIMIT_STORE[key] = timestamps

    if len(timestamps) >= max_requests:
        return True

    RATE_LIMIT_STORE[key].append(now)
    return False


def log_security_error(event_type, details):
    """Logs security violation events into db.security_logs."""
    now = datetime.now(timezone.utc)
    log_doc = {
        'event_type': event_type,
        'details': details,
        'ip_address': get_client_ip(),
        'user_id': str(g.user['id']) if hasattr(g, 'user') and g.user else 'anonymous',
        'timestamp': now
    }
    try:
        db.security_logs.insert_one(log_doc)
    except Exception as e:
        print(f"Failed to log security error: {e}")
