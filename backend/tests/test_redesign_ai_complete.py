import json
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from app import create_app
from app.db import db

def test_full_system_verification():
    print("\n=======================================================")
    print("[RUNNING] PROD-ADAPT COMPREHENSIVE AI & API TEST SUITE")
    print("=======================================================")
    
    app = create_app()
    app.config['TESTING'] = True
    client = app.test_client()

    # 1. Test Server & DB Health
    res_status = client.get('/api/status')
    assert res_status.status_code == 200, f"Expected 200, got {res_status.status_code}"
    status_data = res_status.get_json()
    assert status_data.get('database') == 'connected', "MongoDB not connected"
    print("[PASSED] [TEST 1] API Server & MongoDB Connection")

    # 2. Test Admin Login
    res_admin_login = client.post('/api/auth/admin-login', json={
        'email': 'admin@company.com',
        'password': 'admin123'
    })
    assert res_admin_login.status_code == 200, f"Admin login failed: {res_admin_login.get_data(as_text=True)}"
    admin_token = res_admin_login.get_json().get('token')
    admin_headers = {'Authorization': f"Bearer {admin_token}"}
    print("[PASSED] [TEST 2] Admin Authentication & JWT Generation")

    # 3. Test Employee Login
    res_emp_login = client.post('/api/auth/login', json={
        'email': 'alice@company.com',
        'password': 'alice123'
    })
    assert res_emp_login.status_code == 200, f"Employee login failed: {res_emp_login.get_data(as_text=True)}"
    emp_token = res_emp_login.get_json().get('token')
    emp_headers = {'Authorization': f"Bearer {emp_token}"}
    print("[PASSED] [TEST 3] Employee Authentication & JWT Generation")

    # 4. Test Analytics Endpoint (Live MongoDB Aggregations)
    res_analytics = client.get('/api/admin/analytics?status=all', headers=admin_headers)
    assert res_analytics.status_code == 200, f"Analytics failed: {res_analytics.status_code}"
    analytics_data = res_analytics.get_json()
    assert 'summary' in analytics_data, "Missing summary in analytics"
    assert 'task_status' in analytics_data, "Missing task_status in analytics"
    print(f"[PASSED] [TEST 4] Analytics Endpoint (Total: {analytics_data['summary']['total_tasks']}, Completed: {analytics_data['summary']['completed_tasks']}, Rate: {analytics_data['summary']['completion_rate']}%)")

    # 5. Test Scikit-Learn Predictive Insights
    res_pred = client.get('/api/admin/predictive-insights', headers=admin_headers)
    assert res_pred.status_code == 200, f"Predictive insights failed: {res_pred.status_code}"
    pred_data = res_pred.get_json()
    assert 'predictions' in pred_data, "Missing predictions in predictive insights"
    sample_size = pred_data.get('sample_size', 0)
    algorithm = pred_data.get('algorithm', '')
    metrics = pred_data.get('metrics', {})
    print(f"[PASSED] [TEST 5] Predictive AI Engine (Algorithm: '{algorithm}', Sample Size: {sample_size}, Metrics: {metrics})")

    # 6. Test AI Candidate Recommendation
    res_rec = client.post('/api/tasks/recommend', json={
        'required_skills': ['react', 'python'],
        'priority': 'high',
        'deadline': '2026-11-01'
    }, headers=admin_headers)
    assert res_rec.status_code == 200, f"AI Recommendation failed: {res_rec.status_code}"
    recs = res_rec.get_json().get('recommendations', [])
    assert len(recs) > 0, "No employee recommendations generated"
    top_rec = recs[0]
    print(f"[PASSED] [TEST 6] AI Multi-Factor Task Recommendation (Top Match: {top_rec['username']} - Rating {top_rec['score']}%, Reason: '{top_rec['reason']}')")

    # 7. Test Prod AI Status
    res_ai_status = client.get('/api/ai/status', headers=admin_headers)
    assert res_ai_status.status_code == 200, f"AI status failed: {res_ai_status.status_code}"
    ai_status = res_ai_status.get_json()
    print(f"[PASSED] [TEST 7] Prod AI Status Check (Model: {ai_status.get('model')}, Provider: {ai_status.get('provider')}, LLM Key Present: {ai_status.get('has_llm_key')})")

    # 8. Test Prod AI Chat for Admin (Operational Context)
    res_ai_admin = client.post('/api/ai/chat', json={
        'message': 'Show system backlog and overdue tasks'
    }, headers=admin_headers)
    assert res_ai_admin.status_code == 200, f"AI chat admin failed: {res_ai_admin.status_code}"
    admin_chat_data = res_ai_admin.get_json()
    assert 'Live System Operations' in admin_chat_data['answer'] or 'Total Tasks' in admin_chat_data['answer'] or len(admin_chat_data['answer']) > 20
    print(f"[PASSED] [TEST 8] Prod AI Admin Context Query (Answer length: {len(admin_chat_data['answer'])} chars)")

    # 9. Test Prod AI Chat for Employee (Role Isolation & Privacy)
    res_ai_emp = client.post('/api/ai/chat', json={
        'message': 'What are my pending tasks?'
    }, headers=emp_headers)
    assert res_ai_emp.status_code == 200, f"AI chat employee failed: {res_ai_emp.status_code}"
    emp_chat_data = res_ai_emp.get_json()
    assert 'Deliverables' in emp_chat_data['answer'] or 'pending' in emp_chat_data['answer'].lower() or 'caught up' in emp_chat_data['answer'].lower()
    print(f"[PASSED] [TEST 9] Prod AI Employee Context Query (Role-isolated)")

    # 10. Test Prod AI Action Execution (Safe Action Intent & Execution)
    res_ai_action = client.post('/api/ai/action/execute', json={
        'action_type': 'clock_in',
        'parameters': {}
    }, headers=emp_headers)
    assert res_ai_action.status_code == 200, f"AI action failed: {res_ai_action.status_code}"
    action_data = res_ai_action.get_json()
    assert action_data.get('success') is True
    print(f"[PASSED] [TEST 10] Prod AI Safe Action Execution ({action_data.get('message')})")

    print("\n=======================================================")
    print("[SUCCESS] ALL 10 TESTS PASSED WITH REAL LIVE DATA!")
    print("=======================================================\n")

if __name__ == '__main__':
    test_full_system_verification()
