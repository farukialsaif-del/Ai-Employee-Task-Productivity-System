import urllib.request
import urllib.parse
import json

BASE_URL = "http://localhost:5000/api"

def login_admin():
    url = f"{BASE_URL}/auth/admin-login"
    payload = json.dumps({
        "email": "admin2company.com",
        "password": "admin123"
    }).encode("utf-8")
    
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return data.get("token") or data.get("access_token")
    except Exception as e:
        print(f"Failed to login admin: {e}")
        return None

def test_analytics(token):
    print("\n--- 1. TESTING TASK ANALYTICS API ENDPOINT ---")
    url = f"{BASE_URL}/admin/analytics?status=all"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req) as resp:
            res = json.loads(resp.read().decode("utf-8"))
            print("Task Analytics Summary Metrics:")
            print(f" - Total Tasks: {res.get('summary', {}).get('total_tasks')}")
            print(f" - Completed Tasks: {res.get('summary', {}).get('completed_tasks')}")
            print(f" - Overdue Tasks: {res.get('summary', {}).get('overdue_tasks')}")
            print(f" - Task Completion Rate: {res.get('summary', {}).get('completion_rate')}%")
            print(f" - Avg Completion Hours: {res.get('summary', {}).get('avg_completion_hours')} hrs")
            print(f" - Status Distribution: {res.get('task_status')}")
            print(f" - Priority Distribution: {res.get('priority_distribution')}")
            assert 'summary' in res
            assert 'task_status' in res
            print("Result: PASSED")
            return True
    except Exception as e:
        print(f"Result: FAILED ({e})")
        return False

def test_predictive_insights(token):
    print("\n--- 2. TESTING SCIKIT-LEARN AI PREDICTIVE INSIGHTS ENDPOINT ---")
    url = f"{BASE_URL}/admin/predictive-insights"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req) as resp:
            res = json.loads(resp.read().decode("utf-8"))
            preds = res.get('all_predictions') or res.get('predictions') or []
            print(f" - Algorithm Used: {res.get('algorithm', 'DecisionTree / RandomForest (Scikit-Learn)')}")
            print(f" - Active Task Delay Risk Predictions Count: {len(preds)}")
            if preds:
                p0 = preds[0]
                print(f"   Sample Task: '{p0.get('title')}' -> Risk: {p0.get('risk_reason', p0.get('risk_level'))}")
            assert 'all_predictions' in res or 'predictions' in res
            print("Result: PASSED")
            return True
    except Exception as e:
        print(f"Result: FAILED ({e})")
        return False

def test_report_generation(token):
    print("\n--- 3. TESTING REPORT ANALYTICS GENERATION ENDPOINT ---")
    url = f"{BASE_URL}/reports/generate?type=employee"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req) as resp:
            res = json.loads(resp.read().decode("utf-8"))
            print(f" - Title: {res.get('title')}")
            print(f" - Columns: {res.get('columns')}")
            print(f" - Records Count: {len(res.get('data', []))}")
            assert 'columns' in res
            assert 'data' in res
            print("Result: PASSED")
            return True
    except Exception as e:
        print(f"Result: FAILED ({e})")
        return False

def test_report_exports(token):
    print("\n--- 4. TESTING CSV & REPORTLAB PDF EXPORT ENDPOINTS ---")
    
    # Test CSV
    url_csv = f"{BASE_URL}/reports/export/csv?type=employee"
    req_csv = urllib.request.Request(url_csv, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req_csv) as resp:
            content = resp.read().decode("utf-8")
            assert "Employee Account" in content
            print(" - CSV Export: PASSED (Header content validated)")
    except Exception as e:
        print(f" - CSV Export FAILED: {e}")
        return False

    # Test PDF
    url_pdf = f"{BASE_URL}/reports/export/pdf?type=employee"
    req_pdf = urllib.request.Request(url_pdf, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req_pdf) as resp:
            pdf_bytes = resp.read()
            assert pdf_bytes.startswith(b"%PDF")
            print(f" - PDF Export: PASSED (Valid Binary PDF magic header validated, size: {len(pdf_bytes)} bytes)")
            return True
    except Exception as e:
        print(f" - PDF Export FAILED: {e}")
        return False

if __name__ == "__main__":
    token = login_admin()
    if token:
        print("Admin authentication successful.")
        t1 = test_analytics(token)
        t2 = test_predictive_insights(token)
        t3 = test_report_generation(token)
        t4 = test_report_exports(token)
        if all([t1, t2, t3, t4]):
            print("\n==================================================")
            print("ALL ANALYTICS & ML VERIFICATION TESTS PASSED 100%!")
            print("==================================================")
        else:
            print("\nSome tests failed. Please review details.")
    else:
        print("Admin login failed.")
