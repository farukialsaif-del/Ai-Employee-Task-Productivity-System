import unittest
import json
import os
import sys

# Ensure backend root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from app.db import db

class SystemAPITestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        # Perform a pre-login to get admin and employee JWT tokens
        # Admin login
        res_admin = cls.client.post('/api/auth/login', json={
            'email': 'admin@company.com',
            'password': 'admin123'
        })
        if res_admin.status_code == 200:
            data = res_admin.get_json()
            cls.admin_token = data.get('token')
        else:
            cls.admin_token = None

        # Employee login
        res_emp = cls.client.post('/api/auth/login', json={
            'email': 'alice@company.com',
            'password': 'alice123'
        })
        if res_emp.status_code == 200:
            data = res_emp.get_json()
            cls.employee_token = data.get('token')
        else:
            cls.employee_token = None

    def test_01_system_status(self):
        """Test API Health Check Endpoint"""
        response = self.client.get('/api/status')
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data['status'], 'online')
        self.assertEqual(data['database'], 'connected')

    def test_02_admin_login(self):
        """Test Admin Authentication"""
        response = self.client.post('/api/auth/login', json={
            'email': 'admin@company.com',
            'password': 'admin123'
        })
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn('token', data)
        self.assertEqual(data['user']['role'], 'admin')

    def test_03_employee_login(self):
        """Test Employee Authentication"""
        response = self.client.post('/api/auth/login', json={
            'email': 'alice@company.com',
            'password': 'alice123'
        })
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn('token', data)
        self.assertEqual(data['user']['role'], 'employee')

    def test_04_get_employees_admin(self):
        """Test Admin Employee Management Listing"""
        if not self.admin_token:
            self.skipTest("Admin token unavailable")
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        response = self.client.get('/api/admin/employees', headers=headers)
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn('employees', data)
        self.assertGreaterEqual(len(data['employees']), 1)

    def test_05_admin_dashboard_stats(self):
        """Test Admin Dashboard Statistics"""
        if not self.admin_token:
            self.skipTest("Admin token unavailable")
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        response = self.client.get('/api/admin/dashboard-stats', headers=headers)
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn('total_employees', data)
        self.assertIn('total_tasks', data)

    def test_06_behavior_alerts(self):
        """Test AI Behavior Risk Alerts Endpoint"""
        if not self.admin_token:
            self.skipTest("Admin token unavailable")
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        response = self.client.get('/api/admin/behavior-alerts', headers=headers)
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn('alerts', data)

    def test_07_predictive_insights(self):
        """Test Scikit-Learn Predictive AI Insights Endpoint"""
        if not self.admin_token:
            self.skipTest("Admin token unavailable")
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        response = self.client.get('/api/admin/predictive-insights', headers=headers)
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn('tasks_at_risk', data)

    def test_08_tasks_list(self):
        """Test Task Listing Endpoint"""
        if not self.employee_token:
            self.skipTest("Employee token unavailable")
        headers = {'Authorization': f'Bearer {self.employee_token}'}
        response = self.client.get('/api/tasks', headers=headers)
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn('tasks', data)

    def test_09_create_task(self):
        """Test Task Creation Endpoint"""
        if not self.admin_token:
            self.skipTest("Admin token unavailable")
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        task_payload = {
            'title': 'Test System API Automation Task',
            'description': 'Automated task verification test',
            'priority': 'high',
            'complexity': 'medium',
            'required_skills': ['python', 'testing']
        }
        response = self.client.post('/api/tasks', json=task_payload, headers=headers)
        self.assertEqual(response.status_code, 201)
        data = response.get_json()
        self.assertIn('task', data)
        self.assertEqual(data['task']['title'], 'Test System API Automation Task')

    def test_10_ai_recommend_task(self):
        """Test AI Employee Candidate Recommendation Engine"""
        if not self.admin_token:
            self.skipTest("Admin token unavailable")
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        payload = {
            'required_skills': ['react', 'javascript'],
            'priority': 'high'
        }
        response = self.client.post('/api/tasks/recommend', json=payload, headers=headers)
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn('recommendations', data)

    def test_11_global_search(self):
        """Test Real-Time Global Search Endpoint"""
        if not self.employee_token:
            self.skipTest("Employee token unavailable")
        headers = {'Authorization': f'Bearer {self.employee_token}'}
        response = self.client.get('/api/search?q=alice', headers=headers)
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn('employees', data)
        self.assertIn('tasks', data)

    def test_12_system_settings(self):
        """Test System Settings Endpoint"""
        if not self.employee_token:
            self.skipTest("Employee token unavailable")
        headers = {'Authorization': f'Bearer {self.employee_token}'}
        response = self.client.get('/api/settings', headers=headers)
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn('settings', data)

    def test_13_create_backup(self):
        """Test MongoDB Backup Snapshot Generation"""
        if not self.admin_token:
            self.skipTest("Admin token unavailable")
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        response = self.client.post('/api/backup/create', json={'type': 'manual'}, headers=headers)
        self.assertEqual(response.status_code, 201)
        data = response.get_json()
        self.assertIn('backup', data)

if __name__ == '__main__':
    unittest.main()
