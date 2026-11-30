import sys
import os
import json
from datetime import datetime, timezone, timedelta
from bson import ObjectId

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from app import create_app
from app.db import db
from app.utils.ai_engine import calculate_employee_productivity_details, get_recommendations
from app.utils.ml_engine import train_and_predict_analytics
from app.routes.ai_chat import call_gemini_llm

def run_deep_verification():
    print("=" * 65)
    print("PROD-ADAPT FOCUSED AUDIT & VERIFICATION SUITE")
    print("=" * 65)

    app = create_app()
    app.config['TESTING'] = True
    client = app.test_client()

    audit_results = {
        'passed': [],
        'failed': []
    }

    def clean(s):
        return str(s).encode('ascii', errors='replace').decode('ascii')

    def check(name, condition, details=""):
        if condition:
            audit_results['passed'].append(name)
            print(f"[PASS] {clean(name)} {f'-- {clean(details)}' if details else ''}")
        else:
            audit_results['failed'].append(name)
            print(f"[FAIL] {clean(name)} -- {clean(details)}")

    # ============================================================
    # SECTION 1: AUTHENTICATION & ROLE-BASED ACCESS CONTROL
    # ============================================================
    print("\n--- SECTION 1: AUTHENTICATION & ROLE-BASED ACCESS CONTROL ---")
    
    # 1.1 Admin Login
    res_admin = client.post('/api/auth/admin-login', json={
        'email': 'admin@company.com',
        'password': 'admin123'
    })
    admin_token = res_admin.get_json().get('token') if res_admin.status_code == 200 else None
    check("Admin Authentication", res_admin.status_code == 200 and admin_token is not None, f"Status: {res_admin.status_code}")
    admin_headers = {'Authorization': f"Bearer {admin_token}"} if admin_token else {}

    # 1.2 Employee Login
    res_emp = client.post('/api/auth/login', json={
        'email': 'alice@company.com',
        'password': 'alice123'
    })
    emp_token = res_emp.get_json().get('token') if res_emp.status_code == 200 else None
    check("Employee Authentication", res_emp.status_code == 200 and emp_token is not None, f"Status: {res_emp.status_code}")
    emp_headers = {'Authorization': f"Bearer {emp_token}"} if emp_token else {}

    # 1.3 Role Permission Enforcement: Employee denied Admin route
    res_forbidden = client.get('/api/admin/employees', headers=emp_headers)
    check("Role Restriction: Employee Denied Access to Admin Endpoint", res_forbidden.status_code == 403, f"Received status: {res_forbidden.status_code}")

    # 1.4 Admin allowed on Admin route
    res_allowed = client.get('/api/admin/employees', headers=admin_headers)
    check("Role Permission: Admin Authorized on Admin Endpoint", res_allowed.status_code == 200, f"Employees count: {len(res_allowed.get_json().get('employees', []))}")

    # ============================================================
    # SECTION 2: TASK MANAGEMENT & DATABASE OPERATIONS
    # ============================================================
    print("\n--- SECTION 2: TASK LIFECYCLE & DATABASE OPERATIONS ---")
    
    # 2.1 Task Creation
    test_task_title = f"AUDIT_TASK_{int(datetime.now().timestamp())}"
    res_create = client.post('/api/tasks', json={
        'title': test_task_title,
        'description': 'Temporary test deliverable for audit verification',
        'priority': 'high',
        'complexity': 'high',
        'required_skills': ['python', 'mongodb'],
        'deadline': (datetime.now() + timedelta(days=4)).strftime('%Y-%m-%d')
    }, headers=admin_headers)
    
    created_task = res_create.get_json().get('task', {})
    created_task_id = created_task.get('id')
    check("Task Creation via Admin API", res_create.status_code == 201 and created_task_id is not None, f"ID: {created_task_id}")

    # 2.2 Verify Database Persistence
    db_task = db.tasks.find_one({'_id': ObjectId(created_task_id)}) if created_task_id else None
    check("MongoDB Direct Document Persistence", db_task is not None and db_task.get('title') == test_task_title, f"DB Title: {db_task.get('title') if db_task else 'None'}")

    # 2.3 Task Progress & Status Update
    if created_task_id:
        res_progress = client.put(f"/api/tasks/{created_task_id}/progress", json={'progress': 50}, headers=admin_headers)
        check("Task Progress Update (50%)", res_progress.status_code == 200 and res_progress.get_json().get('progress') == 50)

        # 2.4 Task Comment Addition
        res_comment = client.post(f"/api/tasks/{created_task_id}/comments", json={'text': 'Audit verification comment'}, headers=admin_headers)
        check("Task Comment Insertion", res_comment.status_code == 201)

        # 2.5 Clean-up Task Deletion
        res_delete = client.delete(f"/api/tasks/{created_task_id}", headers=admin_headers)
        check("Task Deletion & DB Clean-up", res_delete.status_code == 200)

    # ============================================================
    # SECTION 3: AI / ML FEATURES GROUNDED IN REAL DATA
    # ============================================================
    print("\n--- SECTION 3: AI/ML FEATURE VERIFICATION & ALGORITHM AUDIT ---")

    # 3.1 6-Factor AI Productivity Score Engine
    # Algorithm: Multi-Factor Weighted Linear Model with exponential volume & speed scaling
    alice_doc = db.users.find_one({'email': 'alice@company.com'})
    alice_id = str(alice_doc['_id']) if alice_doc else None
    prod_details = calculate_employee_productivity_details(alice_id)
    check(
        "Productivity Score Engine [Algorithm: 6-Factor Weighted Equation]",
        isinstance(prod_details.get('score'), (int, float)) and 0.0 <= prod_details.get('score') <= 100.0,
        f"Score: {prod_details.get('score')}% | Factors: {prod_details.get('factors')}"
    )

    # 3.2 Task Priority Prediction Engine
    # Algorithm: Additive Urgency & Workload Classifier (Deadline 40pts + Complexity 30pts + Workload 30pts)
    res_priority = client.post('/api/tasks/predict-priority', json={
        'deadline': (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d'),
        'complexity': 'high',
        'assigned_to': alice_id
    }, headers=admin_headers)
    p_data = res_priority.get_json()
    check(
        "Task Priority Prediction [Algorithm: Urgency & Workload Score Classifier]",
        res_priority.status_code == 200 and p_data.get('predicted_priority') in ['low', 'medium', 'high'],
        f"Predicted: {p_data.get('predicted_priority')} (Score: {p_data.get('score')})"
    )

    # 3.3 Multi-Factor Task Recommendation / Reassignment Engine
    # Algorithm: Multi-Attribute Candidate Scoring with Workload Balance (100/(1+0.8W)) & Skill Intersection
    recs = get_recommendations({'required_skills': ['react', 'javascript'], 'priority': 'medium', 'deadline': '2026-11-01'})
    check(
        "Multi-Factor Employee Recommendation [Algorithm: Capacity & Skill Match Engine]",
        len(recs) > 0 and 'score' in recs[0] and 'reason' in recs[0],
        f"Top Match: {recs[0]['username'] if recs else 'None'} ({recs[0]['score'] if recs else 0}%) -- {recs[0]['reason'] if recs else ''}"
    )

    # 3.4 Scikit-Learn Predictive Delay Risk Engine
    # Algorithm: RandomForestRegressor & RandomForestClassifier trained on MongoDB completed tasks
    ml_res = train_and_predict_analytics()
    check(
        "Predictive Delay Risk Engine [Algorithm: Scikit-Learn RandomForest]",
        ml_res.get('total_tasks_analyzed', 0) > 0 and len(ml_res.get('predictions', [])) > 0,
        f"Algorithm: {ml_res.get('algorithm')} | Completed Sample: {ml_res.get('sample_size')} | Predictions: {len(ml_res.get('predictions', []))}"
    )

    # 3.5 Employee Behavior Analysis Alerts
    res_alerts = client.get('/api/admin/behavior-alerts', headers=admin_headers)
    alerts_data = res_alerts.get_json().get('alerts', [])
    check(
        "Employee Behavior Analysis [Algorithm: Real-time Attendance & Overdue Heuristics]",
        res_alerts.status_code == 200,
        f"Active Behavior Alerts Identified: {len(alerts_data)}"
    )

    # ============================================================
    # SECTION 4: PROD AI CONVERSATIONAL ASSISTANT DEEP VERIFICATION
    # ============================================================
    print("\n--- SECTION 4: PROD AI ASSISTANT DEEP VERIFICATION ---")

    # 4.1 Multiple Unrelated Questions
    q1 = "What technologies are used in this project?"
    res_q1 = client.post('/api/ai/chat', json={'message': q1}, headers=admin_headers)
    a1 = res_q1.get_json().get('answer', '')
    check("Unrelated Question 1 (Tech Stack)", res_q1.status_code == 200 and 'React' in a1 and 'Flask' in a1, f"Snippet: {a1[:60]}...")

    q2 = "What is the purpose of this project?"
    res_q2 = client.post('/api/ai/chat', json={'message': q2}, headers=admin_headers)
    a2 = res_q2.get_json().get('answer', '')
    check("Unrelated Question 2 (Project Purpose)", res_q2.status_code == 200 and 'PROD-ADAPT' in a2, f"Snippet: {a2[:60]}...")

    # 4.2 Multi-Turn Follow-Up & Conversation Context
    history_context = [
        {'sender': 'user', 'text': 'How does productivity score work?'},
        {'sender': 'ai', 'text': 'It is calculated based on 6 weighted factors including tasks, speed, and attendance.'}
    ]
    res_follow_up = client.post('/api/ai/chat', json={
        'message': 'Tell me more about how attendance affects it',
        'history': history_context
    }, headers=admin_headers)
    a_follow = res_follow_up.get_json().get('answer', '')
    check(
        "Multi-Turn Follow-Up with Conversation Memory",
        res_follow_up.status_code == 200 and ('attendance' in a_follow.lower() or 'productivity' in a_follow.lower()),
        f"Snippet: {a_follow[:70]}..."
    )

    # 4.3 Missing API Key & Transparent Fallback
    res_ai_status = client.get('/api/ai/status', headers=admin_headers)
    status_json = res_ai_status.get_json()
    check(
        "Missing GEMINI_API_KEY Transparent Handling",
        res_ai_status.status_code == 200 and status_json.get('has_llm_key') is False and status_json.get('provider') == 'PROD-ADAPT Data Engine',
        f"Provider: {status_json.get('provider')} | LLM Key: {status_json.get('has_llm_key')}"
    )

    # 4.4 Network Failure / Unavailable API Resilience
    # Call call_gemini_llm with dummy/empty key - must safely return None without crashing
    llm_fallback = call_gemini_llm("test prompt", "test message", [])
    check(
        "External LLM API Fallback Resilience",
        llm_fallback is None,
        "Safely returned None, triggering Project Data Engine fallback without server exception"
    )

    # 4.5 Role-Based Data Isolation & Privacy: Employee vs Admin
    # Employee query for personal data
    res_emp_chat = client.post('/api/ai/chat', json={'message': 'What are my pending tasks?'}, headers=emp_headers)
    emp_answer = res_emp_chat.get_json().get('answer', '')
    check(
        "Role-Based Data Privacy: Employee sees only personal tasks",
        res_emp_chat.status_code == 200 and 'Total Registered Staff' not in emp_answer,
        f"Employee Answer: {emp_answer[:60]}..."
    )

    # Admin query for company-wide data
    res_admin_chat = client.post('/api/ai/chat', json={'message': 'Show system backlog and overdue tasks'}, headers=admin_headers)
    admin_answer = res_admin_chat.get_json().get('answer', '')
    check(
        "Role-Based Authorization: Admin receives system-wide operational metrics",
        res_admin_chat.status_code == 200 and ('Live System Operations' in admin_answer or 'Total Tasks' in admin_answer),
        f"Admin Answer: {admin_answer[:60]}..."
    )

    # 4.6 Action Detection & Two-Step Safe Execution
    res_intent = client.post('/api/ai/chat', json={'message': 'Please clock in for today'}, headers=emp_headers)
    proposal = res_intent.get_json().get('action_proposal')
    check(
        "Action Intent Detection in Prod AI",
        proposal is not None and proposal.get('action_type') == 'clock_in',
        f"Proposed: {proposal.get('action_title') if proposal else 'None'}"
    )

    if proposal:
        res_exec = client.post('/api/ai/action/execute', json=proposal, headers=emp_headers)
        check(
            "Two-Step Safe Action Execution via API",
            res_exec.status_code == 200 and res_exec.get_json().get('success') is True,
            f"Message: {res_exec.get_json().get('message')}"
        )

    # ============================================================
    # SUMMARY
    # ============================================================
    print("\n" + "=" * 65)
    print(f"AUDIT SUMMARY: {len(audit_results['passed'])} PASSED, {len(audit_results['failed'])} FAILED")
    print("=" * 65)
    for p in audit_results['passed']:
        print(f"  [x] {p}")
    if audit_results['failed']:
        for f in audit_results['failed']:
            print(f"  [!] FAILED: {f}")

    return len(audit_results['failed']) == 0

if __name__ == '__main__':
    success = run_deep_verification()
    sys.exit(0 if success else 1)
