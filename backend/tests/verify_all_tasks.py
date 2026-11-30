import urllib.request
import json
import time

BASE_URL = 'http://localhost:5000/api'

def post_json(endpoint, payload):
    req = urllib.request.Request(
        f"{BASE_URL}{endpoint}",
        data=json.dumps(payload).encode('utf-8'),
        headers={'Content-Type': 'application/json'}
    )
    try:
        res = urllib.request.urlopen(req)
        return res.status, json.loads(res.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode('utf-8'))

def get_json(endpoint, token=None):
    headers = {}
    if token:
        headers['Authorization'] = f"Bearer {token}"
    req = urllib.request.Request(f"{BASE_URL}{endpoint}", headers=headers)
    try:
        res = urllib.request.urlopen(req)
        return res.status, json.loads(res.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode('utf-8'))

def run_all_tests():
    print("==================================================")
    print("PROD-ADAPT COMPLETE AUTHENTICATION VERIFICATION TEST")
    print("==================================================")
    
    results = {}
    
    # Test 1: Admin Login with specified credentials
    print("\n1. Testing Admin Login (admin2company.com / admin123)...")
    st, body = post_json('/auth/admin-login', {
        'identifier': 'admin2company.com',
        'password': 'admin123'
    })
    admin_passed = (st == 200 and body.get('user', {}).get('role') == 'admin' and 'token' in body)
    results['Admin Login'] = 'PASSED' if admin_passed else f'FAILED ({st}: {body})'
    print(f"Result: {results['Admin Login']}")
    
    # Test 2: Employee Login with specified credentials
    print("\n2. Testing Employee Login (alice@company.com / alice123)...")
    st, body = post_json('/auth/login', {
        'identifier': 'alice@company.com',
        'password': 'alice123'
    })
    emp_passed = (st == 200 and body.get('user', {}).get('role') == 'employee' and 'token' in body)
    results['Employee Login'] = 'PASSED' if emp_passed else f'FAILED ({st}: {body})'
    print(f"Result: {results['Employee Login']}")
    
    # Test 3: New User Registration
    print("\n3. Testing New User Registration...")
    ts = int(time.time())
    new_email = f"emp_test_{ts}@company.com"
    st, body = post_json('/auth/register', {
        'username': f"user_{ts}",
        'fullname': f"Test User {ts}",
        'email': new_email,
        'password': 'Password@123',
        'confirm_password': 'Password@123',
        'role': 'employee',
        'department': 'Engineering',
        'position': 'Developer'
    })
    new_user_token = body.get('token')
    reg_passed = (st == 201 and 'token' in body and body.get('user', {}).get('emp_id'))
    results['New Account Registration'] = 'PASSED' if reg_passed else f'FAILED ({st}: {body})'
    print(f"Result: {results['New Account Registration']} (Email: {new_email}, EMP ID: {body.get('user', {}).get('emp_id')})")
    
    # Test 4: Login with Newly Registered User
    print("\n4. Testing Login with Newly Registered Account...")
    st, body = post_json('/auth/login', {
        'identifier': new_email,
        'password': 'Password@123'
    })
    new_login_passed = (st == 200 and body.get('user', {}).get('email') == new_email)
    results['Login with New Account'] = 'PASSED' if new_login_passed else f'FAILED ({st}: {body})'
    print(f"Result: {results['Login with New Account']}")
    
    # Test 5: Verify Session Restoration (/api/auth/me)
    print("\n5. Testing Session Restoration (/api/auth/me)...")
    st, body = get_json('/auth/me', token=new_user_token)
    session_passed = (st == 200 and body.get('user', {}).get('email') == new_email)
    results['Session Check & Token Validation'] = 'PASSED' if session_passed else f'FAILED ({st}: {body})'
    print(f"Result: {results['Session Check & Token Validation']}")
    
    # Test 6: Invalid Password & Nonexistent Email handling
    print("\n6. Testing Invalid Password & Non-existent Email Handling...")
    st1, body1 = post_json('/auth/login', {'identifier': 'alice@company.com', 'password': 'wrongpassword123'})
    st2, body2 = post_json('/auth/login', {'identifier': 'ghost_user_9999@company.com', 'password': 'somepassword'})
    invalid_passed = (st1 == 401 and st2 == 401)
    results['Invalid Password & Nonexistent Email Error Handling'] = 'PASSED' if invalid_passed else f'FAILED (st1: {st1}, st2: {st2})'
    print(f"Result: {results['Invalid Password & Nonexistent Email Error Handling']}")
    
    # Test 7: Duplicate Email Prevention
    print("\n7. Testing Duplicate Email Registration Prevention...")
    st, body = post_json('/auth/register', {
        'username': f"dupe_{ts}",
        'fullname': 'Duplicate User',
        'email': new_email,
        'password': 'Password@123',
        'role': 'employee'
    })
    dupe_passed = (st == 400 and 'already registered' in body.get('message', '').lower())
    results['Duplicate Registration Prevention'] = 'PASSED' if dupe_passed else f'FAILED ({st}: {body})'
    print(f"Result: {results['Duplicate Registration Prevention']}")
    
    print("\n==================================================")
    print("FINAL TEST SUMMARY")
    print("==================================================")
    all_success = True
    for test_name, res in results.items():
        print(f" - {test_name}: {res}")
        if 'PASSED' not in res:
            all_success = False
            
    if all_success:
        print("\nALL VERIFICATION TESTS COMPLETED WITH 100% SUCCESS!")
    else:
        print("\nSOME TESTS FAILED! PLEASE REVIEW LOGS.")

if __name__ == '__main__':
    run_all_tests()
