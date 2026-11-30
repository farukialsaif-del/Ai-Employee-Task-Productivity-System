from flask import Flask, jsonify
from flask_cors import CORS
from app.config import Config
from app.db import db
from app.utils.auth_helpers import hash_password
from bson import ObjectId
from app.socket import socketio

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # Initialize SocketIO
    socketio.init_app(app)

    # Enable CORS for configured frontend origins
    CORS(app, resources={r"/api/*": {"origins": app.config.get("ALLOWED_ORIGINS", "*")}})

    # Import blueprints
    from app.routes.auth import auth_bp
    from app.routes.admin import admin_bp
    from app.routes.tasks import tasks_bp
    from app.routes.analytics import analytics_bp
    from app.routes.reports import reports_bp
    from app.routes.attendance import attendance_bp
    from app.routes.leaves import leaves_bp
    from app.routes.audit import audit_bp
    from app.routes.settings import settings_bp
    from app.routes.backup import backup_bp
    from app.routes.search import search_bp
    from app.routes.ai_chat import ai_chat_bp

    # Register blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(tasks_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(attendance_bp)
    app.register_blueprint(leaves_bp)
    app.register_blueprint(audit_bp)
    app.register_blueprint(settings_bp)
    app.register_blueprint(backup_bp)
    app.register_blueprint(search_bp)
    app.register_blueprint(ai_chat_bp)

    # Health check route
    @app.route('/', methods=['GET'])
    def root():
        return jsonify({'status': 'online', 'app': 'Employee Task System API'}), 200

    @app.route('/api/status', methods=['GET'])
    def status():
        return jsonify({
            'status': 'online',
            'database': 'connected' if db is not None else 'offline',
            'app': 'AI-Driven Employee Task System API'
        }), 200

    # 1. Security Hook: Before Request (Rate Limiting & NoSQL Sanitization)
    from app.utils.security import apply_security_headers, is_rate_limited, sanitize_nosql_input, log_security_error
    from flask import request

    @app.before_request
    def security_before_request():
        if request.method == 'OPTIONS':
            return

        path = request.path
        
        # Enforce strict rate limiting on Auth Login endpoints (100 requests / minute)
        if '/login' in path or '/admin-login' in path:
            if is_rate_limited('login_attempts', max_requests=100, window_seconds=60):
                log_security_error('Rate Limit Exceeded', f"Login rate limit hit on {path}")
                return jsonify({'message': 'Too many login attempts. Please wait 1 minute before trying again.'}), 429

        # Enforce global API rate limit (1000 requests / minute)
        if is_rate_limited('global_api', max_requests=1000, window_seconds=60):
            return jsonify({'message': 'Too many requests. Rate limit exceeded.'}), 429

        # Neutralize NoSQL Injection payload operators in JSON input body
        if request.is_json and request.get_json():
            try:
                data = request.get_json()
                request._cached_json = (sanitize_nosql_input(data), request._cached_json[1])
            except Exception:
                pass

    # 2. Security Hook: After Request (Inject Production-Ready HTTPS & Security Headers)
    @app.after_request
    def security_after_request(response):
        return apply_security_headers(response)

    # 3. Global Error Handler Masking Internal Tracebacks
    @app.errorhandler(Exception)
    def handle_global_exception(e):
        from werkzeug.exceptions import HTTPException
        if isinstance(e, HTTPException):
            return jsonify({'message': e.description}), e.code
        log_security_error('Unhandled Server Exception', str(e))
        # Mask raw server stack traces in production
        return jsonify({'message': 'An internal error occurred. Please try again later.'}), 500

    # Setup database seeds (Ensure Permanent Admin & Employee Accounts Always Exist)
    @app.before_request
    def seed_database():
        if getattr(app, '_db_seeded', False):
            return
        
        try:
            from datetime import datetime, timezone, timedelta
            now = datetime.now(timezone.utc)

            # 0. Guarantee Required Test Accounts (Inserted only if missing to preserve user password updates)
            if not db.users.find_one({'email': 'admin@test.com'}):
                db.users.insert_one({
                    'username': 'admin@test.com',
                    'fullname': 'Test Administrator',
                    'email': 'admin@test.com',
                    'password': hash_password('Admin@12345'),
                    'phone': '+1 (555) 000-0001',
                    'profile_pic': '',
                    'role': 'admin',
                    'department': 'Administration',
                    'position': 'System Administrator',
                    'email_verified': True,
                    'status': 'Active',
                    'created_at': now - timedelta(days=30),
                    'reset_token': None,
                    'reset_token_exp': None
                })
                print("[TEST SEED] Admin test account 'admin@test.com' / 'Admin@12345' created.")

            if not db.users.find_one({'email': 'employee@test.com'}):
                db.users.insert_one({
                    'username': 'employee@test.com',
                    'fullname': 'Test Employee',
                    'email': 'employee@test.com',
                    'password': hash_password('Employee@12345'),
                    'phone': '+1 (555) 000-0002',
                    'profile_pic': '',
                    'role': 'employee',
                    'department': 'Engineering',
                    'position': 'Software Engineer',
                    'skills': ['react', 'python', 'flask', 'mongodb'],
                    'productivity_score': 0.88,
                    'email_verified': True,
                    'status': 'Active',
                    'created_at': now - timedelta(days=20),
                    'reset_token': None,
                    'reset_token_exp': None
                })
                print("[TEST SEED] Employee test account 'employee@test.com' / 'Employee@12345' created.")

            # 1. Guarantee Permanent Default Admin Account (Inserted only if missing)
            if not db.users.find_one({'email': 'admin@company.com'}):
                db.users.insert_one({
                    'username': 'admin',
                    'fullname': 'System Administrator',
                    'email': 'admin@company.com',
                    'password': hash_password('admin123'),
                    'phone': '+1 (555) 019-0000',
                    'profile_pic': '',
                    'role': 'admin',
                    'department': 'Administration',
                    'position': 'System Administrator',
                    'email_verified': True,
                    'status': 'Active',
                    'created_at': now - timedelta(days=30),
                    'reset_token': None,
                    'reset_token_exp': None
                })
                print("[PERMANENT SEED] Admin account 'admin@company.com' / 'admin123' created.")

            # 1. Guarantee Permanent Default Admin Account (Inserted only if missing, repaired if needed)
            admin2_user = db.users.find_one({'email': 'admin2@company.com'})
            if not admin2_user:
                res_a2 = db.users.insert_one({
                    'username': 'admin2company',
                    'fullname': 'System Administrator',
                    'email': 'admin2@company.com',
                    'password': hash_password('admin123'),
                    'phone': '+1 (555) 019-0000',
                    'profile_pic': '',
                    'role': 'admin',
                    'department': 'Administration',
                    'position': 'System Administrator',
                    'email_verified': True,
                    'status': 'Active',
                    'created_at': now - timedelta(days=30),
                    'reset_token': None,
                    'reset_token_exp': None
                })
                a2_id = str(res_a2.inserted_id)
                emp_id = f"EMP-{a2_id[-6:].upper()}"
                db.users.update_one({'_id': res_a2.inserted_id}, {'$set': {'emp_id': emp_id, 'employee_id': emp_id}})
                print("[PERMANENT SEED] Admin account 'admin2@company.com' / 'admin123' created.")
            else:
                from app.utils.auth_helpers import check_password
                if not check_password(admin2_user.get('password', ''), 'admin123') or admin2_user.get('role') != 'admin' or admin2_user.get('status') != 'Active':
                    db.users.update_one({'_id': admin2_user['_id']}, {'$set': {
                        'password': hash_password('admin123'),
                        'role': 'admin',
                        'status': 'Active'
                    }})
                    print("[PERMANENT SEED] Admin account 'admin2@company.com' password/role verified & repaired.")

            # 2. Guarantee Permanent Default Employee Account - Alice (Inserted only if missing, repaired if needed)
            alice_user = db.users.find_one({'email': 'alice@company.com'})
            if not alice_user:
                res_al = db.users.insert_one({
                    'username': 'alice',
                    'fullname': 'Alice Smith',
                    'email': 'alice@company.com',
                    'password': hash_password('alice123'),
                    'phone': '+1 (555) 019-0001',
                    'profile_pic': '',
                    'role': 'employee',
                    'department': 'Engineering',
                    'position': 'Frontend Developer',
                    'skills': ['react', 'javascript', 'css', 'html', 'git'],
                    'productivity_score': 0.85,
                    'email_verified': True,
                    'status': 'Active',
                    'created_at': now - timedelta(days=20),
                    'reset_token': None,
                    'reset_token_exp': None
                })
                al_id = str(res_al.inserted_id)
                emp_id = f"EMP-{al_id[-6:].upper()}"
                db.users.update_one({'_id': res_al.inserted_id}, {'$set': {'emp_id': emp_id, 'employee_id': emp_id}})
                print("[PERMANENT SEED] Employee account 'alice@company.com' / 'alice123' created.")
            else:
                from app.utils.auth_helpers import check_password
                if not check_password(alice_user.get('password', ''), 'alice123') or alice_user.get('role') != 'employee' or alice_user.get('status') != 'Active':
                    db.users.update_one({'_id': alice_user['_id']}, {'$set': {
                        'password': hash_password('alice123'),
                        'role': 'employee',
                        'status': 'Active'
                    }})
                    print("[PERMANENT SEED] Employee account 'alice@company.com' password/role verified & repaired.")

            # Ensure all users in MongoDB have permanent emp_id & employee_id set
            users_without_emp = list(db.users.find({'$or': [{'emp_id': {'$exists': False}}, {'emp_id': None}, {'emp_id': ''}]}))
            for u in users_without_emp:
                u_id_str = str(u['_id'])
                generated_emp_id = f"EMP-{u_id_str[-6:].upper()}"
                db.users.update_one({'_id': u['_id']}, {'$set': {'emp_id': generated_emp_id, 'employee_id': generated_emp_id}})

            # 3. Seed additional employee accounts if missing (Bob, Charlie)
            if not db.users.find_one({'email': 'bob@company.com'}):
                emp_list = [
                    {
                        'username': 'bob',
                        'fullname': 'Bob Johnson',
                        'email': 'bob@company.com',
                        'password': hash_password('employee123'),
                        'phone': '+1 (555) 019-0002',
                        'profile_pic': '',
                        'role': 'employee',
                        'department': 'Engineering',
                        'position': 'Backend Developer',
                        'skills': ['python', 'flask', 'mongodb', 'sql', 'docker'],
                        'productivity_score': 0.92,
                        'email_verified': True,
                        'status': 'Active',
                        'created_at': now - timedelta(days=20),
                        'reset_token': None,
                        'reset_token_exp': None
                    },
                    {
                        'username': 'charlie',
                        'fullname': 'Charlie Brown',
                        'email': 'charlie@company.com',
                        'password': hash_password('employee123'),
                        'phone': '+1 (555) 019-0003',
                        'profile_pic': '',
                        'role': 'employee',
                        'department': 'Product',
                        'position': 'Fullstack Developer',
                        'skills': ['python', 'react', 'flask', 'javascript'],
                        'productivity_score': 0.74,
                        'email_verified': True,
                        'status': 'Active',
                        'created_at': now - timedelta(days=20),
                        'reset_token': None,
                        'reset_token_exp': None
                    }
                ]
                inserted_users = db.users.insert_many(emp_list)
                emp_ids = [str(uid) for uid in inserted_users.inserted_ids]
                
                # Seed Initial Tasks for analytics
                task_list = [
                    {
                        'title': 'Implement Frontend Auth Layouts',
                        'description': 'Create login, register, and reset screens with glassmorphism CSS styling.',
                        'assigned_to': emp_ids[0], # Bob
                        'deadline': (now + timedelta(days=2)).strftime('%Y-%m-%d'),
                        'priority': 'high',
                        'required_skills': ['react', 'css', 'javascript'],
                        'status': 'accepted',
                        'progress': 45,
                        'rejection_reason': None,
                        'created_at': now - timedelta(days=3),
                        'updated_at': now - timedelta(days=1)
                    },
                    {
                        'title': 'Optimize CSS Transitions',
                        'description': 'Refine hover animations and keyframes across global buttons and forms.',
                        'assigned_to': emp_ids[0], # Bob
                        'deadline': (now - timedelta(days=2)).strftime('%Y-%m-%d'),
                        'priority': 'low',
                        'required_skills': ['css', 'html'],
                        'status': 'completed',
                        'progress': 100,
                        'rejection_reason': None,
                        'created_at': now - timedelta(days=5),
                        'updated_at': now - timedelta(days=2)
                    },
                    {
                        'title': 'Setup MongoDB Client Scaffolding',
                        'description': 'Configure PyMongo connections and database seed actions.',
                        'assigned_to': emp_ids[1], # Charlie
                        'deadline': (now - timedelta(days=1)).strftime('%Y-%m-%d'),
                        'priority': 'medium',
                        'required_skills': ['python', 'mongodb'],
                        'status': 'completed',
                        'progress': 100,
                        'rejection_reason': None,
                        'created_at': now - timedelta(days=4),
                        'updated_at': now - timedelta(days=1)
                    }
                ]
                db.tasks.insert_many(task_list)
                print("[PERMANENT SEED] Default employee accounts ensured in database.")
                
        except Exception as e:
            print(f"Error seeding database: {e}")
            
        app._db_seeded = True

    # Global Error Handlers
    @app.errorhandler(404)
    def page_not_found(e):
        return jsonify({'message': 'Endpoint not found'}), 404

    @app.errorhandler(500)
    def internal_server_error(e):
        return jsonify({'message': 'Internal Server Error'}), 500

    return app
