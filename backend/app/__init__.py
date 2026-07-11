from flask import Flask, jsonify
from flask_cors import CORS
from app.config import Config
from app.db import db
from app.utils.auth_helpers import hash_password
from bson import ObjectId

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # Enable CORS
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    # Import blueprints
    from app.routes.auth import auth_bp
    from app.routes.admin import admin_bp
    from app.routes.tasks import tasks_bp
    from app.routes.analytics import analytics_bp

    # Register blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(tasks_bp)
    app.register_blueprint(analytics_bp)

    # Health check route
    @app.route('/api/status', methods=['GET'])
    def status():
        return jsonify({
            'status': 'online',
            'database': 'connected' if db is not None else 'offline',
            'app': 'AI-Driven Employee Task System API'
        }), 200

    # Setup database seeds (Create default Admin & test data if empty)
    @app.before_request
    def seed_database():
        if getattr(app, '_db_seeded', False):
            return
        
        try:
            admin_exists = db.users.find_one({'role': 'admin'})
            if not admin_exists:
                # 1. Seed Admin
                from datetime import datetime, timezone, timedelta
                now = datetime.now(timezone.utc)
                
                default_admin = {
                    'username': 'admin',
                    'email': 'admin@company.com',
                    'password': hash_password('admin123'),
                    'role': 'admin',
                    'department': 'Administration',
                    'position': 'System Administrator',
                    'skills': ['management', 'devops', 'security'],
                    'productivity_score': 0.95,
                    'created_at': now,
                    'reset_token': None,
                    'reset_token_exp': None
                }
                db.users.insert_one(default_admin)
                
                # 2. Seed Employees
                emp_list = [
                    {
                        'username': 'alice',
                        'email': 'alice@company.com',
                        'password': hash_password('employee123'),
                        'role': 'employee',
                        'department': 'Engineering',
                        'position': 'Frontend Developer',
                        'skills': ['react', 'javascript', 'css', 'html', 'git'],
                        'productivity_score': 0.85,
                        'created_at': now - timedelta(days=20),
                        'reset_token': None,
                        'reset_token_exp': None
                    },
                    {
                        'username': 'bob',
                        'email': 'bob@company.com',
                        'password': hash_password('employee123'),
                        'role': 'employee',
                        'department': 'Engineering',
                        'position': 'Backend Developer',
                        'skills': ['python', 'flask', 'mongodb', 'sql', 'docker'],
                        'productivity_score': 0.92,
                        'created_at': now - timedelta(days=20),
                        'reset_token': None,
                        'reset_token_exp': None
                    },
                    {
                        'username': 'charlie',
                        'email': 'charlie@company.com',
                        'password': hash_password('employee123'),
                        'role': 'employee',
                        'department': 'Product',
                        'position': 'Fullstack Developer',
                        'skills': ['python', 'react', 'flask', 'javascript'],
                        'productivity_score': 0.74,
                        'created_at': now - timedelta(days=20),
                        'reset_token': None,
                        'reset_token_exp': None
                    }
                ]
                inserted_users = db.users.insert_many(emp_list)
                emp_ids = [str(uid) for uid in inserted_users.inserted_ids]
                
                # 3. Seed Mock Tasks for analytics charting
                # Alice: 1 completed, 1 accepted
                # Bob: 2 completed, 1 pending
                # Charlie: 1 completed, 1 rejected
                task_list = [
                    {
                        'title': 'Implement Frontend Auth Layouts',
                        'description': 'Create login, register, and reset screens with glassmorphism CSS styling.',
                        'assigned_to': emp_ids[0], # Alice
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
                        'assigned_to': emp_ids[0], # Alice
                        'deadline': (now - timedelta(days=2)).strftime('%Y-%m-%d'),
                        'priority': 'low',
                        'required_skills': ['css', 'html'],
                        'status': 'completed',
                        'progress': 100,
                        'rejection_reason': None,
                        'created_at': now - timedelta(days=5),
                        'updated_at': now - timedelta(days=2) # Completed 2 days ago
                    },
                    {
                        'title': 'Setup MongoDB Client Scaffolding',
                        'description': 'Configure PyMongo connections and database seed actions.',
                        'assigned_to': emp_ids[1], # Bob
                        'deadline': (now - timedelta(days=1)).strftime('%Y-%m-%d'),
                        'priority': 'medium',
                        'required_skills': ['python', 'mongodb'],
                        'status': 'completed',
                        'progress': 100,
                        'rejection_reason': None,
                        'created_at': now - timedelta(days=4),
                        'updated_at': now - timedelta(days=1) # Completed 1 day ago
                    },
                    {
                        'title': 'Implement JWT Decoding Decorators',
                        'description': 'Protect REST endpoints with Authorization bearer checks.',
                        'assigned_to': emp_ids[1], # Bob
                        'deadline': (now - timedelta(days=3)).strftime('%Y-%m-%d'),
                        'priority': 'high',
                        'required_skills': ['python', 'flask'],
                        'status': 'completed',
                        'progress': 100,
                        'rejection_reason': None,
                        'created_at': now - timedelta(days=6),
                        'updated_at': now - timedelta(days=3) # Completed 3 days ago
                    },
                    {
                        'title': 'Deploy Docker Containers',
                        'description': 'Scaffold Dockerfile and docker-compose configurations.',
                        'assigned_to': emp_ids[1], # Bob
                        'deadline': (now + timedelta(days=6)).strftime('%Y-%m-%d'),
                        'priority': 'medium',
                        'required_skills': ['docker'],
                        'status': 'pending',
                        'progress': 0,
                        'rejection_reason': None,
                        'created_at': now - timedelta(days=1),
                        'updated_at': now - timedelta(days=1)
                    },
                    {
                        'title': 'Integrate Search Bar API',
                        'description': 'Connect real-time debounce fields to filter employee listings.',
                        'assigned_to': emp_ids[2], # Charlie
                        'deadline': (now - timedelta(days=1)).strftime('%Y-%m-%d'),
                        'priority': 'medium',
                        'required_skills': ['react', 'flask'],
                        'status': 'completed',
                        'progress': 100,
                        'rejection_reason': None,
                        'created_at': now - timedelta(days=4),
                        'updated_at': now - timedelta(days=1) # Completed 1 day ago
                    },
                    {
                        'title': 'Setup SMTP Email Server Configs',
                        'description': 'Establish connection weights for automated password reset dispatch.',
                        'assigned_to': emp_ids[2], # Charlie
                        'deadline': (now + timedelta(days=1)).strftime('%Y-%m-%d'),
                        'priority': 'high',
                        'required_skills': ['python'],
                        'status': 'rejected',
                        'progress': 0,
                        'rejection_reason': 'SMTP server credentials are not provisioned in local environment variables.',
                        'created_at': now - timedelta(days=2),
                        'updated_at': now - timedelta(days=1)
                    }
                ]
                db.tasks.insert_many(task_list)
                
                print("\n" + "*"*80)
                print("SEED DATABASE SUCCESSFUL:")
                print("1. Seed Admin: admin@company.com / admin123")
                print("2. Seed Employee Alice: alice@company.com / employee123")
                print("3. Seed Employee Bob: bob@company.com / employee123")
                print("4. Seed Employee Charlie: charlie@company.com / employee123")
                print("Seeded 7 mock tasks for immediate charting analytics testing.")
                print("*"*80 + "\n")
                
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
